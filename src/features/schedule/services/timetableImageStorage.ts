import { Directory, Filesystem } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import type { MediaResult } from '@capacitor/camera';
import {
  createTimetableImage,
  deleteTimetableImageRecord,
  getTimetableImage,
  updateTimetableImage,
  getTimetableImages,
  type NewTimetableImage,
} from '@/database/repositories/timetableImageRepository';
import type { TimetableImage } from '@/database/models';

const IMAGE_DIRECTORY = 'timetable-images';
const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
const MIME_BY_FORMAT: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  gif: 'image/gif', bmp: 'image/bmp', heic: 'image/heic', heif: 'image/heif',
};

// Android System WebView 83 (still supported by the app's API 30 devices) does
// not implement crypto.randomUUID. Keep generated paths unique without relying
// on a newer WebView API.
function createUuid(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export interface SelectedTimetablePicture {
  uri?: string;
  webPath?: string;
  metadata?: MediaResult['metadata'];
  displayName?: string;
  croppedDataUrl?: string;
}

function extensionFor(mimeType: string): string {
  return mimeType === 'image/jpeg' ? 'jpg' : mimeType.slice('image/'.length);
}

function safeName(value: string): string {
  const trimmed = value.trim().replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ');
  return trimmed.slice(0, 80) || 'Timetable picture';
}

async function getImageMetadata(source: SelectedTimetablePicture) {
  if (!source.uri && !source.webPath) throw new Error('The selected image is no longer available. Please choose it again.');
  const format = source.metadata?.format?.toLowerCase().replace(/^\./, '');
  const mimeType = format ? MIME_BY_FORMAT[format] : undefined;
  if (!mimeType) throw new Error(`This image format${format ? ` (${format})` : ''} is not supported. Choose a JPG, PNG, WebP, GIF, BMP, or HEIF image.`);

  let blob: Blob;
  try {
    const response = await fetch(source.webPath ?? source.uri!);
    if (!response.ok) throw new Error('Unable to read selected image');
    blob = await response.blob();
  } catch {
    throw new Error('Dayflow could not read this image. Choose it again or try another picture.');
  }
  if (!blob.size) throw new Error('The selected image is empty. Please choose another picture.');
  if (blob.size > MAX_IMAGE_BYTES) throw new Error('This image is larger than 30 MB. Choose a smaller picture.');

  // Camera 8 on Android reports resolution as height x width. Decode the
  // preview URL when possible; use that Android ordering if WebView cannot
  // decode a format such as HEIF.
  const dimensions = source.metadata?.resolution?.match(/^(\d+)x(\d+)$/i);
  let width = 0;
  let height = 0;
  if (source.webPath) {
    const image = new Image();
    image.src = source.webPath;
    try {
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('Image format could not be decoded.'));
      });
      width = image.naturalWidth;
      height = image.naturalHeight;
    } catch {
      // Fall back to plugin metadata if this WebView cannot decode the format.
    }
  }
  if ((!width || !height) && dimensions) {
    height = Number(dimensions[1]);
    width = Number(dimensions[2]);
  }
  if (!width || !height) throw new Error('Dayflow could not read this image dimensions. Please choose it again.');
  const checksumBytes = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  const checksum = Array.from(new Uint8Array(checksumBytes), (byte) => byte.toString(16).padStart(2, '0')).join('');

  return { mimeType, width, height, fileSize: blob.size, checksum };
}

async function copyIntoPrivateStorage(source: SelectedTimetablePicture, mimeType: string): Promise<string> {
  if (!source.uri && !source.croppedDataUrl) throw new Error('The selected image has no permanent source path. Please choose it again.');
  const relativePath = `${IMAGE_DIRECTORY}/${createUuid()}.${extensionFor(mimeType)}`;
  await Filesystem.mkdir({ path: IMAGE_DIRECTORY, directory: Directory.Data, recursive: true }).catch(() => undefined);
  try {
    if (source.croppedDataUrl) {
      const base64 = source.croppedDataUrl.split(',')[1];
      if (!base64) throw new Error('The cropped image data is invalid.');
      await Filesystem.writeFile({ path: relativePath, directory: Directory.Data, data: base64 });
    } else {
      await Filesystem.copy({ from: source.uri!, to: relativePath, toDirectory: Directory.Data });
    }
    const file = await Filesystem.stat({ path: relativePath, directory: Directory.Data });
    if (!file.size) throw new Error('The copied image is empty.');
  } catch (cause) {
    await Filesystem.deleteFile({ path: relativePath, directory: Directory.Data }).catch(() => undefined);
    if (cause instanceof Error && cause.message === 'The copied image is empty.') {
      throw new Error('The image could not be copied into Dayflow storage. Please try again.');
    }
    throw cause;
  }
  return relativePath;
}

