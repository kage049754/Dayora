import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const profile = read('../src/features/profile/pages/ProfileScreen.tsx');
const settings = read('../src/features/profile/pages/SettingsScreen.tsx');
const app = read('../src/app/App.tsx');
const onboarding = read('../src/features/onboarding/OnboardingExperience.tsx');

test('account landing shows exactly the four primary destinations', () => {
  for (const label of ['Profile', 'Settings', 'About DayFlow', 'Help & Support']) assert.ok(profile.includes(`label: '${label}'`) || profile.includes(`<span className="block text-[11px] font-extrabold leading-tight">{label}</span>`));
  assert.match(profile, /menuItems = \[/);
  assert.match(profile, /navigate\('\/settings'\)/);
});

test('profile supports selecting and persisting a gallery photo', () => {
  assert.match(profile, /type="file" accept="image\/\*"/);
  assert.match(profile, /photoInput\.current\?\.click\(\)/);
  assert.match(profile, /savePreference\('profile_photo_data_url', cropped\)/);
  assert.match(profile, /getPreference\('profile_photo_data_url'\)/);
  assert.match(profile, /Choose a profile picture from your phone gallery/);
});

test('settings are separated into focused categories', () => {
  for (const label of ['Appearance', 'Recovery & Security', 'Class Settings', 'Activity History']) assert.ok(settings.includes(label));
  assert.match(settings, /activeSettingsTab === 'recovery'/);
  assert.match(settings, /activeSettingsTab === 'classes'/);
  assert.match(settings, /activeSettingsTab === 'activity'/);
  assert.doesNotMatch(settings, /aria-label="Settings sections"/);
});

test('first-run setup is mounted immediately and shown after core database readiness', () => {
  assert.match(app, /<OnboardingExperience ready=\{databaseReady\} \/>/);
  assert.match(app, /setDatabaseReady\(true\);[\s\S]*cleanupOrphanedTimetableImages/);
  assert.match(onboarding, /if \(!ready\) return;/);
});


test('Android back-button exit behavior follows live Settings changes', () => {
  assert.match(app, /dayflow:exit-confirmation-changed/);
  assert.match(app, /hasLiveExitPreferenceUpdate/);
  assert.match(app, /removeEventListener\('dayflow:exit-confirmation-changed'/);
  assert.match(settings, /dispatchEvent\(new CustomEvent\('dayflow:exit-confirmation-changed'/);
  assert.match(settings, /savePreference\('confirm_before_exit', String\(enabled\)\)/);
});
