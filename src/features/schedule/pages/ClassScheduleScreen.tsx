import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronLeft, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useDayflowStore, type ClassScheduleItem } from '@/store/useDayflowStore';
import { classMatchesRotationWeek, getRotationWeekType, type RotationWeek } from '@/utils/rotation';

const DAYS = [
  { label: 'Monday', short: 'Mon', value: 1 },
  { label: 'Tuesday', short: 'Tue', value: 2 },
  { label: 'Wednesday', short: 'Wed', value: 3 },
  { label: 'Thursday', short: 'Thu', value: 4 },
  { label: 'Friday', short: 'Fri', value: 5 },
  { label: 'Saturday', short: 'Sat', value: 6 },
  { label: 'Sunday', short: 'Sun', value: 0 },
];

function formatTime(value: string) {
  const [hours, minutes] = value.split(':').map(Number);
  const period = hours >= 12 ? 'PM' : 'AM';
  const hour = hours % 12 || 12;
  return `${hour}:${String(minutes).padStart(2, '0')} ${period}`;
}

export default function ClassScheduleScreen() {
  const navigate = useNavigate();
  const classes = useDayflowStore((state) => state.classSchedule);
  const addClass = useDayflowStore((state) => state.addClass);
  const updateClass = useDayflowStore((state) => state.updateClass);
  const deleteClass = useDayflowStore((state) => state.deleteClass);
  const rotationAnchorDate = useDayflowStore((state) => state.rotationAnchorDate);
  const setRotationAnchorDate = useDayflowStore((state) => state.setRotationAnchorDate);
  const [today] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(today.getDay());
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassScheduleItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [previewWeek, setPreviewWeek] = useState<RotationWeek | null>(null);
  const currentWeek = getRotationWeekType(today, rotationAnchorDate);
  const activeWeek = previewWeek ?? currentWeek;

  const selectedDayInfo = DAYS.find((day) => day.value === selectedDay) ?? DAYS[0];
  const selectedClasses = classes
    .filter((item) => item.dayOfWeek === selectedDay && classMatchesRotationWeek(item.weekType ?? 'every', activeWeek))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const openNewClass = () => {
    setEditingClass(null);
    setIsFormOpen(true);
  };

  const openEditClass = (item: ClassScheduleItem) => {
    setEditingClass(item);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    if (isSaving) return;
    setIsFormOpen(false);
    setEditingClass(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const title = String(formData.get('title') ?? '');
    const dayOfWeek = Number(formData.get('dayOfWeek'));
    const startTime = String(formData.get('startTime') ?? '');
    const endTime = String(formData.get('endTime') ?? '');
    const room = String(formData.get('room') ?? '');
    const weekType = String(formData.get('weekType') ?? 'every') as 'every' | 'A' | 'B';

    setIsSaving(true);
    const saved = editingClass
      ? await updateClass(editingClass.id, { title, dayOfWeek, startTime, endTime, room, weekType })
      : await addClass(title, dayOfWeek, startTime, endTime, room, weekType);
    setIsSaving(false);
    if (saved) {
      setSelectedDay(dayOfWeek);
      setIsFormOpen(false);
      setEditingClass(null);
    }
  };

  const handleDelete = async (item: ClassScheduleItem) => {
    if (window.confirm(`Remove ${item.title} from your weekly timetable?`)) {
      await deleteClass(item.id);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar relative flex flex-col bg-[#F8F7FC] px-5 pt-[env(safe-area-inset-top)] pb-[calc(112px+env(safe-area-inset-bottom))]">
      <header className="grid grid-cols-[44px_1fr_44px] items-center mb-2">
        <button
          onClick={() => navigate('/schedule')}
          className="w-10 h-10 -ml-1 rounded-xl text-ink-900 hover:bg-brand-100/60 transition-colors flex items-center justify-center"
          aria-label="Back to schedule"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className="text-[17px] font-extrabold text-ink-900 text-center">Class Timetable</h1>
        <span aria-hidden="true" />
      </header>

      <div className="mb-5 flex items-center gap-2 text-[11px] font-semibold text-ink-500">
        <CalendarDays className="h-4 w-4 text-brand-600" />
        <span>Alternating Week A / Week B timetable</span>
        <span className="ml-auto rounded-full bg-brand-50 px-2.5 py-1 text-brand-700">
          {classes.length} {classes.length === 1 ? 'class' : 'classes'}
        </span>
      </div>
      <section className="mb-4 rounded-[20px] border border-[#ECE8FA] bg-white p-3.5 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-500">Current rotation</p>
            <p className="mt-0.5 text-[15px] font-extrabold text-ink-900">Week {currentWeek}</p>
            {previewWeek && <p className="text-[10px] font-semibold text-brand-600">Previewing Week {previewWeek}</p>}
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-[#F4F1FE] p-1">
            <button type="button" onClick={() => setPreviewWeek(null)} aria-pressed={!previewWeek} className={`rounded-lg px-2.5 py-2 text-[10px] font-bold ${!previewWeek ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-500'}`}>Current</button>
            <button type="button" onClick={() => setPreviewWeek('A')} aria-pressed={activeWeek === 'A' && previewWeek !== null} className={`rounded-lg px-2.5 py-2 text-[10px] font-bold ${activeWeek === 'A' && previewWeek !== null ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-500'}`}>A</button>
            <button type="button" onClick={() => setPreviewWeek('B')} aria-pressed={activeWeek === 'B' && previewWeek !== null} className={`rounded-lg px-2.5 py-2 text-[10px] font-bold ${activeWeek === 'B' && previewWeek !== null ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-500'}`}>B</button>
          </div>
        </div>
        <label className="mt-3 block">
          <span className="mb-1 block text-[10px] font-bold text-ink-600">Week A anchor date (the containing Monday–Sunday week is Week A)</span>
          <input type="date" value={rotationAnchorDate} onChange={(event) => { const value = event.currentTarget.value; void setRotationAnchorDate(value).then((saved) => { if (saved) setPreviewWeek(null); }); }} className="w-full rounded-xl border border-[#EAE4FC] bg-[#F8F7FC] px-3 py-2.5 text-[12px] font-semibold text-ink-900 outline-none focus:ring-2 focus:ring-brand-500" />
        </label>
      </section>

      <div className="grid grid-cols-7 gap-1.5 rounded-[20px] border border-[#ECE8FA] bg-white p-2 shadow-card">
        {DAYS.map((day) => {
          const active = day.value === selectedDay;
          const dayCount = classes.filter((item) => item.dayOfWeek === day.value && classMatchesRotationWeek(item.weekType ?? 'every', activeWeek)).length;
          return (
            <button
              key={day.value}
              onClick={() => setSelectedDay(day.value)}
              className={`min-h-[58px] rounded-[14px] px-1 py-2 text-center transition-colors ${
                active ? 'bg-brand-600 text-white shadow-sm' : 'text-ink-700 hover:bg-brand-50'
              }`}
              aria-pressed={active}
            >
              <span className="block text-[10px] font-bold">{day.short}</span>
              <span className={`mt-1 block text-[9px] ${active ? 'text-white/80' : 'text-ink-400'}`}>
                {dayCount || '—'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex items-end justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-600">Week {activeWeek} plan</p>
          <h2 className="mt-1 text-[19px] font-extrabold text-ink-900">{selectedDayInfo.label}</h2>
        </div>
        <div className="flex items-center gap-2">
          {selectedClasses.length > 0 && (
            <span className="pb-1 text-[11px] font-semibold text-ink-500">
              {selectedClasses.length} {selectedClasses.length === 1 ? 'class' : 'classes'}
            </span>
          )}
          <button
            type="button"
            onClick={openNewClass}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2 text-[11px] font-bold text-white shadow-sm hover:bg-brand-700"
            aria-label={`Add class to ${selectedDayInfo.label}`}
          >
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>
      </div>

      <div className="mt-3 space-y-2.5">
        {selectedClasses.length === 0 ? (
          <div className="rounded-[22px] border border-dashed border-[#D8CFF2] bg-white/80 px-5 py-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-[17px] bg-brand-50 text-brand-600">
              <CalendarDays className="h-5 w-5" />
            </span>
            <h3 className="mt-3 text-[14px] font-extrabold text-ink-900">No Week {activeWeek} classes on {selectedDayInfo.label}</h3>
            <p className="mx-auto mt-1 max-w-[230px] text-[11px] leading-relaxed text-ink-500">
              Add an every-week, Week A, or Week B class for this day.
            </p>
            <button
              onClick={openNewClass}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-[12px] font-bold text-white hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" /> Add class
            </button>
          </div>
        ) : selectedClasses.map((item, index) => (
          <article key={item.id} className="overflow-hidden rounded-[20px] border border-[#ECE8FA] bg-white shadow-card">
            <div className="flex items-stretch">
              <div className="w-[5px] shrink-0 bg-brand-500" style={{ opacity: 1 - (index % 3) * 0.15 }} />
              <div className="flex min-w-0 flex-1 items-center gap-3 px-3.5 py-3.5">
                <div className="w-[70px] shrink-0 border-r border-[#F0EDF8] pr-3 text-center">
                  <span className="block text-[12px] font-extrabold tabular-nums text-brand-700">{formatTime(item.startTime)}</span>
                  <span className="mt-1 block text-[10px] font-medium tabular-nums text-ink-400">{formatTime(item.endTime)}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[13px] font-extrabold text-ink-900">{item.title}</h3>
                  <span className="mt-1 inline-flex rounded-full bg-brand-50 px-2 py-0.5 text-[9px] font-bold text-brand-700">{item.weekType === 'every' ? 'Every week' : `Week ${item.weekType}`}</span>
                  {item.room && (
                    <p className="mt-1 flex items-center gap-1.5 truncate text-[10px] font-medium text-ink-500">
                      <MapPin className="h-3 w-3 shrink-0" /> {item.room}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button
                    onClick={() => openEditClass(item)}
                    className="rounded-lg p-2 text-brand-600 hover:bg-brand-50"
                    aria-label={`Edit ${item.title}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(item)}
                    className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      {isFormOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#141122]/65 px-3 py-5 backdrop-blur-[3px]">
          <div className="w-full max-w-[390px] rounded-[26px] bg-white p-5 shadow-[0_24px_70px_-20px_rgba(25,22,39,0.42)]">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-600">Weekly class</p>
                <h2 className="mt-1 text-[17px] font-extrabold text-ink-900">
                  {editingClass ? 'Edit class' : 'Add class'}
                </h2>
              </div>
              <button
                onClick={closeForm}
                className="rounded-full bg-brand-50 p-2 text-ink-500 hover:bg-brand-100"
                aria-label="Close class form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form key={editingClass?.id ?? 'new-class'} onSubmit={handleSubmit} className="space-y-3.5">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold text-ink-700">Class name</span>
                <input
                  name="title"
                  required
                  maxLength={80}
                  defaultValue={editingClass?.title ?? ''}
                  placeholder="e.g. Biology 101"
                  className="w-full rounded-xl border border-[#EAE4FC] bg-[#F8F7FC] px-3 py-3 text-[13px] text-ink-900 outline-none focus:ring-2 focus:ring-brand-500"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold text-ink-700">Day</span>
                <select
                  name="dayOfWeek"
                  defaultValue={editingClass?.dayOfWeek ?? selectedDay}
                  className="w-full rounded-xl border border-[#EAE4FC] bg-[#F8F7FC] px-3 py-3 text-[13px] text-ink-900 outline-none focus:ring-2 focus:ring-brand-500"
                >
                  {DAYS.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold text-ink-700">Week pattern</span>
                <select name="weekType" defaultValue={editingClass?.weekType ?? 'every'} className="w-full rounded-xl border border-[#EAE4FC] bg-[#F8F7FC] px-3 py-3 text-[13px] text-ink-900 outline-none focus:ring-2 focus:ring-brand-500">
                  <option value="every">Every week</option>
                  <option value="A">Week A only</option>
                  <option value="B">Week B only</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-bold text-ink-700">Starts</span>
                  <input
                    name="startTime"
                    type="time"
                    required
                    defaultValue={editingClass?.startTime ?? ''}
                    className="w-full rounded-xl border border-[#EAE4FC] bg-[#F8F7FC] px-3 py-3 text-[13px] text-ink-900 outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-bold text-ink-700">Ends</span>
                  <input
                    name="endTime"
                    type="time"
                    required
                    defaultValue={editingClass?.endTime ?? ''}
                    className="w-full rounded-xl border border-[#EAE4FC] bg-[#F8F7FC] px-3 py-3 text-[13px] text-ink-900 outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>
              </div>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold text-ink-700">Room <span className="font-normal text-ink-400">(optional)</span></span>
                <input
                  name="room"
                  maxLength={50}
                  defaultValue={editingClass?.room ?? ''}
                  placeholder="e.g. Room 204"
                  className="w-full rounded-xl border border-[#EAE4FC] bg-[#F8F7FC] px-3 py-3 text-[13px] text-ink-900 outline-none focus:ring-2 focus:ring-brand-500"
                />
              </label>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={isSaving}
                  className="flex-1 rounded-xl bg-brand-50 py-3 text-[12px] font-bold text-ink-700 hover:bg-brand-100 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 rounded-xl bg-brand-600 py-3 text-[12px] font-bold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {isSaving ? 'Saving…' : editingClass ? 'Save changes' : 'Add class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
