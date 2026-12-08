import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Bell, BookOpen, CalendarDays, Camera, Check, ChevronRight, ShieldCheck, Wallet, UserRound, Palette } from 'lucide-react';
import { requestLocalNotificationPermission } from '@/features/notifications/services/localNotificationService';
import { useDayflowStore } from '@/store/useDayflowStore';
import { getPreference, savePreference } from '@/database/repositories/preferenceRepository';

const STORAGE_KEY = 'dayora:onboarding:v1';
const palettes = [
  { name: 'Forest', color: '#1B6B50' },
  { name: 'Ocean', color: '#2F8390' },
  { name: 'Sunset', color: '#C76E48' },
  { name: 'Plum', color: '#7854A8' },
];

export default function OnboardingExperience({ ready }: { ready: boolean }) {
  const profileName = useDayflowStore((state) => state.profileName);
  const setProfileName = useDayflowStore((state) => state.setProfileName);
  const applyTheme = useDayflowStore((state) => state.applyTheme);
  const setNotificationsEnabled = useDayflowStore((state) => state.setNotificationsEnabled);
  const showToast = useDayflowStore((state) => state.showToast);
  const expenses = useDayflowStore((state) => state.expenses);
  const savingsGoals = useDayflowStore((state) => state.savingsGoals);
  const tasks = useDayflowStore((state) => state.tasks);
  const scheduleEvents = useDayflowStore((state) => state.scheduleEvents);
  const classSchedule = useDayflowStore((state) => state.classSchedule);
  const [visible, setVisible] = useState(false);
  const [setupChecked, setSetupChecked] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    const checkFirstRun = async () => {
      try {
        const saved = await getPreference('onboarding_completed');
        if (saved?.value === 'true') {
          if (active) setSetupChecked(true);
          return;
        }

        let legacyCompleted = false;
        try { legacyCompleted = localStorage.getItem(STORAGE_KEY) === 'complete'; } catch { /* SQLite remains the source of truth */ }
        const hasExistingUserData = Boolean(
          profileName.trim() || expenses.length || savingsGoals.length || tasks.length ||
          scheduleEvents.length || classSchedule.length
        );
        if (legacyCompleted || hasExistingUserData) {
          await savePreference('onboarding_completed', 'true');
          try { localStorage.setItem(STORAGE_KEY, 'complete'); } catch { /* ignore unavailable browser storage */ }
          if (active) setSetupChecked(true);
          return;
        }

        if (active) {
          setVisible(true);
          setSetupChecked(true);
        }
      } catch (error) {
        console.error('Could not check first-run setup state:', error);
        let legacyCompleted = false;
        try { legacyCompleted = localStorage.getItem(STORAGE_KEY) === 'complete'; } catch { /* ignore unavailable browser storage */ }
        if (active) {
          setVisible(!legacyCompleted);
          setSetupChecked(true);
        }
      }
    };
    void checkFirstRun();
    return () => { active = false; };
  }, [ready, profileName, expenses.length, savingsGoals.length, tasks.length, scheduleEvents.length, classSchedule.length]);
  const [name, setName] = useState(profileName);
  const [accent, setAccent] = useState('#7854A8');
  const [permissionBusy, setPermissionBusy] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [saving, setSaving] = useState(false);

  if (!setupChecked) return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[var(--app-background)]" role="status" aria-label="Preparing DayFlow">
      <div className="flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center">
        <BookOpen className="h-8 w-8 text-brand-600" />
        <p className="text-sm font-semibold text-[var(--app-text)]">Preparing DayFlow…</p>
      </div>
    </div>
  );
  if (!visible) return null;

  const finish = async () => {
    try {
      const saved = await savePreference('onboarding_completed', 'true');
      if (!saved) throw new Error('The first-run completion flag was not saved.');
    } catch (error) {
      console.error('Could not persist first-run completion in SQLite:', error);
      try { localStorage.setItem(STORAGE_KEY, 'complete'); } catch { /* retain the completed state for this session */ }
    }
    try { localStorage.setItem(STORAGE_KEY, 'complete'); } catch { /* SQLite is the durable completion record */ }
    setVisible(false);
  };

  const saveProfileAndSettings = async () => {
    setSaving(true);
    try {
      if (name.trim()) {
        const saved = await setProfileName(name);
        if (!saved) return;
      }
      await applyTheme('light', accent);
      await finish();
    } catch (error) {
      console.error('Initial DayFlow setup failed:', error);
      showToast('Could not save setup. Please try again in Settings.');
    } finally {
      setSaving(false);
    }
  };

  const enableNotifications = async () => {
    setPermissionBusy(true);
    try {
      const granted = await requestLocalNotificationPermission();
      setNotificationStatus(granted ? 'granted' : 'denied');
      if (granted) {
        const saved = await setNotificationsEnabled(true);
        if (!saved) throw new Error('Could not save reminder preference.');
        showToast('Notifications enabled.');
      } else {
        showToast('Notifications were not allowed. You can enable them later in Settings.');
      }
    } catch (error) {
      console.error('Onboarding notification permission failed:', error);
      setNotificationStatus('denied');
      showToast('Could not enable notifications. You can try again in Settings.');
    } finally {
      setPermissionBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#10251B]/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="dayora-welcome-title">
      <div className="max-h-[92dvh] w-full max-w-[430px] overflow-y-auto rounded-[28px] bg-[var(--surface-background)] shadow-2xl">
        <div className="bg-brand-700 px-6 pb-6 pt-7 text-white">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15"><BookOpen className="h-6 w-6" /></div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-white/70">DAYFLOW · FIRST-TIME SETUP</p>
          <h1 id="dayora-welcome-title" className="mt-2 text-[25px] font-extrabold leading-tight">{['Your day, organized.','Set up your profile.','Make DayFlow yours.','Choose your permissions.'][step]}</h1>
          <p className="mt-2 text-[12px] leading-relaxed text-white/80">{[
            'A personal planner built around your classes, tasks, events, and everyday plans.',
            'Add the name you want DayFlow to display. This stays on your device.',
            'Choose the app appearance now. You can change every option later in Settings.',
            'Only allow what you need. You can skip optional permissions and still use the app.',
          ][step]}</p>
          <div className="mt-5 flex gap-1.5">{[0,1,2,3].map((item) => <span key={item} className={`h-1.5 flex-1 rounded-full ${step >= item ? 'bg-white' : 'bg-white/25'}`} />)}</div>
        </div>
        <div className="space-y-3 p-5">
          {step === 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-2xl bg-[var(--app-soft-surface)] p-3"><CalendarDays className="h-5 w-5 text-brand-700" /><div><p className="text-[12px] font-bold text-[var(--app-text)]">Schedule-first Home</p><p className="text-[10px] text-[var(--app-muted)]">See your current class, next class, room, events, and the rest of your day.</p></div></div>
              <div className="flex items-center gap-3 rounded-2xl bg-[var(--app-soft-surface)] p-3"><Wallet className="h-5 w-5 text-brand-700" /><div><p className="text-[12px] font-bold text-[var(--app-text)]">Tasks, Wallet and Savings</p><p className="text-[10px] text-[var(--app-muted)]">Track deadlines, spending, budgets, and goals.</p></div></div>
              <div className="flex items-center gap-3 rounded-2xl bg-[var(--app-soft-surface)] p-3"><ShieldCheck className="h-5 w-5 text-brand-700" /><div><p className="text-[12px] font-bold text-[var(--app-text)]">Offline-first and private</p><p className="text-[10px] text-[var(--app-muted)]">Core planner data is stored locally. No account or internet is required.</p></div></div>
            </div>
          )}
          {step === 1 && (
            <div className="space-y-3">
              <label className="block text-[11px] font-bold text-[var(--app-text)]" htmlFor="dayora-profile-name">Your name</label>
              <div className="flex items-center gap-2 rounded-2xl border border-[var(--app-border)] px-3"><UserRound className="h-5 w-5 text-brand-700" /><input id="dayora-profile-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={40} placeholder="Enter your name (optional)" className="min-h-12 min-w-0 flex-1 bg-transparent text-[13px] text-[var(--app-text)] outline-none" /></div>
              <p className="text-[10px] text-[var(--app-muted)]">This name appears on your profile. You can edit it later. No student number, school, email, or account is required.</p>
            </div>
          )}
          {step === 2 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2"><Palette className="h-5 w-5 text-brand-700" /><p className="text-[12px] font-bold text-[var(--app-text)]">App color</p></div>
              <div className="grid grid-cols-2 gap-2">
                {palettes.map((item) => <button key={item.color} type="button" onClick={() => setAccent(item.color)} aria-pressed={accent === item.color} className={`flex min-h-14 items-center gap-2 rounded-xl border p-3 text-left ${accent === item.color ? 'border-brand-600 bg-[var(--app-soft-surface)]' : 'border-[var(--app-border)]'}`}><span className="h-7 w-7 rounded-full" style={{ backgroundColor: item.color }} /><span className="flex-1 text-[11px] font-bold text-[var(--app-text)]">{item.name}</span>{accent === item.color && <Check className="h-4 w-4 text-brand-700" />}</button>)}
              </div>
              <p className="text-[10px] text-[var(--app-muted)]">DayFlow starts in light mode. Theme and appearance can be changed in Settings anytime.</p>
            </div>
          )}
          {step === 3 && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-[var(--app-border)] p-3.5">
                <div className="flex items-center gap-2"><Bell className="h-5 w-5 text-brand-700" /><p className="text-[12px] font-bold text-[var(--app-text)]">Notifications · optional</p></div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-[var(--app-muted)]">Allow local reminders for classes, events, and task deadlines. No account or internet connection is needed.</p>
                {notificationStatus === 'granted' ? <p className="mt-2 flex items-center gap-1 text-[11px] font-bold text-brand-700"><Check className="h-4 w-4" /> Permission granted</p> : <button type="button" onClick={enableNotifications} disabled={permissionBusy || notificationStatus === 'denied'} className="mt-3 min-h-10 rounded-full bg-brand-600 px-4 text-[11px] font-bold text-white disabled:opacity-50">{permissionBusy ? 'Requesting…' : notificationStatus === 'denied' ? 'Not enabled · change later in Settings' : 'Allow notifications'}</button>}
              </div>
              <div className="rounded-2xl bg-[var(--app-soft-surface)] p-3.5">
                <div className="flex items-center gap-2"><Camera className="h-5 w-5 text-brand-700" /><p className="text-[12px] font-bold text-[var(--app-text)]">Camera and photos · when used</p></div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-[var(--app-muted)]">Camera access is requested only when you choose to take a timetable photo. Photo selection uses Android's picker; no broad storage permission is needed.</p>
              </div>
              <p className="text-[10px] leading-relaxed text-[var(--app-muted)]">No location, contacts, microphone, or background location permission is needed. You can skip notifications and still use DayFlow.</p>
              {!Capacitor.isNativePlatform() && <p className="text-[10px] text-[var(--app-muted)]">Android permission prompts appear when using the installed APK.</p>}
            </div>
          )}
          <div className="flex items-center gap-2 pt-1">
            {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className="min-h-11 rounded-full border border-[var(--app-border)] px-4 text-[11px] font-bold text-[var(--app-text)]">Back</button>}
            <button type="button" onClick={() => step < 3 ? setStep(step + 1) : void saveProfileAndSettings()} disabled={saving} className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-full bg-brand-700 px-4 text-[12px] font-bold text-white disabled:opacity-50">{saving ? 'Saving…' : step < 3 ? 'Continue' : 'Finish setup'} <ChevronRight className="h-4 w-4" /></button>
            {step < 3 && <button type="button" onClick={() => step === 2 ? void saveProfileAndSettings() : setStep(step + 1)} className="min-h-11 px-2 text-[10px] font-semibold text-[var(--app-muted)]">{step === 2 ? 'Skip setup' : 'Skip'}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
