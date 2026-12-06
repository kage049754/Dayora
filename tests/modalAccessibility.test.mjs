  assert.match(modal, /!event\.shiftKey && \(document\.activeElement === last \|\| !dialog\?\.contains\(document\.activeElement\)\)/);
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const modal = readFileSync(new URL('../src/components/modals/CenteredModal.tsx', import.meta.url), 'utf8');

test('modal moves focus inside when opened and restores it when closed', () => {
  assert.match(modal, /modalOpenerRef\.current = document\.activeElement instanceof HTMLElement/);
  assert.match(modal, /if \(modalState !== 'closed'\)/);
  assert.match(modal, /if \(modalOpenerRef\.current\?\.isConnected\) modalOpenerRef\.current\.focus\(\)/);
  assert.match(modal, /window\.requestAnimationFrame\(\(\) => \{/);
  assert.match(modal, /ref=\{dialogRef\} role="dialog" aria-modal="true"/);
});

test('modal traps keyboard focus and handles Escape without dismissing during save', () => {
  assert.match(modal, /document\.addEventListener\('keydown', handleDialogKeyDown\)/);
  assert.match(modal, /event\.shiftKey && \(document\.activeElement === first/);
  assert.match(modal, /event\.key === 'Escape'/);
  assert.match(modal, /if \(!isSubmittingRef\.current\) closeModal\(\)/);
});
