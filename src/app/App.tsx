import { RouterProvider } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { useDayflowStore } from '@/store/useDayflowStore';
import { getFontStackForTheme } from '@/utils/fontStack';
import router from './router';
import { setRestoredCameraResult } from '@/features/schedule/services/cameraRecovery';
import { getPreference, savePreference } from '@/database/repositories/preferenceRepository';
import { cleanupOrphanedTimetableImages } from '@/features/schedule/services/timetableImageStorage';
import { cancelDayoraNotifications, syncDayoraNotifications } from '@/features/notifications/services/localNotificationService';
import { syncDayoraWidget } from '@/features/widget/services/widgetService';
import OnboardingExperience from '@/features/onboarding/OnboardingExperience';
interface DisplayModePlugin {
  setEdgeToEdge(options: { enabled: boolean; dark: boolean }): Promise<{ enabled: boolean }>;
}
const DisplayMode = registerPlugin<DisplayModePlugin>('DisplayMode');

const CenteredModal = lazy(() => import('@/components/modals/CenteredModal'));

const brandPalettes: Record<string, Record<string, string>> = {
  '#1B6B50': {
    50: '#EFF7F1', 100: '#DDEEE3', 200: '#B8DCC7', 300: '#89C3A1',
    400: '#4C976F', 500: '#1B6B50', 600: '#165B43', 700: '#124936', 800: '#0D3728',
  },
  '#2F8390': {
    50: '#EFF8F8', 100: '#D8EEEE', 200: '#B4DDDE', 300: '#81C2C6',
    400: '#4C9EA5', 500: '#2F8390', 600: '#246D79', 700: '#1C5862', 800: '#16444C',
  },
  '#C76E48': {
    50: '#FFF5EF', 100: '#FBE5D9', 200: '#F4C9B5', 300: '#E9A486',
    400: '#D98360', 500: '#C76E48', 600: '#AD5938', 700: '#8D452D', 800: '#6D3525',
  },
  '#7854A8': {
    50: '#F6F2FA', 100: '#E9DFF4', 200: '#D4C1E8', 300: '#B89AD7',
    400: '#9774C0', 500: '#7854A8', 600: '#65448F', 700: '#513775', 800: '#3E2A5A',
  },
};

const toRgbChannels = (hex: string) => {
  const value = hex.replace('#', '');
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return `${red} ${green} ${blue}`;
};

