import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useDayflowStore } from '@/store/useDayflowStore';

const colors = [
  { name: 'Forest', value: '#1B6B50', color: '#1B6B50' },
  { name: 'Ocean', value: '#2F8390', color: '#2F8390' },
  { name: 'Sunset', value: '#C76E48', color: '#C76E48' },
  { name: 'Plum', value: '#7854A8', color: '#7854A8' },
];

const fonts = ['Plus Jakarta Sans', 'Inter', 'System Font'];

const fontFamilyForOption = (font: string) => {
  if (font === 'Plus Jakarta Sans') return 'Plus Jakarta Sans Variable';
  if (font === 'Inter') return 'Inter Variable';
  return 'system-ui';
};

export default function ThemeScreen() {
  const navigate = useNavigate();
  const {
    theme,
    applyTheme,
  } = useDayflowStore();
  const [draftTheme, setDraftTheme] = useState(theme);

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar relative flex flex-col px-5 pt-2 pb-[calc(96px+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={() => navigate('/settings')}
          className="p-1.5 -ml-1.5 rounded-xl text-ink-900 hover:bg-brand-100/60 transition-colors"
          aria-label="Back"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </button>
        <h1 className="text-[17px] font-bold text-ink-900">Theme Customization</h1>
      </div>

      <div className="mb-6">
        <h3 className="text-[12px] font-bold tracking-wide text-ink-500 mb-3">Appearance Mode</h3>
        <div className="flex gap-3">
          <button
            key="light"
            aria-pressed={draftTheme.mode === 'light'}
            onClick={() => setDraftTheme((current) => ({ ...current, mode: 'light' }))}
            className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition-colors ${
              draftTheme.mode === 'light'
                ? 'bg-brand-600 text-white'
                : 'bg-[#F4F1FE] text-ink-900 hover:bg-brand-50/80'
            }`}
          >
            Light Mode
          </button>
          <button
            key="dark"
            aria-pressed={draftTheme.mode === 'dark'}
            onClick={() => setDraftTheme((current) => ({ ...current, mode: 'dark' }))}
            className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition-colors ${
              draftTheme.mode === 'dark'
                ? 'bg-brand-600 text-white'
                : 'bg-[#F4F1FE] text-ink-900 hover:bg-brand-50/80'
            }`}
          >
            Dark Mode
          </button>
        </div>
        <p className="text-xs text-ink-400 mt-2">Choose Light Mode or Dark Mode</p>
      </div>

      <div className="mb-6">
        <h3 className="text-semibold text-ink-500 mb-3">Accent Color</h3>
        <div className="grid grid-cols-4 gap-2">
          {colors.map((c) => (
            <div key={c.value} className="flex min-w-0 flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setDraftTheme((current) => ({ ...current, primaryColor: c.value }))}
                aria-label={`Use ${c.name} color theme`}
                aria-pressed={draftTheme.primaryColor === c.value}
                title={c.name}
                className={`h-11 w-11 rounded-full border-2 transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
                  draftTheme.primaryColor === c.value
                    ? 'border-white ring-2 ring-brand-600 scale-110'
                    : 'border-transparent'
                }`}
                style={{ backgroundColor: c.color }}
              />
              <span className="text-center text-[10px] font-semibold text-ink-500">{c.name}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-ink-400 mt-2">Select accent color</p>
      </div>

      <div className="mb-6">
        <h3 className="text-semibold text-ink-500 mb-3">Font</h3>
        <div className="grid grid-cols-3 gap-2">
          {fonts.map((f) => (
            <button
              key={f}
              onClick={() => setDraftTheme((current) => ({ ...current, fontFamily: f }))}
              aria-pressed={draftTheme.fontFamily === f}
              className={`rounded-lg text-sm font-medium transition-all ${
                draftTheme.fontFamily === f
                  ? 'bg-brand-600 text-white border-white ring-1'
                  : 'text-ink-900 hover:bg-brand-50/60 border-transparent'
              } border-[1px]`}
              style={{ fontFamily: fontFamilyForOption(f) }}
            >
              {f}
            </button>
          ))}
        </div>
        <p className="text-xs text-ink-400 mt-2">Select font family</p>
      </div>

      <div className="mt-auto">
        <div
          className="mb-6 rounded-xl border p-4"
          style={{
            backgroundColor: draftTheme.mode === 'dark' ? '#22372C' : '#ECF3ED',
            borderColor: draftTheme.mode === 'dark' ? '#354E40' : '#D8E7DB',
          }}
        >
          <p className="mb-2 text-xs font-semibold" style={{ color: draftTheme.mode === 'dark' ? '#A4B6AA' : '#687D72' }}>Live Preview</p>
          <div
            className="rounded-lg p-3"
            style={{
              backgroundColor: draftTheme.mode === 'dark' ? '#192720' : '#FFFFFF',
              color: draftTheme.mode === 'dark' ? '#EEF5F0' : '#183126',
              fontFamily: fontFamilyForOption(draftTheme.fontFamily),
            }}
          >
            <p className="mb-1 text-sm font-medium">Sample text</p>
            <span
              className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
              style={{ backgroundColor: draftTheme.primaryColor }}
            >
              Accent preview
            </span>
            <p className="mt-2 text-[11px]" style={{ color: draftTheme.mode === 'dark' ? '#A4B6AA' : '#687D72' }}>₱0.00 · Today</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => {
              applyTheme(draftTheme.mode, draftTheme.primaryColor, draftTheme.fontFamily);
              navigate('/settings');
            }}
            className="flex-1 rounded-xl py-3 bg-brand-600 text-white font-bold transition-colors active:scale-[0.985]"
          >
            Apply
          </button>
          <button
            onClick={() => navigate('/settings')}
            className="flex-1 rounded-xl py-3 bg-gray-200 text-ink-900 font-bold transition-colors active:scale-[0.985]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
