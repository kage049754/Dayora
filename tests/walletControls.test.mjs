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

test('global add action is a raised center button in the bottom navigation', () => {
  assert.doesNotMatch(header, /aria-label="Add a new record"/);
  assert.match(navigation, /grid-cols-5/);
  assert.match(navigation, /renderedTabs\.slice\(0, 2\)\.map\(renderTab\)/);
  assert.match(navigation, /renderedTabs\.slice\(2\)\.map\(renderTab\)/);
  assert.match(navigation, /-mt-5[^\n]*h-\[48px\][^\n]*w-\[48px\]/);
  assert.match(root, /onAddNew=\{\(\) =>/);
});

test('allowance and total expenses share one Money Overview card', () => {
  assert.match(wallet, /wallet-summary-card[\s\S]*Allowance &amp; Balance/);
  assert.match(wallet, /Your allowance, spending and remaining money\./);
  assert.match(wallet, /Allowance setup history/);
  assert.match(wallet, /Total Expenses/);
});


test('wallet keeps expense and savings actions out of the content area', () => {
  assert.doesNotMatch(wallet, /onClick=\{\(\) => openModal\('expense'\)\}/);
  assert.doesNotMatch(wallet, /onClick=\{\(\) => openModal\('savings'\)\}/);
  assert.doesNotMatch(wallet, />Expense<\/span>/);
  assert.doesNotMatch(wallet, />Save<\/span>/);
  assert.match(wallet, /Savings goals/);
  assert.match(wallet, /Transactions/);
});

test('global add action is centered between the second and third navigation tabs', () => {
  assert.match(navigation, /grid-cols-5/);
  assert.match(navigation, /renderedTabs\.slice\(0, 2\)\.map\(renderTab\)/);
  assert.match(navigation, /renderedTabs\.slice\(2\)\.map\(renderTab\)/);
  assert.match(navigation, /-mt-5[^\n]*h-\[48px\][^\n]*w-\[48px\]/);
});