const App: React.FC = () => {
  const theme = useDayflowStore((state) => state.theme);
  const loadFromDatabase = useDayflowStore((state) => state.loadFromDatabase);
  const showToast = useDayflowStore((state) => state.showToast);
  const notificationsEnabled = useDayflowStore((state) => state.notificationsEnabled);
  const tasks = useDayflowStore((state) => state.tasks);
  const scheduleEvents = useDayflowStore((state) => state.scheduleEvents);
  const classSchedule = useDayflowStore((state) => state.classSchedule);
  const expenses = useDayflowStore((state) => state.expenses);
  const savingsGoals = useDayflowStore((state) => state.savingsGoals);
  const rotationAnchorDate = useDayflowStore((state) => state.rotationAnchorDate);
  const [databaseReady, setDatabaseReady] = useState(false);
  const [exitPromptOpen, setExitPromptOpen] = useState(false);
  const [skipExitPrompt, setSkipExitPrompt] = useState(false);

  useEffect(() => {
    let active = true;
    void getPreference('edge_to_edge_display').then(async (preference) => {
      const enabled = preference?.value === 'true';
      if (!active) return;
      document.documentElement.dataset.edgeToEdge = String(enabled);
      if (Capacitor.isNativePlatform()) {
        await DisplayMode.setEdgeToEdge({ enabled, dark: theme.mode === 'dark' });
      }
    }).catch((error) => console.warn('Could not restore display mode:', error));
    return () => { active = false; };
  }, [theme.mode]);

  useEffect(() => {
    if (brandPalettes[theme.primaryColor]) return;
    void useDayflowStore.getState().applyTheme(theme.mode, '#7854A8', theme.fontFamily);
  }, [theme.mode, theme.primaryColor, theme.fontFamily]);

  useEffect(() => {
    const root = document.documentElement;
    const isDark = theme.mode === 'dark';
    root.classList.toggle('dark', isDark);
    root.setAttribute('data-mode', theme.mode);
    root.style.colorScheme = theme.mode;
    root.style.setProperty('--app-background', isDark ? '#191323' : '#F7F4FB');
    root.style.setProperty('--surface-background', isDark ? '#241B31' : '#FFFFFF');
    root.style.setProperty('--app-text', isDark ? '#F3EDF9' : '#30243D');
    root.style.setProperty('--app-muted', isDark ? '#C4B9D0' : '#62586F');
    root.style.setProperty('--app-border', isDark ? '#40334F' : '#E8E0EF');
    root.style.setProperty('--app-soft-surface', isDark ? '#302440' : '#F0EAF6');
    root.style.setProperty('--app-soft-border', isDark ? '#49395A' : '#E3D8ED');

    const palette = brandPalettes[theme.primaryColor] ?? brandPalettes['#1B6B50'];
    root.style.setProperty('--color-primary', theme.primaryColor);
    Object.entries(palette).forEach(([shade, color]) => {
      root.style.setProperty(`--color-brand-${shade}`, toRgbChannels(color));
    });

    const fontStack = getFontStackForTheme(theme.fontFamily);
    root.style.setProperty('--font-sans', fontStack);
  }, [theme.mode, theme.primaryColor, theme.fontFamily]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    let exitConfirmationEnabled = true;
    let hasLiveExitPreferenceUpdate = false;
    const handleExitPreferenceChange = (event: Event) => {
      const enabled = (event as CustomEvent<{ enabled?: boolean }>).detail?.enabled;
      if (typeof enabled !== 'boolean') return;
      hasLiveExitPreferenceUpdate = true;
      exitConfirmationEnabled = enabled;
    };
    window.addEventListener('dayflow:exit-confirmation-changed', handleExitPreferenceChange);
    void getPreference('confirm_before_exit').then((preference) => {
      if (!hasLiveExitPreferenceUpdate) exitConfirmationEnabled = preference?.value !== 'false';
    }).catch((error) => console.warn('Could not load exit confirmation preference:', error));
    const listener = CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (!active) return;
      const path = router.state.location.pathname;
      const mainRoutes = ['/', '/wallet', '/tasks', '/schedule'];
      if (!mainRoutes.includes(path)) {
        if (canGoBack) router.navigate(-1);
        else if (path === '/settings') router.navigate('/profile');
        else router.navigate('/');
        return;
      }
      if (!exitConfirmationEnabled) {
        void CapacitorApp.exitApp();
        return;
      }
      setSkipExitPrompt(false);
      setExitPromptOpen(true);
    });
    return () => {
      active = false;
      window.removeEventListener('dayflow:exit-confirmation-changed', handleExitPreferenceChange);
      void listener.then((handle) => handle.remove());
    };
  }, []);

  const closeApplication = async () => {
    if (skipExitPrompt) {
      const saved = await savePreference('confirm_before_exit', 'false');
      if (!saved) {
        showToast('Could not save the exit preference. Please try again.');
        return;
      }
    }
    setExitPromptOpen(false);
    await CapacitorApp.exitApp();
  };

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    const listener = CapacitorApp.addListener('appRestoredResult', (event) => {
      if (event.pluginId !== 'Camera' || !['takePhoto', 'getPhoto'].includes(event.methodName)) return;
      if (!event.success) {
        useDayflowStore.getState().showToast('Camera selection did not finish. Please try again.');
        return;
      }
      const result = event.data as import('@capacitor/camera').MediaResult | undefined;
      if (!result?.uri) {
        useDayflowStore.getState().showToast('The camera result could not be recovered. Please take the picture again.');
        return;
      }
      let replaceId: number | undefined;
      try {
        const intent = localStorage.getItem('dayflow-picture-camera-intent');
        if (intent) replaceId = JSON.parse(intent).replaceId;
      } catch { /* ignore stale camera intent */ }
      localStorage.removeItem('dayflow-picture-camera-intent');
      setRestoredCameraResult(result, replaceId);
      void router.navigate('/schedule/pictures/add', { state: { replaceId } });
    });
    return () => {
      active = false;
      void listener.then((handle) => { if (!active) void handle.remove(); });
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const initDb = async () => {
      try {
        await loadFromDatabase();
        // Show first-run setup as soon as core records are ready; non-critical image cleanup runs afterward.
        if (mounted) setDatabaseReady(true);
        if (Capacitor.isNativePlatform()) {
          void cleanupOrphanedTimetableImages().catch((error) => console.warn('Timetable picture cleanup deferred', error));
        }
      } catch (error) {
        console.error('Initialization failed:', error);
        showToast('Database initialization failed. Please restart the application.');
      } finally {
        if (mounted) {
          // dbReady is no longer used; App always renders
        }
      }
    };
    initDb();
    return () => { mounted = false; };
  }, [loadFromDatabase, showToast]);

  useEffect(() => {
    if (!databaseReady || !Capacitor.isNativePlatform()) return;
    const sync = () => {
      if (!notificationsEnabled) {
        void cancelDayoraNotifications().catch((error) => console.warn('Notification cancellation deferred', error));
        return;
      }
      void syncDayoraNotifications(tasks, scheduleEvents, classSchedule, rotationAnchorDate).catch((error) => {
        console.error('Unable to synchronize local reminders:', error);
      });
    };
    sync();
    const listener = CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) sync();
    });
    return () => {
      void listener.then((handle) => handle.remove());
    };
  }, [databaseReady, notificationsEnabled, tasks, scheduleEvents, classSchedule, rotationAnchorDate]);


  useEffect(() => {
    if (!databaseReady || !Capacitor.isNativePlatform()) return;
    const refreshWidget = () => {
      void syncDayoraWidget({ tasks, classSchedule, expenses, savingsGoals, rotationAnchorDate })
        .catch((error) => console.warn('Home-screen widget refresh deferred:', error));
    };
    refreshWidget();
    window.addEventListener('dayora:widget-refresh', refreshWidget);
    window.addEventListener('dayora:budget-changed', refreshWidget);
    window.addEventListener('dayora:allowance-changed', refreshWidget);
    return () => {
      window.removeEventListener('dayora:widget-refresh', refreshWidget);
      window.removeEventListener('dayora:budget-changed', refreshWidget);
      window.removeEventListener('dayora:allowance-changed', refreshWidget);
    };
  }, [databaseReady, tasks, classSchedule, expenses, savingsGoals, rotationAnchorDate]);

  return (
    <>
      <div className="app-startup-enter min-h-0 flex-1 flex flex-col">
        <RouterProvider router={router} />
      </div>
      <Suspense fallback={null}><CenteredModal /></Suspense>
      {exitPromptOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/55 px-6" role="dialog" aria-modal="true" aria-labelledby="exit-app-title">
          <div className="w-full max-w-[340px] rounded-[22px] bg-[var(--surface-background)] p-5 shadow-2xl">
            <h2 id="exit-app-title" className="text-[16px] font-extrabold text-[var(--app-text)]">Close DayFlow?</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-[var(--app-muted)]">Are you sure you want to close the app?</p>
            <label className="mt-4 flex min-h-10 items-center gap-2 text-[11px] text-[var(--app-text)]">
              <input type="checkbox" checked={skipExitPrompt} onChange={(event) => setSkipExitPrompt(event.target.checked)} className="h-4 w-4 accent-[var(--color-primary)]" />
              Don't ask me this question again
            </label>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setExitPromptOpen(false)} className="min-h-11 flex-1 rounded-xl border border-[var(--app-border)] text-[12px] font-bold text-[var(--app-text)]">Cancel</button>
              <button type="button" onClick={() => void closeApplication()} className="min-h-11 flex-1 rounded-xl bg-brand-600 text-[12px] font-bold text-white">Close app</button>
            </div>
          </div>
        </div>
      )}
      <OnboardingExperience ready={databaseReady} />
    </>
  );
};

export default App;
