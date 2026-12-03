import { Capacitor, registerPlugin } from "@capacitor/core";
import type { NewTimetableScanEntry } from "@/database/repositories/timetableScanRepository";

export interface OcrBox { left: number; top: number; right: number; bottom: number }
export interface OcrLine { text: string; confidence: number | null; box: OcrBox | null }
export interface OcrBlock { text: string; box: OcrBox | null; lines: OcrLine[] }
export interface OcrResponse { text: string; blocks: OcrBlock[] }

interface TimetableOcrPlugin {
  recognize(options: { scanId: string; uri: string }): Promise<OcrResponse>;
  cancel(options: { scanId: string }): Promise<void>;
}

const NativeOcr = registerPlugin<TimetableOcrPlugin>("TimetableOcr");

export async function recognizeSavedPicture(scanId: string, uri: string): Promise<OcrResponse> {
  if (!Capacitor.isNativePlatform()) throw new Error("Offline timetable scanning is available in the Dayflow Android app.");
  return NativeOcr.recognize({ scanId, uri });
}

export async function cancelNativeScan(scanId: string): Promise<void> {
  if (Capacitor.isNativePlatform()) await NativeOcr.cancel({ scanId });
}

const DAY_PATTERNS: Array<{ day: number; pattern: RegExp }> = [
  { day: 0, pattern: /\b(?:sun(?:day)?|su)\b/i },
  { day: 1, pattern: /\b(?:mon(?:day)?|mo)\b/i },
  { day: 2, pattern: /\b(?:tue(?:sday)?|tu)\b/i },
  { day: 3, pattern: /\b(?:wed(?:nesday)?|we)\b/i },
  { day: 4, pattern: /\b(?:thu(?:rsday)?|th)\b/i },
  { day: 5, pattern: /\b(?:fri(?:day)?|fr)\b/i },
  { day: 6, pattern: /\b(?:sat(?:urday)?|sa)\b/i },
];
const TIME_TOKEN = String.raw`\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?`;
const TIME_RANGE = new RegExp(String.raw`\b(${TIME_TOKEN})\s*(?:-|\u2013|\u2014|to)\s*(${TIME_TOKEN})\b`, "i");
const INFORMATIONAL_TEXT = /\b(?:please remember to|thank you for|the office is open|open from\b|(?:sun|mon|tue|wed|thu|fri|sat)\w*\s+through\s+(?:sun|mon|tue|wed|thu|fri|sat)\w*)/i;

function isInformationalText(text: string): boolean {
  return INFORMATIONAL_TEXT.test(text);
}

function weekday(text: string): number | null {
  const matches = DAY_PATTERNS.filter(({ pattern }) => pattern.test(text));
  return matches.length === 1 ? matches[0].day : null;
}

function toMinutes(raw: string): number | null {
  const value = raw.toLowerCase().replace(/\./g, "").trim();
  const match = value.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  if (minute > 59 || hour > 23 || (match[3] && (hour < 1 || hour > 12))) return null;
  if (match[3] === "pm" && hour < 12) hour += 12;
  if (match[3] === "am" && hour === 12) hour = 0;
  return hour * 60 + minute;
}

function formatTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function parseRange(text: string): { start: string; end: string; match: string; ambiguous: boolean } | null {
  const match = text.match(TIME_RANGE);
  if (!match) return null;
  let start = toMinutes(match[1]);
  let end = toMinutes(match[2]);
  if (start === null || end === null) return null;
  const startPeriod = match[1].match(/(am|pm)/i)?.[1]?.toLowerCase() ?? null;
  const endPeriod = match[2].match(/(am|pm)/i)?.[1]?.toLowerCase() ?? null;
  const startHour = Number(match[1].match(/^\s*(\d{1,2})/)?.[1]);
  const endHour = Number(match[2].match(/^\s*(\d{1,2})/)?.[1]);
  // Timetables commonly write "9-10 AM". Apply the shared suffix to both values.
  if (endPeriod && !startPeriod && start < 12 * 60) {
    const hour = Math.floor(start / 60);
    if (endPeriod === "pm" && hour > 0 && hour < 12) start += 12 * 60;
    if (endPeriod === "am" && hour === 12) start = 0;
  }
  if (startPeriod && endPeriod && startPeriod !== endPeriod && end <= start) end += 12 * 60;
  if (end <= start) return null;
  const ambiguous = !startPeriod && !endPeriod && startHour <= 12 && endHour <= 12;
  return { start: formatTime(start), end: formatTime(end), match: match[0], ambiguous };
}
function parseSingleTime(text: string): string | null {
  const match = text.match(/^\s*(\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?)\s*$/i);
  const minutes = match ? toMinutes(match[1]) : null;
  return minutes === null ? null : formatTime(minutes);
}

function embeddedTime(text: string): { time: string; subject: string } | null {
  if (parseRange(text)) return null;
  const match = text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?)\b/i);
  if (!match) return null;
  const time = toMinutes(match[1]);
  const subject = subjectFrom(text.replace(match[0], " "));
  return time === null || !subject ? null : { time: formatTime(time), subject };
}

