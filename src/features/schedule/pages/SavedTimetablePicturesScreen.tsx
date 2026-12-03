import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, FileImage, ImagePlus, Images, LoaderCircle, Replace, ScanLine, Trash2 } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import type { TimetableImage } from '@/database/models';
import { deleteTimetablePicture, getPrivateImageUri } from '../services/timetableImageStorage';
import { useDayflowStore } from '@/store/useDayflowStore';
import { getRecentTimetableScans, type RecentTimetableScan } from '@/database/repositories/timetableScanRepository';

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function SavedPictureCard({ image, onOpen, onReplace, onDelete }: {
  image: TimetableImage; onOpen: () => void; onReplace: () => void; onDelete: () => void;
}) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    void getPrivateImageUri(image.relative_path).then((uri) => {
      if (alive) setSrc(Capacitor.convertFileSrc(uri));
    }).catch(() => { if (alive) setSrc(''); });
    return () => { alive = false; };
  }, [image.relative_path]);

  return (
    <article className="rounded-[22px] bg-white p-4 shadow-[0_5px_20px_rgba(36,24,66,0.06)] dark:bg-[#1D1A29]">
      <button onClick={onOpen} className="flex w-full items-center gap-3 text-left">
        <span className="flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#EAE4FC] bg-[#F4F1FE] dark:border-[#39334D] dark:bg-[#292538]">
          {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <FileImage className="h-8 w-8 text-[#6D42EF]" />}
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block truncate text-[14px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">{image.display_name}</strong>
          <span className="mt-1 flex items-center gap-1 text-[11px] text-ink-500 dark:text-[#B7B1C9]"><CalendarDays className="h-3 w-3" /> Saved {new Date(`${image.created_at.replace(' ', 'T')}Z`).toLocaleDateString()}</span>
          <span className="mt-1 block text-[11px] text-ink-500 dark:text-[#B7B1C9]">{image.mime_type.split('/')[1]?.toUpperCase()} · {formatBytes(image.file_size)} · {image.image_width} × {image.image_height}</span>
          <span className="mt-2 inline-flex rounded-full border border-[#DDD2FA] bg-[#F8F5FF] px-2.5 py-1 text-[10px] font-semibold text-[#6D42EF] dark:border-[#4C3B78] dark:bg-[#292538] dark:text-[#C7B7FF]">Reference only</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-[#B7A2F6]" />
      </button>
      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#F0EDF7] pt-3 dark:border-[#39334D]">
        <button onClick={onReplace} className="flex items-center justify-center gap-1.5 rounded-xl border border-[#B7A2F6] py-2.5 text-[11px] font-bold text-[#6D42EF] dark:text-[#C7B7FF]"><Replace className="h-3.5 w-3.5" /> Replace</button>
        <button onClick={onDelete} className="flex items-center justify-center gap-1.5 rounded-xl border border-[#F3B8C2] py-2.5 text-[11px] font-bold text-[#D43D59] dark:border-[#6D3040] dark:text-[#FF9DAE]"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
      </div>
    </article>
  );
}

export default function SavedTimetablePicturesScreen() {
  const navigate = useNavigate();
  const showToast = useDayflowStore((store) => store.showToast);
  const pictures = useDayflowStore((store) => store.timetableImages);
  const refreshTimetableImages = useDayflowStore((store) => store.refreshTimetableImages);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [recentScans, setRecentScans] = useState<RecentTimetableScan[]>([]);


  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [, scans] = await Promise.all([refreshTimetableImages(), getRecentTimetableScans()]);
      setRecentScans(scans);
    }
    catch { setError('Saved pictures could not be loaded. Check your storage and try again.'); }
    finally { setLoading(false); }
  }, [refreshTimetableImages]);

  useEffect(() => {
    let active = true;
    void Promise.all([refreshTimetableImages(), getRecentTimetableScans()])
      .then(([, scans]) => { if (active) { setRecentScans(scans); setError(''); } })
      .catch(() => { if (active) setError('Saved pictures could not be loaded. Check your storage and try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshTimetableImages]);

  const deletePicture = async (picture: TimetableImage) => {
    if (!window.confirm(`Delete “${picture.display_name}”? This removes only the saved picture. Any classes remain in your schedule.`)) return;
    setBusyId(picture.id);
    try {
      if (!await deleteTimetablePicture(picture.id)) throw new Error('Picture record was not deleted');
      await refreshTimetableImages();
      showToast('Picture deleted. Your class schedule was not changed.');
    } catch {
      showToast('Unable to delete this picture. Please try again.');
    } finally { setBusyId(null); }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#F8F7FC] dark:bg-[#11101A] px-5 pt-[env(safe-area-inset-top)] pb-[calc(108px+env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-3 py-3">
        <button onClick={() => navigate('/schedule')} className="rounded-xl p-2 text-ink-800 dark:text-[#F4F1FE]" aria-label="Back to schedule"><ChevronLeft /></button>
        <h1 className="flex-1 text-[18px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">Timetable Pictures</h1>
      </header>
      <p className="mb-4 text-[12px] leading-5 text-ink-500 dark:text-[#B7B1C9]">Your original timetable pictures, kept as private visual references.</p>
      <button onClick={() => navigate('/schedule/pictures/scan')} className="mb-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-[#B7A2F6] bg-white py-3 text-[12px] font-bold text-[#6D42EF] dark:bg-[#1D1A29] dark:text-[#C7B7FF]"><ScanLine className="h-4 w-4" /> Scan a saved timetable picture</button>
      {error && <div role="alert" className="mb-4 rounded-2xl bg-[#FFF1F3] p-4 text-[12px] text-[#B4233C] dark:bg-[#351D27] dark:text-[#FFC2CE]">{error}<button onClick={() => void refresh()} className="ml-2 font-bold underline">Retry</button></div>}
      {loading ? <div className="flex justify-center py-12"><LoaderCircle className="animate-spin text-[#6D42EF]" /></div> : pictures.length === 0 ? (
        <div className="mt-10 rounded-[24px] bg-white px-6 py-9 text-center dark:bg-[#1D1A29]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4F1FE] text-[#6D42EF] dark:bg-[#292538]"><Images /></div>
          <h2 className="mt-4 text-[15px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">No timetable pictures yet</h2>
          <p className="mt-1 text-[12px] text-ink-500 dark:text-[#B7B1C9]">Save a picture to keep a reference on this device.</p>
          <button onClick={() => navigate('/schedule/pictures/add')} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#6D42EF] px-4 py-3 text-[12px] font-bold text-white"><ImagePlus className="h-4 w-4" /> Add Timetable Picture</button>
        </div>
      ) : <div className="space-y-3">{pictures.map((picture) => (
        <div key={picture.id} className="relative">
          <SavedPictureCard image={picture} onOpen={() => navigate(`/schedule/pictures/${picture.id}`)} onReplace={() => navigate('/schedule/pictures/add', { state: { replaceId: picture.id } })} onDelete={() => void deletePicture(picture)} />
          {busyId === picture.id && <div className="absolute inset-0 flex items-center justify-center rounded-[22px] bg-white/75 dark:bg-black/50"><LoaderCircle className="animate-spin text-[#6D42EF]" /></div>}
        </div>
      ))}</div>}
      {recentScans.length > 0 && <section className="mt-6"><h2 className="mb-3 text-[14px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">Recent scans</h2><div className="space-y-2">{recentScans.map((scan) => <button key={scan.id} onClick={() => navigate(`/schedule/scans/${scan.id}`)} className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left dark:bg-[#1D1A29]"><span className={`flex h-9 w-9 items-center justify-center rounded-xl ${scan.status === 'completed' ? 'bg-[#EAE4FC] text-[#6D42EF] dark:bg-[#292538] dark:text-[#C7B7FF]' : 'bg-[#FEF3C7] text-[#B7791F] dark:bg-[#3B2D18] dark:text-[#FCD98D]'}`}>{scan.status === 'completed' ? <ScanLine className="h-4 w-4" /> : <FileImage className="h-4 w-4" />}</span><span className="min-w-0 flex-1"><strong className="block truncate text-[11px] text-ink-900 dark:text-[#F4F1FE]">{scan.display_name ?? 'Saved picture removed'}</strong><small className="text-[10px] text-ink-500 dark:text-[#B7B1C9]">{scan.status === 'completed' ? `${scan.candidate_count} candidates · Review results` : scan.error_message ?? 'Scan needs attention'}</small></span><ChevronRight className="h-4 w-4 text-[#B7A2F6]" /></button>)}</div></section>}
      <div className="mt-5 rounded-2xl border border-[#DDD2FA] bg-[#F4F1FE] p-4 text-[11px] leading-5 text-ink-600 dark:border-[#39334D] dark:bg-[#211E2D] dark:text-[#CDC7DC]">Deleting or replacing a picture never removes class entries already in your schedule.</div>
    </div>
  );
}
