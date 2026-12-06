import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const onboarding = readFileSync(new URL('../src/features/onboarding/OnboardingExperience.tsx', import.meta.url), 'utf8');

test('onboarding accent palette exposes its selected state', () => {
  assert.match(onboarding, /onClick=\{\(\) => setAccent\(item\.color\)\} aria-pressed=\{accent === item\.color\}/);
  assert.match(onboarding, /\{item\.name\}/);
});
