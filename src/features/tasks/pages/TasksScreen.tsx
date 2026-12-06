import { useMemo, useRef, useState } from 'react';
import { CalendarClock, Check, Circle, ListTodo, Pencil, Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useDayflowStore, type TaskFilter } from '@/store/useDayflowStore';

type TaskSortBy = 'priority' | 'dueDate' | 'title';

const priorityRank = { High: 0, Medium: 1, Low: 2 };

function formatDueDate(value: string): string {
  if (!value) return 'No due date';
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    .format(new Date(year, month - 1, day));
}

function priorityClasses(priority: 'High' | 'Medium' | 'Low'): string {
  if (priority === 'High') return 'bg-rose-50 text-rose-700';
  if (priority === 'Medium') return 'bg-amber-50 text-amber-700';
  return 'bg-emerald-50 text-emerald-700';
}

export default function TasksScreen() {
  const {
    tasks,
    taskFilter,
    setTaskFilter,
    toggleTask,
    deleteTask,
    openModal,
  } = useDayflowStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<TaskSortBy>('priority');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (taskFilter === 'Pending' && task.completed) return false;
      if (taskFilter === 'Completed' && !task.completed) return false;
      return !query || task.title.toLowerCase().includes(query)
        || (task.description ?? '').toLowerCase().includes(query);
    }).sort((a, b) => {
      if (sortBy === 'priority') {
        return priorityRank[a.priority] - priorityRank[b.priority]
          || (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31')
          || (a.dueTime ?? '').localeCompare(b.dueTime ?? '');
      }
      if (sortBy === 'dueDate') {
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31')
          || (a.dueTime ?? '').localeCompare(b.dueTime ?? '');
      }
      return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
    });
  }, [tasks, taskFilter, searchQuery, sortBy]);

  const tabs: TaskFilter[] = ['All', 'Pending', 'Completed'];
  const pendingCount = tasks.filter((task) => !task.completed).length;
  const sortLabels: Record<TaskSortBy, string> = {
    priority: 'Priority',
    dueDate: 'Due date',
    title: 'Title A–Z',
  };

  return (
    <div className="relative flex flex-1 flex-col overflow-y-auto px-5 pt-[calc(env(safe-area-inset-top)_+_56px)] pb-[calc(100px+env(safe-area-inset-bottom))]">
      <header className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--app-muted)]">Your workload</p>
          <h1 className="mt-1 text-[25px] font-extrabold tracking-tight text-[var(--app-text)]">Tasks</h1>
          <p className="mt-1 text-[12px] text-[var(--app-muted)]">{pendingCount} pending · {tasks.length - pendingCount} completed</p>
        </div>
        <button
          type="button"
          onClick={() => openModal('task')}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-brand-700 px-4 text-[12px] font-bold text-white shadow-sm transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" /> Add task
        </button>
      </header>

      <div className="mb-4 flex items-center gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--surface-background)] px-3">
        <Search className="h-4 w-4 shrink-0 text-[var(--app-muted)]" />
        <input
          ref={searchInputRef}
          type="search"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Search titles and task details"
          aria-label="Search tasks"
          className="min-h-11 min-w-0 flex-1 bg-transparent text-[13px] text-[var(--app-text)] outline-none placeholder:text-[var(--app-muted)]"
        />
        {searchQuery && <button type="button" onClick={() => setSearchQuery('')} className="px-2 py-1 text-[11px] font-semibold text-brand-700">Clear</button>}
      </div>

      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex min-w-0 gap-1.5 rounded-full bg-[var(--app-soft-surface)] p-1" role="group" aria-label="Filter tasks">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setTaskFilter(tab)}
              aria-pressed={taskFilter === tab}
              className={`min-h-9 rounded-full px-3 text-[11px] font-bold transition-colors ${taskFilter === tab ? 'bg-[var(--surface-background)] text-brand-700 shadow-sm' : 'text-[var(--app-muted)]'}`}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setSortMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={sortMenuOpen}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--surface-background)] px-3 text-[11px] font-semibold text-[var(--app-text)]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> {sortLabels[sortBy]}
          </button>
          {sortMenuOpen && (
            <div role="menu" aria-label="Sort tasks" className="absolute right-0 top-full z-30 mt-2 w-40 rounded-xl border border-[var(--app-border)] bg-[var(--surface-background)] p-1.5 shadow-xl">
              {(Object.keys(sortLabels) as TaskSortBy[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="menuitemradio"
                  aria-checked={sortBy === option}
                  onClick={() => { setSortBy(option); setSortMenuOpen(false); }}
                  className="flex min-h-10 w-full items-center justify-between rounded-lg px-3 text-left text-[12px] font-semibold text-[var(--app-text)] hover:bg-[var(--app-soft-surface)]"
                >
                  {sortLabels[option]} {sortBy === option && <Check className="h-4 w-4 text-brand-700" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {filteredTasks.length === 0 ? (
        <div className="mt-2 flex flex-col items-center rounded-[24px] border border-dashed border-[var(--app-border)] bg-[var(--surface-background)] px-6 py-10 text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--app-soft-surface)] text-brand-700">
            <ListTodo className="h-7 w-7" />
          </div>
          <h2 className="text-[15px] font-bold text-[var(--app-text)]">{tasks.length === 0 ? 'Nothing on your list yet' : 'No tasks match this view'}</h2>
          <p className="mt-1 max-w-[250px] text-[12px] leading-relaxed text-[var(--app-muted)]">
            {tasks.length === 0 ? 'Add a task with a due date, time, priority and notes to plan your work.' : 'Try another filter or search term.'}
          </p>
          {tasks.length === 0 && <button type="button" onClick={() => openModal('task')} className="mt-4 min-h-10 rounded-full bg-brand-700 px-4 text-[12px] font-bold text-white">Create your first task</button>}
          {(searchQuery || taskFilter !== 'All') && <button type="button" onClick={() => { setSearchQuery(''); setTaskFilter('All'); }} className="mt-3 text-[11px] font-semibold text-brand-700">Clear filters</button>}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredTasks.map((task) => (
            <article key={task.id} className={`rounded-[20px] border border-[var(--app-border)] bg-[var(--surface-background)] p-3.5 shadow-sm ${task.completed ? 'opacity-75' : ''}`}>
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => void toggleTask(task.id)}
                  aria-label={task.completed ? `Mark ${task.title} as pending` : `Complete ${task.title}`}
                  aria-pressed={task.completed}
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-brand-700 hover:bg-[var(--app-soft-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  {task.completed ? <Check className="h-5 w-5 rounded-full bg-brand-700 p-0.5 text-white" /> : <Circle className="h-5 w-5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <h2 className={`break-words text-[14px] font-bold leading-snug ${task.completed ? 'text-[var(--app-muted)] line-through' : 'text-[var(--app-text)]'}`}>{task.title}</h2>
                  {task.description && <p className="mt-1.5 whitespace-pre-wrap break-words text-[12px] leading-relaxed text-[var(--app-muted)]">{task.description}</p>}
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--app-soft-surface)] px-2.5 py-1 text-[10px] font-semibold text-[var(--app-text)]">
                      <CalendarClock className="h-3 w-3" /> {formatDueDate(task.dueDate)}{task.dueTime ? ` · ${task.dueTime}` : ''}
                    </span>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${priorityClasses(task.priority)}`}>{task.priority} priority</span>
                    {task.recurrenceType !== 'none' && <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-semibold text-sky-700">Repeats {task.recurrenceType}</span>}
                    {task.completed && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">Completed</span>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button type="button" onClick={() => openModal('task', task.id, 'task')} aria-label={`Edit ${task.title}`} className="flex h-9 w-9 items-center justify-center rounded-xl text-brand-700 hover:bg-[var(--app-soft-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => { if (window.confirm(`Delete “${task.title}”? This cannot be undone.`)) void deleteTask(task.id); }}
                    aria-label={`Delete ${task.title}`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
