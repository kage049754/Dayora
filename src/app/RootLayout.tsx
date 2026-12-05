import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BottomNavigation } from '@/components/ui/BottomNavigation';
import { Toast } from '@/components/ui/Toast';
import { useDayflowStore } from '@/store/useDayflowStore';
import { ApplicationHeader } from '@/components/layout/ApplicationHeader';

export default function RootLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const showApplicationHeader = ['/', '/wallet', '/savings', '/tasks', '/schedule', '/settings'].includes(location.pathname);

  const toastMessage = useDayflowStore((state) => state.toastMessage);
  const toastVisible = useDayflowStore((state) => state.toastVisible);
  const openModal = useDayflowStore((state) => state.openModal);
  const dismissToast = useDayflowStore((state) => state.dismissToast);

  return (
    <div className="app-viewport-height flex min-h-0 w-full flex-col overflow-hidden bg-[#F8F7FC]">
      {showApplicationHeader && (
        <ApplicationHeader
          showOfflineStatus={location.pathname === '/'}
          centerBranding={false}
          onAddNew={() => {
            if (location.pathname === '/wallet') openModal('expense');
            else if (location.pathname === '/savings') openModal('savings');
            else if (location.pathname === '/tasks') openModal('task');
            else if (location.pathname === '/schedule') openModal('event');
            else openModal('menu');
          }}
        />
      )}
      <main className="relative flex min-h-0 w-full max-w-none flex-1 flex-col">
        <Outlet />
      </main>
      <BottomNavigation
        onTabChange={(tab) => {
          const pathMap: Record<string, string> = {
            home: '/',
            wallet: '/wallet',
            savings: '/savings',
            tasks: '/tasks',
            schedule: '/schedule',
          };
          navigate(pathMap[tab]);
        }}
      />
      <Toast
        message={toastMessage}
        visible={toastVisible}
        onDismiss={dismissToast}
      />
    </div>
  );
}
