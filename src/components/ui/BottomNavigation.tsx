import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CalendarDays, Home, ListTodo, Plus, Wallet } from 'lucide-react';
import { getPreference } from '@/database/repositories/preferenceRepository';

type Tab = 'home' | 'wallet' | 'tasks' | 'schedule';

interface BottomNavigationProps {
  onTabChange: (tab: Tab) => void;
  onAddNew: () => void;
}

const tabs: { id: Tab; label: string; icon: typeof Home; matches: (path: string) => boolean }[] = [
  { id: 'home', label: 'Home', icon: Home, matches: (path) => path === '/' },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays, matches: (path) => path.startsWith('/schedule') },
  { id: 'tasks', label: 'Tasks', icon: ListTodo, matches: (path) => path === '/tasks' },
  { id: 'wallet', label: 'Wallet', icon: Wallet, matches: (path) => path === '/wallet' },
];

const DEFAULT_ORDER: Tab[] = ['home', 'schedule', 'tasks', 'wallet'];

function normalizeOrder(value: unknown): Tab[] {
  if (!Array.isArray(value)) return DEFAULT_ORDER;
  const valid = value.filter((item): item is Tab => DEFAULT_ORDER.includes(item as Tab));
  return [...new Set(valid), ...DEFAULT_ORDER.filter((item) => !valid.includes(item))];
}

export function BottomNavigation({ onTabChange, onAddNew }: BottomNavigationProps) {
  const location = useLocation();
  const [order, setOrder] = useState<Tab[]>(DEFAULT_ORDER);
  const [hidden, setHidden] = useState<Tab[]>([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [orderPreference, hiddenPreference] = await Promise.all([
          getPreference('bottom_navigation_order'),
          getPreference('bottom_navigation_hidden'),
        ]);
        if (!active) return;
        if (orderPreference?.value) setOrder(normalizeOrder(JSON.parse(orderPreference.value)));
        if (hiddenPreference?.value) {
          const parsed: unknown = JSON.parse(hiddenPreference.value);
          if (Array.isArray(parsed)) setHidden(parsed.filter((item): item is Tab => DEFAULT_ORDER.includes(item as Tab) && item !== 'home'));
        }
      } catch (error) {
        console.warn('Could not load navigation preferences:', error);
      }
    };
    const handleChange = (event: Event) => {
      const detail = (event as CustomEvent<{ order?: unknown; hidden?: unknown }>).detail;
      if (detail?.order) setOrder(normalizeOrder(detail.order));
      if (Array.isArray(detail?.hidden)) setHidden(detail.hidden.filter((item): item is Tab => DEFAULT_ORDER.includes(item as Tab) && item !== 'home'));
    };
    void load();
    window.addEventListener('dayflow:navigation-preferences-changed', handleChange);
    return () => {
      active = false;
      window.removeEventListener('dayflow:navigation-preferences-changed', handleChange);
    };
  }, []);

  const visibleTabs = order.filter((tab) => tab === 'home' || !hidden.includes(tab));
  const currentTab = tabs.find((tab) => tab.matches(location.pathname));
  const renderedTabs = currentTab && !visibleTabs.includes(currentTab.id)
    ? normalizeOrder([...visibleTabs, currentTab.id])
    : visibleTabs;

  return (
    <>
    <button
      type="button"
      onClick={onAddNew}
      aria-label="Add a new record"
      title="Add new"
      className="fixed left-4 z-[65] flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-white shadow-[0_8px_22px_rgba(55,36,91,0.28)] transition-transform active:scale-95 hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
      style={{ bottom: 'calc(70px + env(safe-area-inset-bottom) + 12px)' }}
    >
      <Plus size={22} strokeWidth={2.5} aria-hidden="true" />
    </button>
    <nav aria-label="Primary navigation" className="fixed inset-x-0 bottom-0 z-[60] w-full select-none border-t border-[var(--app-border)] bg-[var(--surface-background)] pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(19,48,32,0.06)]">
      <div className="mx-auto grid h-[70px] w-full max-w-xl items-center px-1.5" style={{ gridTemplateColumns: `repeat(${renderedTabs.length}, minmax(0, 1fr))` }}>
        {renderedTabs.map((id) => {
          const { label, icon: Icon, matches } = tabs.find((tab) => tab.id === id)!;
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
    </>
  );
}
