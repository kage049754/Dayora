import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, LoaderCircle, Replace, Trash2 } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { getTimetableImage } from '@/database/repositories/timetableImageRepository';
import type { TimetableImage } from '@/database/models';
import { deleteTimetablePicture, getPrivateImageUri } from '../services/timetableImageStorage';
import { useDayflowStore } from '@/store/useDayflowStore';

function formatBytes(bytes: number) { return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`; }

export default function FullTimetablePictureScreen() {
  const { id } = useParams();
  const pictureId = Number(id);
  const navigate = useNavigate();
  const showToast = useDayflowStore((store) => store.showToast);
  const [picture, setPicture] = useState<TimetableImage | null>(null);
  const [imageSrc, setImageSrc] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const saved = await getTimetableImage(pictureId);
        if (!saved) throw new Error('Saved picture not found');
        const uri = await getPrivateImageUri(saved.relative_path);
        if (alive) { setPicture(saved); setImageSrc(Capacitor.convertFileSrc(uri)); }
      } catch {
        if (alive) setError('This saved picture could not be opened. It may have been removed.');
      }
    };
    void load();
    return () => { alive = false; };
  }, [pictureId]);

  const remove = async () => {
    if (!picture || !window.confirm(`Delete “${picture.display_name}”? This removes only the picture. Your classes stay in the schedule.`)) return;
    setBusy(true);
    try {
      if (!await deleteTimetablePicture(picture.id)) throw new Error('Picture was not deleted');
      showToast('Picture deleted. Your class schedule was not changed.');
      navigate('/schedule/pictures', { replace: true });
    } catch {
      setError('Unable to delete this picture. Please try again.');
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#F8F7FC] dark:bg-[#11101A] px-5 pt-[env(safe-area-inset-top)] pb-[calc(120px+env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-3 py-3">
        <button onClick={() => navigate('/schedule/pictures')} className="rounded-xl p-2 text-ink-800 dark:text-[#F4F1FE]" aria-label="Back to saved pictures"><ChevronLeft /></button>
        <h1 className="flex-1 truncate text-[17px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">{picture?.display_name ?? 'Picture Preview'}</h1>
      </header>
      {error ? <div role="alert" className="mt-8 rounded-2xl bg-[#FFF1F3] p-4 text-[13px] text-[#B4233C] dark:bg-[#351D27] dark:text-[#FFC2CE]">{error}</div> : !picture ? <div className="flex justify-center py-12"><LoaderCircle className="animate-spin text-[#6D42EF]" /></div> : <>
        <div className="flex min-h-[260px] max-h-[62dvh] items-center justify-center overflow-hidden rounded-[22px] bg-[#E6E1EE] dark:bg-[#292538]">
          {imageSrc ? <img src={imageSrc} alt={picture.display_name} className="max-h-[62dvh] w-full object-contain" onError={() => setError('Dayflow could not display this image format on this device. The saved original remains available.')} /> : <LoaderCircle className="animate-spin text-[#6D42EF]" />}
        </div>
        <section className="mt-4 rounded-[22px] bg-white p-5 dark:bg-[#1D1A29]">
          <h2 className="text-[15px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">Picture details</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-[12px]">
            <div><dt className="text-ink-400">Format</dt><dd className="mt-1 font-bold text-ink-800 dark:text-[#F4F1FE]">{picture.mime_type.split('/')[1]?.toUpperCase()}</dd></div>
            <div><dt className="text-ink-400">File size</dt><dd className="mt-1 font-bold text-ink-800 dark:text-[#F4F1FE]">{formatBytes(picture.file_size)}</dd></div>
            <div><dt className="text-ink-400">Resolution</dt><dd className="mt-1 font-bold text-ink-800 dark:text-[#F4F1FE]">{picture.image_width} × {picture.image_height}</dd></div>
            <div><dt className="text-ink-400">Saved</dt><dd className="mt-1 font-bold text-ink-800 dark:text-[#F4F1FE]">{new Date(`${picture.created_at.replace(' ', 'T')}Z`).toLocaleDateString()}</dd></div>
          </dl>
          <p className="mt-4 rounded-xl bg-[#F4F1FE] p-3 text-[11px] leading-5 text-ink-600 dark:bg-[#292538] dark:text-[#CDC7DC]">Reference image only. It is kept separate from your class schedule.</p>
        </section>
        {error && <div role="alert" className="mt-3 rounded-xl bg-[#FFF1F3] p-3 text-[12px] text-[#B4233C] dark:bg-[#351D27] dark:text-[#FFC2CE]">{error}</div>}
        <div className="fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] mx-auto grid w-full max-w-[480px] grid-cols-2 gap-2 bg-white/95 p-4 backdrop-blur dark:bg-[#1D1A29]/95">
          <button disabled={busy} onClick={() => navigate('/schedule/pictures/add', { state: { replaceId: picture.id } })} className="flex items-center justify-center gap-2 rounded-xl border border-[#B7A2F6] py-3 text-[12px] font-bold text-[#6D42EF] dark:text-[#C7B7FF]"><Replace className="h-4 w-4" /> Replace</button>
          <button disabled={busy} onClick={() => void remove()} className="flex items-center justify-center gap-2 rounded-xl border border-[#F3B8C2] py-3 text-[12px] font-bold text-[#D43D59] disabled:opacity-60 dark:border-[#6D3040] dark:text-[#FF9DAE]">{busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Delete</button>
        </div>
      </>}
    </div>
  );
}
