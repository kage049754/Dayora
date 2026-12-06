import { useState } from 'react';
import { Clock, Images, TableProperties } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useDayflowStore } from '@/store/useDayflowStore';
import { occursOnDate } from '@/utils/recurrence';
import { classMatchesRotationWeek, getRotationWeekType } from '@/utils/rotation';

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
  } = useDayflowStore();

  const today = new Date();
  const todayStr = formatLocalDateKey(today);

  // Initialize selectedDate to today's local date (YYYY-MM-DD)
  const [selectedDate, setSelectedDate] = useState(todayStr);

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
                            aria-label={item.completed ? 'Reopen task' : 'Complete task'}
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
                            aria-label="Edit task"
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
                            aria-label="Delete task"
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
                          aria-label="Open class timetable"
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
                            aria-label="Edit event"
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
                            aria-label="Delete event"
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
