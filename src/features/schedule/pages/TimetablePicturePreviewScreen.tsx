import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, FileImage, Info, LoaderCircle, Pencil } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import ImageCropper from '@/components/ui/ImageCropper';
import { useDayflowStore } from '@/store/useDayflowStore';
import { replaceTimetablePicture, saveTimetablePicture, type SelectedTimetablePicture } from '../services/timetableImageStorage';

function formatBytes(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function TimetablePicturePreviewScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { media?: SelectedTimetablePicture; replaceId?: number } | null;
  const media = state?.media;
  const replaceId = state?.replaceId;
  const showToast = useDayflowStore((store) => store.showToast);
  const refreshTimetableImages = useDayflowStore((store) => store.refreshTimetableImages);
  const [name, setName] = useState(media?.displayName ?? 'Timetable picture');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [cropOpen, setCropOpen] = useState(false);
  const savingRef = useRef(false);
  const savedRecordIdRef = useRef<number | null>(null);

  if (!media) {
    return <div className="flex-1 p-6 text-center text-ink-600 dark:text-[#B7B1C9]">No picture selected. <button className="text-[#6D42EF] underline" onClick={() => navigate('/schedule/pictures/add')}>Choose a picture</button></div>;
  }

  const save = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const saved = savedRecordIdRef.current
        ? null
        : replaceId
          ? await replaceTimetablePicture(replaceId, media, name)
          : await saveTimetablePicture(media, name);
      if (saved) savedRecordIdRef.current = saved.id;
      const refreshed = await refreshTimetableImages();
      if (savedRecordIdRef.current && !refreshed.some((item) => item.id === savedRecordIdRef.current)) {
        throw new Error('The picture was saved, but its record could not be loaded into the saved pictures list. Retry to refresh it.');
      }
      showToast(replaceId ? 'Timetable picture replaced' : 'Timetable picture saved');
      navigate(replaceId ? `/schedule/pictures/${replaceId}` : '/schedule/pictures', { replace: true });
    } catch (cause) {
      const message = savedRecordIdRef.current
        ? 'The picture was saved, but its list could not refresh. Tap Save Picture to retry the refresh.'
        : cause instanceof Error ? cause.message : 'Unable to save this picture. Please try again.';
      setError(message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const format = media.metadata?.format?.toUpperCase().replace('JPEG', 'JPG') ?? 'Image';
  const reportedDimensions = media.metadata?.resolution?.match(/^(\d+)x(\d+)$/i);
  const dimensions = reportedDimensions
    ? Capacitor.getPlatform() === 'android'
      ? `${reportedDimensions[2]} × ${reportedDimensions[1]}`
      : `${reportedDimensions[1]} × ${reportedDimensions[2]}`
    : 'Original dimensions';
  const size = media.metadata?.size ? formatBytes(media.metadata.size) : 'Size checked on save';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#F8F7FC] dark:bg-[#11101A] px-5 pt-[env(safe-area-inset-top)] pb-[calc(108px+env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-3 py-3">
        <button onClick={() => navigate(replaceId ? `/schedule/pictures/${replaceId}` : '/schedule/pictures/add')} className="rounded-xl p-2 text-ink-800 dark:text-[#F4F1FE]" aria-label="Back"><ChevronLeft /></button>
        <h1 className="text-[18px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">Picture Preview</h1>
      </header>
      <div className="mt-3 flex min-h-[220px] max-h-[42dvh] items-center justify-center overflow-hidden rounded-[22px] bg-[#E6E1EE] dark:bg-[#292538]">
        {media.webPath ? <img src={media.webPath} alt="Selected timetable" className="max-h-[42dvh] w-full object-contain" /> : <FileImage className="h-16 w-16 text-[#8B849E]" />}
      </div>
      <button type="button" onClick={() => setCropOpen(true)} className="mt-3 w-full rounded-xl border border-[#D5C9FA] bg-white py-3 text-[12px] font-bold text-[#6D42EF] dark:bg-[#1D1A29]">Crop / Adjust Picture</button>
      {cropOpen && media.webPath && <ImageCropper imageUrl={media.webPath} aspectRatio={4 / 3} title="Crop timetable picture" onCancel={() => setCropOpen(false)} onComplete={(cropped) => { const updated = { ...media, uri: undefined, webPath: cropped, croppedDataUrl: cropped, metadata: { ...media.metadata, format: 'jpeg', resolution: '1024x768', size: undefined } }; navigate(location.pathname, { replace: true, state: { media: updated, replaceId } }); setCropOpen(false); }} />}
      <section className="mt-4 rounded-[22px] bg-white p-5 shadow-sm dark:bg-[#1D1A29]">
        <h2 className="text-[15px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">Picture details</h2>
        <label className="mt-4 block text-[11px] font-semibold text-ink-500 dark:text-[#B7B1C9]">Picture name</label>
        <div className="mt-1 flex items-center gap-2 rounded-xl border border-[#B7A2F6] bg-[#FBFAFF] px-3 dark:bg-[#211E2D]">
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} className="min-w-0 flex-1 bg-transparent py-3 text-[13px] font-semibold text-ink-900 outline-none dark:text-[#F4F1FE]" aria-label="Picture name" />
          <Pencil className="h-4 w-4 text-[#6D42EF]" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {[["Source", media.displayName?.startsWith('Camera') ? 'Camera' : 'Gallery'], ['Format', format], ['Size', size], ['Resolution', dimensions]].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-[#F8F7FC] p-3 dark:bg-[#292538]"><p className="text-[10px] font-semibold text-ink-400">{label}</p><p className="mt-1 text-[12px] font-bold text-ink-800 dark:text-[#F4F1FE]">{value}</p></div>
          ))}
        </div>
      </section>
      <div className="mt-3 flex gap-3 rounded-2xl border border-[#DDD2FA] bg-[#F4F1FE] p-4 text-[12px] leading-5 text-ink-700 dark:border-[#39334D] dark:bg-[#211E2D] dark:text-[#CDC7DC]">
        <Info className="h-5 w-5 shrink-0 text-[#6D42EF]" />
        <p>This picture is saved as a reference only. No class entries will be created or changed.</p>
      </div>
      {error && <div role="alert" className="mt-3 rounded-xl bg-[#FFF1F3] p-3 text-[12px] text-[#B4233C] dark:bg-[#351D27] dark:text-[#FFC2CE]">{error}</div>}
      <div className="fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] mx-auto w-full max-w-[480px] bg-white/95 p-4 shadow-[0_-8px_24px_rgba(40,30,70,0.08)] backdrop-blur dark:bg-[#1D1A29]/95">
        <button disabled={saving || !name.trim()} onClick={() => void save()} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#6D42EF] py-3.5 text-[13px] font-bold text-white shadow-card disabled:opacity-60">
          {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{saving ? 'Saving picture…' : replaceId ? 'Save Replacement' : 'Save Picture'}
        </button>
        <button disabled={saving} onClick={() => navigate(replaceId ? `/schedule/pictures/${replaceId}` : '/schedule/pictures')} className="mt-2 w-full py-2 text-[13px] font-bold text-[#6D42EF] disabled:opacity-60">Cancel</button>
      </div>
      {!Capacitor.isNativePlatform() && <span className="sr-only">Preview is available in the Android app.</span>}
    </div>
  );
}
