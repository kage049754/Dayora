import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Camera, ChevronLeft, ImagePlus, Images, LoaderCircle, ShieldCheck } from 'lucide-react';
import { Camera as CameraPlugin, MediaTypeSelection, type MediaResult } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import { takeRestoredCameraResult } from '../services/cameraRecovery';
import type { SelectedTimetablePicture } from '../services/timetableImageStorage';

function toSelectedPicture(media: MediaResult, source: 'Gallery' | 'Camera'): SelectedTimetablePicture {
  return { uri: media.uri, webPath: media.webPath, metadata: media.metadata, displayName: `${source} timetable picture` };
}

function cameraErrorMessage(error: unknown): string {
  const value = error as { code?: string; message?: string };
  if (value?.code === 'OS-PLUG-CAMR-0006' || /cancel/i.test(value?.message ?? '')) return 'Camera cancelled. No picture was added.';
  if (value?.code === 'OS-PLUG-CAMR-0003' || value?.code === 'OS-PLUG-CAMR-0005') return 'Permission was denied. Allow access in Android Settings and try again.';
  return value?.message || 'Dayflow could not open the camera or gallery. Please try again.';
}

function galleryErrorMessage(error: unknown): string {
  const value = error as { code?: string; message?: string };
  if (value?.code === 'OS-PLUG-CAMR-0020' || /cancel/i.test(value?.message ?? '')) return 'Picture selection cancelled. No picture was added.';
  if (value?.code === 'OS-PLUG-CAMR-0005') return 'Gallery access was denied. Choose a picture again and allow access if Android asks.';
  return value?.message || 'Dayflow could not open the gallery. Please try again.';
}

export default function AddTimetablePictureScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState<'gallery' | 'camera' | null>(null);
  const [error, setError] = useState('');

  const openPreview = (media: MediaResult, source: 'Gallery' | 'Camera') => {
    if (!media.uri && !media.webPath) {
      setError('The selected picture could not be opened. Please choose it again.');
      return;
    }
    const image = toSelectedPicture(media, source);
    navigate('/schedule/pictures/preview', {
      state: { media: image, replaceId: (location.state as { replaceId?: number } | null)?.replaceId },
    });
  };

  useEffect(() => {
    const restored = takeRestoredCameraResult();
    if (restored?.media.uri || restored?.media.webPath) {
      navigate('/schedule/pictures/preview', { state: { media: toSelectedPicture(restored.media, 'Camera'), replaceId: restored.replaceId } });
    }
  }, [navigate]);

  const chooseGallery = async () => {
    setError('');
    setBusy('gallery');
    try {
      const { results } = await CameraPlugin.chooseFromGallery({
        mediaType: MediaTypeSelection.Photo,
        allowMultipleSelection: false,
        includeMetadata: true,
      });
      if (!results.length) {
        setError('Picture selection cancelled. No picture was added.');
        return;
      }
      openPreview(results[0], 'Gallery');
    } catch (cause) {
      setError(galleryErrorMessage(cause));
    } finally {
      setBusy(null);
    }
  };

  const takePhoto = async () => {
    setError('');
    setBusy('camera');
    const replaceId = (location.state as { replaceId?: number } | null)?.replaceId;
    localStorage.setItem('dayflow-picture-camera-intent', JSON.stringify({ replaceId }));
    try {
      const result = await CameraPlugin.takePhoto({ quality: 100, correctOrientation: true, includeMetadata: true });
      localStorage.removeItem('dayflow-picture-camera-intent');
      openPreview(result, 'Camera');
    } catch (cause) {
      localStorage.removeItem('dayflow-picture-camera-intent');
      setError(cameraErrorMessage(cause));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#F8F7FC] dark:bg-[#11101A] px-5 pt-[env(safe-area-inset-top)] pb-[calc(104px+env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-3 py-3">
        <button onClick={() => navigate('/schedule/pictures')} className="rounded-xl p-2 text-ink-800 dark:text-[#F4F1FE]" aria-label="Back"><ChevronLeft /></button>
        <h1 className="text-[18px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">Add Timetable Picture</h1>
      </header>
      <div className="mt-3 rounded-2xl bg-[#ECE7FD] dark:bg-[#292538] p-4 text-[13px] leading-5 text-[#6D42EF] dark:text-[#C7B7FF]">
        Save your original timetable as a private reference. Saving a picture does not add or change any classes.
      </div>
      <div className="mt-6 rounded-[24px] border-2 border-dashed border-[#D5C9FA] bg-white dark:bg-[#1D1A29] p-7 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F4F1FE] text-[#6D42EF] dark:bg-[#292538] dark:text-[#B7A2F6]"><ImagePlus className="h-8 w-8" /></div>
        <h2 className="mt-4 text-[16px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">Add your timetable picture</h2>
        <p className="mt-1 text-[12px] text-ink-500 dark:text-[#B7B1C9]">JPG, PNG, WebP, GIF, BMP, or HEIF</p>
      </div>
      <div className="mt-5 space-y-3">
        <button disabled={Boolean(busy)} onClick={chooseGallery} className="flex w-full items-center gap-4 rounded-[20px] bg-white p-4 text-left shadow-sm disabled:opacity-60 dark:bg-[#1D1A29]">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F1FE] text-[#6D42EF] dark:bg-[#292538]"><Images /></span>
          <span className="flex-1"><strong className="block text-[14px] text-ink-900 dark:text-[#F4F1FE]">Choose from Gallery</strong><small className="text-[12px] text-ink-500 dark:text-[#B7B1C9]">Pick one picture from your device</small></span>
          {busy === 'gallery' ? <LoaderCircle className="animate-spin text-[#6D42EF]" /> : <span className="text-xl text-[#B7A2F6]">›</span>}
        </button>
        <button disabled={Boolean(busy)} onClick={takePhoto} className="flex w-full items-center gap-4 rounded-[20px] bg-white p-4 text-left shadow-sm disabled:opacity-60 dark:bg-[#1D1A29]">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F1FE] text-[#6D42EF] dark:bg-[#292538]"><Camera /></span>
          <span className="flex-1"><strong className="block text-[14px] text-ink-900 dark:text-[#F4F1FE]">Take a Picture</strong><small className="text-[12px] text-ink-500 dark:text-[#B7B1C9]">Capture a printed timetable</small></span>
          {busy === 'camera' ? <LoaderCircle className="animate-spin text-[#6D42EF]" /> : <span className="text-xl text-[#B7A2F6]">›</span>}
        </button>
      </div>
      {error && <div role="alert" className="mt-4 rounded-2xl border border-[#F5B8C4] bg-[#FFF1F3] p-4 text-[13px] text-[#B4233C] dark:border-[#6D3040] dark:bg-[#351D27] dark:text-[#FFC2CE]">{error}</div>}
      <div className="mt-5 flex gap-3 rounded-2xl border border-[#EAE4FC] bg-white p-4 text-[12px] leading-5 text-ink-600 dark:border-[#39334D] dark:bg-[#1D1A29] dark:text-[#B7B1C9]">
        <ShieldCheck className="h-5 w-5 shrink-0 text-[#6D42EF]" />
        <p>Your original picture is stored only in Dayflow’s private app storage. You can replace or delete it at any time.</p>
      </div>
      {!Capacitor.isNativePlatform() && <p className="mt-4 text-center text-[11px] text-ink-400">Camera and gallery access require the Dayflow Android app.</p>}
    </div>
  );
}
