import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, FileImage, LoaderCircle, ScanLine } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import type { TimetableImage } from "@/database/models";
import { getTimetableImages } from "@/database/repositories/timetableImageRepository";
import { getPrivateImageUri } from "../services/timetableImageStorage";

function PictureOption({ image, onSelect }: { image: TimetableImage; onSelect: () => void }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let active = true;
    void getPrivateImageUri(image.relative_path).then((uri) => {
      if (active) setSrc(Capacitor.convertFileSrc(uri));
    }).catch(() => { if (active) setSrc(""); });
    return () => { active = false; };
  }, [image.relative_path]);
  return (
    <button onClick={onSelect} className="flex w-full items-center gap-3 rounded-[20px] bg-white p-3 text-left shadow-sm dark:bg-[#1D1A29]">
      <span className="flex h-[66px] w-[66px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#F4F1FE] dark:bg-[#292538]">
        {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <FileImage className="h-7 w-7 text-[#6D42EF]" />}
      </span>
      <span className="min-w-0 flex-1"><strong className="block truncate text-[13px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">{image.display_name}</strong><small className="mt-1 block text-[11px] text-ink-500 dark:text-[#B7B1C9]">Saved picture · {image.image_width} × {image.image_height}</small></span>
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6D42EF] text-white"><ScanLine className="h-5 w-5" /></span>
    </button>
  );
}

export default function SelectTimetableScanPictureScreen() {
  const navigate = useNavigate();
  const [pictures, setPictures] = useState<TimetableImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void getTimetableImages().then((rows) => { if (active) setPictures(rows); })
      .catch(() => { if (active) setError("Saved timetable pictures could not be loaded. Retry in a moment."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#F8F7FC] px-5 pt-[env(safe-area-inset-top)] pb-[calc(112px+env(safe-area-inset-bottom))] dark:bg-[#11101A]">
      <header className="flex items-center gap-3 py-3"><button onClick={() => navigate("/schedule/pictures")} aria-label="Back to timetable pictures" className="rounded-xl p-2 text-ink-800 dark:text-[#F4F1FE]"><ChevronLeft /></button><h1 className="text-[18px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">Scan Timetable</h1></header>
      <p className="mb-4 text-[12px] leading-5 text-ink-500 dark:text-[#B7B1C9]">Choose a picture already saved in Dayflow. Your original stays in Saved Timetable Pictures.</p>
      {!Capacitor.isNativePlatform() && <div className="mb-4 rounded-2xl bg-[#FEF3C7] p-3 text-[12px] text-[#92400E] dark:bg-[#3B2D18] dark:text-[#FCD98D]">Offline OCR is available in the Android app.</div>}
      {error && <div role="alert" className="mb-4 rounded-2xl bg-[#FFF1F3] p-4 text-[12px] text-[#B4233C] dark:bg-[#351D27] dark:text-[#FFC2CE]">{error}<button onClick={() => { setLoading(true); setError(""); void getTimetableImages().then(setPictures).catch(() => setError("Saved timetable pictures could not be loaded." )).finally(() => setLoading(false)); }} className="ml-2 font-bold underline">Retry</button></div>}
      {loading ? <div className="flex justify-center py-14"><LoaderCircle className="animate-spin text-[#6D42EF]" /></div> : pictures.length ? <div className="space-y-3">{pictures.map((image) => <PictureOption key={image.id} image={image} onSelect={() => navigate(`/schedule/scanning/${image.id}`)} />)}</div> : <section className="mt-7 rounded-[22px] bg-white p-6 text-center dark:bg-[#1D1A29]"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4F1FE] text-[#6D42EF] dark:bg-[#292538]"><FileImage /></div><h2 className="mt-4 text-[15px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">No saved pictures yet</h2><p className="mt-2 text-[12px] leading-5 text-ink-500 dark:text-[#B7B1C9]">Save a timetable picture first, then return here to scan it.</p><button onClick={() => navigate("/schedule/pictures/add")} className="mt-5 rounded-xl bg-[#6D42EF] px-4 py-3 text-[12px] font-bold text-white">Add Timetable Picture</button></section>}
    </div>
  );
}
