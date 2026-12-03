import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, Check, ChevronLeft, FileImage, LoaderCircle, Pencil, RotateCw, ScanLine } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import type { TimetableImage, TimetableScan, TimetableScanEntry } from "@/database/models";
import { getTimetableImage } from "@/database/repositories/timetableImageRepository";
import { getTimetableScan, getTimetableScanEntries, updateTimetableScanEntry } from "@/database/repositories/timetableScanRepository";
import { getPrivateImageUri } from "../services/timetableImageStorage";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function timeMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function timeLabel(value: string | null) {
  if (!value) return "Not identified";
  const [hourText, minute] = value.split(":");
  const hour = Number(hourText);
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? "AM" : "PM"}`;
}

function CandidateCard({ entry, onSaved }: { entry: TimetableScanEntry; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [title, setTitle] = useState(entry.subject_title ?? "");
  const [day, setDay] = useState(entry.day_of_week === null ? "" : String(entry.day_of_week));
  const [start, setStart] = useState(entry.start_time ?? "");
  const [end, setEnd] = useState(entry.end_time ?? "");
  const [location, setLocation] = useState(entry.location ?? "");
  const [markReviewed, setMarkReviewed] = useState(!entry.needs_review);
  const validCore = Boolean(title.trim() && day !== "" && start && end && timeMinutes(end) > timeMinutes(start));

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setMessage("");
    if (start && end && timeMinutes(end) <= timeMinutes(start)) { setMessage("End time must be later than start time."); return; }
    if (markReviewed && !validCore) { setMessage("Add a subject, weekday, start time, and later end time before marking reviewed."); return; }
    setSaving(true);
    try {
      await updateTimetableScanEntry(entry.id, {
        subject_title: title.trim() || null,
        day_of_week: day === "" ? null : Number(day),
        start_time: start || null,
        end_time: end || null,
        location: location.trim() || null,
        needs_review: !markReviewed || !validCore,
      });
      setEditing(false);
      onSaved();
    } catch { setMessage("This extracted entry could not be saved. Try again."); }
    finally { setSaving(false); }
  };

  return (
    <article className={`rounded-[20px] border bg-white p-4 dark:bg-[#1D1A29] ${entry.needs_review ? "border-[#F2D28E] dark:border-[#6B5425]" : "border-[#ECE8FA] dark:border-[#39334D]"}`}>
      {!editing ? <>
        <div className="flex items-start gap-3"><span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${entry.needs_review ? "bg-[#FEF3C7] text-[#B7791F] dark:bg-[#3B2D18] dark:text-[#FCD98D]" : "bg-[#EAE4FC] text-[#6D42EF] dark:bg-[#292538] dark:text-[#C7B7FF]"}`}>{entry.needs_review ? <AlertTriangle className="h-4 w-4" /> : <Check className="h-4 w-4" />}</span><div className="min-w-0 flex-1"><strong className="block text-[13px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">{entry.subject_title || "Subject needs review"}</strong><p className="mt-1 text-[11px] text-ink-500 dark:text-[#B7B1C9]">{entry.day_of_week === null ? "Day not identified" : DAYS[entry.day_of_week]} · {timeLabel(entry.start_time)}–{timeLabel(entry.end_time)}</p>{entry.location && <p className="mt-1 text-[11px] text-ink-500 dark:text-[#B7B1C9]">{entry.location}</p>}<p className="mt-2 text-[10px] text-ink-400">{entry.confidence === null ? "Confidence unavailable" : `Recognition confidence ${Math.round(entry.confidence * 100)}%`} {entry.user_edited ? "· Edited" : ""}</p></div><button onClick={() => { setEditing(true); setMessage(""); }} aria-label="Edit extracted entry" className="rounded-lg p-2 text-[#6D42EF] dark:text-[#C7B7FF]"><Pencil className="h-4 w-4" /></button></div>
        {entry.needs_review && <p className="mt-3 rounded-xl bg-[#FFF6DE] px-3 py-2 text-[10px] font-semibold text-[#8A5A08] dark:bg-[#3B2D18] dark:text-[#FCD98D]">Needs review · Check the recognized text before any future import.</p>}
        <p className="mt-3 border-t border-[#F0EDF7] pt-3 text-[10px] leading-4 text-ink-500 dark:border-[#39334D] dark:text-[#B7B1C9]">Recognized: “{entry.original_text}”</p>
      </> : <form onSubmit={(event) => void save(event)}>
        <h3 className="text-[13px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">Edit extracted entry</h3>
        <label className="mt-3 block text-[10px] font-semibold text-ink-500 dark:text-[#B7B1C9]">Subject<input value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 w-full rounded-xl border border-[#DDD2FA] bg-[#FBFAFF] px-3 py-2.5 text-[12px] text-ink-900 outline-none focus:border-[#6D42EF] dark:border-[#39334D] dark:bg-[#211E2D] dark:text-[#F4F1FE]" /></label>
        <label className="mt-3 block text-[10px] font-semibold text-ink-500 dark:text-[#B7B1C9]">Weekday<select value={day} onChange={(event) => setDay(event.target.value)} className="mt-1 w-full rounded-xl border border-[#DDD2FA] bg-[#FBFAFF] px-3 py-2.5 text-[12px] text-ink-900 dark:border-[#39334D] dark:bg-[#211E2D] dark:text-[#F4F1FE]"><option value="">Not identified</option>{DAYS.map((name, value) => <option key={name} value={value}>{name}</option>)}</select></label>
        <div className="mt-3 grid grid-cols-2 gap-3"><label className="text-[10px] font-semibold text-ink-500 dark:text-[#B7B1C9]">Start time<input type="time" value={start} onChange={(event) => setStart(event.target.value)} className="mt-1 w-full rounded-xl border border-[#DDD2FA] bg-[#FBFAFF] px-2 py-2.5 text-[12px] text-ink-900 dark:border-[#39334D] dark:bg-[#211E2D] dark:text-[#F4F1FE]" /></label><label className="text-[10px] font-semibold text-ink-500 dark:text-[#B7B1C9]">End time<input type="time" value={end} onChange={(event) => setEnd(event.target.value)} className="mt-1 w-full rounded-xl border border-[#DDD2FA] bg-[#FBFAFF] px-2 py-2.5 text-[12px] text-ink-900 dark:border-[#39334D] dark:bg-[#211E2D] dark:text-[#F4F1FE]" /></label></div>
        <label className="mt-3 block text-[10px] font-semibold text-ink-500 dark:text-[#B7B1C9]">Room / location<input value={location} onChange={(event) => setLocation(event.target.value)} className="mt-1 w-full rounded-xl border border-[#DDD2FA] bg-[#FBFAFF] px-3 py-2.5 text-[12px] text-ink-900 dark:border-[#39334D] dark:bg-[#211E2D] dark:text-[#F4F1FE]" /></label>
        <label className="mt-3 flex items-center gap-2 text-[11px] text-ink-700 dark:text-[#CDC7DC]"><input type="checkbox" checked={markReviewed} onChange={(event) => setMarkReviewed(event.target.checked)} className="accent-[#6D42EF]" /> I reviewed this candidate</label>
        {message && <p role="alert" className="mt-2 text-[11px] text-[#B4233C] dark:text-[#FFC2CE]">{message}</p>}
        <div className="mt-4 grid grid-cols-2 gap-2"><button type="button" onClick={() => setEditing(false)} disabled={saving} className="rounded-xl border border-[#B7A2F6] py-2.5 text-[11px] font-bold text-[#6D42EF] dark:text-[#C7B7FF]">Cancel</button><button disabled={saving} className="flex items-center justify-center gap-2 rounded-xl bg-[#6D42EF] py-2.5 text-[11px] font-bold text-white disabled:opacity-60">{saving && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}Save Candidate</button></div>
      </form>}
    </article>
  );
}

export default function TimetableScanReviewScreen() {
  const { scanId } = useParams();
  const navigate = useNavigate();
  const [scan, setScan] = useState<TimetableScan | null>(null);
  const [entries, setEntries] = useState<TimetableScanEntry[]>([]);
  const [image, setImage] = useState<TimetableImage | null>(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    const record = await getTimetableScan(Number(scanId));
    if (!record) throw new Error("Scan result not found.");
    setScan(record);
    setEntries(await getTimetableScanEntries(record.id));
    if (record.source_image_id) {
      const source = await getTimetableImage(record.source_image_id);
      if (source) {
        setImage(source);
        const uri = await getPrivateImageUri(source.relative_path);
        setPreview(Capacitor.convertFileSrc(uri));
      }
    }
  }, [scanId]);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(refresh).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Scan result could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh]);

  const retry = () => { if (image) navigate(`/schedule/scanning/${image.id}?retry=${Date.now()}`); };
  const groups = entries.reduce<Record<string, TimetableScanEntry[]>>((result, entry) => {
    const key = entry.day_of_week === null ? "Needs weekday review" : DAYS[entry.day_of_week];
    (result[key] ??= []).push(entry);
    return result;
  }, {});

  if (loading) return <div className="flex flex-1 items-center justify-center bg-[#F8F7FC] dark:bg-[#11101A]"><LoaderCircle className="animate-spin text-[#6D42EF]" /></div>;
  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#F8F7FC] px-5 pt-[env(safe-area-inset-top)] pb-[calc(120px+env(safe-area-inset-bottom))] dark:bg-[#11101A]">
      <header className="flex items-center gap-3 py-3"><button onClick={() => navigate("/schedule/pictures/scan")} aria-label="Back to saved pictures" className="rounded-xl p-2 text-ink-800 dark:text-[#F4F1FE]"><ChevronLeft /></button><div className="min-w-0 flex-1"><h1 className="truncate text-[17px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">Review Timetable</h1><p className="text-[10px] text-ink-500 dark:text-[#B7B1C9]">{entries.length} extracted {entries.length === 1 ? "candidate" : "candidates"} · Nothing added to Class Schedule</p></div></header>
      {error && <div role="alert" className="rounded-2xl bg-[#FFF1F3] p-4 text-[12px] text-[#B4233C] dark:bg-[#351D27] dark:text-[#FFC2CE]">{error}</div>}
      {image && <div className="mb-4 flex items-center gap-3 rounded-2xl bg-white p-3 dark:bg-[#1D1A29]"><span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-[#F4F1FE] dark:bg-[#292538]">{preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <FileImage className="h-6 w-6 text-[#6D42EF]" />}</span><div className="min-w-0"><strong className="block truncate text-[11px] text-ink-900 dark:text-[#F4F1FE]">{image.display_name}</strong><small className="text-[10px] text-ink-500 dark:text-[#B7B1C9]">Original picture remains saved</small></div></div>}
      {scan?.status === "failed" && <section className="mb-4 rounded-[20px] border border-[#F2D28E] bg-[#FFF8E8] p-4 dark:border-[#6B5425] dark:bg-[#302615]"><div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B7791F]" /><div><h2 className="text-[13px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">{scan.error_message?.includes("blurry") ? "Image may be too blurry" : scan.error_message?.includes("No readable text") ? "No readable text" : scan.error_message?.includes("unsupported") ? "Unsupported image" : scan.error_message?.includes("no timetable") ? "No timetable detected" : "Scanning failed"}</h2><p className="mt-1 text-[11px] leading-5 text-ink-600 dark:text-[#CDC7DC]">{scan.error_message}</p></div></div><div className="mt-4 grid grid-cols-2 gap-2"><button onClick={retry} disabled={!image} className="flex items-center justify-center gap-2 rounded-xl bg-[#6D42EF] py-3 text-[11px] font-bold text-white disabled:opacity-50"><RotateCw className="h-4 w-4" />Retry Scan</button><button onClick={() => navigate("/schedule/pictures/scan")} className="rounded-xl border border-[#B7A2F6] py-3 text-[11px] font-bold text-[#6D42EF] dark:text-[#C7B7FF]">Choose Another Picture</button></div></section>}
      {scan?.status === "completed" && <div className="mb-4 flex items-start gap-3 rounded-2xl border border-[#DDD2FA] bg-[#F4F1FE] p-3 text-[11px] leading-5 text-ink-600 dark:border-[#39334D] dark:bg-[#211E2D] dark:text-[#CDC7DC]"><ScanLine className="mt-0.5 h-4 w-4 shrink-0 text-[#6D42EF]" /><p>OCR suggestions may be incomplete. Correct any field and review uncertain candidates. These remain proposals; they are not class schedule records.</p></div>}
      {scan?.status === "completed" && entries.length === 0 && <div className="rounded-[20px] bg-white p-5 text-center dark:bg-[#1D1A29]"><h2 className="text-[14px] font-extrabold text-ink-900 dark:text-[#F4F1FE]">No schedule candidates found</h2><p className="mt-2 text-[11px] text-ink-500 dark:text-[#B7B1C9]">Recognized text is retained below so you can inspect what the scanner read.</p><button onClick={retry} className="mt-4 rounded-xl bg-[#6D42EF] px-4 py-3 text-[11px] font-bold text-white">Retry Scan</button></div>}
      {Object.entries(groups).map(([day, group]) => <section key={day} className="mb-5"><h2 className="mb-2 border-b border-[#EAE4FC] pb-2 text-[11px] font-extrabold uppercase tracking-wide text-[#6D42EF] dark:border-[#39334D] dark:text-[#C7B7FF]">{day} · {group.length}</h2><div className="space-y-2.5">{group.map((entry) => <CandidateCard key={entry.id} entry={entry} onSaved={() => void refresh()} />)}</div></section>)}
      {scan?.recognized_text && <details className="mt-4 rounded-[20px] bg-white p-4 dark:bg-[#1D1A29]"><summary className="cursor-pointer text-[12px] font-bold text-ink-800 dark:text-[#F4F1FE]">View all recognized text</summary><pre className="mt-3 whitespace-pre-wrap break-words text-[10px] leading-5 text-ink-500 dark:text-[#B7B1C9]">{scan.recognized_text}</pre></details>}
      {scan?.status === "completed" && <div className="mt-4 rounded-2xl border border-[#DDD2FA] bg-[#F4F1FE] p-3 text-[10px] leading-5 text-ink-600 dark:border-[#39334D] dark:bg-[#211E2D] dark:text-[#CDC7DC]">Candidates are stored separately. No entries have been imported into Class Schedule.</div>}
    </div>
  );
}
