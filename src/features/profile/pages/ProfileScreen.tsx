import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BenjuAvatar } from '@/components/ui/BrandAssets';
import { Camera, Check, ChevronLeft, ChevronRight, Info, Pencil, Settings2, X, CircleHelp, UserRound, ShieldCheck, FileText } from 'lucide-react';
import { useDayflowStore } from '@/store/useDayflowStore';
import { getPreference, savePreference } from '@/database/repositories/preferenceRepository';
import ImageCropper from '@/components/ui/ImageCropper';

type ProfileSection = 'menu' | 'profile' | 'about' | 'privacy' | 'terms' | 'help';

export default function ProfileScreen() {
  const navigate = useNavigate();
  const profileName = useDayflowStore((state) => state.profileName);
  const setProfileName = useDayflowStore((state) => state.setProfileName);
  const showToast = useDayflowStore((state) => state.showToast);
  const photoInput = useRef<HTMLInputElement>(null);
  const [section, setSection] = useState<ProfileSection>('menu');
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profileName);
  const [profilePhoto, setProfilePhoto] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState('');

  useEffect(() => {
    let active = true;
    void getPreference('profile_photo_data_url').then((preference) => {
      if (active && preference?.value?.startsWith('data:image/')) setProfilePhoto(preference.value);
    }).catch((error) => console.warn('Could not load profile photo:', error));
    return () => { active = false; };
  }, []);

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
      showToast('Profile photo updated.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not update profile photo.');
    } finally { setPhotoBusy(false); }
  };

  const title = section === 'menu' ? 'Account' : section === 'profile' ? 'Profile' : section === 'about' ? 'About DayFlow' : section === 'privacy' ? 'Privacy Policy' : section === 'terms' ? 'Terms of Use' : 'Help & Support';
  const menuItems = [
    { label: 'Profile', detail: 'Your name and profile photo', icon: <UserRound className="h-[19px] w-[19px]" />, action: () => setSection('profile') },
    { label: 'Settings', detail: 'Appearance, recovery, class settings and more', icon: <Settings2 className="h-[19px] w-[19px]" />, action: () => navigate('/settings') },
    { label: 'About DayFlow', detail: 'App information and version', icon: <Info className="h-[19px] w-[19px]" />, action: () => setSection('about') },
    { label: 'Help & Support', detail: 'Guides, help and contact options', icon: <CircleHelp className="h-[19px] w-[19px]" />, action: () => setSection('help') },
  ];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar relative bg-[var(--app-background)] px-5 pt-3 pb-[calc(112px+env(safe-area-inset-bottom))]">
      <header className="grid grid-cols-[44px_1fr_44px] items-center mb-5">
        <button type="button" onClick={() => section === 'menu' ? navigate('/') : setSection('menu')} className="w-10 h-10 -ml-1 rounded-xl text-ink-900 hover:bg-brand-100/60 transition-colors flex items-center justify-center" aria-label={section === 'menu' ? 'Back to home' : 'Back to account'}>
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className="text-[18px] font-extrabold text-ink-900 text-center">{title}</h1>
        <span aria-hidden="true" />
      </header>

      {section === 'menu' && (
        <div className="space-y-3">
          <div className="mb-5 flex flex-col items-center rounded-[22px] border border-[var(--app-border)] bg-[var(--surface-background)] px-4 py-5 text-center shadow-card">
            <div className="mb-2 h-[68px] w-[68px] overflow-hidden rounded-full bg-brand-50 ring-2 ring-brand-100">
              {profilePhoto ? <img src={profilePhoto} alt="Profile" className="h-full w-full object-cover" /> : <BenjuAvatar className="h-full w-full" />}
            </div>
            <p className="text-[15px] font-extrabold text-ink-900">{profileName || 'Name not set'}</p>
            <p className="mt-1 text-[10px] text-ink-500">Your DayFlow account</p>
          </div>
          <div className="overflow-hidden rounded-[22px] border border-[var(--app-border)] bg-[var(--surface-background)] shadow-card divide-y divide-[var(--app-border)]">
            {menuItems.map((item) => (
              <button key={item.label} type="button" aria-label={item.label} onClick={item.action} className="flex min-h-[76px] w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--app-soft-surface)]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-brand-50 text-brand-700">{item.icon}</span>
                <span className="min-w-0 flex-1"><span className="block text-[13px] font-bold text-ink-900">{item.label}</span><span className="mt-1 block text-[10px] text-ink-500">{item.detail}</span></span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-400" />
              </button>
            ))}
          </div>
          <p className="pt-3 text-center text-[10px] text-ink-400">DayFlow · Offline personal planning</p>
        </div>
      )}

      {section === 'profile' && (
        <div className="rounded-[22px] border border-[var(--app-border)] bg-[var(--surface-background)] p-5 shadow-card">
          <div className="flex flex-col items-center text-center">
            <button type="button" onClick={() => photoInput.current?.click()} disabled={photoBusy} aria-label="Choose profile photo from gallery" className="group relative mb-3 h-24 w-24 overflow-hidden rounded-full bg-brand-50 ring-2 ring-brand-100 disabled:opacity-60">
              {profilePhoto ? <img src={profilePhoto} alt="Profile" className="h-full w-full object-cover" /> : <BenjuAvatar className="h-full w-full" />}
              <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/55 py-1.5 text-[9px] font-bold text-white"><Camera className="h-3 w-3" /> {photoBusy ? 'Saving' : 'Change'}</span>
            </button>
            <input ref={photoInput} type="file" accept="image/*" capture={undefined} className="hidden" onChange={(event) => void choosePhoto(event.target.files?.[0])} />
            <p className="text-[10px] text-ink-500">Choose a profile picture from your phone gallery.</p>
          </div>
          <div className="mt-6 border-t border-[var(--app-border)] pt-4">
            <label htmlFor="profile-name" className="mb-2 block text-[11px] font-bold text-ink-700">Name</label>
            {isEditingName ? (
              <form onSubmit={async (event) => { event.preventDefault(); if (await setProfileName(nameDraft)) { setIsEditingName(false); showToast('Profile name updated.'); } }} className="space-y-2">
                <input id="profile-name" value={nameDraft} maxLength={40} onChange={(event) => setNameDraft(event.target.value)} autoFocus className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--surface-background)] px-3 py-3 text-[13px] font-semibold text-ink-900 outline-none focus:ring-2 focus:ring-brand-500" />
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setNameDraft(profileName); setIsEditingName(false); }} className="flex min-h-10 flex-1 items-center justify-center gap-1 rounded-xl border border-[var(--app-border)] text-[11px] font-bold text-ink-600"><X className="h-3.5 w-3.5" /> Cancel</button>
                  <button type="submit" className="flex min-h-10 flex-1 items-center justify-center gap-1 rounded-xl bg-brand-600 text-[11px] font-bold text-white"><Check className="h-3.5 w-3.5" /> Save name</button>
                </div>
              </form>
            ) : (
              <button type="button" onClick={() => { setNameDraft(profileName); setIsEditingName(true); }} className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-[var(--app-border)] px-3 text-left">
                <span className="min-w-0 flex-1 text-[13px] font-semibold text-ink-900">{profileName || 'Name not set'}</span><Pencil className="h-4 w-4 text-brand-600" />
              </button>
            )}
          </div>
          <p className="mt-4 text-center text-[10px] text-ink-500">Profile information is stored locally on this device.</p>
        </div>
      )}

      {pendingPhoto && <ImageCropper imageUrl={pendingPhoto} title="Crop profile picture" onCancel={() => setPendingPhoto('')} onComplete={(cropped) => void saveCroppedPhoto(cropped)} />}

      {section === 'about' && (
        <section className="space-y-3">
          <div className="rounded-[22px] border border-[var(--app-border)] bg-[var(--surface-background)] p-5 shadow-card">
            <div className="mb-4 flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><Info className="h-6 w-6" /></span><div><p className="text-[15px] font-extrabold text-ink-900">DayFlow</p><p className="text-[11px] text-ink-500">Version 1.0.8</p></div></div>
            <p className="text-[12px] leading-relaxed text-ink-600">Offline-first personal planning for schedules, tasks, events, spending and savings. Your planner records are stored locally on this device.</p>
            <p className="mt-3 text-[11px] leading-relaxed text-ink-500">No account or cloud sync is required for core planning features.</p>
          </div>
          <div className="overflow-hidden rounded-[20px] border border-[var(--app-border)] bg-[var(--surface-background)] shadow-card divide-y divide-[var(--app-border)]">
            <button type="button" onClick={() => setSection('privacy')} className="flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left hover:bg-[var(--app-soft-surface)]">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><ShieldCheck className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1"><span className="block text-[12px] font-bold text-ink-900">Privacy Policy</span><span className="mt-0.5 block text-[10px] text-ink-500">How DayFlow stores and uses your information</span></span><ChevronRight className="h-4 w-4 text-ink-400" />
            </button>
            <button type="button" onClick={() => setSection('terms')} className="flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left hover:bg-[var(--app-soft-surface)]">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><FileText className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1"><span className="block text-[12px] font-bold text-ink-900">Terms of Use</span><span className="mt-0.5 block text-[10px] text-ink-500">Conditions and limitations for using DayFlow</span></span><ChevronRight className="h-4 w-4 text-ink-400" />
            </button>
          </div>
          <p className="px-1 text-[9px] text-ink-400">Policy version: December 9, 2026</p>
        </section>
      )}

      {section === 'privacy' && (
        <article className="space-y-3 rounded-[22px] border border-[var(--app-border)] bg-[var(--surface-background)] p-4 shadow-card text-[11px] leading-relaxed text-ink-600">
          <p className="text-[10px] font-semibold text-ink-400">Effective December 9, 2026</p>
          <h2 className="text-[13px] font-extrabold text-ink-900">1. Information stored on your device</h2>
          <p>DayFlow stores planner information you enter, such as your name, profile picture, class schedules, events, tasks, notes, expenses, budgets and savings goals, locally on your device. Core planning features do not require an account or cloud synchronization.</p>
          <h2 className="text-[13px] font-extrabold text-ink-900">2. Photos, files and permissions</h2>
          <p>When you choose a profile picture, timetable image or lecture file, Android's picker gives DayFlow access to the item you select. Notifications are used for local class, task and reminder alerts if you allow them. You can manage permissions in Android Settings.</p>
          <h2 className="text-[13px] font-extrabold text-ink-900">3. Backups and sharing</h2>
          <p>When you create a backup, the backup file may contain your planner records and selected timetable media. You choose where to save or share it. Keep backup files private and secure. DayFlow does not upload your backup automatically.</p>
          <h2 className="text-[13px] font-extrabold text-ink-900">4. Data deletion</h2>
          <p>You can delete planner data from Settings → Recovery & Security → Delete all data. This action removes local app records from this device. Uninstalling the app or clearing its storage may also remove local data. Delete or protect any backup files separately.</p>
          <h2 className="text-[13px] font-extrabold text-ink-900">5. External services</h2>
          <p>If you open an external support website or share a backup using another app, that service handles information under its own privacy policy. DayFlow does not control those services.</p>
          <h2 className="text-[13px] font-extrabold text-ink-900">6. Changes and contact</h2>
          <p>This policy may be updated when app features or data handling change. For questions or to report a concern, use the DayFlow support page in Help & Support.</p>
        </article>
      )}

      {section === 'terms' && (
        <article className="space-y-3 rounded-[22px] border border-[var(--app-border)] bg-[var(--surface-background)] p-4 shadow-card text-[11px] leading-relaxed text-ink-600">
          <p className="text-[10px] font-semibold text-ink-400">Effective December 9, 2026</p>
          <h2 className="text-[13px] font-extrabold text-ink-900">1. Acceptable use</h2>
          <p>You may use DayFlow to organize your personal schedule, tasks, notes and budget records. You are responsible for the information you enter and for keeping your device and exported backups secure.</p>
          <h2 className="text-[13px] font-extrabold text-ink-900">2. Your records and backups</h2>
          <p>Check entries for accuracy. Keep your own backups if the records are important. DayFlow cannot recover data that is deleted, lost with the device, or missing from a backup you control.</p>
          <h2 className="text-[13px] font-extrabold text-ink-900">3. Reminders and availability</h2>
          <p>Notifications depend on device permissions, battery settings, operating-system behavior and device availability. DayFlow is not an emergency alert service. Do not rely on reminders as the only way to meet an important deadline.</p>
          <h2 className="text-[13px] font-extrabold text-ink-900">4. Planning and financial information</h2>
          <p>Calendar, budget and savings tools are for personal organization only. They do not provide professional financial, legal, academic or other regulated advice. You are responsible for decisions made using your records.</p>
          <h2 className="text-[13px] font-extrabold text-ink-900">5. No warranty</h2>
          <p>DayFlow is provided on an “as available” basis. To the extent permitted by applicable law, no guarantee is made that the app will be uninterrupted, error-free, or suitable for every device or purpose.</p>
          <h2 className="text-[13px] font-extrabold text-ink-900">6. Updates to these terms</h2>
          <p>These terms may change as DayFlow is updated. Continued use after an updated version is provided means you agree to use the app under the revised terms, subject to applicable law.</p>
        </article>
      )}

      {section === 'help' && (
        <section className="rounded-[22px] border border-[var(--app-border)] bg-[var(--surface-background)] p-5 shadow-card">
          <div className="mb-3 flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><CircleHelp className="h-6 w-6" /></span><div><p className="text-[14px] font-extrabold text-ink-900">Help & Support</p><p className="text-[10px] text-ink-500">DayFlow assistance</p></div></div>
          <p className="text-[12px] leading-relaxed text-ink-600">Export a backup before reinstalling or moving devices. If reminders do not appear, check DayFlow notification permission in Android Settings.</p>
          <a href="https://github.com/kage049754/Dayora/issues" target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-brand-600 px-4 py-2 text-[11px] font-bold text-white">Open support page</a>
        </section>
      )}
    </div>
  );
}
