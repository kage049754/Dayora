import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const router = readFileSync(new URL('../src/app/router.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/app/App.tsx', import.meta.url), 'utf8');

test('feature route screens are loaded through React Router lazy imports', () => {
  assert.match(router, /const lazyScreen =/);
  assert.match(router, /lazy: lazyScreen\(\(\) => import\('@\/features\/dashboard\/pages\/DashboardScreen'\)\)/);
  assert.match(router, /lazy: lazyScreen\(\(\) => import\('@\/features\/schedule\/pages\/ScheduleScreen'\)\)/);
  assert.doesNotMatch(router, /import (DashboardScreen|WalletScreen|TasksScreen|ScheduleScreen) from/);
});

test('global modal is lazy-loaded and onboarding is available immediately', () => {
  assert.match(app, /lazy\(\(\) => import\('@\/components\/modals\/CenteredModal'\)\)/);
  assert.match(app, /import OnboardingExperience from '@\/features\/onboarding\/OnboardingExperience'/);
  assert.match(app, /<Suspense fallback=\{null\}><CenteredModal \/><\/Suspense>/);
});
