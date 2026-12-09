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

test('wallet period control cycles Day to Week to Month and has explicit contrast', () => {
  assert.match(wallet, /const cycleExpensePeriod = \(\) =>/);
  assert.match(wallet, /activeExpensePeriod === 'day' \? 'week' : activeExpensePeriod === 'week' \? 'month' : 'day'/);
  assert.match(wallet, /onClick=\{cycleExpensePeriod\}/);
  assert.match(wallet, /backgroundColor: 'rgba\(255,255,255,0\.18\)', color: '#FFFFFF'/);
  assert.match(wallet, /No expenses in this period/);
  for (const label of ['Day', 'Week', 'Month', 'Flexible']) assert.ok(wallet.includes(label));
  assert.doesNotMatch(wallet, /Expense period options|expensePeriodMenuOpen/);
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
  assert.match(wallet, /Money added history/);
  assert.match(wallet, /Total Expenses/);
});


test('wallet exposes savings goal creation while keeping expense creation in the global add action', () => {
  assert.doesNotMatch(wallet, /onClick=\{\(\) => openModal\('expense'\)\}/);
  assert.match(wallet, /onClick=\{\(\) => openModal\('savings'\)\}/);
  assert.match(wallet, /aria-label="Add savings goal"/);
  assert.match(wallet, /aria-label="Add savings goal"[^>]*title="Add savings goal"/);
  assert.match(wallet, /<PlusCircle className="h-3\.5 w-3\.5" \/>/);
  assert.match(wallet, /Savings goals/);
  assert.match(wallet, /Transactions/);
});

test('global add action is centered between the second and third navigation tabs', () => {
  assert.match(navigation, /grid-cols-5/);
  assert.match(navigation, /renderedTabs\.slice\(0, 2\)\.map\(renderTab\)/);
  assert.match(navigation, /renderedTabs\.slice\(2\)\.map\(renderTab\)/);
  assert.match(navigation, /-mt-5[^\n]*h-\[48px\][^\n]*w-\[48px\]/);
});

const savings = readFileSync(new URL('../src/features/savings/pages/SavingsScreen.tsx', import.meta.url), 'utf8');
const savingsRepository = readFileSync(new URL('../src/database/repositories/savingsGoalRepository.ts', import.meta.url), 'utf8');

test('savings goals open an add-contribution flow when tapped and show remaining progress', () => {
  assert.match(savings, /onClick=\{\(\) => openModal\('savings-contribution', goal\.id, 'savings'\)\}/);
  assert.match(savings, /Tap to add savings/);
  assert.match(savings, /left to save/);
  assert.match(savings, /openModal\('savings', goal\.id, 'savings'\)/);
  assert.doesNotMatch(savings, /Trash2|Delete goal|deleteSavingsGoal/);
});

test('savings contributions are added to the stored balance instead of replacing it', () => {
  assert.match(modal, /name="contribution"/);
  assert.doesNotMatch(modal, /name="saved"/);
  assert.match(modal, /addSavingsGoal\(title, 0, target\)/);
  assert.match(modal, /addSavingsContribution\(editGoal\.id, amount\)/);
  assert.match(modal, /Delete Goal/);
  assert.match(store, /addSavingsGoalContribution\(id, amountCentavos\)/);
  assert.match(store, /getCurrentBalance\(\)/);
  assert.match(store, /addExpense\(expenseTitle, addedPesos, 'Saving', expenseDate\)/);
  assert.doesNotMatch(store.slice(store.indexOf('addSavingsContribution: async'), store.indexOf('updateSavingsAmount: async')), /setCurrentBalance\(balanceBefore - amountCentavos\)/);
  assert.match(store, /addExpense\(expenseTitle, addedPesos, 'Saving', expenseDate\)/);
  assert.match(store, /'Entertainment', 'Saving', 'Others'\]\.includes\(category\)/);
  assert.ok(store.includes('Savings contribution: ${goal.title}'));
  assert.match(savingsRepository, /current_amount = current_amount \+ \?/);
});


test('wallet savings goals are tappable contribution cards with edit as the only separate action', () => {
  assert.match(wallet, /openModal\('savings-contribution', goal\.id, 'savings'\)/);
  assert.match(wallet, /left to save/);
  assert.match(wallet, /openModal\('savings', goal\.id, 'savings'\)/);
  assert.doesNotMatch(wallet, /Trash2|deleteSavingsGoal/);
});

