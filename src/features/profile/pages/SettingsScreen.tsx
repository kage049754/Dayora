import { useEffect, useRef, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { useNavigate } from 'react-router-dom';
import { Archive, ChevronRight, Database, Palette, RotateCcw, Download, Upload, Bell, ShieldCheck, Smartphone, RefreshCw, ArrowUp, ArrowDown, Eye, EyeOff, LayoutGrid, Activity, Trash2 } from 'lucide-react';
import { useDayflowStore } from '@/store/useDayflowStore';
import { createBackup, restoreBackup, validateBackup, deleteAllLocalData } from '@/database/backupService';
import { writeAndVerifyBackupFile } from '@/database/backupFileWriter';
import { requestLocalNotificationPermission, sendTestNotification } from '@/features/notifications/services/localNotificationService';
import { configureDayflowWidget, syncDayoraWidget, type DayflowWidgetMode } from '@/features/widget/services/widgetService';
import { clearActivityLog, pruneActivityLog } from '@/database/repositories/activityLogRepository';
import { getPreference, savePreference } from '@/database/repositories/preferenceRepository';

interface BackupFilePlugin {
  save(options: { filename: string; content: string }): Promise<{ uri: string; size: number; path: string }>;
}

const BackupFile = registerPlugin<BackupFilePlugin>('BackupFile');

type NavigationTab = 'home' | 'schedule' | 'tasks' | 'wallet';

interface DisplayModePlugin {
  setEdgeToEdge(options: { enabled: boolean; dark: boolean }): Promise<{ enabled: boolean }>;
}

const DisplayMode = registerPlugin<DisplayModePlugin>('DisplayMode');
type SettingsTab = 'appearance' | 'recovery' | 'classes' | 'activity';
const DEFAULT_NAVIGATION_ORDER: NavigationTab[] = ['home', 'schedule', 'tasks', 'wallet'];

export default function SettingsScreen() {
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const [activeSettingsTab, setActiveSettingsTab] = useState<SettingsTab>('appearance');
  const [edgeToEdgeEnabled, setEdgeToEdgeEnabled] = useState(false);
  const [displayModeBusy, setDisplayModeBusy] = useState(false);
  const [gridStartHour, setGridStartHour] = useState(() => { const raw = window.localStorage.getItem('dayflow-week-grid-start'); const value = raw === null ? 7 : Number(raw); return Number.isInteger(value) && value >= 0 && value <= 22 ? value : 7; });
  const [gridEndHour, setGridEndHour] = useState(() => { const raw = window.localStorage.getItem('dayflow-week-grid-end'); const value = raw === null ? 19 : Number(raw); return Number.isInteger(value) && value > gridStartHour && value <= 24 ? value : Math.min(24, gridStartHour + 12); });
  const [backupBusy, setBackupBusy] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [widgetBusy, setWidgetBusy] = useState(false);
  const [widgetMode, setWidgetMode] = useState<DayflowWidgetMode>('overview');
  const [widgetHideMoney, setWidgetHideMoney] = useState(false);
  const [confirmBeforeExit, setConfirmBeforeExit] = useState(true);
  const [exitSettingBusy, setExitSettingBusy] = useState(false);
  const [activityRetention, setActivityRetention] = useState('500');
  const [activityBusy, setActivityBusy] = useState(false);
  const [deleteAllCountdown, setDeleteAllCountdown] = useState<number | null>(null);
  const [deleteAllBusy, setDeleteAllBusy] = useState(false);
  const [navigationOrder, setNavigationOrder] = useState<NavigationTab[]>(DEFAULT_NAVIGATION_ORDER);
  const [hiddenNavigationTabs, setHiddenNavigationTabs] = useState<NavigationTab[]>([]);
  const [navigationBusy, setNavigationBusy] = useState(false);
  const theme = useDayflowStore((state) => state.theme);
  const showToast = useDayflowStore((state) => state.showToast);
  const loadFromDatabase = useDayflowStore((state) => state.loadFromDatabase);
  const notificationsEnabled = useDayflowStore((state) => state.notificationsEnabled);
  const setNotificationsEnabled = useDayflowStore((state) => state.setNotificationsEnabled);

  useEffect(() => {
    let active = true;
    void getPreference('confirm_before_exit').then((preference) => {
      if (active) setConfirmBeforeExit(preference?.value !== 'false');
    }).catch((error) => console.warn('Could not load exit confirmation setting:', error));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([getPreference('widget_mode'), getPreference('widget_hide_money')]).then(([mode, hideMoney]) => {
      if (!active) return;
      const allowed: DayflowWidgetMode[] = ['overview', 'classes', 'tasks', 'wallet', 'savings'];
      const savedMode = allowed.includes(mode?.value as DayflowWidgetMode) ? mode!.value as DayflowWidgetMode : 'overview';
      const savedHideMoney = hideMoney?.value === 'true';
      setWidgetMode(savedMode);
      setWidgetHideMoney(savedHideMoney);
      void configureDayflowWidget(savedMode, savedHideMoney).catch((error) => console.warn('Could not restore widget options:', error));
    }).catch((error) => console.warn('Could not load widget options:', error));
    return () => { active = false; };
  }, []);

  const updateWidgetOptions = async (mode: DayflowWidgetMode, hideMoney: boolean) => {
    try {
      const [modeSaved, privacySaved] = await Promise.all([
        savePreference('widget_mode', mode),
        savePreference('widget_hide_money', String(hideMoney)),
      ]);
      if (!modeSaved || !privacySaved) throw new Error('Widget settings could not be saved.');
      await configureDayflowWidget(mode, hideMoney);
      setWidgetMode(mode);
      setWidgetHideMoney(hideMoney);
      showToast('Home-screen widget settings updated.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not update widget settings.');
    }
  };

  const updateExitConfirmation = async (enabled: boolean) => {
    setExitSettingBusy(true);
    try {
      if (!await savePreference('confirm_before_exit', String(enabled))) throw new Error('Exit preference could not be saved.');
      setConfirmBeforeExit(enabled);
      window.dispatchEvent(new CustomEvent('dayflow:exit-confirmation-changed', { detail: { enabled } }));
      showToast(enabled ? 'Exit confirmation enabled.' : 'Back button will close DayFlow without asking.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not update exit preference.');
    } finally { setExitSettingBusy(false); }
  };

  useEffect(() => {
    if (deleteAllCountdown === null || deleteAllCountdown <= 0) return;
    const timeout = window.setTimeout(() => {
      setDeleteAllCountdown((current) => current === null ? null : Math.max(0, current - 1));
    }, 1000);
    return () => window.clearTimeout(timeout);
  }, [deleteAllCountdown]);

  useEffect(() => {
    let active = true;
    void getPreference('activity_log_retention_limit').then(async (preference) => {
      const saved = preference?.value ?? '500';
      const parsed = Number(saved);
      const safe = [100, 250, 500, 1000].includes(parsed) ? String(parsed) : '500';
      if (active) setActivityRetention(safe);
      if (saved !== safe) await savePreference('activity_log_retention_limit', safe);
      await pruneActivityLog(Number(safe));
    }).catch((error) => console.warn('Could not load activity history settings:', error));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      getPreference('bottom_navigation_order'),
      getPreference('bottom_navigation_hidden'),
    ]).then(([orderPreference, hiddenPreference]) => {
      if (!active) return;
      if (orderPreference?.value) {
        try {
          const parsed: unknown = JSON.parse(orderPreference.value);
          if (Array.isArray(parsed)) {
            const valid = parsed.filter((item): item is NavigationTab => DEFAULT_NAVIGATION_ORDER.includes(item as NavigationTab));
            setNavigationOrder([...new Set(valid), ...DEFAULT_NAVIGATION_ORDER.filter((item) => !valid.includes(item))]);
          }
        } catch { /* Keep the default order when stored preferences are invalid. */ }
      }
      if (hiddenPreference?.value) {
        try {
          const parsed: unknown = JSON.parse(hiddenPreference.value);
          if (Array.isArray(parsed)) setHiddenNavigationTabs(parsed.filter((item): item is NavigationTab => DEFAULT_NAVIGATION_ORDER.includes(item as NavigationTab) && item !== 'home'));
        } catch { /* Keep all tabs visible when stored preferences are invalid. */ }
      }
    }).catch((error) => console.warn('Could not load navigation preferences:', error));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void getPreference('edge_to_edge_display').then(async (preference) => {
      const enabled = preference?.value === 'true';
      if (!active) return;
      setEdgeToEdgeEnabled(enabled);
      document.documentElement.dataset.edgeToEdge = String(enabled);
      if (Capacitor.isNativePlatform()) {
        await DisplayMode.setEdgeToEdge({ enabled, dark: theme.mode === 'dark' });
      }
    }).catch((error) => console.warn('Could not load display mode:', error));
    return () => { active = false; };
  }, [theme.mode]);

  const updateEdgeToEdge = async (enabled: boolean) => {
    if (displayModeBusy) return;
    setDisplayModeBusy(true);
    try {
      if (!await savePreference('edge_to_edge_display', String(enabled))) {
        throw new Error('Display setting could not be saved.');
      }
      if (Capacitor.isNativePlatform()) {
        await DisplayMode.setEdgeToEdge({ enabled, dark: theme.mode === 'dark' });
      }
      document.documentElement.dataset.edgeToEdge = String(enabled);
      setEdgeToEdgeEnabled(enabled);
      showToast(enabled
        ? 'Edge-to-edge enabled. DayFlow can use the area around your phone notch.'
        : 'Safe display enabled. DayFlow stays below the status bar.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not update display mode.');
    } finally {
      setDisplayModeBusy(false);
    }
  };

  const updateGridStartHour = (value: number) => {
    const next = Math.min(22, Math.max(0, Math.min(value, gridEndHour - 1)));
    setGridStartHour(next);
    window.localStorage.setItem('dayflow-week-grid-start', String(next));
  };

  const updateGridEndHour = (value: number) => {
    const next = Math.min(24, Math.max(gridStartHour + 1, value));
    setGridEndHour(next);
    window.localStorage.setItem('dayflow-week-grid-end', String(next));
  };

  const navigationLabels: Record<NavigationTab, string> = {
    home: 'Home',
    schedule: 'Schedule',
    tasks: 'Tasks',
    wallet: 'Wallet',
  };

  const saveNavigationPreferences = async (order: NavigationTab[], hidden: NavigationTab[]) => {
    setNavigationBusy(true);
    try {
      const [orderSaved, hiddenSaved] = await Promise.all([
        savePreference('bottom_navigation_order', JSON.stringify(order)),
        savePreference('bottom_navigation_hidden', JSON.stringify(hidden)),
      ]);
      if (!orderSaved || !hiddenSaved) throw new Error('Navigation preferences could not be saved.');
      setNavigationOrder(order);
      setHiddenNavigationTabs(hidden);
      window.dispatchEvent(new CustomEvent('dayflow:navigation-preferences-changed', { detail: { order, hidden } }));
      showToast('Navigation updated.');
    } catch (error) {
      console.error('Could not save navigation preferences:', error);
      showToast(error instanceof Error ? error.message : 'Could not update navigation.');
    } finally { setNavigationBusy(false); }
  };

  const moveNavigationTab = (tab: NavigationTab, direction: -1 | 1) => {
    const index = navigationOrder.indexOf(tab);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= navigationOrder.length) return;
    const next = [...navigationOrder];
    [next[index], next[target]] = [next[target], next[index]];
    void saveNavigationPreferences(next, hiddenNavigationTabs);
  };

  const toggleNavigationTab = (tab: NavigationTab) => {
    if (tab === 'home') return;
    const nextHidden = hiddenNavigationTabs.includes(tab)
      ? hiddenNavigationTabs.filter((item) => item !== tab)
      : [...hiddenNavigationTabs, tab];
    if (DEFAULT_NAVIGATION_ORDER.length - nextHidden.length < 2) {
      showToast('Keep at least two navigation tabs visible.');
      return;
    }
    void saveNavigationPreferences(navigationOrder, nextHidden);
  };

  const resetNavigation = () => void saveNavigationPreferences(DEFAULT_NAVIGATION_ORDER, []);

  const clearActivityHistory = async () => {
    if (activityBusy || !window.confirm('Clear all activity history? This cannot be undone.')) return;
    setActivityBusy(true);
    try {
      const deleted = await clearActivityLog();
      showToast(deleted > 0 ? `Cleared ${deleted.toLocaleString()} activity history entries.` : 'Activity history is already empty.');
    } catch (error) {
      console.error('Unable to clear activity history:', error);
      showToast(error instanceof Error ? error.message : 'Could not clear activity history.');
    } finally { setActivityBusy(false); }
  };

  const updateActivityRetention = async (value: string) => {
    if (![100, 250, 500, 1000].includes(Number(value))) return;
    setActivityBusy(true);
    try {
      if (!await savePreference('activity_log_retention_limit', value)) throw new Error('Retention setting could not be saved.');
      await pruneActivityLog(Number(value));
      setActivityRetention(value);
      showToast(`Activity history now keeps the latest ${Number(value).toLocaleString()} entries.`);
    } catch (error) {
      console.error('Unable to update activity history retention:', error);
      showToast(error instanceof Error ? error.message : 'Could not update activity history settings.');
    } finally { setActivityBusy(false); }
  };

  const beginDeleteAllData = () => {
    if (deleteAllBusy || backupBusy || restoreBusy) return;
    setDeleteAllCountdown(3);
  };

  const cancelDeleteAllData = () => {
    if (!deleteAllBusy) setDeleteAllCountdown(null);
  };

  const confirmDeleteAllData = async () => {
    if (deleteAllCountdown !== 0 || deleteAllBusy) return;
    setDeleteAllBusy(true);
    try {
      await deleteAllLocalData();
      window.localStorage.removeItem('dayflow-week-grid-start');
      window.localStorage.removeItem('dayflow-week-grid-end');
      await loadFromDatabase(true);
      setDeleteAllCountdown(null);
      showToast('All DayFlow data was deleted from this device.');
    } catch (error) {
      console.error('Unable to delete all local data:', error);
      showToast(error instanceof Error ? error.message : 'Could not delete all data. Your remaining records were not intentionally cleared.');
    } finally {
      setDeleteAllBusy(false);
    }
  };

  const toggleNotifications = async () => {
    setNotificationBusy(true);
    try {
      if (notificationsEnabled) {
        const saved = await setNotificationsEnabled(false);
        if (!saved) throw new Error('Notification setting could not be saved.');
        showToast('Local reminders disabled.');
        return;
      }
      const granted = await requestLocalNotificationPermission();
      if (!granted) {
        showToast('Notification permission was not granted. Enable it in Android Settings and try again.');
        return;
      }
      const saved = await setNotificationsEnabled(true);
      if (!saved) throw new Error('Notification setting could not be saved.');
      showToast('Local reminders enabled. Task and class reminders will be scheduled.');
    } catch (error) {
      console.error('Unable to change notification setting:', error);
      showToast(error instanceof Error ? error.message : 'Unable to update reminders.');
    } finally {
      setNotificationBusy(false);
    }
  };

  const testNotification = async () => {
    setNotificationBusy(true);
    try {
      const delivered = await sendTestNotification();
      if (!delivered) {
        showToast('Notification permission is required. Allow DayFlow notifications in Android Settings.');
        return;
      }
      showToast('Test reminder scheduled. Check your notification shade.');
    } catch (error) {
      console.error('Test notification failed:', error);
      showToast('Could not schedule a test reminder.');
    } finally {
      setNotificationBusy(false);
    }
  };

  const refreshWidget = async () => {
    setWidgetBusy(true);
    try {
      const state = useDayflowStore.getState();
      const updated = await syncDayoraWidget({
        tasks: state.tasks,
        classSchedule: state.classSchedule,
        expenses: state.expenses,
        savingsGoals: state.savingsGoals,
        rotationAnchorDate: state.rotationAnchorDate,
      });
      showToast(updated
        ? 'DayFlow home-screen widget data refreshed.'
        : 'Widget refresh is available in the installed Android app.');
    } catch (error) {
      console.error('Widget refresh failed:', error);
      showToast('Could not refresh the DayFlow widget. Open the app and try again.');
    } finally {
      setWidgetBusy(false);
    }
  };

  const exportBackup = async () => {
    setBackupBusy(true);
    try {
      const backup = await createBackup();
      const json = JSON.stringify(backup, null, 2);
      const timestamp = new Date().toISOString().slice(0, 19).replace('T', '-').replace(/:/g, '-');
      const filename = `dayflow-backup-${timestamp}.json`;
      if (Capacitor.getPlatform() === 'android') {
        const saved = await BackupFile.save({ filename, content: json });
        const expectedBytes = new TextEncoder().encode(json).byteLength;
        if (!saved.uri || saved.size < expectedBytes) throw new Error('The backup file could not be verified after saving.');
        showToast(`Backup saved: ${saved.path}. You can find it in the folder you selected.`);
      } else if (Capacitor.isNativePlatform()) {
        // A WebView download anchor does not reliably create a user-visible file
        // on Android. Write the backup through the native Filesystem plugin.
        const savedPath = await writeAndVerifyBackupFile({
          writer: Filesystem,
          path: `DayFlow/${filename}`,
          data: json,
          directory: Directory.Documents,
        });
        showToast(`Backup file saved: Documents/${savedPath}. Use Restore data to select it.`);
      } else {
        const blob = new Blob([json], { type: 'application/json' });
        const file = new File([blob], filename, { type: 'application/json' });
        if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: 'DayFlow backup', text: 'Your local DayFlow data backup.', files: [file] });
        } else {
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = filename;
          document.body.appendChild(anchor);
          anchor.click();
          anchor.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        showToast('Backup file generated. Save the JSON file somewhere safe.');
      }
    } catch (error) {
      console.error('Backup export failed', error);
      showToast(error instanceof Error ? error.message : 'Could not create backup. Check available storage and try again.');
    } finally {
      setBackupBusy(false);
    }
  };

  const importBackup = async (file?: File) => {
    if (!file) return;
    setRestoreBusy(true);
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!validateBackup(parsed)) throw new Error('Unsupported or damaged backup file.');
      const counts = Object.values(parsed.data).reduce((sum, rows) => sum + rows.length, 0);
      const mediaCount = parsed.version === 2 ? parsed.media.length : 0;
      const scope = parsed.version === 2
        ? ` This also replaces ${mediaCount} timetable photo(s), OCR scan history and monthly budgets.`
        : ' This legacy backup does not contain timetable photos, OCR scan history or monthly budgets; those newer records will be left unchanged.';
      const confirmed = window.confirm(
        `Restore ${counts} records from this backup?${scope} Current data covered by this backup will be replaced. Export a backup of your current data first if you may need it.`
      );
      if (!confirmed) return;
      await restoreBackup(parsed);
      await loadFromDatabase(true);
      showToast('Backup restored successfully.');
    } catch (error) {
      console.error('Backup restore failed', error);
      showToast(error instanceof Error ? error.message : 'Could not restore this backup.');
    } finally {
      setRestoreBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  return (
    <div className="screen-content-natural relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-[var(--app-background)] px-5 pt-5 pb-[calc(112px+env(safe-area-inset-bottom))] no-scrollbar">
      <header className="mb-4 flex items-center gap-3">
        <button type="button" onClick={() => navigate('/profile')} aria-label="Back to account" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ink-700 hover:bg-[var(--app-soft-surface)]"><ChevronRight className="h-5 w-5 rotate-180" /></button>
        <div><h1 className="text-[22px] font-extrabold tracking-tight text-ink-900">Settings</h1><p className="mt-1 text-[11px] text-ink-500">Choose a settings category</p></div>
      </header>

      <nav aria-label="Settings categories" className="mb-5 grid grid-cols-2 gap-2">
        {([
          { id: 'appearance', label: 'Appearance', description: 'Theme, navigation and reminders', icon: Palette },
          { id: 'recovery', label: 'Recovery & Security', description: 'Backup and restore your data', icon: ShieldCheck },
          { id: 'classes', label: 'Class Settings', description: 'Weekly timetable display hours', icon: Smartphone },
          { id: 'activity', label: 'Activity History', description: 'Review and manage activity records', icon: Activity },
        ] as const).map(({ id, label, description, icon: Icon }) => (
          <button key={id} type="button" aria-label={label} onClick={() => setActiveSettingsTab(id)} aria-pressed={activeSettingsTab === id}
            className={`flex min-h-[92px] items-start gap-3 rounded-[17px] border p-3 text-left transition-colors ${activeSettingsTab === id ? 'border-brand-300 bg-brand-50 text-brand-800 shadow-sm' : 'border-[var(--app-border)] bg-[var(--surface-background)] text-ink-700'}`}>
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700"><Icon className="h-4 w-4" /></span>
            <span className="min-w-0"><span className="block text-[11px] font-extrabold leading-tight">{label}</span><span className="mt-1 block text-[9px] leading-relaxed text-ink-500">{description}</span></span>
          </button>
        ))}
      </nav>



      {activeSettingsTab === 'appearance' && <>
      <section className="mb-5 rounded-[20px] border border-[var(--app-border)] bg-[var(--surface-background)] p-4 shadow-card">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-brand-50 text-brand-700"><Smartphone className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-ink-900">Screen display</p>
            <p className="mt-1 text-[10px] leading-relaxed text-ink-500">Choose whether DayFlow can extend into the status-bar and notch area at the top of your phone.</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button type="button" role="radio" aria-checked={!edgeToEdgeEnabled} disabled={displayModeBusy} onClick={() => void updateEdgeToEdge(false)} className={`flex min-h-[66px] items-center gap-3 rounded-xl border p-3 text-left ${!edgeToEdgeEnabled ? 'border-brand-400 bg-brand-50' : 'border-[var(--app-border)] bg-[var(--app-background)]'} disabled:opacity-50`}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-background)] text-brand-700"><Smartphone className="h-4 w-4" /></span>
            <span className="min-w-0"><span className="block text-[11px] font-bold text-ink-900">Safe display</span><span className="mt-0.5 block text-[9px] text-ink-500">Keep content below the notch</span></span>
            <span className={`ml-auto h-3 w-3 shrink-0 rounded-full border-2 ${!edgeToEdgeEnabled ? 'border-brand-600 bg-brand-600' : 'border-ink-300'}`} />
          </button>
          <button type="button" role="radio" aria-checked={edgeToEdgeEnabled} disabled={displayModeBusy} onClick={() => void updateEdgeToEdge(true)} className={`flex min-h-[66px] items-center gap-3 rounded-xl border p-3 text-left ${edgeToEdgeEnabled ? 'border-brand-400 bg-brand-50' : 'border-[var(--app-border)] bg-[var(--app-background)]'} disabled:opacity-50`}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-background)] text-brand-700"><LayoutGrid className="h-4 w-4" /></span>
            <span className="min-w-0"><span className="block text-[11px] font-bold text-ink-900">Use notch area</span><span className="mt-0.5 block text-[9px] text-ink-500">Edge-to-edge at the top</span></span>
            <span className={`ml-auto h-3 w-3 shrink-0 rounded-full border-2 ${edgeToEdgeEnabled ? 'border-brand-600 bg-brand-600' : 'border-ink-300'}`} />
          </button>
        </div>
        <p className="mt-2 text-[9px] leading-relaxed text-ink-400">The status icons remain visible. DayFlow keeps interactive content clear of the camera cutout where Android reports safe-area insets.</p>
      </section>

      <section className="mb-5">
        <div className="mb-2 flex items-center justify-between px-1">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-500">Navigation & modules</p>
            <p className="mt-1 text-[10px] text-ink-500">Choose which tabs appear and arrange their order</p>
          </div>
          <button type="button" onClick={resetNavigation} disabled={navigationBusy} className="text-[10px] font-bold text-brand-600 disabled:opacity-50">Reset</button>
        </div>
        <div className="overflow-hidden rounded-[20px] border border-[#ECE8FA] bg-white shadow-card">
          <div className="flex items-center gap-3 border-b border-[#F0EDF8] p-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-brand-50 text-brand-600"><LayoutGrid className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-bold text-ink-900">Bottom navigation</p>
              <p className="mt-1 text-[10px] text-ink-500">Move tabs up or down to change their position</p>
            </div>
          </div>
          <div className="divide-y divide-[#F0EDF8]">
            {navigationOrder.map((tab, index) => {
              const visible = tab === 'home' || !hiddenNavigationTabs.includes(tab);
              return (
                <div key={tab} className="flex min-h-[66px] items-center gap-3 px-4 py-2.5">
                  <span className="w-5 text-center text-[10px] font-bold tabular-nums text-ink-400">{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] font-semibold text-ink-900">{navigationLabels[tab]}</span>
                    <span className="mt-0.5 block text-[10px] text-ink-500">{tab === 'home' ? 'Always available' : visible ? 'Shown in navigation' : 'Hidden from navigation'}</span>
                  </span>
                  <button type="button" onClick={() => moveNavigationTab(tab, -1)} disabled={navigationBusy || index === 0} aria-label={`Move ${navigationLabels[tab]} up`} className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ECE8FA] text-ink-600 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" onClick={() => moveNavigationTab(tab, 1)} disabled={navigationBusy || index === navigationOrder.length - 1} aria-label={`Move ${navigationLabels[tab]} down`} className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ECE8FA] text-ink-600 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
                  <button type="button" onClick={() => toggleNavigationTab(tab)} disabled={navigationBusy || tab === 'home'} aria-label={`${visible ? 'Hide' : 'Show'} ${navigationLabels[tab]}`} aria-pressed={visible} className={`flex h-9 w-9 items-center justify-center rounded-xl border ${visible ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-[#ECE8FA] bg-[#F8F7FC] text-ink-400'} disabled:opacity-40`}>
                    {visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                </div>
              );
            })}
          </div>
          <p className="border-t border-[#F0EDF8] bg-[#FAF9FD] px-4 py-3 text-[10px] leading-relaxed text-ink-500">Home stays visible. Keep at least two tabs visible for easier navigation. Changes are saved on this device.</p>
        </div>
      </section>

      <section className="mb-5">
        <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-500">Appearance</p>
        <button onClick={() => navigate('/theme')} className="w-full rounded-[20px] border border-[#ECE8FA] bg-white p-4 text-left shadow-card transition-colors hover:border-brand-200">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[15px] bg-brand-50 text-brand-600"><Palette className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-[13px] font-bold text-ink-900">Theme and colors</span><span className="mt-1 block text-[11px] text-ink-500">{theme.mode === 'dark' ? 'Dark mode' : 'Light mode'} · Font and accent color</span></span>
            <span className="h-5 w-5 rounded-full ring-2 ring-white shadow-sm" style={{ backgroundColor: theme.primaryColor }} />
            <ChevronRight className="h-4 w-4 text-ink-400" />
          </div>
        </button>
      </section>

      

      </>}
      {deleteAllCountdown !== null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 px-5 py-6" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) cancelDeleteAllData(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="delete-all-title" className="w-full max-w-sm rounded-[22px] border border-red-100 bg-white p-5 shadow-2xl">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-red-700"><Trash2 className="h-5 w-5" /></div>
            <h2 id="delete-all-title" className="text-[15px] font-extrabold text-ink-900">Delete all DayFlow data?</h2>
            <p className="mt-2 text-[11px] leading-relaxed text-ink-600">This permanently deletes your classes, events, tasks, expenses, savings goals, budgets, activity history, settings and saved timetable photos from this device. Export a backup first if you may need these records later.</p>
            <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-center text-[11px] font-bold text-red-700">{deleteAllCountdown > 0 ? `Please wait ${deleteAllCountdown} second${deleteAllCountdown === 1 ? '' : 's'} before confirming.` : 'The cooldown is complete. Confirm only if you want to erase everything.'}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={cancelDeleteAllData} disabled={deleteAllBusy} className="min-h-[44px] rounded-xl border border-[var(--app-border)] px-3 text-[11px] font-bold text-ink-700 disabled:opacity-50">Cancel</button>
              <button type="button" onClick={() => void confirmDeleteAllData()} disabled={deleteAllCountdown > 0 || deleteAllBusy} className="min-h-[44px] rounded-xl bg-red-700 px-3 text-[11px] font-bold text-white disabled:opacity-40">{deleteAllBusy ? 'Deleting…' : deleteAllCountdown > 0 ? `Confirm (${deleteAllCountdown})` : 'Delete permanently'}</button>
            </div>
          </section>
        </div>
      )}
      {activeSettingsTab === 'recovery' && <>
      <section className="mb-5">
        <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-500">Recovery &amp; Security · Data Protection</p>
        <div className="overflow-hidden rounded-[20px] border border-[#ECE8FA] bg-white shadow-card">
          <div className="flex items-center gap-3 border-b border-[#F0EDF8] p-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-[15px] bg-brand-50 text-brand-600"><Database className="h-5 w-5" /></span>
            <span><span className="block text-[13px] font-bold text-ink-900">On-device storage</span><span className="mt-1 block text-[11px] text-ink-500">Your records stay on this device. No account or cloud sync.</span></span>
          </div>
          <div className="divide-y divide-[#F0EDF8] px-2">
            <button type="button" onClick={exportBackup} disabled={backupBusy || restoreBusy} className="flex min-h-[58px] w-full items-center gap-3 px-2.5 py-2.5 text-left disabled:opacity-50">
              <Archive className="h-[18px] w-[18px] text-brand-600" />
              <span className="flex-1"><span className="block text-[12px] font-semibold text-ink-900">Backup data</span><span className="mt-0.5 block text-[10px] text-ink-500">Export records, budgets, timetable photos and OCR history to JSON</span></span>
              <span className="text-[10px] font-bold text-brand-600">{backupBusy ? 'Working…' : 'Export'}</span>
              <Download className="h-4 w-4 text-ink-400" />
            </button>
            <button type="button" onClick={() => fileInput.current?.click()} disabled={backupBusy || restoreBusy} className="flex min-h-[58px] w-full items-center gap-3 px-2.5 py-2.5 text-left disabled:opacity-50">
              <RotateCcw className="h-[18px] w-[18px] text-brand-600" />
              <span className="flex-1"><span className="block text-[12px] font-semibold text-ink-900">Restore data</span><span className="mt-0.5 block text-[10px] text-ink-500">Replace local records from a DayFlow backup</span></span>
              <span className="text-[10px] font-bold text-brand-600">{restoreBusy ? 'Working…' : 'Import'}</span>
              <Upload className="h-4 w-4 text-ink-400" />
            </button>
            <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={(event) => void importBackup(event.target.files?.[0])} />
            <div className="border-t border-[#F0EDF8] px-2.5 py-3">
              <button type="button" onClick={beginDeleteAllData} disabled={backupBusy || restoreBusy || deleteAllBusy} className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-left text-red-700 disabled:opacity-50">
                <Trash2 className="h-[18px] w-[18px]" />
                <span className="flex-1"><span className="block text-[12px] font-bold">Delete all data</span><span className="mt-0.5 block text-[10px] text-red-600">Permanently remove all records, history and timetable photos from this device</span></span>
              </button>
            </div>
          </div>
        </div>
        <p className="mt-2 px-1 text-[10px] leading-relaxed text-ink-500">Version 2 backups include timetable photos, OCR scan history and monthly budgets. Legacy version 1 backups restore core records only and leave those newer records unchanged. Restore replaces the records covered by the selected backup.</p>
      </section>

      </>}
      {activeSettingsTab === 'classes' && <>
      <section className="mb-5 rounded-[20px] border border-[#ECE8FA] bg-white p-4 shadow-card">
              <div className="mb-3">
                <p className="text-[12px] font-bold text-ink-900">Weekly grid hours</p>
                <p className="mt-1 text-[10px] leading-relaxed text-ink-500">Choose the hours shown in Schedule → Week grid. Changes save automatically.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="min-w-0 text-[10px] font-semibold text-ink-700">Start
                  <select aria-label="Weekly grid start hour" value={gridStartHour} onChange={(event) => updateGridStartHour(Number(event.target.value))} className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--surface-background)] px-3 text-[12px] text-ink-900">
                    {Array.from({ length: 24 }, (_, hour) => hour).filter((hour) => hour <= 22 && hour < gridEndHour).map((hour) => <option key={hour} value={hour}>{hour === 0 ? '12:00 AM' : hour < 12 ? hour + ':00 AM' : hour === 12 ? '12:00 PM' : (hour - 12) + ':00 PM'}</option>)}
                  </select>
                </label>
                <label className="min-w-0 text-[10px] font-semibold text-ink-700">End
                  <select aria-label="Weekly grid end hour" value={gridEndHour} onChange={(event) => updateGridEndHour(Number(event.target.value))} className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--surface-background)] px-3 text-[12px] text-ink-900">
                    {Array.from({ length: 24 - gridStartHour }, (_, index) => gridStartHour + index + 1).map((hour) => <option key={hour} value={hour}>{hour === 24 ? '12:00 AM' : hour < 12 ? hour + ':00 AM' : hour === 12 ? '12:00 PM' : (hour - 12) + ':00 PM'}</option>)}
                  </select>
                </label>
              </div>
              <p className="mt-2 text-[10px] font-medium text-ink-500">Current range: {gridStartHour === 0 ? '12 AM' : gridStartHour < 12 ? gridStartHour + ' AM' : gridStartHour === 12 ? '12 PM' : (gridStartHour - 12) + ' PM'}–{gridEndHour === 24 ? '12 AM' : gridEndHour < 12 ? gridEndHour + ' AM' : gridEndHour === 12 ? '12 PM' : (gridEndHour - 12) + ' PM'}</p>
            </section>
      </>}
      {activeSettingsTab === 'activity' && <>
      <section className="mb-5 rounded-[20px] border border-[#ECE8FA] bg-white p-4 shadow-card">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-brand-50 text-brand-600"><Database className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1"><p className="text-[12px] font-bold text-ink-900">Activity history</p><p className="mt-1 text-[10px] text-ink-500">Automatically keeps only the newest entries.</p></div>
        </div>
        <label htmlFor="activity-retention" className="mt-3 block text-[10px] font-semibold text-ink-700">History limit</label>
        <select id="activity-retention" value={activityRetention} disabled={activityBusy} onChange={(event) => void updateActivityRetention(event.target.value)} className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--surface-background)] px-3 text-[12px] text-ink-900 disabled:opacity-50">
          <option value="100">100 entries</option><option value="250">250 entries</option><option value="500">500 entries</option><option value="1000">1,000 entries</option>
        </select>
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-[9px] leading-relaxed text-ink-500">Activity history is also removed when you use Delete all data.</p>
          <button type="button" onClick={() => void clearActivityHistory()} disabled={activityBusy} className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-[11px] font-bold text-red-700 disabled:opacity-50">
            <Trash2 className="h-4 w-4" /> {activityBusy ? 'Clearing…' : 'Clear all activity history'}
          </button>
        </div>
      </section>


      </>}
      {activeSettingsTab === 'appearance' && <>
      <section className="mb-5 rounded-[20px] border border-[var(--app-border)] bg-[var(--surface-background)] p-4 shadow-card">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-[15px] bg-brand-50 text-brand-700 dark:bg-[#263C30] dark:text-[#C4E7CF]"><Smartphone className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-ink-900">Home-screen widget</p>
            <p className="mt-1 text-[10px] text-ink-500">Today's classes, tasks, spending and savings</p>
          </div>
        </div>
        <div className="mt-3 rounded-[14px] bg-[var(--app-soft-surface)] p-3 text-[10px] leading-relaxed text-ink-500">
          Add it from Android: long-press an empty area on your home screen, open Widgets, find DayFlow, then drag the widget onto your screen. It refreshes when your planner data changes.
        </div>
        <div className="mt-3">
          <p className="mb-2 text-[10px] font-bold text-ink-700">Widget content</p>
          <div className="grid grid-cols-2 gap-2">
            {([
              ['overview', 'Overview'],
              ['classes', 'Class schedule'],
              ['tasks', 'Tasks'],
              ['wallet', 'Wallet'],
              ['savings', 'Savings'],
            ] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={widgetMode === value}
                onClick={() => void updateWidgetOptions(value, widgetHideMoney)}
                className={`min-h-[38px] rounded-xl border px-3 text-[10px] font-bold transition-colors ${widgetMode === value ? 'border-brand-400 bg-brand-50 text-brand-800' : 'border-[var(--app-border)] bg-[var(--surface-background)] text-ink-600'}`}>
                {label}
              </button>
            ))}
          </div>
          <button type="button" role="switch" aria-checked={widgetHideMoney} onClick={() => void updateWidgetOptions(widgetMode, !widgetHideMoney)}
            className="mt-3 flex min-h-[42px] w-full items-center justify-between rounded-xl border border-[var(--app-border)] px-3 text-left">
            <span><span className="block text-[10px] font-bold text-ink-800">Hide money amounts</span><span className="mt-0.5 block text-[9px] text-ink-500">Keep wallet and savings values private on your home screen.</span></span>
            <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${widgetHideMoney ? 'bg-brand-600' : 'bg-[#D9D5E4]'}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${widgetHideMoney ? 'translate-x-5' : 'translate-x-0.5'}`} /></span>
          </button>
          <p className="mt-2 text-[9px] leading-relaxed text-ink-500">Resize the widget from your Android home screen. Smaller sizes show fewer details; larger sizes show more of your selected summary.</p>
        </div>
        <button type="button" onClick={() => void refreshWidget()} disabled={widgetBusy} className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-[11px] font-bold text-white transition-colors hover:bg-brand-700 disabled:opacity-50">
          <RefreshCw className="h-4 w-4" /> {widgetBusy ? 'Refreshing…' : 'Refresh widget data'}
        </button>
      </section>

      <section className="mb-5 rounded-[18px] border border-[var(--app-border)] bg-[var(--surface-background)] px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-bold text-ink-900">Confirm before exiting</p>
            <p className="mt-1 text-[10px] leading-relaxed text-ink-500">Ask before closing DayFlow with the Android Back button. You can also disable the prompt from the exit dialog.</p>
          </div>
          <button type="button" role="switch" aria-checked={confirmBeforeExit} aria-label="Confirm before exiting DayFlow" disabled={exitSettingBusy} onClick={() => void updateExitConfirmation(!confirmBeforeExit)} className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${confirmBeforeExit ? 'bg-brand-600' : 'bg-[#D9D5E4]'}`}>
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${confirmBeforeExit ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>
      </section>

      <section className="mb-5 rounded-[18px] border border-[#ECE8FA] bg-white px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2"><Bell className="h-4 w-4 text-brand-600" /><p className="text-[12px] font-bold text-ink-900">Local reminders</p></div>
            <p className="mt-1 text-[10px] leading-relaxed text-ink-500">Tasks: 15 minutes before due time. Events and classes: 10 minutes before start. Reminders are restored after reboot.</p>
          </div>
          <button type="button" role="switch" aria-checked={notificationsEnabled} aria-label="Enable local reminders" disabled={notificationBusy} onClick={() => void toggleNotifications()} className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${notificationsEnabled ? 'bg-brand-600' : 'bg-[#D9D5E4]'}`}>
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${notificationsEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--app-border)] pt-3">
          <p className="min-w-0 text-[10px] leading-relaxed text-ink-500">Send a sample reminder to confirm Android notification access.</p>
          <button type="button" onClick={() => void testNotification()} disabled={notificationBusy} className="min-h-[40px] shrink-0 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-[10px] font-bold text-brand-700 transition-colors hover:bg-brand-100 dark:border-[#3C5B49] dark:bg-[#263C30] dark:text-[#C4E7CF]">
            {notificationBusy ? 'Working…' : 'Test'}
          </button>
        </div>
        <p className="mt-2 text-[9px] leading-relaxed text-ink-400">Android may delay inexact reminders during battery-saving periods. No internet connection is required.</p>
      </section>

      </>}
      <div className="rounded-[18px] border border-[#ECE8FA] bg-white/70 px-4 py-3 text-center">
        <div className="flex items-center justify-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-ink-400" /><p className="text-[11px] font-semibold text-ink-700">DayFlow · Offline personal planning</p></div>
        <p className="mt-1 text-[10px] text-ink-500">Local-first · No account required</p>
      </div>
    </div>
  );
}
