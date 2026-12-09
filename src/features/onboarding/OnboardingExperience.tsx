import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Bell, BookOpen, CalendarDays, Camera, Check, ChevronRight, CirclePlus, FileImage, Palette, ShieldCheck, UserRound, Wallet, ListTodo, CalendarPlus, PiggyBank } from 'lucide-react';
import { requestLocalNotificationPermission } from '@/features/notifications/services/localNotificationService';
import { useDayflowStore } from '@/store/useDayflowStore';
import { getPreference, savePreference } from '@/database/repositories/preferenceRepository';
import { BrandLogo, BenjuAvatar } from '@/components/ui/BrandAssets';
import ImageCropper from '@/components/ui/ImageCropper';
import { getFontStackForTheme } from '@/utils/fontStack';

const STORAGE_KEY = 'dayora:onboarding:v1';
const palettes = [
  { name: 'Forest', color: '#1B6B50' },
  { name: 'Ocean', color: '#2F8390' },
  { name: 'Sunset', color: '#C76E48' },
  { name: 'Plum', color: '#7854A8' },
];
const fonts = ['Plus Jakarta Sans', 'Inter', 'System Font'];

export default function OnboardingExperience({ ready }: { ready: boolean }) {
  const profileName = useDayflowStore((state) => state.profileName);
  const setProfileName = useDayflowStore((state) => state.setProfileName);
  const theme = useDayflowStore((state) => state.theme);
  const applyTheme = useDayflowStore((state) => state.applyTheme);
  const setNotificationsEnabled = useDayflowStore((state) => state.setNotificationsEnabled);
  const showToast = useDayflowStore((state) => state.showToast);
  const expenses = useDayflowStore((state) => state.expenses);
  const savingsGoals = useDayflowStore((state) => state.savingsGoals);
  const tasks = useDayflowStore((state) => state.tasks);
  const scheduleEvents = useDayflowStore((state) => state.scheduleEvents);
  const classSchedule = useDayflowStore((state) => state.classSchedule);
  const photoInput = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(false);
  const [setupChecked, setSetupChecked] = useState(false);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profileName);
  const [profilePhoto, setProfilePhoto] = useState('');
  const [pendingPhoto, setPendingPhoto] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [permissionBusy, setPermissionBusy] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    const checkFirstRun = async () => {
      try {
        const saved = await getPreference('onboarding_completed');
        if (saved?.value === 'true') { if (active) setSetupChecked(true); return; }
        let legacyCompleted = false;
        try { legacyCompleted = localStorage.getItem(STORAGE_KEY) === 'complete'; } catch { /* SQLite remains the source of truth */ }
        const hasExistingUserData = Boolean(profileName.trim() || expenses.length || savingsGoals.length || tasks.length || scheduleEvents.length || classSchedule.length);
        if (legacyCompleted || hasExistingUserData) {
          await savePreference('onboarding_completed', 'true');
          try { localStorage.setItem(STORAGE_KEY, 'complete'); } catch { /* ignore unavailable browser storage */ }
          if (active) setSetupChecked(true);
          return;
        }
        if (active) { setVisible(true); setSetupChecked(true); }
      } catch (error) {
        console.error('Could not check first-run setup state:', error);
        let legacyCompleted = false;
        try { legacyCompleted = localStorage.getItem(STORAGE_KEY) === 'complete'; } catch { /* ignore unavailable browser storage */ }
        if (active) { setVisible(!legacyCompleted); setSetupChecked(true); }
      }
    };
    void checkFirstRun();
    return () => { active = false; };
  }, [ready, profileName, expenses.length, savingsGoals.length, tasks.length, scheduleEvents.length, classSchedule.length]);

  useEffect(() => {
    let active = true;
    void getPreference('profile_photo_data_url').then((preference) => {
      if (active && preference?.value?.startsWith('data:image/')) setProfilePhoto(preference.value);
    }).catch((error) => console.warn('Could not load profile photo:', error));
    return () => { active = false; };
  }, []);

  if (!setupChecked) return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[var(--app-background)]" role="status" aria-label="Preparing DayFlow">
      <div className="flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-center"><BookOpen className="h-8 w-8 text-brand-600" /><p className="text-sm font-semibold text-[var(--app-text)]">Preparing DayFlow…</p></div>
    </div>
  );
  if (!visible) return null;

  const choosePhoto = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { showToast('Choose an image from your gallery.'); return; }
    if (file.size > 10 * 1024 * 1024) { showToast('Choose an image smaller than 10 MB.'); return; }
    setPhotoBusy(true);
    try {
      const source = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read the selected photo.'));
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Invalid photo file.'));
        reader.readAsDataURL(file);
      });
      setPendingPhoto(source);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not open this photo.');
    } finally {
      setPhotoBusy(false);
      if (photoInput.current) photoInput.current.value = '';
    }
  };

  const saveCroppedPhoto = async (cropped: string) => {
    setPhotoBusy(true);
    try {
      if (!await savePreference('profile_photo_data_url', cropped)) throw new Error('Could not save the profile photo.');
      setProfilePhoto(cropped);
      setPendingPhoto('');
      showToast('Profile photo saved.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not save the profile photo.');
    } finally { setPhotoBusy(false); }
  };

  const updateAppearance = (color: string, font: string) => {
    void applyTheme('light', color, font, false);
  };

  const finish = async () => {
    setSaving(true);
    try {
      if (name.trim() && name.trim() !== profileName) {
        const saved = await setProfileName(name);
        if (!saved) throw new Error('Could not save your profile name.');
      }
      const saved = await savePreference('onboarding_completed', 'true');
      if (!saved) throw new Error('The first-time setup status could not be saved.');
      try { localStorage.setItem(STORAGE_KEY, 'complete'); } catch { /* SQLite is the durable completion record */ }
      setVisible(false);
    } catch (error) {
      console.error('Initial DayFlow setup failed:', error);
      showToast(error instanceof Error ? error.message : 'Could not save setup. Please try again.');
    } finally { setSaving(false); }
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
    } finally { setPermissionBusy(false); }
  };

  const headings = ['Your day, organized.', 'Make it yours.', 'Choose your style.', 'Permissions, only when needed.', 'You’re ready for DayFlow.'];
  const descriptions = [
    'A personal planner for your schedule, tasks, budgets, savings and notes — all in one place.',
    'Add a name and picture for the profile shown at the top of DayFlow. Both can be changed later.',
    'Choose an app color and font. Every selection updates the preview and the app immediately.',
    'DayFlow asks for access only when a feature needs it. Optional permissions never block setup.',
    'Here is a quick summary. You can change these details anytime in Profile and Settings.',
  ];

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#10251B]/80 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="dayflow-welcome-title">
      <div className="max-h-[94dvh] w-full max-w-[440px] overflow-y-auto rounded-[28px] bg-[var(--surface-background)] shadow-2xl">
        <div className="bg-brand-700 px-6 pb-5 pt-6 text-white">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white p-2"><BrandLogo className="h-10 w-10" /></div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-white/70">DAYFLOW · FIRST-TIME SETUP</p>
          <h1 id="dayflow-welcome-title" className="mt-2 text-[24px] font-extrabold leading-tight">{headings[step]}</h1>
          <p className="mt-2 text-[12px] leading-relaxed text-white/85">{descriptions[step]}</p>
          <div className="mt-5 flex gap-1.5" aria-label={`Step ${step + 1} of 5`}>{[0,1,2,3,4].map((item) => <span key={item} className={`h-1.5 flex-1 rounded-full ${step >= item ? 'bg-white' : 'bg-white/25'}`} />)}</div>
          <p className="mt-2 text-right text-[9px] font-semibold text-white/65">STEP {step + 1} OF 5</p>
        </div>

        <div className="space-y-4 p-5">
          {step === 0 && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[var(--app-soft-surface)] p-3.5">
                <p className="text-[12px] font-bold text-[var(--app-text)]">Everything for your day, together</p>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[10px] font-semibold text-[var(--app-text)]">
                  <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-brand-600" /> Classes & events</div>
                  <div className="flex items-center gap-2"><ListTodo className="h-4 w-4 text-brand-600" /> Tasks & deadlines</div>
                  <div className="flex items-center gap-2"><Wallet className="h-4 w-4 text-brand-600" /> Budgets & expenses</div>
                  <div className="flex items-center gap-2"><PiggyBank className="h-4 w-4 text-brand-600" /> Savings goals</div>
                  <div className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-brand-600" /> Notes & lecture files</div>
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--app-border)] p-3.5">
                <div className="flex items-center gap-2"><CirclePlus className="h-5 w-5 text-brand-600" /><p className="text-[12px] font-bold text-[var(--app-text)]">What does the + button do?</p></div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-[var(--app-muted)]">The large + button in the middle of the bottom navigation is a quick-add menu. It opens shortcuts so you can create a record without first opening its module.</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-[var(--app-soft-surface)] p-2.5"><Wallet className="h-4 w-4 text-brand-600" /><p className="mt-1 text-[10px] font-bold text-[var(--app-text)]">Add Expense</p><p className="text-[9px] text-[var(--app-muted)]">Record spending.</p></div>
                  <div className="rounded-xl bg-[var(--app-soft-surface)] p-2.5"><PiggyBank className="h-4 w-4 text-brand-600" /><p className="mt-1 text-[10px] font-bold text-[var(--app-text)]">Create Savings Goal</p><p className="text-[9px] text-[var(--app-muted)]">Set a savings target.</p></div>
                  <div className="rounded-xl bg-[var(--app-soft-surface)] p-2.5"><ListTodo className="h-4 w-4 text-brand-600" /><p className="mt-1 text-[10px] font-bold text-[var(--app-text)]">Create Task</p><p className="text-[9px] text-[var(--app-muted)]">Add a deadline or to-do.</p></div>
                  <div className="rounded-xl bg-[var(--app-soft-surface)] p-2.5"><CalendarPlus className="h-4 w-4 text-brand-600" /><p className="mt-1 text-[10px] font-bold text-[var(--app-text)]">Add Event</p><p className="text-[9px] text-[var(--app-muted)]">Add an event to your day.</p></div>
                </div>
                <p className="mt-2 text-[9px] text-[var(--app-muted)]">You can tap + anytime. It does not add anything until you choose an option and save it.</p>
              </div>
              <p className="text-[10px] leading-relaxed text-[var(--app-muted)]">Your planner records are stored on this device. You can start with an empty planner and add information whenever you are ready.</p>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-col items-center">
                <button type="button" onClick={() => photoInput.current?.click()} disabled={photoBusy} aria-label="Choose profile picture" className="relative h-24 w-24 overflow-hidden rounded-full bg-brand-50 ring-2 ring-brand-200 disabled:opacity-60">
                  {profilePhoto ? <img src={profilePhoto} alt="Selected profile" className="h-full w-full object-cover" /> : <BenjuAvatar className="h-full w-full" />}
                  <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/55 py-1.5 text-[9px] font-bold text-white"><Camera className="h-3 w-3" /> {photoBusy ? 'Opening…' : 'Choose photo'}</span>
                </button>
                <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(event) => void choosePhoto(event.target.files?.[0])} />
                <p className="mt-2 text-[10px] text-[var(--app-muted)]">Choose a picture from your phone. This is optional.</p>
              </div>
              <div>
                <label className="mb-2 block text-[11px] font-bold text-[var(--app-text)]" htmlFor="dayflow-profile-name">Your name</label>
                <div className="flex items-center gap-2 rounded-2xl border border-[var(--app-border)] px-3"><UserRound className="h-5 w-5 text-brand-600" /><input id="dayflow-profile-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={40} placeholder="Enter your name" className="min-h-12 min-w-0 flex-1 bg-transparent text-[13px] text-[var(--app-text)] outline-none" /></div>
              </div>
              <p className="text-[10px] leading-relaxed text-[var(--app-muted)]">Your name and profile picture appear in the top area of DayFlow. You can edit them later from Profile. Your profile stays on this device.</p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <section>
                <p className="mb-2 text-[11px] font-bold text-[var(--app-text)]">App color</p>
                <div className="grid grid-cols-2 gap-2">
                  {palettes.map((item) => <button key={item.color} type="button" onClick={() => updateAppearance(item.color, theme.fontFamily)} aria-pressed={theme.primaryColor === item.color} className={`flex min-h-12 items-center gap-2 rounded-xl border p-2.5 text-left ${theme.primaryColor === item.color ? 'border-brand-600 bg-[var(--app-soft-surface)]' : 'border-[var(--app-border)]'}`}><span className="h-7 w-7 rounded-full" style={{ backgroundColor: item.color }} /><span className="flex-1 text-[11px] font-bold text-[var(--app-text)]">{item.name}</span>{theme.primaryColor === item.color && <Check className="h-4 w-4 text-brand-700" />}</button>)}
                </div>
              </section>
              <section>
                <p className="mb-2 text-[11px] font-bold text-[var(--app-text)]">Font style</p>
                <div className="grid grid-cols-3 gap-2">
                  {fonts.map((font) => <button key={font} type="button" onClick={() => updateAppearance(theme.primaryColor, font)} aria-pressed={theme.fontFamily === font} className={`min-h-12 rounded-xl border px-2 py-2 text-[10px] font-semibold ${theme.fontFamily === font ? 'border-brand-600 bg-[var(--app-soft-surface)] text-brand-700' : 'border-[var(--app-border)] text-[var(--app-text)]'}`} style={{ fontFamily: getFontStackForTheme(font) }}>{font === 'Plus Jakarta Sans' ? 'Default' : font}</button>)}
                </div>
              </section>
              <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-soft-surface)] p-3">
                <p className="mb-2 text-[10px] font-bold text-[var(--app-muted)]">LIVE PREVIEW · APPLIES IMMEDIATELY</p>
                <div className="rounded-xl border border-[var(--app-border)] bg-[var(--surface-background)] p-3" style={{ fontFamily: getFontStackForTheme(theme.fontFamily) }}>
                  <p className="text-[13px] font-extrabold text-[var(--app-text)]">Your DayFlow</p>
                  <p className="mt-1 text-[10px] text-[var(--app-muted)]">Today’s schedule and plans at a glance.</p>
                  <span className="mt-3 inline-flex rounded-full px-3 py-1 text-[10px] font-bold text-white" style={{ backgroundColor: theme.primaryColor }}>Selected color</span>
                </div>
              </div>
              <p className="text-[9px] text-[var(--app-muted)]">Tap any color or font to apply it across the app immediately. You can change it later in Settings → Appearance.</p>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-[var(--app-border)] p-3.5">
                <div className="flex items-center gap-2"><Bell className="h-5 w-5 text-brand-600" /><p className="text-[12px] font-bold text-[var(--app-text)]">Notifications · optional</p></div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-[var(--app-muted)]">Notifications can remind you about upcoming classes, tasks and scheduled reminders. You can allow them now or skip and enable them later in Settings or Android app permissions.</p>
                {notificationStatus === 'granted' ? <p className="mt-2 flex items-center gap-1 text-[11px] font-bold text-brand-700"><Check className="h-4 w-4" /> Permission granted</p> : <button type="button" onClick={enableNotifications} disabled={permissionBusy || notificationStatus === 'denied'} className="mt-3 min-h-10 rounded-full bg-brand-600 px-4 text-[11px] font-bold text-white disabled:opacity-50">{permissionBusy ? 'Requesting…' : notificationStatus === 'denied' ? 'Not enabled · change later in Settings' : 'Allow notifications'}</button>}
              </div>
              <div className="rounded-2xl border border-[var(--app-border)] p-3.5">
                <div className="flex items-center gap-2"><FileImage className="h-5 w-5 text-brand-600" /><p className="text-[12px] font-bold text-[var(--app-text)]">Photos and files · when used</p></div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-[var(--app-muted)]">DayFlow uses Android’s photo or file picker when you choose a profile picture, timetable image or lecture file. Android lets you select the specific item; broad storage access is not required for this setup.</p>
                <p className="mt-2 text-[9px] text-[var(--app-muted)]">No photo or file permission is requested now. Access is only requested or provided when you use the related feature.</p>
              </div>
              <div className="rounded-xl bg-[var(--app-soft-surface)] p-3"><div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-brand-600" /><p className="text-[10px] font-bold text-[var(--app-text)]">You can skip optional access</p></div><p className="mt-1 text-[9px] leading-relaxed text-[var(--app-muted)]">Declining notifications or not choosing photos/files will not prevent you from opening or using DayFlow. No location, contacts or microphone access is needed.</p></div>
              {!Capacitor.isNativePlatform() && <p className="text-[9px] text-[var(--app-muted)]">Android permission prompts are available in the installed app. You can also change permissions in Android Settings.</p>}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <div className="flex flex-col items-center rounded-2xl bg-[var(--app-soft-surface)] p-4 text-center">
                <div className="h-20 w-20 overflow-hidden rounded-full bg-brand-50 ring-2 ring-brand-200">{profilePhoto ? <img src={profilePhoto} alt="Your profile picture" className="h-full w-full object-cover" /> : <BenjuAvatar className="h-full w-full" />}</div>
                <p className="mt-2 text-[15px] font-extrabold text-[var(--app-text)]">{name.trim() || profileName || 'Your profile'}</p>
                <p className="text-[10px] text-[var(--app-muted)]">Your DayFlow profile</p>
              </div>
              <div className="rounded-2xl border border-[var(--app-border)] p-3.5">
                <p className="mb-2 text-[11px] font-bold text-[var(--app-text)]">Your preferences</p>
                <div className="flex items-center justify-between py-1.5"><span className="text-[10px] text-[var(--app-muted)]">App color</span><span className="flex items-center gap-2 text-[10px] font-bold text-[var(--app-text)]"><span className="h-3 w-3 rounded-full" style={{ backgroundColor: theme.primaryColor }} />{palettes.find((item) => item.color === theme.primaryColor)?.name ?? 'Custom'}</span></div>
                <div className="flex items-center justify-between py-1.5"><span className="text-[10px] text-[var(--app-muted)]">Font</span><span className="text-[10px] font-bold text-[var(--app-text)]">{theme.fontFamily}</span></div>
                <div className="flex items-center justify-between py-1.5"><span className="text-[10px] text-[var(--app-muted)]">Notifications</span><span className="text-[10px] font-bold text-[var(--app-text)]">{notificationStatus === 'granted' ? 'Enabled' : 'Not enabled · can change later'}</span></div>
              </div>
              <div className="rounded-2xl bg-[var(--app-soft-surface)] p-3.5">
                <p className="text-[11px] font-bold text-[var(--app-text)]">Where to find things</p>
                <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-[var(--app-muted)]">
                  <li><strong className="text-[var(--app-text)]">Home:</strong> today’s schedule and overview.</li>
                  <li><strong className="text-[var(--app-text)]">Schedule:</strong> classes, events and timetable.</li>
                  <li><strong className="text-[var(--app-text)]">Tasks:</strong> deadlines and to-do items.</li>
                  <li><strong className="text-[var(--app-text)]">Wallet:</strong> expenses, budgets and savings.</li>
                  <li><strong className="text-[var(--app-text)]">+ button:</strong> quick access to add an expense, savings goal, task or event.</li>
                  <li><strong className="text-[var(--app-text)]">Profile:</strong> edit your name, picture and app settings.</li>
                </ul>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            {step > 0 && <button type="button" onClick={() => setStep(step - 1)} disabled={saving} className="min-h-11 rounded-full border border-[var(--app-border)] px-4 text-[11px] font-bold text-[var(--app-text)]">Back</button>}
            <button type="button" onClick={() => step < 4 ? setStep(step + 1) : void finish()} disabled={saving || photoBusy} className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-full bg-brand-700 px-4 text-[12px] font-bold text-white disabled:opacity-50">{saving ? 'Saving…' : step < 4 ? step === 0 ? 'Get started' : 'Continue' : 'Open DayFlow'} <ChevronRight className="h-4 w-4" /></button>
            {step === 3 && <button type="button" onClick={() => setStep(4)} disabled={saving} className="min-h-11 px-2 text-[10px] font-semibold text-[var(--app-muted)]">Skip</button>}
          </div>
        </div>
      </div>
      {pendingPhoto && <ImageCropper imageUrl={pendingPhoto} title="Crop profile picture" onCancel={() => setPendingPhoto('')} onComplete={(cropped) => void saveCroppedPhoto(cropped)} />}
    </div>
  );
}
