import type { MediaResult } from '@capacitor/camera';

let restoredCameraResult: MediaResult | null = null;
let restoredReplaceId: number | undefined;

export function setRestoredCameraResult(result: MediaResult | null, replaceId?: number): void {
  restoredCameraResult = result;
  restoredReplaceId = replaceId;
}

export function takeRestoredCameraResult(): { media: MediaResult; replaceId?: number } | null {
  const result = restoredCameraResult;
  restoredCameraResult = null;
  const replaceId = restoredReplaceId;
  restoredReplaceId = undefined;
  return result ? { media: result, replaceId } : null;
}
