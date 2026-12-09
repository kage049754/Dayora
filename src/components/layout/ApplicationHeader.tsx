import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, Wallet, PiggyBank, ListTodo, CalendarDays, BookOpen, Settings2 } from 'lucide-react';
import { BenjuAvatar } from '@/components/ui/BrandAssets';
import { getPreference } from '@/database/repositories/preferenceRepository';
import { useDayflowStore } from '@/store/useDayflowStore';

interface ApplicationHeaderProps {
  centerBranding?: boolean;
}

type SearchResult = {
  id: string;
  title: string;
  detail: string;
  section: string;
  path: string;
  icon: typeof Wallet;
};

export function ApplicationHeader({ centerBranding = false }: ApplicationHeaderProps) {
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const profileName = useDayflowStore((state) => state.profileName);
  const [profilePhoto, setProfilePhoto] = useState('');

  useEffect(() => {
    let active = true;
    void getPreference('profile_photo_data_url').then((preference) => {
      if (active && preference?.value?.startsWith('data:image/')) setProfilePhoto(preference.value);
    }).catch((error) => console.warn('Could not load profile photo:', error));
    return () => { active = false; };
  }, []);
  const expenses = useDayflowStore((state) => state.expenses);
  const savingsGoals = useDayflowStore((state) => state.savingsGoals);
  const tasks = useDayflowStore((state) => state.tasks);
  const scheduleEvents = useDayflowStore((state) => state.scheduleEvents);
  const classSchedule = useDayflowStore((state) => state.classSchedule);

  const results = useMemo<SearchResult[]>(() => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return [];
    const matches = (value: unknown) => String(value ?? '').toLocaleLowerCase().includes(normalized);
    const items: SearchResult[] = [
      ...tasks.map((task) => ({
        id: `task-${task.id}`, title: task.title,
        detail: `Task · Due ${task.dueDate || 'No date'} · ${task.completed ? 'Completed' : 'Pending'}`,
        section: 'Tasks', path: '/tasks', icon: ListTodo,
      })).filter((item, index) => matches(item.title) || matches(tasks[index]?.description)),
      ...expenses.map((expense) => ({
        id: `expense-${expense.id}`, title: expense.title,
        detail: `Expense · ₱${(expense.amountCentavos / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 })} · ${expense.category} · ${expense.date}`,
        section: 'Wallet', path: '/wallet', icon: Wallet,
      })).filter((item) => matches(item.title) || matches(item.detail)),
      ...savingsGoals.map((goal) => ({
        id: `saving-${goal.id}`, title: goal.title,
        detail: `Savings · ₱${(goal.currentCentavos / 100).toLocaleString('en-PH')} of ₱${(goal.targetCentavos / 100).toLocaleString('en-PH')}`,
        section: 'Savings', path: '/savings', icon: PiggyBank,
      })).filter((item) => matches(item.title)),
      ...scheduleEvents.map((event) => ({
        id: `event-${event.id}`, title: event.title,
        detail: `Event · ${event.date} · ${event.time}${event.location ? ` · ${event.location}` : ''}`,
        section: 'Schedule', path: '/schedule', icon: CalendarDays,
      })).filter((item) => matches(item.title) || matches(item.detail)),
      ...classSchedule.map((item) => ({
        id: `class-${item.id}`, title: item.title,
        detail: `Class · ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][item.dayOfWeek]} · ${item.startTime}–${item.endTime} · ${item.room || 'No room'} · ${item.weekType === 'every' ? 'Every week' : `Week ${item.weekType}`}`,
        section: 'Class timetable', path: '/schedule/classes', icon: BookOpen,
      })).filter((item) => matches(item.title) || matches(item.detail)),
    ];
    return items.slice(0, 10);
  }, [query, tasks, expenses, savingsGoals, scheduleEvents, classSchedule]);

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery('');
  };

  return (
    <>
      <header className={`box-border flex h-[calc(60px+env(safe-area-inset-top))] shrink-0 items-center bg-[var(--app-background)] px-4 pt-[env(safe-area-inset-top)] ${centerBranding ? 'justify-center' : 'justify-between'}`}>
        <button
          type="button"
          onClick={() => navigate('/profile')}
          aria-label="Open profile"
          className={`flex min-w-0 items-center gap-2.5 rounded-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 ${centerBranding ? 'text-center' : ''}`}
        >
          <span className="block h-10 w-10 shrink-0 overflow-hidden rounded-full bg-brand-50 ring-2 ring-brand-100">
            {profilePhoto ? <img src={profilePhoto} alt="" className="h-full w-full object-cover" /> : <BenjuAvatar className="h-full w-full" />}
          </span>
          <span className="min-w-0 truncate text-[15px] font-bold text-ink-900 dark:text-[#F4F1FE]">
            {profileName.trim() || 'Your profile'}
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            aria-label="Search DayFlow"
            title="Search"
            onClick={() => setSearchOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink-700 transition-colors hover:bg-[var(--app-soft-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-[#F4F1FE]"
          >
            <Search size={19} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Open settings"
            title="Settings"
            onClick={() => navigate('/profile')}
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink-700 transition-colors hover:bg-[var(--app-soft-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-[#F4F1FE]"
          >
            <Settings2 size={19} aria-hidden="true" />
          </button>
        </div>
      </header>
      {searchOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/45 px-4 pb-6 pt-[max(5rem,env(safe-area-inset-top))]" onMouseDown={(event) => { if (event.target === event.currentTarget) closeSearch(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="dayora-search-title" className="flex max-h-[min(78vh,680px)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--surface-background)] shadow-2xl">
            <div className="flex items-center gap-3 border-b border-[var(--app-border)] px-4 py-3">
              <Search size={19} className="shrink-0 text-ink-500" aria-hidden="true" />
              <label id="dayora-search-title" className="sr-only">Search across DayFlow</label>
              <input
                autoFocus
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search tasks, expenses, savings, classes…"
                aria-label="Search tasks, expenses, savings, events and classes"
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink-900 outline-none placeholder:text-ink-400 dark:text-[#F4F1FE]"
              />
              <button type="button" onClick={closeSearch} aria-label="Close search" className="flex h-9 w-9 items-center justify-center rounded-full text-ink-500 hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-2" aria-live="polite">
              {!query.trim() ? (
                <p className="px-3 py-6 text-center text-sm text-ink-500">Search your tasks, wallet, savings goals and timetable.</p>
              ) : results.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-ink-500">No matching records found.</p>
              ) : (
                <ul className="space-y-1">
                  {results.map((result) => {
                    const Icon = result.icon;
                    return (
                      <li key={result.id}>
                        <button
                          type="button"
                          onClick={() => { closeSearch(); navigate(result.path); }}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-[var(--app-soft-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--app-soft-surface)] text-brand-600">
                            <Icon size={18} aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-ink-900 dark:text-[#F4F1FE]">{result.title}</span>
                            <span className="mt-1 block truncate text-xs text-ink-500">{result.detail}</span>
                          </span>
                          <span className="shrink-0 text-[10px] font-semibold text-ink-400">{result.section}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <p className="border-t border-[var(--app-border)] px-4 py-2 text-[10px] text-ink-400">Search runs locally on this device.</p>
          </section>
        </div>
      )}
    </>
  );
}
