import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BenjuAvatar } from '@/components/ui/BrandAssets';
import { Check, ChevronLeft, ChevronRight, Info, Pencil, Settings2, X, CircleHelp } from 'lucide-react';
import { useDayflowStore } from '@/store/useDayflowStore';

interface MenuItem {
  label: string;
  action: () => void;
  icon: React.ReactNode;
  disabled?: boolean;
  soon?: boolean;
}

export default function ProfileScreen() {
  const navigate = useNavigate();
  const profileName = useDayflowStore((state) => state.profileName);
  const setProfileName = useDayflowStore((state) => state.setProfileName);
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profileName);
  const [infoDialog, setInfoDialog] = useState<'about' | 'help' | null>(null);

  const menuItems: MenuItem[] = [
    {
      label: 'Settings',
      action: () => navigate('/settings'),
      icon: <Settings2 className="w-[18px] h-[18px]" strokeWidth={1.9} />,
    },
    {
      label: 'About DayFlow',
      action: () => setInfoDialog('about'),
      icon: <Info className="w-[18px] h-[18px]" strokeWidth={1.9} />,
    },
    {
      label: 'Help & Support',
      action: () => setInfoDialog('help'),
      icon: <CircleHelp className="w-[18px] h-[18px]" strokeWidth={1.9} />,
    },
  ];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar relative flex flex-col justify-between bg-[#F8F7FC] px-5 pt-3 pb-[calc(112px+env(safe-area-inset-bottom))]">
      <header className="grid grid-cols-[44px_1fr_44px] items-center mb-4">
        <button
          onClick={() => navigate('/settings')}
          className="w-10 h-10 -ml-1 rounded-xl text-ink-900 hover:bg-brand-100/60 transition-colors flex items-center justify-center"
          aria-label="Back to settings"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className="text-[18px] font-extrabold text-ink-900 text-center">Profile</h1>
        <span aria-hidden="true" />
      </header>
      <div>
        <div className="flex flex-col items-center text-center mb-6">
          <div className="p-1 rounded-full bg-white shadow-card ring-1 ring-[#EAE4FC] mb-2.5">
            <BenjuAvatar className="w-[72px] h-[72px]" />
          </div>
          {isEditingName ? (
            <form
              className="w-full max-w-[280px]"
              onSubmit={async (event) => {
                event.preventDefault();
                if (await setProfileName(nameDraft)) setIsEditingName(false);
              }}
            >
              <label htmlFor="profile-name" className="sr-only">Profile name</label>
              <input
                id="profile-name"
                value={nameDraft}
                maxLength={40}
                onChange={(event) => setNameDraft(event.target.value)}
                className="w-full rounded-xl border border-[#EAE4FC] bg-white px-3 py-2 text-center text-[15px] font-bold text-ink-900 outline-none focus:ring-2 focus:ring-brand-500"
                autoFocus
              />
              <div className="mt-2 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => { setNameDraft(profileName); setIsEditingName(false); }}
                  className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-ink-500 hover:bg-brand-50"
                >
                  <X className="h-3.5 w-3.5" /> Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-brand-700"
                >
                  <Check className="h-3.5 w-3.5" /> Save name
                </button>
              </div>
            </form>
          ) : (
            <div className="flex items-center gap-2">
              <h1 className="text-[17px] font-extrabold leading-tight text-ink-900">{profileName || 'Name not set'}</h1>
              <button
                onClick={() => { setNameDraft(profileName); setIsEditingName(true); }}
                className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50"
                aria-label="Edit profile name"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <p className="text-[11px] font-medium text-ink-500 mt-1">Local Device Storage · Offline Mode</p>
        </div>

        <div className="bg-white rounded-[22px] border border-[#ECE8FA] divide-y divide-[#F0EDF8] overflow-hidden shadow-card px-2">
          {menuItems.map((item) => (
            <button
              key={item.label}
              onClick={() => item.action()}
              disabled={item.disabled}
              className={`w-full grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 py-2.5 px-2.5 min-h-[60px] text-left transition-colors ${
                item.disabled
                  ? 'text-[#8D879F] cursor-not-allowed'
                  : 'text-ink-900 hover:bg-brand-50/60'
              }`}
            >
              <span className={`w-10 h-10 rounded-[14px] bg-[#F4F1FE] flex items-center justify-center shrink-0 ${item.disabled ? 'text-[#8D879F]' : 'text-brand-600'}`}>
                {item.icon}
              </span>
              <span className={`min-w-0 text-[13px] font-semibold ${item.disabled ? 'text-[#8D879F]' : 'text-ink-900'}`}>{item.label}</span>
              {item.soon ? (
                <span className="rounded-full bg-[#F4F1FE] px-2 py-1 text-[9px] font-semibold text-[#7B768F]">Soon</span>
              ) : (
                <ChevronRight className="w-4 h-4 text-ink-400" strokeWidth={1.9} />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-4">
        <div className="text-center text-[11px] font-medium text-ink-400 mt-4">
          DayFlow v1.0.7
        </div>
      </div>

      {infoDialog && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/45 px-5 py-8" onMouseDown={(event) => { if (event.target === event.currentTarget) setInfoDialog(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="profile-info-title" className="w-full max-w-sm rounded-[24px] border border-[var(--app-border)] bg-[var(--surface-background)] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 id="profile-info-title" className="text-[16px] font-extrabold text-ink-900">{infoDialog === 'about' ? 'About DayFlow' : 'Help & Support'}</h2>
              <button type="button" onClick={() => setInfoDialog(null)} aria-label="Close dialog" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-500 hover:bg-[var(--app-soft-surface)]">×</button>
            </div>
            {infoDialog === 'about' ? (
              <div className="mt-3 space-y-2 text-[12px] leading-relaxed text-ink-500">
                <p className="font-bold text-ink-900">DayFlow · Version 1.0.7</p>
                <p>Offline-first personal planning for schedules, tasks, spending and savings. Your planner records are stored locally on this device.</p>
                <p>No account, cloud sync or paid API is required for core planning features.</p>
              </div>
            ) : (
              <div className="mt-3 space-y-3 text-[12px] leading-relaxed text-ink-500">
                <p>Use Settings to export a backup before reinstalling or moving devices. Allow notifications in Android Settings if reminders do not appear.</p>
                <p>For a bug report or feature request, open the DayFlow GitHub issue tracker.</p>
                <a href="https://github.com/kage049754/Dayora/issues" target="_blank" rel="noreferrer" className="inline-flex min-h-[42px] items-center rounded-xl bg-brand-600 px-4 py-2 text-[11px] font-bold text-white">Open support page</a>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
