import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, Check, ChevronLeft, FileImage, LoaderCircle, ScanLine, X } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { getTimetableImage } from "@/database/repositories/timetableImageRepository";
import { getPrivateImageUri } from "../services/timetableImageStorage";
import { cancelNativeScan } from "../services/timetableOcr";
import { runTimetableScan } from "../services/runTimetableScan";
import type { TimetableImage } from "@/database/models";
import { updateTimetableScanStatus } from "@/database/repositories/timetableScanRepository";

const activeScans = new Map<string, Promise<number>>();

export default function TimetableScanningScreen() {
  const { imageId } = useParams();
  const navigate = useNavigate();
  const [image, setImage] = useState<TimetableImage | null>(null);
  const [preview, setPreview] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const cancelled = useRef(false);
  const scanIdRef = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    cancelled.current = false;
    scanIdRef.current = null;
    void (async () => {
      try {
        const selected = await getTimetableImage(Number(imageId));
        if (!selected) throw new Error("This saved picture could not be found. Return to the saved pictures list and choose another.");
        if (!alive) return;
        setImage(selected);
        const uri = await getPrivateImageUri(selected.relative_path);
        if (alive) setPreview(Capacitor.convertFileSrc(uri));
        if (!alive || cancelled.current) return;
        const key = `${selected.id}:${attempt}`;
        let scanPromise = activeScans.get(key);
        if (!scanPromise) {
          scanPromise = runTimetableScan(
            selected,
            (scanId) => { scanIdRef.current = scanId; },
            () => cancelled.current,
          );
          activeScans.set(key, scanPromise);
          void scanPromise.finally(() => { if (activeScans.get(key) === scanPromise) activeScans.delete(key); });
        }
        const scanId = await scanPromise;
        if (alive && !cancelled.current) navigate(`/schedule/scans/${scanId}`, { replace: true });
      } catch (cause) {
        if (alive && !cancelled.current) setMessage(cause instanceof Error ? cause.message : "The saved picture could not be scanned.");
      } finally { if (alive) setBusy(false); }
    })();
    return () => { alive = false; };
  }, [attempt, imageId, navigate]);

  const cancel = async () => {
    cancelled.current = true;
    if (scanIdRef.current !== null) {
      await cancelNativeScan(String(scanIdRef.current)).catch(() => undefined);
      await updateTimetableScanStatus(scanIdRef.current, "cancelled", "Scan cancelled by the user.").catch(() => undefined);
    }
    navigate("/schedule/pictures/scan", { replace: true });
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#F8F7FC] px-5 pt-[env(safe-area-inset-top)] pb-[calc(112px+env(safe-area-inset-bottom))] dark:bg-[#11101A]">
      <header className="flex items-center gap-3 py-3"><button disabled={busy} onClick={() => navigate("/schedule/pictures/scan")} aria-label="Back" className="rounded-xl p-2 text-ink-800 disabled:opacity-50 dark:text-[#F4F1FE]"><ChevronLeft /></button><h1 className="flex-1 text-[18px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">Scanning Timetable</h1><button onClick={() => void cancel()} className="text-[12px] font-bold text-[#6D42EF]">Cancel</button></header>
      <div className="mt-2 flex min-h-[200px] max-h-[34dvh] items-center justify-center overflow-hidden rounded-[22px] bg-[#E6E1EE] dark:bg-[#292538]">{preview ? <img src={preview} alt={image?.display_name ?? "Saved timetable"} className="max-h-[34dvh] w-full object-contain" /> : <FileImage className="h-12 w-12 text-[#8B849E]" />}</div>
      <section className="mt-5 rounded-[22px] bg-white p-5 dark:bg-[#1D1A29]">
        <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F4F1FE] text-[#6D42EF] dark:bg-[#292538]">{busy ? <LoaderCircle className="animate-spin" /> : message ? <AlertTriangle /> : <Check />}</span><div><h2 className="text-[15px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">{busy ? "Reading timetable…" : message ? "Scan could not continue" : "Scan ready"}</h2><p className="mt-1 text-[11px] text-ink-500 dark:text-[#B7B1C9]">{busy ? "Text is processed on this device. No picture is uploaded." : message || "Opening extracted results…"}</p></div></div>
        {busy && <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-[#ECE7FD] dark:bg-[#292538]"><div className="h-full w-1/3 animate-pulse rounded-full bg-[#6D42EF]" /></div>}
      </section>
      {message && <div role="alert" className="mt-4 rounded-2xl bg-[#FFF1F3] p-4 text-[12px] leading-5 text-[#B4233C] dark:bg-[#351D27] dark:text-[#FFC2CE]">{message}<button onClick={() => navigate("/schedule/pictures/scan")} className="ml-2 font-bold underline">Choose another picture</button></div>}
      <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#DDD2FA] bg-[#F4F1FE] p-4 text-[11px] leading-5 text-ink-600 dark:border-[#39334D] dark:bg-[#211E2D] dark:text-[#CDC7DC]"><ScanLine className="mt-0.5 h-4 w-4 shrink-0 text-[#6D42EF]" /><p>Recognition can miss details. Extracted information stays separate from your Class Schedule until a later confirmation step.</p></div>
      {message && <button onClick={() => { setBusy(true); setMessage(""); setAttempt((value) => value + 1); }} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#6D42EF] py-3.5 text-[13px] font-bold text-white"><LoaderCircle className="h-4 w-4" /> Retry Scan</button>}
      {busy && <button onClick={() => void cancel()} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-[#B7A2F6] py-3 text-[12px] font-bold text-[#6D42EF] dark:text-[#C7B7FF]"><X className="h-4 w-4" /> Cancel Scan</button>}
    </div>
  );
}
