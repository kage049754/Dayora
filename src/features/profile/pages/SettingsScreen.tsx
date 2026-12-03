import { useNavigate } from 'react-router-dom';
import { Archive, ChevronRight, Database, Palette, RotateCcw } from 'lucide-react';
import { BenjuAvatar } from '@/components/ui/BrandAssets';
import { useDayflowStore } from '@/store/useDayflowStore';

export default function SettingsScreen() {
  const navigate = useNavigate();
  const theme = useDayflowStore((state) => state.theme);
  const profileName = useDayflowStore((state) => state.profileName);

  return (
    <div className="screen-content-natural relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F8F7FC] px-5 pt-5 pb-[calc(112px+env(safe-area-inset-bottom))] no-scrollbar">
      <header className="mb-5">
        <h1 className="text-[20px] font-extrabold text-ink-900">Settings</h1>
        <p className="mt-1 text-[11px] text-ink-500">Personalize Dayflow on this device</p>
      </header>

      <section className="mb-5">
        <button
          onClick={() => navigate('/profile')}
          className="flex w-full items-center gap-3 rounded-[20px] border border-[#ECE8FA] bg-white p-3.5 text-left shadow-card transition-colors hover:border-brand-200"
        >
          <span className="rounded-full bg-brand-50 p-1 ring-1 ring-[#EAE4FC]">
            <BenjuAvatar className="h-11 w-11" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-bold text-ink-900">{profileName}</span>
            <span className="mt-1 block text-[11px] text-ink-500">Edit profile name</span>
          </span>
          <ChevronRight className="h-4 w-4 text-ink-400" />
        </button>
      </section>

      <section className="mb-5">
        <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-500">Appearance</p>
        <button
          onClick={() => navigate('/theme')}
          className="w-full rounded-[20px] border border-[#ECE8FA] bg-white p-4 text-left shadow-card transition-colors hover:border-brand-200"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[15px] bg-brand-50 text-brand-600">
              <Palette className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-bold text-ink-900">Theme and colors</span>
              <span className="mt-1 block text-[11px] text-ink-500">
                {theme.mode === 'dark' ? 'Dark mode' : 'Light mode'} · Font and accent color
              </span>
            </span>
            <span className="h-5 w-5 rounded-full ring-2 ring-white shadow-sm" style={{ backgroundColor: theme.primaryColor }} />
            <ChevronRight className="h-4 w-4 text-ink-400" />
          </div>
        </button>
      </section>

      <section className="mb-5">
        <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-500">Data</p>
        <div className="overflow-hidden rounded-[20px] border border-[#ECE8FA] bg-white shadow-card">
          <div className="flex items-center gap-3 border-b border-[#F0EDF8] p-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-[15px] bg-brand-50 text-brand-600">
              <Database className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-[13px] font-bold text-ink-900">On-device storage</span>
              <span className="mt-1 block text-[11px] text-ink-500">Your records stay on this device</span>
            </span>
          </div>
          <div className="divide-y divide-[#F0EDF8] px-2">
            <div className="flex min-h-[58px] items-center gap-3 px-2.5 py-2.5 text-ink-400">
              <Archive className="h-[18px] w-[18px]" />
              <span className="flex-1 text-[12px] font-semibold">Backup data</span>
              <span className="rounded-full bg-brand-50 px-2 py-1 text-[9px] font-semibold text-ink-500">Soon</span>
            </div>
            <div className="flex min-h-[58px] items-center gap-3 px-2.5 py-2.5 text-ink-400">
              <RotateCcw className="h-[18px] w-[18px]" />
              <span className="flex-1 text-[12px] font-semibold">Restore data</span>
              <span className="rounded-full bg-brand-50 px-2 py-1 text-[9px] font-semibold text-ink-500">Soon</span>
            </div>
          </div>
        </div>
      </section>

      <div className="rounded-[18px] border border-[#ECE8FA] bg-white/70 px-4 py-3 text-center">
        <p className="text-[11px] font-semibold text-ink-700">Dayflow v1.0.6</p>
        <p className="mt-1 text-[10px] text-ink-500">Offline personal planning on one device</p>
      </div>
    </div>
  );
}