test('add and edit forms render in a floating blurred overlay above the active module', () => {
  assert.match(modal, /createPortal\(/);
  assert.ok(modal.includes('fixed inset-0 z-[100]'));
  assert.ok(modal.includes('backdrop-blur-[8px]'));
});


const classSchedule = readFileSync(new URL('../src/features/schedule/pages/ClassScheduleScreen.tsx', import.meta.url), 'utf8');

test('class add and edit forms use the same floating blurred overlay', () => {
  assert.match(classSchedule, /createPortal\(/);
  assert.ok(classSchedule.includes('backdrop-blur-[8px]'));
  assert.ok(classSchedule.includes('bg-[#141122]/35'));
});


test('allowance editor sets one persistent current balance and period only filters deposits and spending', () => {
  assert.match(wallet, /const cycleAllowancePeriod = \(\) =>/);
  assert.match(wallet, /period === 'day' \? 'week' : period === 'week' \? 'month' : period === 'month' \? 'flexible' : 'day'/);
  assert.match(wallet, /onClick=\{cycleAllowancePeriod\}/);
  assert.match(wallet, /Set current balance/);
  assert.match(wallet, /aria-label="Current balance in pesos"/);
  assert.match(wallet, /onClick=\{\(\) => void saveBalance\(\)\}/);
  assert.match(wallet, /balance: currentBalance/);
  assert.match(wallet, /allowanceViewPeriod === 'flexible' \? null : getBudgetPeriodRange\(now, allowanceViewPeriod\)/);
  assert.doesNotMatch(wallet, /Allowance schedule|allowanceFrequency|Recurring allowance amount/);
  assert.match(wallet, /Current balance/);
  assert.match(wallet, /aria-label="Add allowance"/);
  assert.match(wallet, /aria-label="Edit allowance"/);
  assert.match(wallet, /getCurrentBalance/);
  assert.match(wallet, /setCurrentBalance/);
});

test('spending limit uses one button to cycle Month, Week and Day', () => {
  assert.match(wallet, /const cycleBudgetPeriod = \(\) =>/);
  assert.match(wallet, /period === 'month' \? 'week' : period === 'week' \? 'day' : 'month'/);
  assert.match(wallet, /onClick=\{cycleBudgetPeriod\}/);
  assert.match(wallet, /aria-label=\{`Spending limit period:/);
  assert.doesNotMatch(wallet, /aria-label="Spending limit period"[\s\S]{0,250}<select/);
});

test('stale history from a previous budget period cannot be parsed using the new period format', () => {
  assert.match(wallet, /budgetHistory\s*\.filter\(\(item\) => item\.periodType === budgetPeriod\)/);
  assert.match(wallet, /try \{\s*range = getBudgetPeriodRangeForKey\(budgetPeriod, periodKey\);\s*\} catch \{/);
  assert.match(wallet, /item\.periodType === budgetPeriod && item\.periodKey === periodKey/);
});

test('selected chart category uses a high-contrast label and displays its exact amount', () => {
  assert.match(wallet, /selectedCategory \? 'bg-slate-900 text-white'/);
  assert.match(wallet, /categories\.find\(\(item\) => item\.label === selectedCategory\)\?\.amount/);
});

test('allowance deposits adjust the saved current balance and can be corrected or deleted', () => {
  const allowance = readFileSync(new URL('../src/database/repositories/allowanceRepository.ts', import.meta.url), 'utf8');
  assert.match(wallet, /addAllowanceDeposit\(/);
  assert.match(wallet, /updateAllowanceDeposit\(/);
  assert.match(wallet, /deleteAllowanceDeposit\(/);
  assert.match(wallet, /allowanceForPeriod/);
  assert.match(allowance, /allowance_deposits_v1/);
  assert.match(allowance, /wallet_current_balance_v1/);
  assert.match(allowance, /export async function getCurrentBalance/);
  assert.match(allowance, /export async function setCurrentBalance/);
  assert.match(allowance, /adjustCurrentBalance\(amountCentavos\)/);
  assert.match(allowance, /adjustCurrentBalance\(amountCentavos - previous\.amountCentavos\)/);
  assert.match(allowance, /adjustCurrentBalance\(-removed\.amountCentavos\)/);
});


test('allowance period control includes Flexible and shows all recorded deposits and spending in that mode', () => {
  assert.match(wallet, /period === 'month' \? 'flexible' : 'day'/);
  assert.match(wallet, /allowanceViewPeriod === 'flexible'[\s\S]*deposit\.date/);
  assert.match(wallet, /allowanceViewPeriod === 'flexible' \? 'Added total'/);
  assert.match(wallet, /allowanceViewPeriod === 'flexible' \? 'Spent total'/);
  assert.match(wallet, /allowanceViewPeriod === 'month' \? 'Month' : 'Flexible'/);
});


test('adding, editing and deleting expenses keeps the saved current balance synchronized', () => {
  assert.match(store, /const balanceBefore = await getCurrentBalance\(\);[\s\S]*setCurrentBalance\(Math\.max\(0, balanceBefore - expense\.amountCentavos\)\)/);
  assert.match(store, /balanceBefore \+ existing\.amountCentavos - newAmount/);
  assert.match(store, /setCurrentBalance\(balanceBefore \+ exp\.amountCentavos\)/);
});

test('savings contributions deduct the allowance balance only once through the Saving expense', () => {
  const contribution = store.slice(store.indexOf('addSavingsContribution: async'), store.indexOf('updateSavingsAmount: async'));
  assert.match(contribution, /addExpense\(expenseTitle, addedPesos, 'Saving', expenseDate\)/);
  assert.doesNotMatch(contribution, /setCurrentBalance\(balanceBefore - amountCentavos\)/);
  assert.doesNotMatch(contribution, /setCurrentBalance\(balanceBefore\)/);
});


test('savings contributions use the phone local date so Today matches the selected calendar day', () => {
  assert.match(store, /const localDateKey = \(date: Date = new Date\(\)\)/);
  assert.match(store, /const expenseDate = localDateKey\(\)/);
  assert.match(store, /activity_date: localDateKey\(\)/);
  assert.doesNotMatch(store, /const expenseDate = new Date\(\)\.toISOString\(\)\.slice\(0, 10\)/);
});
