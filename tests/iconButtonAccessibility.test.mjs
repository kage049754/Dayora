import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const screens = [
  '../src/features/dashboard/pages/DashboardScreen.tsx',
  '../src/features/tasks/pages/TasksScreen.tsx',
  '../src/features/wallet/pages/WalletScreen.tsx',
  '../src/features/schedule/pages/ScheduleScreen.tsx',
  '../src/features/profile/pages/ProfileScreen.tsx',
  '../src/features/theme/pages/ThemeScreen.tsx',
  '../src/features/profile/pages/SettingsScreen.tsx',
];

test('icon-only buttons across primary screens expose an accessible name', () => {
  const failures = [];
  for (const path of screens) {
    const source = readFileSync(new URL(path, import.meta.url), 'utf8');
    for (const match of source.matchAll(/<button\\b([^>]*)>([\\s\\S]*?)<\\/button>/g)) {
      const attributes = match[1];
      const body = match[2];
      const visibleText = body.replace(/\\{[\\s\\S]*?\\}/g, '').replace(/<[^>]*>/g, '').replace(/&[a-z]+;/gi, '').trim();
      const hasAccessibleName = /aria-label=|aria-labelledby=|title=/.test(attributes);
      if (!visibleText && !hasAccessibleName) failures.push(path);
    }
  }
  assert.deepEqual(failures, [], `Icon-only buttons without accessible names: ${failures.join(', ')}`);
});
