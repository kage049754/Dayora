import { RouterProvider } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useDayflowStore } from '@/store/useDayflowStore';
import CenteredModal from '@/components/modals/CenteredModal';
import router from './router';
import { setRestoredCameraResult } from '@/features/schedule/services/cameraRecovery';
import { cleanupOrphanedTimetableImages } from '@/features/schedule/services/timetableImageStorage';
import { cancelDayoraNotifications, syncDayoraNotifications } from '@/features/notifications/services/localNotificationService';

const brandPalettes: Record<string, Record<string, string>> = {
  '#6D42EF': {
    50: '#F4F1FE', 100: '#EAE4FC', 200: '#D5C9FA', 300: '#B7A2F6',
    400: '#9170F2', 500: '#6D42EF', 600: '#6338E8', 700: '#5028CE', 800: '#4222A8',
  },
  '#6366F1': {
    50: '#EEF2FF', 100: '#E0E7FF', 200: '#C7D2FE', 300: '#A5B4FC',
    400: '#818CF8', 500: '#6366F1', 600: '#4F46E5', 700: '#4338CA', 800: '#3730A3',
  },
  '#A855F7': {
    50: '#FAF5FF', 100: '#F3E8FF', 200: '#E9D5FF', 300: '#D8B4FE',
    400: '#C084FC', 500: '#A855F7', 600: '#9333EA', 700: '#7E22CE', 800: '#6B21A8',
  },
  '#10B981': {
    50: '#ECFDF5', 100: '#D1FAE5', 200: '#A7F3D0', 300: '#6EE7B7',
    400: '#34D399', 500: '#10B981', 600: '#059669', 700: '#047857', 800: '#065F46',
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
  const rotationAnchorDate = useDayflowStore((state) => state.rotationAnchorDate);
  const [databaseReady, setDatabaseReady] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const isDark = theme.mode === 'dark';
    root.classList.toggle('dark', isDark);
    root.setAttribute('data-mode', theme.mode);
    root.style.colorScheme = theme.mode;
    root.style.setProperty('--app-background', isDark ? '#11101A' : '#F8F7FC');
    root.style.setProperty('--surface-background', isDark ? '#1D1A29' : '#FFFFFF');
    root.style.setProperty('--app-text', isDark ? '#F4F1FE' : '#191627');
    root.style.setProperty('--app-muted', isDark ? '#B7B1C9' : '#7B768F');
    root.style.setProperty('--app-border', isDark ? '#373247' : '#ECE8FA');
    root.style.setProperty('--app-soft-surface', isDark ? '#292538' : '#F4F1FE');
    root.style.setProperty('--app-soft-border', isDark ? '#39334D' : '#EAE4FC');

    const palette = brandPalettes[theme.primaryColor] ?? brandPalettes['#6D42EF'];
    Object.entries(palette).forEach(([shade, color]) => {
      root.style.setProperty(`--color-brand-${shade}`, toRgbChannels(color));
    });

    const fontStack = theme.fontFamily === 'System Font'
      ? 'system-ui, sans-serif'
      : `'${theme.fontFamily}', 'Inter', sans-serif`;
    root.style.setProperty('--font-sans', fontStack);
  }, [theme.mode, theme.primaryColor, theme.fontFamily]);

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
        if (Capacitor.isNativePlatform()) {
          await cleanupOrphanedTimetableImages().catch((error) => console.warn('Timetable picture cleanup deferred', error));
        }
        if (mounted) setDatabaseReady(true);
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

  return (
    <>
      <RouterProvider router={router} />
      <CenteredModal />
    </>
  );
};

export default App;
