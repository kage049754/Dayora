import appLogo from '@/assets/logo/appLogo.png';

interface ApplicationHeaderProps {
  showOfflineStatus?: boolean;
  centerBranding?: boolean;
}

export function ApplicationHeader({ showOfflineStatus = false, centerBranding = false }: ApplicationHeaderProps) {
  return (
    <header className={`box-border flex h-[calc(52px+env(safe-area-inset-top))] shrink-0 items-center bg-[var(--app-background)] px-4 pt-[env(safe-area-inset-top)] ${centerBranding ? 'justify-center' : 'justify-between'}`}>
      <div className="flex min-w-0 items-center gap-2.5">
        <img src={appLogo} alt="" className="block h-9 w-9 shrink-0 rounded-lg object-cover" />
        <div className={`flex min-w-0 flex-col leading-none ${centerBranding ? 'text-center' : ''}`}>
          <span className="text-[16px] font-bold text-ink-900 dark:text-[#F4F1FE]">Dayflow</span>
          <span className="mt-1 text-[9px] text-ink-500 dark:text-[#B7B1C9]">Plan · Track · Achieve</span>
        </div>
      </div>
      {showOfflineStatus && (
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#E7F8EE] px-2.5 py-1 text-[10px] font-bold text-[#16864B]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#18A058]" /> Offline
        </span>
      )}
    </header>
  );
}
