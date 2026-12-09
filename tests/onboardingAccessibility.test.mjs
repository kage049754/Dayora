import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const onboarding = readFileSync(new URL('../src/features/onboarding/OnboardingExperience.tsx', import.meta.url), 'utf8');
const profile = readFileSync(new URL('../src/features/profile/pages/ProfileScreen.tsx', import.meta.url), 'utf8');

test('first-run onboarding uses the installed app icon and keeps each step compact', () => {
  assert.match(onboarding, /import appLogo from '@\/assets\/logo\/appLogo\.svg'/);
  assert.match(onboarding, /src=\{appLogo\} alt="DayFlow app icon"/);
  assert.match(onboarding, /max-h-\[calc\(100dvh-16px\)\].*overflow-hidden/);
  assert.doesNotMatch(onboarding, /max-h-\[94dvh\].*overflow-y-auto/);
  assert.match(onboarding, /DAYFLOW · FIRST-TIME SETUP/);
  assert.match(onboarding, /Get started/);
  assert.match(onboarding, /Your planner stays on this device/);
});

test('profile setup supports a name and locally saved cropped profile picture', () => {
  assert.match(onboarding, /dayflow-profile-name/);
  assert.match(onboarding, /profile_photo_data_url/);
  assert.match(onboarding, /ImageCropper/);
  assert.match(onboarding, /Your name and profile picture appear in the top area/);
});

test('appearance choices apply the selected color and font immediately', () => {
  assert.match(onboarding, /onClick=\{\(\) => updateAppearance\(item\.color, theme\.fontFamily\)\}/);
  assert.match(onboarding, /onClick=\{\(\) => updateAppearance\(theme\.primaryColor, font\)\}/);
  assert.match(onboarding, /LIVE PREVIEW · APPLIES IMMEDIATELY/);
  assert.match(onboarding, /applyTheme\('light', color, font, false\)/);
});

test('optional permissions do not block setup and completion summarizes preferences', () => {
  assert.match(onboarding, /Notifications · optional/);
  assert.match(onboarding, /Photos and files · when used/);
  assert.match(onboarding, /You can skip optional access/);
  assert.match(onboarding, /Your preferences/);
  assert.match(onboarding, /Open DayFlow/);
});


test('About DayFlow exposes readable Privacy Policy and Terms of Use screens', () => {
  assert.match(profile, /onClick=\{\(\) => setSection\('privacy'\)\}/);
  assert.match(profile, /onClick=\{\(\) => setSection\('terms'\)\}/);
  assert.match(profile, /Privacy Policy/);
  assert.match(profile, /Terms of Use/);
  assert.match(profile, /Information stored on your device/);
  assert.match(profile, /Backups and sharing/);
  assert.match(profile, /Reminders and availability/);
});
