import { useNavigate } from 'react-router-dom';
import { useDayflowStore } from '@/store/useDayflowStore';
import { getFontStackForTheme } from '@/utils/fontStack';

const colors = [
  { name: 'Forest', value: '#1B6B50' },
  { name: 'Ocean', value: '#2F8390' },
  { name: 'Sunset', value: '#C76E48' },
  { name: 'Plum', value: '#7854A8' },
];

const fonts = ['Plus Jakarta Sans', 'Inter', 'System Font'];

export default function ThemeScreen() {
  const navigate = useNavigate();
  const { theme, applyTheme } = useDayflowStore();
  const updateMode = (mode: 'light' | 'dark') => void applyTheme(mode, theme.primaryColor, theme.fontFamily);
  const updateColor = (color: string) => void applyTheme(theme.mode, color, theme.fontFamily);
  const updateFont = (font: string) => void applyTheme(theme.mode, theme.primaryColor, font);

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar relative flex flex-col px-5 pt-2 pb-[calc(96px+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between mb-5">
        <button onClick={() => navigate('/settings')} className="p-1.5 -ml-1.5 rounded-xl text-ink-900 hover:bg-brand-100/60 transition-colors" aria-label="Back">
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
        </button>
        <h1 className="text-[17px] font-bold text-ink-900">Appearance</h1>
      </div>

      <section className="mb-6">
        <h2 className="text-[12px] font-bold tracking-wide text-ink-500 mb-3">Display mode</h2>
        <div className="flex gap-3">
          {(['light', 'dark'] as const).map((mode) => (
            <button key={mode} type="button" aria-pressed={theme.mode === mode} onClick={() => updateMode(mode)}
              className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors ${theme.mode === mode ? 'bg-brand-600 text-white shadow-sm' : 'bg-[var(--app-soft-surface)] text-[var(--app-text)]'}`}>
              {mode === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </div>
      </section>

      <section className="mb-6">
        <h2 className="text-[12px] font-bold tracking-wide text-ink-500 mb-3">Accent color</h2>
        <div className="grid grid-cols-4 gap-3">
          {colors.map((color) => (
            <button key={color.value} type="button" onClick={() => updateColor(color.value)} aria-label={`Use ${color.name} color theme`}
              aria-pressed={theme.primaryColor === color.value} className="flex flex-col items-center gap-2 rounded-xl p-2 transition-colors hover:bg-[var(--app-soft-surface)]">
              <span className={`h-10 w-10 rounded-full border-2 ${theme.primaryColor === color.value ? 'border-white ring-2 ring-[var(--color-primary)]' : 'border-transparent'}`} style={{ backgroundColor: color.value }} />
              <span className="text-[10px] font-semibold text-[var(--app-text)]">{color.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="mb-6">
        <h2 className="text-[12px] font-bold tracking-wide text-ink-500 mb-3">Text style</h2>
        <div className="grid grid-cols-3 gap-2">
          {fonts.map((font) => (
            <button key={font} type="button" onClick={() => updateFont(font)} aria-pressed={theme.fontFamily === font}
              className={`min-h-11 rounded-xl border px-2 py-2 text-[11px] font-semibold transition-colors ${theme.fontFamily === font ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-[var(--app-border)] text-[var(--app-text)] hover:bg-[var(--app-soft-surface)]'}`}
              style={{ fontFamily: getFontStackForTheme(font) }}>
              {font === 'Plus Jakarta Sans' ? 'Default' : font}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-soft-surface)] p-4">
        <p className="mb-3 text-[11px] font-bold text-[var(--app-muted)]">Live preview · changes apply immediately</p>
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--surface-background)] p-3" style={{ fontFamily: getFontStackForTheme(theme.fontFamily) }}>
          <p className="text-sm font-bold text-[var(--app-text)]">DayFlow overview</p>
          <p className="mt-1 text-[11px] text-[var(--app-muted)]">Your schedule, spending and savings at a glance.</p>
          <span className="mt-3 inline-flex rounded-full px-3 py-1 text-[10px] font-bold text-white" style={{ backgroundColor: theme.primaryColor }}>Selected accent</span>
        </div>
      </section>
    </div>
  );
}
