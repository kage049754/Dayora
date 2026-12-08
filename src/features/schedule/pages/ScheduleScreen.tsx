import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Clock, Images, TableProperties } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useDayflowStore } from '@/store/useDayflowStore';
import { occursOnDate } from '@/utils/recurrence';
import { classMatchesRotationWeek, getRotationWeekType } from '@/utils/rotation';
import { formatCalendarTime, getTimeGridPosition, TIME_GRID_HOUR_HEIGHT } from '../utils/weeklyCalendar';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Local date helpers — no UTC/toISOString parsing to avoid off-by-one day shifts.
function formatLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseLocalDateKey(key: string): Date {
  const [y, m, day] = key.split('-').map(Number);
  return new Date(y, m - 1, day);
}

export default function ScheduleScreen() {
  const navigate = useNavigate();
  const {
    scheduleEvents,
    classSchedule,
    rotationAnchorDate,
    deleteEvent,
    deleteTask,
    openModal,
    tasks,
    toggleTask,
    loadFromDatabase,
  } = useDayflowStore();

  useEffect(() => {
    let active = true;
    const refreshSchedule = () => {
      void loadFromDatabase(true).catch((error) => {
        if (active) console.error('Unable to refresh schedule records:', error);
      });
    };
    refreshSchedule();
    window.addEventListener('focus', refreshSchedule);
    return () => {
      active = false;
      window.removeEventListener('focus', refreshSchedule);
    };
  }, [loadFromDatabase]);

  const [today, setToday] = useState(() => new Date());
  const [gridStartHour, setGridStartHour] = useState(() => { const raw = window.localStorage.getItem('dayflow-week-grid-start'); const saved = raw === null ? 7 : Number(raw); return Number.isInteger(saved) && saved >= 0 && saved <= 22 ? saved : 7; });
  const [gridEndHour, setGridEndHour] = useState(() => { const raw = window.localStorage.getItem('dayflow-week-grid-end'); const saved = raw === null ? 19 : Number(raw); return Number.isInteger(saved) && saved >= 1 && saved <= 24 ? saved : 19; });
  const [showFullDay, setShowFullDay] = useState(false);
  const weeklyGridScrollRef = useRef<HTMLDivElement>(null);
  const visibleStartHour = showFullDay ? 0 : gridStartHour;
  const visibleEndHour = showFullDay ? 24 : Math.max(gridStartHour + 1, gridEndHour);
  const gridHeight = (visibleEndHour - visibleStartHour) * TIME_GRID_HOUR_HEIGHT;
  const currentMinuteOfDay = today.getHours() * 60 + today.getMinutes();
  const currentTimeGridTop = ((currentMinuteOfDay - visibleStartHour * 60) / 60) * TIME_GRID_HOUR_HEIGHT;
  useEffect(() => {
    const refreshToday = () => setToday(new Date());
    const timer = window.setInterval(refreshToday, 60_000);
    window.addEventListener('focus', refreshToday);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshToday);
    };
  }, []);
  const todayStr = formatLocalDateKey(today);
  useEffect(() => { window.localStorage.setItem('dayflow-week-grid-start', String(gridStartHour)); }, [gridStartHour]);
  useEffect(() => { window.localStorage.setItem('dayflow-week-grid-end', String(gridEndHour)); }, [gridEndHour]);

  // Initialize selectedDate to today's local date (YYYY-MM-DD)
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [viewMode, setViewMode] = useState<'agenda' | 'week'>('agenda');

  // Compute the 7-day week (Sun–Sat) containing selectedDate (local, no UTC)
  const getWeekStart = (dateStr: string) => {
    const d = parseLocalDateKey(dateStr);
    d.setDate(d.getDate() - d.getDay());
    return d;
  };

  const weekStart = getWeekStart(selectedDate);

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(
      weekStart.getFullYear(),
      weekStart.getMonth(),
      weekStart.getDate() + i
    );
    return {
      day: DAYS[d.getDay()],
      date: d.getDate(),
      full: formatLocalDateKey(d),
    };
  });

  // Build one chronological agenda from classes, events, and due tasks.
  const selectedDateObject = parseLocalDateKey(selectedDate);
  const activeRotationWeek = getRotationWeekType(selectedDateObject, rotationAnchorDate);
  const dayClasses = classSchedule
    .filter((item) => item.dayOfWeek === selectedDateObject.getDay() && classMatchesRotationWeek(item.weekType ?? 'every', activeRotationWeek))
    .map((item) => ({
      id: item.id, title: item.title, time: item.startTime, endTime: item.endTime,
      location: item.room, description: item.weekType === 'every' ? '' : `Week ${item.weekType}`,
      type: 'class' as const,
    }));
  const dayTasks = tasks
    .filter((t) => t.dueDate === selectedDate)
    .map((t) => ({ ...t, type: 'task' as const }));
  const dayEvents = scheduleEvents
    .filter((event) => occursOnDate(event.date, selectedDate, event.recurrenceType ?? 'none', event.recurrenceEndDate))
    .map((event) => ({ ...event, date: selectedDate, type: 'event' as const }));

  const agendaItems = [...dayClasses, ...dayTasks, ...dayEvents].sort((a, b) => {
    const timeA = a.type === 'task' ? (a.dueTime ?? '00:00') : (a.time ?? '00:00');
    const timeB = b.type === 'task' ? (b.dueTime ?? '00:00') : (b.time ?? '00:00');
    return timeA.localeCompare(timeB);
  });

  const recurringEventDates = scheduleEvents.flatMap((event) => weekDays.filter((day) => occursOnDate(event.date, day.full, event.recurrenceType ?? 'none', event.recurrenceEndDate)).map((day) => day.full));
  const classDates = weekDays.filter((day) => classSchedule.some((item) =>
    item.dayOfWeek === parseLocalDateKey(day.full).getDay() &&
    classMatchesRotationWeek(item.weekType ?? 'every', getRotationWeekType(parseLocalDateKey(day.full), rotationAnchorDate))
  )).map((day) => day.full);
  const dayItemDates = new Set([...recurringEventDates, ...classDates, ...tasks.map((task) => task.dueDate)].filter(Boolean));

  const weeklyColumns = weekDays.map((day) => {
    const date = parseLocalDateKey(day.full);
    const rotationWeek = getRotationWeekType(date, rotationAnchorDate);
    const dayClasses = classSchedule
      .filter((item) => item.dayOfWeek === date.getDay() && classMatchesRotationWeek(item.weekType ?? 'every', rotationWeek))
      .map((item) => ({
        id: item.id, title: item.title, startTime: item.startTime, endTime: item.endTime,
        kind: 'class' as const, location: item.room,
      }));
    const dayEvents = scheduleEvents
      .filter((event) => occursOnDate(event.date, day.full, event.recurrenceType ?? 'none', event.recurrenceEndDate))
      .map((event) => ({
        id: event.id, title: event.title, startTime: event.time, endTime: event.endTime,
        kind: 'event' as const, location: event.location,
      }));
    const dayTasks = tasks.filter((task) => task.dueDate === day.full);
    const timedTasks = dayTasks.filter((task) => Boolean(task.dueTime)).map((task) => ({
      id: task.id, title: task.title, startTime: task.dueTime as string, endTime: undefined,
      kind: 'task' as const, location: '',
    }));
    return {
      ...day,
      tasks: dayTasks.filter((task) => !task.dueTime),
      items: [...dayClasses, ...dayEvents, ...timedTasks].sort((a, b) => a.startTime.localeCompare(b.startTime)),
    };
  });

  // For the current week, put today first, followed by upcoming days. Days
  // that have already passed wrap to the far right and are labelled Passed.
  const todayWeekStart = getWeekStart(todayStr);
  const isCurrentWeek = formatLocalDateKey(todayWeekStart) === formatLocalDateKey(weekStart);
  const orderedWeeklyColumns = isCurrentWeek
    ? [...weeklyColumns].sort((a, b) => {
        const dayOffset = (value: string) => Math.round((parseLocalDateKey(value).getTime() - parseLocalDateKey(todayStr).getTime()) / 86_400_000);
        const rank = (value: string) => {
          const offset = dayOffset(value);
          return offset >= 0 ? offset : 7 + offset;
        };
        return rank(a.full) - rank(b.full);
      })
    : weeklyColumns;

  useEffect(() => {
    if (viewMode !== 'week' || !isCurrentWeek) return;
    const container = weeklyGridScrollRef.current;
    if (!container || currentMinuteOfDay < visibleStartHour * 60 || currentMinuteOfDay > visibleEndHour * 60) return;
    const target = Math.max(0, currentTimeGridTop - container.clientHeight * 0.35);
    container.scrollTo({ top: target, behavior: 'smooth' });
  }, [viewMode, isCurrentWeek, currentMinuteOfDay, currentTimeGridTop, visibleStartHour, visibleEndHour]);

  const goPrev = () =>
    setSelectedDate((prev) => {
      const d = parseLocalDateKey(prev);
      d.setDate(d.getDate() - 7);
      return formatLocalDateKey(d);
    });

  const goNext = () =>
    setSelectedDate((prev) => {
      const d = parseLocalDateKey(prev);
      d.setDate(d.getDate() + 7);
      return formatLocalDateKey(d);
    });

  const goToday = () => setSelectedDate(todayStr);
  useEffect(() => {
    if (viewMode !== 'week' || !isCurrentWeek) return;
    const container = weeklyGridScrollRef.current;
    if (!container || currentMinuteOfDay < visibleStartHour * 60 || currentMinuteOfDay > visibleEndHour * 60) return;
    container.scrollTo({ top: Math.max(0, currentTimeGridTop - container.clientHeight * 0.35), behavior: 'smooth' });
  }, [viewMode, isCurrentWeek, today, currentMinuteOfDay, currentTimeGridTop, visibleStartHour, visibleEndHour]);

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this schedule event? This action cannot be undone.')) return;
    await deleteEvent(id);
  };

  const handleToggleTask = async (id: number) => {
    await toggleTask(id);
  };

  // Format selected day header: "Sunday, Nov 29" (local, no UTC)
  const formatHeaderDate = (dateStr: string) => {
    const d = parseLocalDateKey(dateStr);
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    }).format(d);
  };

  const isToday = selectedDate === todayStr;
  const headerDate = formatHeaderDate(selectedDate);

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar relative flex flex-col px-5 pt-[calc(env(safe-area-inset-top)_+_32px)] pb-[calc(96px+env(safe-area-inset-bottom))]">
      <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-[var(--color-text-secondary)]">
        <span>{new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric' }).format(today)}</span>
        <time className="tabular-nums text-[var(--color-text-primary)]">{new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(today)}</time>
      </div>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#ECE7FD] text-[#6D42EF] dark:text-[#7E57F5] flex items-center justify-center">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <rect x="3" y="4" width="18" height="17" rx="3" />
              <path strokeLinecap="round" d="M8 2v4M16 2v4M3 9h18" />
            </svg>
          </div>
          <h1 className="text-[18px] font-extrabold text-[var(--color-text-primary)]">Schedule</h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={goPrev}
            className="p-1.5 rounded-xl text-ink-700 hover:bg-brand-100/60 transition-colors"
            aria-label="Previous week"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
          </button>
          <span className="text-[14px] font-bold text-[var(--color-text-primary)] tabular-nums">
            {new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(
              parseLocalDateKey(selectedDate)
            )}
          </span>
          <button
            onClick={goNext}
            className="p-1.5 rounded-xl text-ink-700 hover:bg-brand-100/60 transition-colors"
            aria-label="Next week"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
          </button>
          {!isToday && (
            <button
              onClick={goToday}
              className="text-[11px] font-bold text-[var(--color-primary)] bg-[var(--color-surface-soft)] px-2 py-1 rounded-[14px] hover:bg-brand-100/70 transition-colors"
              aria-label="Today"
            >
              Today
            </button>
          )}
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2">
        <button onClick={() => navigate('/schedule/classes')} className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] px-3 py-3 text-[11px] font-bold text-[var(--color-text-primary)]">
          <TableProperties className="h-4 w-4 text-[#6D42EF]" /> Class Timetable
        </button>
        <button onClick={() => navigate('/schedule/pictures')} className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] px-3 py-3 text-[11px] font-bold text-[var(--color-text-primary)]">
          <Images className="h-4 w-4 text-[#6D42EF]" /> Timetable Pictures
        </button>
      </div>

      <div className="bg-[var(--color-surface-card)] rounded-[20px] border border-[var(--color-border-subtle)] p-3 mb-4">
        <div className="grid grid-cols-7 gap-1">
          {weekDays.map((d) => {
            const active = selectedDate === d.full;
            const hasItem = dayItemDates.has(d.full);
            return (
              <button
                key={d.full}
                onClick={() => setSelectedDate(d.full)}
                aria-label={`Select ${d.full}${hasItem ? ', has scheduled items' : ', no scheduled items'}`}
                aria-pressed={active}
                className={`flex flex-col items-center justify-center py-2 px-1 rounded-[14px] transition-all ${
                  active
                    ? 'bg-[var(--color-primary)] text-white'
                    : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-soft)]'
                }`}
              >
                <span className={`text-[10px] font-medium ${active ? 'text-white/90' : 'text-[var(--color-text-secondary)]'}`}>
                  {d.day}
                </span>
                <span className={`text-[13px] font-extrabold mt-0.5 ${active ? 'text-white' : 'text-[var(--color-text-primary)]'}`}>
                  {d.date}
                </span>
                {hasItem && (
                  <span className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${active ? 'bg-white' : 'bg-[#7E57F5]'}`} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-4 flex gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-1.5">
        <button type="button" onClick={() => setViewMode('agenda')} aria-pressed={viewMode === 'agenda'} className={`min-h-10 flex-1 rounded-xl px-3 py-2 text-[11px] font-bold transition-colors ${viewMode === 'agenda' ? 'bg-[var(--color-primary)] text-white shadow-sm' : 'text-[var(--color-text-secondary)]'}`}>
          <Clock className="mr-1.5 inline h-3.5 w-3.5" /> Agenda
        </button>
        <button type="button" onClick={() => setViewMode('week')} aria-pressed={viewMode === 'week'} className={`min-h-10 flex-1 rounded-xl px-3 py-2 text-[11px] font-bold transition-colors ${viewMode === 'week' ? 'bg-[var(--color-primary)] text-white shadow-sm' : 'text-[var(--color-text-secondary)]'}`}>
          <CalendarDays className="mr-1.5 inline h-3.5 w-3.5" /> Week grid
        </button>
      </div>

      {viewMode === 'agenda' ? (
      <div className="mb-4">
        <h2 className="text-[15px] font-bold text-[var(--color-text-primary)]">{headerDate}</h2>
        {agendaItems.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-[18px] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] px-4 py-4 mt-3">
            <div className="w-8 h-8 rounded-full bg-[var(--color-surface-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[13px] font-bold text-[var(--color-text-primary)]">No class or event scheduled for this day</p>
            </div>
          </div>
        ) : (
          <div className="relative mt-3">
            <div className="absolute left-3 top-1 bottom-1 w-[1px] bg-[#E2DAF8]" />
            {agendaItems.map((item) => {
              const isTask = item.type === 'task';
              const isClass = item.type === 'class';
              const time = isTask
                ? (item.dueTime ?? '')
                : [item.time, item.endTime].filter(Boolean).join('–');
              const location = isTask ? '' : (item.location ?? '');
              const description = item.description ?? '';
              return (
                <div key={`${item.type}-${item.id}`} className="relative pl-8 mb-4">
                  <span
                    className="absolute left-[3px] top-2 w-5 h-5 -translate-x-1/2 rounded-full ring-2 ring-white shrink-0"
                    style={{
                      backgroundColor: 'var(--color-primary)',
                    }}
                  />
                  <div className="bg-[var(--color-surface-card)] rounded-[20px] border border-[var(--color-border-subtle)] p-4 flex items-start gap-3">
                    <div className="mt-1 shrink-0">
                      <div className="text-[11px] font-bold tabular-nums text-[var(--color-primary)]">{time}</div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider mt-0.5 opacity-70">
                        {isTask ? 'Task' : isClass ? 'Class' : 'Event'}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[14px] font-bold text-[var(--color-text-primary)] leading-snug">{item.title}</div>
                      {location && (
                        <div className="flex items-center gap-1.5 text-[12px] text-[var(--color-text-secondary)] mt-1">
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                            <circle cx="12" cy="10" r="3" fill="currentColor" />
                          </svg>
                          {location}
                        </div>
                      )}
                      {description && <div className="text-[11px] leading-relaxed text-[var(--color-text-secondary)] mt-1">{description}</div>}
                      {isTask && (
                        <div className="flex items-center gap-1.5 text-[12px] text-[var(--color-text-secondary)] mt-1">
                          <span>
                            {item.completed ? 'Completed' : 'Pending'}
                          </span>
                          <span>•</span>
                          <span
                            className={`font-bold text-[10px] uppercase px-1.5 py-0.5 rounded ${
                              item.priority === 'High'
                                ? 'bg-[#FCE7EE] text-[#E11D48]'
                                : item.priority === 'Medium'
                                  ? 'bg-[#FEF3C7] text-[#D97706]'
                                  : 'bg-[#DCFCE7] text-[#16A34A]'
                            }`}
                          >
                            {item.priority}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 ml-2 shrink-0">
                      {isTask ? (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleTask(item.id);
                            }}
                            className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors ${
                              item.completed
                                ? 'bg-brand-50 text-brand-600'
                                : 'bg-[#ECE7FD] text-brand-600 hover:bg-brand-100/60'
                            }`}
                            aria-label={item.completed ? `Reopen ${item.title}` : `Complete ${item.title}`}
                          >
                            {item.completed ? (
                              <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                              </svg>
                            ) : (
                              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            )}
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openModal('task', item.id, 'task');
                            }}
                            className="w-11 h-11 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center hover:bg-brand-100/60 transition-colors"
                            aria-label={`Edit ${item.title}`}
                          >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                          </button>
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (window.confirm('Delete this task? This action cannot be undone.')) {
                                await deleteTask(item.id);
                              }
                            }}
                            className="w-11 h-11 rounded-xl bg-[#FCE7EE] text-[#E11D48] flex items-center justify-center hover:bg-[#FDE3E8] transition-colors"
                            aria-label={`Delete ${item.title}`}
                          >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                            </svg>
                          </button>
                        </>
                      ) : isClass ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate('/schedule/classes');
                          }}
                          className="w-11 h-11 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center hover:bg-brand-100/60 transition-colors"
                          aria-label={`Open class timetable for ${item.title}`}
                        >
                          <TableProperties className="w-4 h-4" />
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openModal('event', item.id, 'schedule');
                            }}
                            className="w-11 h-11 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center hover:bg-brand-100/60 transition-colors"
                            aria-label={`Edit ${item.title}`}
                          >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(item.id);
                            }}
                            className="w-11 h-11 rounded-xl bg-[#FCE7EE] text-[#E11D48] flex items-center justify-center hover:bg-[#FDE3E8] transition-colors"
                            aria-label={`Delete ${item.title}`}
                          >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                            </svg>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      ) : (
        <section className="mb-5 rounded-[20px] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-extrabold text-[var(--color-text-primary)]">Weekly calendar</h2>
              <p className="mt-0.5 text-[10px] text-[var(--color-text-secondary)]">{formatCalendarTime(`${String(visibleStartHour).padStart(2, '0')}:00`)} – {visibleEndHour === 24 ? '12:00 AM' : formatCalendarTime(`${String(visibleEndHour).padStart(2, '0')}:00`)} · Scroll to see other days and hours</p>
            </div>
            <span className="rounded-full bg-[var(--color-surface-soft)] px-2.5 py-1 text-[10px] font-bold text-[var(--color-text-secondary)]">{orderedWeeklyColumns.reduce((sum, day) => sum + day.items.length + day.tasks.length, 0)} items</span>
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-[var(--color-text-secondary)]">
            <label className="flex items-center gap-1.5">From
              <select aria-label="Weekly grid start hour" value={gridStartHour} disabled={showFullDay} onChange={(event) => { const next = Number(event.target.value); setGridStartHour(next); if (gridEndHour <= next) setGridEndHour(Math.min(24, next + 1)); }} className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-soft)] px-2 py-1.5 text-[var(--color-text-primary)]">
                {Array.from({ length: 24 }, (_, hour) => hour).filter((hour) => hour < gridEndHour).map((hour) => <option key={hour} value={hour}>{formatCalendarTime(`${String(hour).padStart(2, '0')}:00`)}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-1.5">To
              <select aria-label="Weekly grid end hour" value={gridEndHour} disabled={showFullDay} onChange={(event) => setGridEndHour(Number(event.target.value))} className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-soft)] px-2 py-1.5 text-[var(--color-text-primary)]">
                {Array.from({ length: 24 - gridStartHour }, (_, index) => gridStartHour + index + 1).map((hour) => <option key={hour} value={hour}>{hour === 24 ? '12:00 AM' : formatCalendarTime(`${String(hour).padStart(2, '0')}:00`)}</option>)}
              </select>
            </label>
            <label className="ml-auto flex items-center gap-1.5"><input type="checkbox" checked={showFullDay} onChange={(event) => setShowFullDay(event.target.checked)} className="accent-[var(--color-primary)]" /> Full day</label>
          </div>
          <div className="overflow-x-auto overscroll-x-contain">
            <div className="min-w-[720px]">
              <div className="grid grid-cols-[44px_repeat(7,minmax(88px,1fr))] gap-px">
                <div className="flex items-end justify-center pb-2 text-[9px] font-semibold text-[var(--color-text-secondary)]">Day</div>
                {orderedWeeklyColumns.map((day) => (
                  <button key={day.full} type="button" onClick={() => setSelectedDate(day.full)} aria-pressed={selectedDate === day.full} aria-label={`Select ${day.full}${day.full < todayStr ? ', already passed' : day.full === todayStr ? ', today' : ''}`} className={`rounded-t-xl px-1 py-2 text-center ${selectedDate === day.full ? 'bg-[var(--color-surface-soft)]' : 'bg-[var(--color-surface-card)]'}`}>
                    <span className={`block text-[9px] font-semibold ${day.full < todayStr ? 'text-[var(--color-text-secondary)] opacity-60' : 'text-[var(--color-text-secondary)]'}`}>{day.full === todayStr ? 'Today' : day.full < todayStr ? 'Passed' : day.day}</span>
                    <span className={`mt-0.5 block text-[13px] font-extrabold ${day.full < todayStr ? 'text-[var(--color-text-secondary)] opacity-60' : 'text-[var(--color-text-primary)]'}`}>{day.date}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-[44px_repeat(7,minmax(88px,1fr))] gap-px border-y border-[var(--color-border-subtle)] bg-[var(--color-surface-soft)]">
                <div className="flex items-center justify-center text-[9px] font-bold text-[var(--color-text-secondary)]">Due</div>
                {orderedWeeklyColumns.map((day) => (
                  <div key={day.full + '-tasks'} className={`min-h-10 space-y-1 bg-[var(--color-surface-card)] p-1 ${day.full < todayStr ? 'opacity-45' : ''}`}>
                    {day.tasks.length === 0 ? <span className="block py-1 text-center text-[9px] text-[var(--color-text-secondary)]">—</span> : day.tasks.map((task) => (
                      <button key={task.id} type="button" onClick={() => { setSelectedDate(day.full); openModal('task', task.id, 'task'); }} className="block w-full truncate rounded-md bg-[#FFF2D8] px-1.5 py-1 text-left text-[9px] font-semibold text-[#805500]" aria-label={`Open task ${task.title}, due ${day.full}`} title={task.title}>{task.title}</button>
                    ))}
                  </div>
                ))}
              </div>
              <div ref={weeklyGridScrollRef} className="max-h-[58vh] overflow-y-auto overscroll-y-contain">
              <div className="grid grid-cols-[44px_repeat(7,minmax(88px,1fr))] gap-px">
                <div className="relative" style={{ height: gridHeight }}>
                  {Array.from({ length: visibleEndHour - visibleStartHour }, (_, index) => visibleStartHour + index).map((hour) => (
                    <span key={hour} className="absolute right-1 -translate-y-1/2 text-[9px] font-medium tabular-nums text-[var(--color-text-secondary)]" style={{ top: (hour - visibleStartHour) * TIME_GRID_HOUR_HEIGHT }}>{formatCalendarTime(`${String(hour).padStart(2, '0')}:00`).replace(':00', '')}</span>
                  ))}
                </div>
                {orderedWeeklyColumns.map((day) => (
                  <div key={day.full + '-grid'} className={`relative border-l border-[var(--color-border-subtle)] ${day.full < todayStr ? 'opacity-45' : ''}`} style={{ height: gridHeight, backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0, transparent 51px, var(--color-border-subtle) 51px, var(--color-border-subtle) 52px)' }}>
                    {day.items.map((item) => {
                      const position = getTimeGridPosition(item.startTime, item.endTime, visibleStartHour, visibleEndHour);
                      if (!position) return null;
                      const color = item.kind === 'class' ? 'border-[#B8D5C0] bg-[#EAF3EC] text-[#285A36]' : item.kind === 'event' ? 'border-[#D7C8F6] bg-[#F0EAFE] text-[#5B3D9A]' : 'border-[#EBD4A8] bg-[#FFF4DF] text-[#805500]';
                      return (
                        <button key={item.kind + '-' + item.id} type="button" onClick={() => { setSelectedDate(day.full); if (item.kind === 'class') navigate('/schedule/classes'); else if (item.kind === 'event') openModal('event', item.id, 'schedule'); else openModal('task', item.id, 'task'); }} className={`absolute z-10 left-[3%] w-[94%] overflow-hidden rounded-md border px-1 py-1 text-left shadow-sm ${color}`} style={{ top: position.top, height: position.height }} aria-label={`Open ${item.kind} ${item.title}, ${day.full}, ${position.startLabel}${position.endLabel ? ` to ${position.endLabel}` : ''}`} title={item.title}>
                          <span className="block truncate text-[9px] font-extrabold leading-tight">{item.title}</span>
                          <span className="mt-0.5 block truncate text-[8px] font-medium opacity-80">{position.startLabel}{position.height >= 48 ? `–${position.endLabel}` : ''}</span>
                          {item.location && position.height >= 68 && <span className="block truncate text-[8px] opacity-75">{item.location}</span>}
                        </button>
                      );
                    })}
                    {day.full === todayStr && currentMinuteOfDay >= visibleStartHour * 60 && currentMinuteOfDay <= visibleEndHour * 60 && (
                      <div aria-label="Current time" className="pointer-events-none absolute left-0 right-0 z-20 flex items-center" style={{ top: currentTimeGridTop }}>
                        <span className="absolute -left-1 h-2 w-2 rounded-full bg-[#E5484D]" />
                        <span className="h-[2px] w-full bg-[#E5484D]" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[9px] font-semibold text-[var(--color-text-secondary)]">
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-[#B8D5C0]" /> Classes</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-[#D7C8F6]" /> Events</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-[#EBD4A8]" /> Timed tasks</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-[#FFF4DF]" /> Due tasks</span>
          </div>
        </section>
      )}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[15px] font-bold text-[var(--color-text-primary)]">Upcoming Events</h2>
        </div>
        {scheduleEvents.length === 0 ? (
          <div className="bg-[var(--color-surface-card)] rounded-[20px] border border-[var(--color-border-subtle)] p-6 text-center mt-3">
            <div className="w-12 h-12 rounded-full bg-[var(--color-surface-soft)] flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6 text-[var(--color-primary)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="4" width="18" height="17" rx="3" />
                <path strokeLinecap="round" d="M8 2v4M16 2v4M3 9h18" />
                <rect x="7.5" y="12.5" width="3" height="3" rx="0.6" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <h3 className="text-[15px] font-bold text-[var(--color-text-primary)]">No upcoming events</h3>
            <p className="text-[13px] text-[var(--color-text-secondary)] mt-1">
              Tap the + button in the header to add a one-time event.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 mt-3">
            {scheduleEvents
              .filter((e) => e.date >= todayStr)
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((up) => (
                <div key={up.id} className="bg-[var(--color-surface-soft)] rounded-[22px] p-4 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[var(--color-surface-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="4" width="18" height="17" rx="3" />
                      <path strokeLinecap="round" d="M8 2v4M16 2v4M3 9h18" />
                      <rect x="7.5" y="12.5" width="3" height="3" rx="0.6" fill="currentColor" stroke="none" />
                    </svg>
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-[var(--color-primary)]">{up.date}</div>
                    <div className="text-[14px] font-bold text-[var(--color-text-primary)] mt-0.5">{up.title}</div>
                    <div className="text-[12px] text-[var(--color-text-secondary)] mt-0.5">{up.time}</div>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
