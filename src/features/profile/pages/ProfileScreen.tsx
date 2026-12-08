import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BenjuAvatar } from '@/components/ui/BrandAssets';
import { Camera, Check, ChevronLeft, ChevronRight, Info, Pencil, Settings2, X, CircleHelp, UserRound } from 'lucide-react';
import { useDayflowStore } from '@/store/useDayflowStore';
import { getPreference, savePreference } from '@/database/repositories/preferenceRepository';

type ProfileSection = 'menu' | 'profile' | 'about' | 'help';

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
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error('The selected photo could not be opened.'));
        element.src = source;
      });
      const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Photo processing is unavailable on this device.');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL('image/jpeg', 0.82);
      if (!await savePreference('profile_photo_data_url', compressed)) throw new Error('Could not save the profile photo.');
      setProfilePhoto(compressed);
      showToast('Profile photo updated.');
    } catch (error) {
      console.error('Profile photo update failed:', error);
      showToast(error instanceof Error ? error.message : 'Could not update profile photo.');
    } finally {
      setPhotoBusy(false);
      if (photoInput.current) photoInput.current.value = '';
    }
  };

  const title = section === 'menu' ? 'Account' : section === 'profile' ? 'Profile' : section === 'about' ? 'About DayFlow' : 'Help & Support';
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

      {section === 'about' && (
        <section className="rounded-[22px] border border-[var(--app-border)] bg-[var(--surface-background)] p-5 shadow-card">
          <div className="mb-4 flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><Info className="h-6 w-6" /></span><div><p className="text-[15px] font-extrabold text-ink-900">DayFlow</p><p className="text-[11px] text-ink-500">Version 1.0.8</p></div></div>
          <p className="text-[12px] leading-relaxed text-ink-600">Offline-first personal planning for schedules, tasks, events, spending and savings. Your planner records are stored locally on this device.</p>
          <p className="mt-3 text-[11px] leading-relaxed text-ink-500">No account, cloud sync or paid API is required for core planning features.</p>
        </section>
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