async function checksumFile(relativePath: string): Promise<string> {
  const uri = await Filesystem.getUri({ path: relativePath, directory: Directory.Data });
  const response = await fetch(Capacitor.convertFileSrc(uri.uri));
  if (!response.ok) throw new Error('Unable to verify the saved image');
  const bytes = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function removeStoredFile(relativePath: string): Promise<void> {
  if (!relativePath.startsWith(`${IMAGE_DIRECTORY}/`)) return;
  await Filesystem.deleteFile({ path: relativePath, directory: Directory.Data });
}

async function makeRecord(source: SelectedTimetablePicture, displayName: string): Promise<NewTimetableImage & { imageUri: string }> {
  const metadata = await getImageMetadata(source);
  const relativePath = await copyIntoPrivateStorage(source, metadata.mimeType);
  const stored = await Filesystem.stat({ path: relativePath, directory: Directory.Data });
  let storedChecksum = '';
  try { storedChecksum = await checksumFile(relativePath); }
  catch (error) {
    await removeStoredFile(relativePath).catch(() => undefined);
    throw error;
  }
  if (!stored.size || stored.size !== metadata.fileSize || storedChecksum !== metadata.checksum) {
    await removeStoredFile(relativePath).catch(() => undefined);
    throw new Error('The saved image did not match the selected file. Please try again.');
  }
  return {
    display_name: safeName(displayName), relative_path: relativePath,
    mime_type: metadata.mimeType, image_width: metadata.width, image_height: metadata.height,
    file_size: stored.size, file_checksum: storedChecksum,
    imageUri: relativePath,
  };
}

export async function getPrivateImageUri(relativePath: string): Promise<string> {
  if (!relativePath.startsWith(`${IMAGE_DIRECTORY}/`)) throw new Error('Invalid timetable image path');
  return (await Filesystem.getUri({ path: relativePath, directory: Directory.Data })).uri;
}

export async function saveTimetablePicture(source: SelectedTimetablePicture, displayName: string): Promise<TimetableImage> {
  const record = await makeRecord(source, displayName);
  try {
    return await createTimetableImage({
      display_name: record.display_name, relative_path: record.relative_path,
      mime_type: record.mime_type, image_width: record.image_width, image_height: record.image_height,
      file_size: record.file_size, file_checksum: record.file_checksum,
    });
  } catch (error) {
    await removeStoredFile(record.relative_path).catch(() => undefined);
    throw error;
  }
}

export async function replaceTimetablePicture(id: number, source: SelectedTimetablePicture, displayName: string): Promise<TimetableImage> {
  const existing = await getTimetableImage(id);
  if (!existing) throw new Error('This saved picture could not be found. Refresh and try again.');
  const record = await makeRecord(source, displayName);
  try {
    const updated = await updateTimetableImage(id, {
      display_name: record.display_name, relative_path: record.relative_path,
      mime_type: record.mime_type, image_width: record.image_width, image_height: record.image_height,
      file_size: record.file_size, file_checksum: record.file_checksum,
    });
    await removeStoredFile(existing.relative_path).catch((error) => console.warn('Old replaced image cleanup deferred', error));
    return updated;
  } catch (error) {
    await removeStoredFile(record.relative_path).catch(() => undefined);
    throw error;
  }
}

export async function deleteTimetablePicture(id: number): Promise<boolean> {
  const existing = await getTimetableImage(id);
  if (!existing) return false;
  const tombstone = `${IMAGE_DIRECTORY}/.pending-delete-${id}-${createUuid()}`;
  await Filesystem.rename({ from: existing.relative_path, to: tombstone, directory: Directory.Data });
  try {
    const deleted = await deleteTimetableImageRecord(id);
    if (!deleted) throw new Error('Picture record was not deleted');
  } catch (error) {
    await Filesystem.rename({ from: tombstone, to: existing.relative_path, directory: Directory.Data }).catch((restoreError) => {
      console.error('Unable to restore picture after failed delete', restoreError);
    });
    throw error;
  }
  await Filesystem.deleteFile({ path: tombstone, directory: Directory.Data }).catch((error) => console.warn('Deleted picture cleanup deferred', error));
  return true;
}

export async function cleanupOrphanedTimetableImages(): Promise<void> {
  const records = await getTimetableImages();
  const referenced = new Set(records.map((record) => record.relative_path));
  await Filesystem.mkdir({ path: IMAGE_DIRECTORY, directory: Directory.Data, recursive: true }).catch(() => undefined);
  const { files } = await Filesystem.readdir({ path: IMAGE_DIRECTORY, directory: Directory.Data });
  for (const file of files) {
    if (file.type !== 'file') continue;
    const relativePath = `${IMAGE_DIRECTORY}/${file.name}`;
    if (!referenced.has(relativePath)) {
      await Filesystem.deleteFile({ path: relativePath, directory: Directory.Data }).catch((error) => {
        console.warn('Unable to clean orphaned timetable image', relativePath, error);
      });
    }
  }
}