function locationFrom(text: string): string | null {
  const match = text.match(/\b(?:room|rm\.?|lab(?:oratory)?|building|bldg\.?|location)\s*[:#-]?\s*[a-z0-9-]+\b/i)
    ?? text.match(/\b(?:room|lab)\s+[a-z0-9-]+\b/i);
  return match?.[0]?.trim() ?? null;
}

function subjectFrom(text: string): string | null {
  if (/\b(?:lunch|break|recess|free period|study break)\b/i.test(text)) return null;
  let value = text.replace(TIME_RANGE, " ");
  for (const { pattern } of DAY_PATTERNS) value = value.replace(pattern, " ");
  value = value.replace(/\b(?:room|rm\.?|lab(?:oratory)?|building|bldg\.?|location)\s*[:#-]?\s*[a-z0-9-]+\b/ig, " ");
  value = value.replace(/\b(?:schedule|timetable|class|subject|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/ig, " ");
  value = value.replace(/[|•·:;,()[\]{}]+/g, " ").replace(/\s+/g, " ").trim();
  return value.length >= 2 ? value : null;
}

function midpoint(box: OcrBox | null, axis: "x" | "y"): number | null {
  if (!box) return null;
  return axis === "x" ? (box.left + box.right) / 2 : (box.top + box.bottom) / 2;
}

function makeEntry(line: OcrLine, fields: Partial<NewTimetableScanEntry>): NewTimetableScanEntry {
  const confidence = line.confidence;
  const subject = fields.subject_title ?? subjectFrom(line.text);
  const day = fields.day_of_week ?? weekday(line.text);
  const time = parseRange(line.text);
  const start = fields.start_time ?? time?.start ?? null;
  const end = fields.end_time ?? time?.end ?? null;
  const location = fields.location ?? locationFrom(line.text);
  const coreMissing = !subject || day === null || !start || !end;
  const ambiguousTime = parseRange(line.text)?.ambiguous ?? false;
  const suspiciousSubject = subject !== null && /[?\d]/.test(subject);
  return {
    subject_title: subject,
    day_of_week: day,
    start_time: start,
    end_time: end,
    location,
    original_text: line.text,
    confidence,
    bounding_box: line.box ? JSON.stringify(line.box) : null,
    needs_review: coreMissing || ambiguousTime || suspiciousSubject || (confidence !== null && confidence < 0.65),
  };
}

/** Heuristic extraction only. All OCR output is also retained verbatim per scan for review. */
export function extractTimetableCandidates(blocks: OcrBlock[]): NewTimetableScanEntry[] {
  const lines = blocks.flatMap((block) => block.lines.length ? block.lines : [{ text: block.text, confidence: null, box: block.box }])
    .filter((line) => line.text.trim().length > 1);
  const candidates: NewTimetableScanEntry[] = [];
  const used = new Set<number>();

  // List and single-line formats where a weekday and time range appear together.
  lines.forEach((line, index) => {
    if (isInformationalText(line.text)) return;
    const day = weekday(line.text);
    const time = parseRange(line.text);
    if (day !== null && time) {
      candidates.push(makeEntry(line, { day_of_week: day, start_time: time.start, end_time: time.end }));
      used.add(index);
    }
  });

  // List entries often use one time label per subject with no explicit end.
  // Keep that partial information for review; never derive an end time from
  // the next row because breaks and parallel classes make that assumption unsafe.
  lines.forEach((line, index) => {
    if (used.has(index)) return;
    if (isInformationalText(line.text)) return;
    const day = weekday(line.text);
    const partial = embeddedTime(line.text);
    if (day === null || !partial) return;
    const entry = makeEntry(line, { subject_title: partial.subject, day_of_week: day, start_time: partial.time, end_time: null });
    candidates.push({ ...entry, needs_review: true });
    used.add(index);
  });

  // Grid formats: weekday headers define columns and time labels define rows.
  const headers = lines.map((line, index) => ({ line, index, day: weekday(line.text), x: midpoint(line.box, "x"), y: midpoint(line.box, "y") }))
    .filter((item): item is typeof item & { day: number; x: number; y: number } => item.day !== null && item.x !== null && item.y !== null);
  const headerY = headers.length ? Math.min(...headers.map((header) => header.y)) : null;
  const timeMarkers = lines.map((line, index) => ({ line, index, range: parseRange(line.text), single: parseSingleTime(line.text), x: midpoint(line.box, "x"), y: midpoint(line.box, "y") }))
    .filter((item): item is typeof item & { range: { start: string; end: string; match: string }; x: number; y: number } => item.range !== null && item.x !== null && item.y !== null)
    .sort((a, b) => a.y - b.y);

  const leftTimeColumn = headers.length ? Math.min(...headers.map((header) => header.x)) : Number.POSITIVE_INFINITY;
  const rangeRows = timeMarkers.filter((marker) => marker.x < leftTimeColumn && marker.y > (headerY ?? -1))
    .map((marker) => ({ y: marker.y, start: marker.range.start, end: marker.range.end }));
  const singleMarkers = lines.map((line) => ({ line, time: parseSingleTime(line.text), x: midpoint(line.box, "x"), y: midpoint(line.box, "y") }))
    .filter((item): item is typeof item & { time: string; x: number; y: number } => item.time !== null && item.x !== null && item.y !== null && item.x < leftTimeColumn && item.y > (headerY ?? -1))
    .sort((a, b) => a.y - b.y);
  const singleRows = singleMarkers.slice(0, -1).flatMap((marker, index) => {
    const next = singleMarkers[index + 1];
    return next && next.time !== marker.time ? [{ y: marker.y, start: marker.time, end: next.time }] : [];
  });
  const rows = [...rangeRows, ...singleRows].sort((a, b) => a.y - b.y)
    .filter((row, index, all) => all.findIndex((other) => Math.abs(other.y - row.y) < 6) === index);

  if (headers.length >= 2 && rows.length && headerY !== null) {
    for (const header of headers) {
      for (const [lineIndex, line] of lines.entries()) {
        if (used.has(lineIndex) || !line.box || weekday(line.text) !== null || parseRange(line.text)) continue;
        if (isInformationalText(line.text)) continue;
        const x = midpoint(line.box, "x");
        const y = midpoint(line.box, "y");
        const nearestHeader = headers.reduce((nearest, item) => Math.abs((x ?? 0) - item.x) < Math.abs((x ?? 0) - nearest.x) ? item : nearest);
        if (x === null || y === null || y <= headerY || nearestHeader.day !== header.day || nearestHeader.x !== header.x) continue;
        const row = rows.find((marker, index) => {
          const previous = rows[index - 1]?.y ?? headerY;
          const next = rows[index + 1]?.y ?? Number.POSITIVE_INFINITY;
          return y >= (previous + marker.y) / 2 && y < (marker.y + next) / 2;
        });
        if (!row) continue;
        const entry = makeEntry(line, { day_of_week: header.day, start_time: row.start, end_time: row.end });
        if (entry.subject_title) {
          candidates.push(entry);
          used.add(lineIndex);
        }
      }
    }
  }

  // Sparse grids may print a start time inside each subject cell instead of
  // providing time rows. Use the weekday column geometry, retain no end time,
  // and make every such proposal reviewable.
  if (headers.length >= 2 && headerY !== null) {
    for (const [lineIndex, line] of lines.entries()) {
      if (used.has(lineIndex) || !line.box || weekday(line.text) !== null) continue;
      if (isInformationalText(line.text)) continue;
      const x = midpoint(line.box, "x");
      const y = midpoint(line.box, "y");
      const parsed = embeddedTime(line.text);
      if (x === null || y === null || y <= headerY || !parsed) continue;
      const header = headers.reduce((nearest, item) => Math.abs(x - item.x) < Math.abs(x - nearest.x) ? item : nearest);
      const synthetic = { ...line, text: line.text.replace(/\b\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?\b/i, " ").trim() };
      const entry = makeEntry(synthetic, { subject_title: parsed.subject, day_of_week: header.day, start_time: parsed.time, end_time: null });
      candidates.push({ ...entry, original_text: line.text, needs_review: true });
      used.add(lineIndex);
    }
  }

  // Nearby multi-line list layouts: retain a partial candidate when a subject, day, and time are split across OCR lines.
  for (let index = 0; index < lines.length; index += 1) {
    if (used.has(index)) continue;
    const line = lines[index];
    if (isInformationalText(line.text)) continue;
    const y = midpoint(line.box, "y");
    const nearby = lines.map((other, otherIndex) => ({ other, otherIndex, otherY: midpoint(other.box, "y") }))
      .filter((item) => item.otherIndex !== index && !used.has(item.otherIndex)
        && (y !== null && item.otherY !== null && Math.abs(item.otherY - y) < 90));
    const context = [line.text, ...nearby.map((item) => item.other.text)].join(" ");
    const day = weekday(context);
    const time = parseRange(context);
    const single = parseSingleTime(context);
    const subject = subjectFrom(line.text);
    // Do not turn arbitrary prose into timetable proposals merely because it
    // mentions a weekday somewhere nearby and contains clock-like text. A
    // partial proposal is useful only when both a day and a time range were
    // actually recognized; grid extraction above handles the split format.
    if (!subject || day === null || (!time && !single)) continue;
    const selected = [line, ...nearby.map((item) => item.other)];
    const confidenceValues = selected.map((item) => item.confidence).filter((value): value is number => value !== null);
    const synthetic: OcrLine = {
      text: line.text,
      confidence: confidenceValues.length ? Math.min(...confidenceValues) : null,
      box: line.box,
    };
    const entry = makeEntry(synthetic, { subject_title: subject, day_of_week: day, start_time: time?.start ?? single ?? null, end_time: time?.end ?? null, location: locationFrom(context) });
    candidates.push({ ...entry, needs_review: !time || entry.needs_review });
    used.add(index);
  }

  // Deduplicate identical OCR candidates without hiding the original OCR text retained on the scan.
  const seen = new Set<string>();
  return candidates.filter((entry) => {
    const key = [entry.subject_title?.toLowerCase(), entry.day_of_week, entry.start_time, entry.end_time].join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function classifyOcrOutcome(response: OcrResponse, candidates: NewTimetableScanEntry[]): string | null {
  if (!response.blocks.length || !response.text.trim()) return "No readable text was found in this picture.";
  if (candidates.length === 0) return "Text was recognized, but no timetable entries could be identified. Review the recognized text or try another picture.";
  return null;
}
