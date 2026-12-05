import { useLocation } from 'react-router-dom';
import { CalendarDays, House, ListTodo, PiggyBank, WalletCards } from 'lucide-react';

type Tab = 'home' | 'wallet' | 'savings' | 'tasks' | 'schedule';

interface BottomNavigationProps {
  onTabChange: (tab: Tab) => void;
}

const tabs: { id: Tab; label: string; icon: typeof House; matches: (path: string) => boolean }[] = [
  { id: 'home', label: 'Home', icon: House, matches: (path) => path === '/' },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays, matches: (path) => path.startsWith('/schedule') },
  { id: 'tasks', label: 'Tasks', icon: ListTodo, matches: (path) => path === '/tasks' },
  { id: 'wallet', label: 'Wallet', icon: WalletCards, matches: (path) => path === '/wallet' },
  { id: 'savings', label: 'Savings', icon: PiggyBank, matches: (path) => path === '/savings' },
];

export function BottomNavigation({ onTabChange }: BottomNavigationProps) {
  const location = useLocation();
  return (
    <nav aria-label="Primary navigation" className="fixed inset-x-0 bottom-0 z-[60] w-full select-none border-t border-[var(--app-border)] bg-[var(--surface-background)] pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(19,48,32,0.06)]">
      <div className="mx-auto grid h-[70px] w-full max-w-xl grid-cols-5 items-center px-1.5">
        {tabs.map(({ id, label, icon: Icon, matches }) => {
          const active = matches(location.pathname);
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              className={`mx-auto flex min-h-[54px] min-w-0 w-full max-w-[76px] flex-col items-center justify-center gap-1 rounded-[17px] px-1 py-1 transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 ${active ? 'bg-brand-50 text-brand-700 dark:bg-[#263C30] dark:text-[#BEE4CA]' : 'text-ink-500 hover:bg-[var(--app-soft-surface)] hover:text-ink-900'}`}
            >
              <Icon size={20} strokeWidth={active ? 2.5 : 1.9} aria-hidden="true" />
              <span className="max-w-full truncate text-[10px] font-semibold leading-none">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
