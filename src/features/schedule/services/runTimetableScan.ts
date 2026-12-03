import type { TimetableImage } from "@/database/models";
import { completeTimetableScan, createTimetableScan, recordTimetableScanFailure, updateTimetableScanStatus } from "@/database/repositories/timetableScanRepository";
import { getPrivateImageUri } from "./timetableImageStorage";
import { classifyOcrOutcome, extractTimetableCandidates, recognizeSavedPicture, type OcrResponse } from "./timetableOcr";

export class TimetableScanError extends Error {
  constructor(message: string, readonly scanId: number) { super(message); }
}

export async function runTimetableScan(
  image: TimetableImage,
  onScanCreated?: (scanId: number) => void,
  shouldCancel?: () => boolean,
): Promise<number> {
  const scan = await createTimetableScan(image.id);
  onScanCreated?.(scan.id);
  if (shouldCancel?.()) {
    await updateTimetableScanStatus(scan.id, "cancelled", "Scan cancelled by the user.");
    return scan.id;
  }
  try {
    if (!/^image\/(jpeg|png|webp|bmp|gif|heic|heif)$/i.test(image.mime_type)) {
      throw new Error("UNSUPPORTED_IMAGE: This image format cannot be scanned. Choose a JPG, PNG, or WebP timetable picture.");
    }
    const uri = await getPrivateImageUri(image.relative_path);
    if (shouldCancel?.()) {
      await updateTimetableScanStatus(scan.id, "cancelled", "Scan cancelled by the user.");
      return scan.id;
    }
    const response: OcrResponse = await recognizeSavedPicture(String(scan.id), uri);
    const entries = extractTimetableCandidates(response.blocks);
    const outcome = classifyOcrOutcome(response, entries);
    if (outcome) {
      const lowConfidence = response.blocks.flatMap((block) => block.lines)
        .map((line) => line.confidence).filter((confidence): confidence is number => confidence !== null);
      const message = lowConfidence.length && lowConfidence.reduce((sum, value) => sum + value, 0) / lowConfidence.length < 0.4
        ? "This picture may be too blurry to read clearly. Try a sharper, well-lit picture."
        : outcome;
      await recordTimetableScanFailure(scan.id, message, response.text, JSON.stringify(response.blocks));
      return scan.id;
    }
    await completeTimetableScan(scan.id, response.text, JSON.stringify(response.blocks), entries);
    return scan.id;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scanning failed. Try again with another picture.";
    if (message.includes("UNSUPPORTED_IMAGE")) {
      await recordTimetableScanFailure(scan.id, "This image format is unsupported. Choose a JPG, PNG, or WebP timetable picture.");
    } else if (message.includes("SCAN_CANCELLED") || /cancel/i.test(message)) {
      await updateTimetableScanStatus(scan.id, "cancelled", "Scan cancelled by the user.");
    } else {
      await recordTimetableScanFailure(scan.id, message.includes("could not be read") ? message : "Scanning failed. Check that the saved picture is readable, then retry.");
    }
    return scan.id;
  }
}
