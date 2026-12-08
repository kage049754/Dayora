import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const modal = readFileSync(new URL('../src/components/modals/CenteredModal.tsx', import.meta.url), 'utf8');
const store = readFileSync(new URL('../src/store/useDayflowStore.ts', import.meta.url), 'utf8');
const wallet = readFileSync(new URL('../src/features/wallet/pages/WalletScreen.tsx', import.meta.url), 'utf8');
const header = readFileSync(new URL('../src/components/layout/ApplicationHeader.tsx', import.meta.url), 'utf8');
const navigation = readFileSync(new URL('../src/components/ui/BottomNavigation.tsx', import.meta.url), 'utf8');
const root = readFileSync(new URL('../src/app/RootLayout.tsx', import.meta.url), 'utf8');

test('expense title is optional and blank titles receive a useful category fallback', () => {
  assert.match(modal, /Expense Title <span[^>]*>\(optional\)<\/span>/);
  assert.doesNotMatch(modal, /if \(!title\.trim\(\) \|\| !validateAmount\(amount\)/);
  assert.match(store, /const expenseTitle = title\.trim\(\) \|\| category/);
  assert.match(store, /updates\.title\.trim\(\) \|\| nextCategory/);
});

test('wallet period picker is a floating, readable Day Week Month menu', () => {
  assert.match(wallet, /role="menu" aria-label="Expense period options"/);
  for (const label of ['Day', 'Week', 'Month']) assert.ok(wallet.includes(label));
  assert.match(wallet, /setExpensePeriodMenuOpen\(false\)/);
  assert.match(wallet, /closeOnOutsideClick/);
});

test('global add action is positioned above the bottom navigation, not in the header', () => {
  assert.doesNotMatch(header, /aria-label="Add a new record"/);
  assert.match(navigation, /fixed left-4 z-\[65\]/);
  assert.match(navigation, /calc\(70px \+ env\(safe-area-inset-bottom\) \+ 12px\)/);
  assert.match(root, /onAddNew=\{\(\) =>/);
});

test('allowance and total expenses share one Money Overview card', () => {
  assert.match(wallet, /wallet-summary-card[\s\S]*Allowance &amp; Balance/);
  assert.match(wallet, /Your allowance, spending and remaining money\./);
  assert.match(wallet, /Allowance setup history/);
  assert.match(wallet, /Total Expenses/);
});


test('wallet provides separate Expense and Save actions like the reference design', () => {
  assert.match(wallet, /onClick=\{\(\) => openModal\('expense'\)\}/);
  assert.match(wallet, /onClick=\{\(\) => openModal\('savings'\)\}/);
  assert.match(wallet, />Expense<\/span>/);
  assert.match(wallet, />Save<\/span>/);
  assert.match(wallet, /<PiggyBank className="h-7 w-7"/);
});


test('wallet Expense and Save buttons adapt to the selected accent color', () => {
  assert.match(wallet, /showToast, theme \} = useDayflowStore\(\)/);
  assert.match(wallet, /backgroundColor: theme\.primaryColor/);
  assert.match(wallet, /borderColor: theme\.primaryColor, color: theme\.primaryColor/);
  assert.match(wallet, /transition: 'background-color 180ms ease, border-color 180ms ease, color 180ms ease'/);
});
