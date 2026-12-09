import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { validateAmount } from '@/utils/format';
import { getNextOccurrenceDate, occursOnDate, type RecurrenceType } from '@/utils/recurrence';
import { classMatchesRotationWeek, getDefaultRotationAnchorDate, getRotationWeekType, isValidDateKey, type ClassWeekType } from '@/utils/rotation';
import { initializeSQLite } from '@/database/connection';
import { initializeDatabase } from '@/database/initializeDatabase';
import {
  getAllExpenses, createExpense, updateExpense, deleteExpense,
} from '@/database/repositories/expenseRepository';
import {
  getAllSavingsGoals, createSavingsGoal, updateSavingsGoal, addSavingsGoalContribution, deleteSavingsGoal,
} from '@/database/repositories/savingsGoalRepository';
import {
  getAllTasks, createTask, updateTask, deleteTask, updateTaskCompletion,
} from '@/database/repositories/taskRepository';
import {
  getAllScheduleActivities, createScheduleActivity, updateScheduleActivity, deleteScheduleActivity,
} from '@/database/repositories/scheduleRepository';
import {
  getAllClasses, createClass, updateClass, deleteClass,
} from '@/database/repositories/classScheduleRepository';
import { getRecentActivities, pruneActivityLog, recordActivity } from '@/database/repositories/activityLogRepository';
import { formatActivityAmount } from '@/utils/activityFormatting';
import { findScheduleConflict } from '@/features/schedule/utils/scheduleConflicts';
import { getPreference, savePreference } from '@/database/repositories/preferenceRepository';
import { getTimetableImages } from '@/database/repositories/timetableImageRepository';
import type { TimetableImage } from '@/database/models';
import { normalizeExpenseCategory, type ExpenseCategory } from '@/features/wallet/utils/expenseCategories';
import { getCurrentBalance, setCurrentBalance } from '@/database/repositories/allowanceRepository';

export type Tab = 'home' | 'wallet' | 'savings' | 'tasks' | 'schedule' | 'profile';
export type TaskFilter = 'All' | 'Pending' | 'Completed';
export type WalletPeriod = 'This Month' | 'This Week' | 'All Time';
export type ModalState = 'closed' | 'menu' | 'expense' | 'savings' | 'savings-contribution' | 'task' | 'event';
export type ActivityType = 'expense' | 'savings' | 'task' | 'schedule';

export interface Expense {
  id: number;
  title: string;
  amountCentavos: number;
  category: ExpenseCategory;
  date: string;
  createdAt: string;
}

export interface SavingsGoal {
  id: number;
  title: string;
  currentCentavos: number;
  targetCentavos: number;
  createdAt: string;
}

export interface TaskItem {
  id: number;
  title: string;
  description?: string;
  dueDate: string;
  dueTime?: string;
  priority: 'High' | 'Medium' | 'Low';
  completed: boolean;
  recurrenceType: RecurrenceType;
  recurrenceStartDate: string;
  recurrenceEndDate: string;
  createdAt: string;
}

export interface ScheduleEvent {
  id: number;
  title: string;
  date: string;
  time: string;
  endTime?: string;
  description?: string;
  location?: string;
  recurrenceType: RecurrenceType;
  recurrenceEndDate: string;
  createdAt: string;
}

export interface ClassScheduleItem {
  id: number;
  title: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string;
  weekType: ClassWeekType;
  createdAt: string;
}

export interface ActivityLogEntry {
  id: number;
  type: ActivityType;
  title: string;
  subtitle: string;
  createdAt: string;
}

export interface ThemePrefs {
  mode: 'light' | 'dark';
  primaryColor: string;
  fontFamily: string;
}

const nowISO = () => new Date().toISOString();

const localDateKey = (date: Date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const compareClasses = (a: ClassScheduleItem, b: ClassScheduleItem) =>
  a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime);

const makeLogEntry = (type: ActivityType, title: string, subtitle: string): ActivityLogEntry => ({
  id: Date.now(),
  type,
  title,
  subtitle,
  createdAt: nowISO(),
});

interface DayflowState {
  expenses: Expense[];
  savingsGoals: SavingsGoal[];
  tasks: TaskItem[];
  scheduleEvents: ScheduleEvent[];
  classSchedule: ClassScheduleItem[];
  rotationAnchorDate: string;
  timetableImages: TimetableImage[];
  activityLog: ActivityLogEntry[];
  theme: ThemePrefs;
  profileName: string;
  notificationsEnabled: boolean;

  currentScreen: Tab;
  taskFilter: TaskFilter;
  walletPeriod: WalletPeriod;
  selectedDay: number;
  modalState: ModalState;
  modalEditId: number | null;
  modalEditType: 'expense' | 'savings' | 'task' | 'schedule' | null;

  totalExpenses: number;
  totalSavings: number;
  completedTasks: number;

  navigateTo: (screen: Tab) => void;
  setTaskFilter: (filter: TaskFilter) => void;
  setWalletPeriod: (period: WalletPeriod) => void;
  selectScheduleDay: (date: number) => void;

  openModal: (state: ModalState, editId?: number, editType?: 'expense' | 'savings' | 'task' | 'schedule') => void;
  closeModal: () => void;

  addExpense: (title: string, amountPesos: number, category: ExpenseCategory, date: string) => Promise<boolean>;
  updateExpense: (id: number, updates: Partial<Expense>) => Promise<boolean>;
  deleteExpense: (id: number) => Promise<boolean>;

  addSavingsGoal: (title: string, currentPesos: number, targetPesos: number) => Promise<boolean>;
  updateSavingsAmount: (id: number, currentPesos: number) => Promise<boolean>;
  addSavingsContribution: (id: number, amountPesos: number) => Promise<boolean>;
  updateSavingsGoal: (id: number, updates: Partial<SavingsGoal>) => Promise<boolean>;
  deleteSavingsGoal: (id: number) => Promise<boolean>;

  addTask: (title: string, description: string, dueDate: string, dueTime: string, priority: 'High' | 'Medium' | 'Low', recurrenceType?: RecurrenceType, recurrenceEndDate?: string) => Promise<boolean>;
  toggleTask: (id: number) => Promise<boolean>;
  updateTask: (id: number, updates: Partial<TaskItem>) => Promise<boolean>;
  deleteTask: (id: number) => Promise<boolean>;

  addEvent: (title: string, date: string, time: string, endTime: string, description: string, location: string, recurrenceType?: RecurrenceType, recurrenceEndDate?: string) => Promise<boolean>;
  updateEvent: (id: number, updates: Partial<ScheduleEvent>) => Promise<boolean>;
  deleteEvent: (id: number) => Promise<boolean>;

  addClass: (title: string, dayOfWeek: number, startTime: string, endTime: string, room: string, weekType?: ClassWeekType) => Promise<boolean>;
  updateClass: (id: number, updates: Partial<Omit<ClassScheduleItem, 'id' | 'createdAt'>>) => Promise<boolean>;
  deleteClass: (id: number) => Promise<boolean>;
  setRotationAnchorDate: (date: string) => Promise<boolean>;
  setProfileName: (name: string) => Promise<boolean>;
  setNotificationsEnabled: (enabled: boolean) => Promise<boolean>;

  logActivity: (type: ActivityType, title: string, subtitle: string) => Promise<void>;

  applyTheme: (mode: 'light' | 'dark', primaryColor?: string, fontFamily?: string, showConfirmation?: boolean) => Promise<void>;
  resetTheme: () => Promise<void>;

  showToast: (message: string) => void;
  dismissToast: () => void;
  toastMessage: string;
  toastVisible: boolean;

  loadFromDatabase: (force?: boolean) => Promise<void>;
  refreshTimetableImages: () => Promise<TimetableImage[]>;
}

let isDbReady = false;
let dbLoadPromise: Promise<void> | null = null;

export const useDayflowStore = create<DayflowState>()(persist((set, get) => ({
  expenses: [],
  savingsGoals: [],
  tasks: [],
  scheduleEvents: [],
  classSchedule: [],
  rotationAnchorDate: getDefaultRotationAnchorDate(),
  timetableImages: [],
  activityLog: [],
  theme: { mode: 'light', primaryColor: '#7854A8', fontFamily: 'Plus Jakarta Sans' },
  profileName: '',
  notificationsEnabled: false,

  currentScreen: 'home',
  taskFilter: 'All',
  walletPeriod: 'This Month',
  selectedDay: new Date().getDate(),
  modalState: 'closed',
  modalEditId: null,
  modalEditType: null,

  totalExpenses: 0,
  totalSavings: 0,
  completedTasks: 0,

  toastMessage: '',
  toastVisible: false,

  navigateTo: (screen: Tab) => {
    set({ currentScreen: screen, modalState: 'closed' });
  },

  setTaskFilter: (filter: TaskFilter) => {
    set({ taskFilter: filter });
  },

  setWalletPeriod: (period: WalletPeriod) => {
    set({ walletPeriod: period });
  },

  selectScheduleDay: (date: number) => {
    set({ selectedDay: date });
  },

  openModal: (state: ModalState, editId?: number, editType?: 'expense' | 'savings' | 'task' | 'schedule') => {
    set({ modalState: state, modalEditId: editId ?? null, modalEditType: editType ?? null });
  },

  closeModal: () => {
    set({ modalState: 'closed', modalEditId: null, modalEditType: null });
  },

  loadFromDatabase: async (force = false) => {
    if (isDbReady && !force) return;
    if (dbLoadPromise) return dbLoadPromise;

    dbLoadPromise = (async () => {
      try {
        await initializeSQLite();
        await initializeDatabase();

        const [expenses, savings, tasks, events, classes, profileNamePreference, notificationsPreference, rotationAnchorPreference] = await Promise.all([
          getAllExpenses(),
          getAllSavingsGoals(),
          getAllTasks(),
          getAllScheduleActivities(),
          getAllClasses(),
          getPreference('profile_name'),
          getPreference('notifications_enabled'),
          getPreference('rotation_anchor_date'),
        ]);
        await pruneActivityLog().catch((error) => console.warn('Activity log cleanup deferred:', error));
        const activities = await getRecentActivities(50);

        const expenseItems: Expense[] = expenses.map((e) => ({
          id: e.id,
          title: e.title,
          amountCentavos: e.amount,
          category: normalizeExpenseCategory(e.category),
          date: e.date,
          createdAt: e.created_at,
        }));

        const goalItems: SavingsGoal[] = savings.map((g) => ({
          id: g.id,
          title: g.name,
          currentCentavos: g.current_amount,
          targetCentavos: g.target_amount,
          createdAt: g.created_at,
        }));

        const taskItems: TaskItem[] = tasks.map((t) => ({
          id: t.id,
          title: t.title,
          description: t.description,
          dueDate: t.due_date ?? '',
          dueTime: t.due_time,
          priority: t.priority,
          completed: Boolean(t.completed),
          recurrenceType: t.recurrence_type ?? 'none',
          recurrenceStartDate: t.recurrence_start_date ?? t.due_date ?? '',
          recurrenceEndDate: t.recurrence_end_date ?? '',
          createdAt: t.created_at,
        }));

        const eventItems: ScheduleEvent[] = events.map((ev) => ({
          id: ev.id,
          title: ev.title,
          date: ev.date,
          time: ev.start_time ?? '',
          endTime: ev.end_time ?? '',
          description: ev.description ?? '',
          location: ev.location ?? '',
          recurrenceType: ev.recurrence_type ?? 'none',
          recurrenceEndDate: ev.recurrence_end_date ?? '',
          createdAt: ev.created_at,
        }));

        const classItems: ClassScheduleItem[] = classes.map((item) => ({
          id: item.id,
          title: item.title,
          dayOfWeek: item.day_of_week,
          startTime: item.start_time,
          endTime: item.end_time,
          room: item.room ?? '',
          weekType: item.week_type ?? 'every',
          createdAt: item.created_at,
        }));

        const rotationAnchorDate = rotationAnchorPreference?.value && isValidDateKey(rotationAnchorPreference.value)
          ? rotationAnchorPreference.value
          : getDefaultRotationAnchorDate();
        if (!rotationAnchorPreference || rotationAnchorDate !== rotationAnchorPreference.value) {
          await savePreference('rotation_anchor_date', rotationAnchorDate);
        }
        const totalExpenses = expenseItems.reduce((sum, e) => sum + e.amountCentavos, 0);
        const totalSavings = goalItems.reduce((sum, g) => sum + g.currentCentavos, 0);
        const completedTasks = taskItems.filter((t) => t.completed).length;
        const activityItems: ActivityLogEntry[] = activities.map((activity) => ({
          id: activity.id,
          type: activity.type as ActivityType,
          title: activity.title,
          subtitle: activity.subtitle ?? activity.activity_date ?? '',
          createdAt: activity.timestamp,
        }));

        set({
          expenses: expenseItems,
          savingsGoals: goalItems,
          tasks: taskItems,
          scheduleEvents: eventItems,
          classSchedule: classItems,
          rotationAnchorDate,
          activityLog: activityItems,
          profileName: profileNamePreference?.value === 'Benju Guzman' || profileNamePreference?.value === 'Guzman Benjo' ? '' : profileNamePreference?.value ?? get().profileName,
          notificationsEnabled: notificationsPreference?.value === 'true',
          totalExpenses,
          totalSavings,
          completedTasks,
        });
        isDbReady = true;
      } catch (error) {
        isDbReady = false;
        console.error('Failed to load from database:', error);
        throw error;
      } finally {
        dbLoadPromise = null;
      }
    })();

    return dbLoadPromise;
  },

  refreshTimetableImages: async () => {
    const timetableImages = await getTimetableImages();
    set({ timetableImages });
    return timetableImages;
  },

  // Expenses
  addExpense: async (title, amountPesos, category, date) => {
    if (!validateAmount(amountPesos) || !['Food & Drinks', 'Transport', 'School & Education', 'Bills & Utilities', 'Shopping', 'Health & Personal Care', 'Entertainment', 'Saving', 'Others'].includes(category) || !date) {
      get().showToast('Unable to save expense. Check your information and try again.');
      return false;
    }
    const amountCentavos = Math.round(amountPesos * 100);
    const expenseTitle = title.trim() || category;
    try {
      await get().loadFromDatabase();
      const created = await createExpense({
        title: expenseTitle,
        amount: amountCentavos,
        category,
        date,
      } as any);
      const expense: Expense = {
        id: created.id,
        title: created.title,
        amountCentavos: created.amount,
        category: normalizeExpenseCategory(created.category),
        date: created.date,
        createdAt: created.created_at,
      };
      const balanceBefore = await getCurrentBalance();
      if (balanceBefore !== null) {
        await setCurrentBalance(Math.max(0, balanceBefore - expense.amountCentavos));
      }
      set((state) => ({
        expenses: [expense, ...state.expenses],
        totalExpenses: state.totalExpenses + amountCentavos,
        activityLog: [
          makeLogEntry('expense', `Logged expense: ${expenseTitle}`, formatActivityAmount(amountPesos)),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('expense', `Logged expense: ${expenseTitle}`, `₱${amountPesos.toLocaleString('en-PH')}`);
      get().showToast('Expense saved successfully');
      return true;
    } catch (error) {
      console.error('Failed to add expense:', error);
      get().showToast('Unable to save expense. Check your information and try again.');
      return false;
    }
  },

  updateExpense: async (id, updates) => {
    const state = get();
    const existing = state.expenses.find((e) => e.id === id);
    if (!existing) return false;
    if (updates.amountCentavos !== undefined && !validateAmount(updates.amountCentavos / 100)) {
      get().showToast('Unable to update expense. Check the amount and try again.');
      return false;
    }
    try {
      await get().loadFromDatabase();
      const nextCategory = updates.category ?? existing.category;
      const nextTitle = updates.title === undefined ? existing.title : updates.title.trim() || nextCategory;
      const updated = await updateExpense(id, {
        title: nextTitle,
        amount: updates.amountCentavos,
        category: updates.category,
        date: updates.date,
      } as any);
      if (!updated) throw new Error('Expense update did not affect a record');
      const newAmount = updates.amountCentavos ?? existing.amountCentavos;
      const balanceBefore = await getCurrentBalance();
      if (balanceBefore !== null && newAmount !== existing.amountCentavos) {
        await setCurrentBalance(Math.max(0, balanceBefore + existing.amountCentavos - newAmount));
      }
      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.id === id ? { ...e, ...updates, title: nextTitle, amountCentavos: newAmount } : e
        ),
        totalExpenses: state.totalExpenses - existing.amountCentavos + newAmount,
        activityLog: [
          makeLogEntry('expense', `Updated expense: ${nextTitle}`, 'Expense modified'),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('expense', `Updated expense: ${nextTitle}`, 'Expense modified');
      get().showToast('Expense updated successfully');
      return true;
    } catch (error) {
      console.error('Failed to update expense:', error);
      get().showToast('Unable to update expense. Please try again.');
      return false;
    }
  },

  deleteExpense: async (id) => {
    const state = get();
    const exp = state.expenses.find((e) => e.id === id);
    if (!exp) return false;
    try {
      await get().loadFromDatabase();
      if (!await deleteExpense(id)) throw new Error('Expense delete did not affect a record');
      const balanceBefore = await getCurrentBalance();
      if (balanceBefore !== null) {
        await setCurrentBalance(balanceBefore + exp.amountCentavos);
      }
      set((state) => ({
        expenses: state.expenses.filter((e) => e.id !== id),
        totalExpenses: state.totalExpenses - exp.amountCentavos,
        activityLog: [
          makeLogEntry('expense', `Deleted expense: ${exp.title}`, 'Expense removed'),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('expense', `Deleted expense: ${exp.title}`, 'Expense removed');
      get().showToast('Expense deleted successfully');
      return true;
    } catch (error) {
      console.error('Failed to delete expense:', error);
      get().showToast('Unable to delete expense. Please try again.');
      return false;
    }
  },

  // Savings
  addSavingsGoal: async (title, currentPesos, targetPesos) => {
    if (!title.trim() || !Number.isFinite(targetPesos) || targetPesos <= 0 || !Number.isFinite(currentPesos) || currentPesos < 0) {
      get().showToast('Unable to save savings goal. Check your information and try again.');
      return false;
    }
    try {
      await get().loadFromDatabase();
      const created = await createSavingsGoal({
        name: title.trim(),
        target_amount: Math.round(targetPesos * 100),
        current_amount: Math.round(currentPesos * 100),
      } as any);
      const goal: SavingsGoal = {
        id: created.id,
        title: created.name,
        currentCentavos: created.current_amount,
        targetCentavos: created.target_amount,
        createdAt: created.created_at,
      };
      set((state) => ({
        savingsGoals: [goal, ...state.savingsGoals],
        totalSavings: state.totalSavings + goal.currentCentavos,
        activityLog: [
          makeLogEntry('savings', `Created goal: ${title.trim()}`, formatActivityAmount(targetPesos, 'target')),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('savings', `Created goal: ${title.trim()}`, `₱${targetPesos.toLocaleString('en-PH')} target`);
      get().showToast('Savings goal created successfully');
      return true;
    } catch (error) {
      console.error('Failed to add savings goal:', error);
      get().showToast('Unable to save savings goal. Please try again.');
      return false;
    }
  },

  addSavingsContribution: async (id, amountPesos) => {
    if (!Number.isFinite(amountPesos) || amountPesos <= 0) {
      get().showToast('Enter an amount greater than ₱0.');
      return false;
    }
    try {
      await get().loadFromDatabase();
      const amountCentavos = Math.round(amountPesos * 100);
      if (amountCentavos <= 0) {
        get().showToast('Enter an amount greater than ₱0.');
        return false;
      }
      const goal = get().savingsGoals.find((item) => item.id === id);
      if (!goal) throw new Error('Savings goal is unavailable');
      const balanceBefore = await getCurrentBalance();
      if (balanceBefore === null) {
        get().showToast('Set your current allowance balance before adding savings.');
        return false;
      }
      if (balanceBefore < amountCentavos) {
        get().showToast('Not enough allowance balance for this savings contribution.');
        return false;
      }
      const addedPesos = amountCentavos / 100;
      const expenseTitle = `Savings contribution: ${goal.title}`;
      const expenseDate = localDateKey();
      const previousExpenseIds = new Set(get().expenses.map((expense) => expense.id));
      const expenseSaved = await get().addExpense(expenseTitle, addedPesos, 'Saving', expenseDate);
      if (!expenseSaved) {
        throw new Error('Savings transaction could not be recorded');
      }
      const transactionExpense = get().expenses.find((expense) => !previousExpenseIds.has(expense.id));
      try {
        const newCurrentCentavos = await addSavingsGoalContribution(id, amountCentavos);
        if (newCurrentCentavos == null) throw new Error('Savings contribution did not update a goal');
      } catch (contributionError) {
        if (transactionExpense) await get().deleteExpense(transactionExpense.id);
        throw contributionError;
      }
      const newCurrentCentavos = (get().savingsGoals.find((item) => item.id === id)?.currentCentavos ?? 0) + amountCentavos;
      set((state) => ({
        savingsGoals: state.savingsGoals.map((item) =>
          item.id === id ? { ...item, currentCentavos: newCurrentCentavos } : item
        ),
        totalSavings: state.totalSavings + amountCentavos,
        activityLog: [
          makeLogEntry('savings', `Added to goal: ${goal.title}`, formatActivityAmount(addedPesos, 'saved')),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('savings', `Added to goal: ${goal.title}`, `₱${addedPesos.toLocaleString('en-PH')} added`);
      get().showToast(`₱${addedPesos.toLocaleString('en-PH')} added to ${goal.title}; allowance balance updated`);
      return true;
    } catch (error) {
      console.error('Failed to add savings contribution:', error);
      get().showToast('Unable to add to savings. Please try again.');
      return false;
    }
  },

  updateSavingsAmount: async (id, currentPesos) => {
    const state = get();
    const goal = state.savingsGoals.find((g) => g.id === id);
    if (!goal) return false;
    const newCentavos = Math.round(currentPesos * 100);
    const delta = newCentavos - goal.currentCentavos;
    try {
      await get().loadFromDatabase();
      if (!await updateSavingsGoal(id, { current_amount: newCentavos } as any)) throw new Error('Savings update did not affect a record');
      set((state) => ({
        savingsGoals: state.savingsGoals.map((g) =>
          g.id === id ? { ...g, currentCentavos: newCentavos } : g
        ),
        totalSavings: state.totalSavings + delta,
        activityLog: [
          makeLogEntry('savings', `Updated goal: ${goal.title}`, formatActivityAmount(currentPesos, 'saved')),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('savings', `Updated goal: ${goal.title}`, `₱${currentPesos.toLocaleString('en-PH')} saved`);
      get().showToast('Savings goal updated successfully');
      return true;
    } catch (error) {
      console.error('Failed to update savings:', error);
      get().showToast('Unable to update savings goal. Please try again.');
      return false;
    }
  },

  updateSavingsGoal: async (id, updates) => {
    const state = get();
    const existing = state.savingsGoals.find((g) => g.id === id);
    if (!existing) return false;
    try {
      await get().loadFromDatabase();
      if (!await updateSavingsGoal(id, {
        name: updates.title,
        target_amount: updates.targetCentavos,
        current_amount: updates.currentCentavos,
      } as any)) throw new Error('Savings goal update did not affect a record');
      const newCurrent = updates.currentCentavos ?? existing.currentCentavos;
      const newTarget = updates.targetCentavos ?? existing.targetCentavos;
      const delta = newCurrent - existing.currentCentavos;
      set((state) => ({
        savingsGoals: state.savingsGoals.map((g) =>
          g.id === id ? { ...g, ...updates, currentCentavos: newCurrent, targetCentavos: newTarget } : g
        ),
        totalSavings: state.totalSavings + delta,
        activityLog: [
          makeLogEntry('savings', `Updated goal: ${updates.title ?? existing.title}`, 'Goal modified'),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('savings', `Updated goal: ${updates.title ?? existing.title}`, 'Goal modified');
      get().showToast('Savings goal updated successfully');
      return true;
    } catch (error) {
      console.error('Failed to update goal:', error);
      get().showToast('Unable to update savings goal. Please try again.');
      return false;
    }
  },

  deleteSavingsGoal: async (id) => {
    const state = get();
    const goal = state.savingsGoals.find((g) => g.id === id);
    if (!goal) return false;
    try {
      await get().loadFromDatabase();
      if (!await deleteSavingsGoal(id)) throw new Error('Savings goal delete did not affect a record');
      set((state) => ({
        savingsGoals: state.savingsGoals.filter((g) => g.id !== id),
        totalSavings: state.totalSavings - goal.currentCentavos,
        activityLog: [
          makeLogEntry('savings', `Deleted goal: ${goal.title}`, 'Goal removed'),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('savings', `Deleted goal: ${goal.title}`, 'Goal removed');
      get().showToast('Savings goal deleted successfully');
      return true;
    } catch (error) {
      console.error('Failed to delete goal:', error);
      get().showToast('Unable to delete savings goal. Please try again.');
      return false;
    }
  },

  // Tasks
  addTask: async (title, description, dueDate, dueTime, priority, recurrenceType = 'none', recurrenceEndDate = '') => {
    if (!title.trim() || !dueDate || !dueTime || !['High', 'Medium', 'Low'].includes(priority)
      || !['none', 'daily', 'weekly', 'monthly'].includes(recurrenceType)
      || (recurrenceEndDate && (!/^\d{4}-\d{2}-\d{2}$/.test(recurrenceEndDate) || recurrenceEndDate < dueDate))) {
      get().showToast('Unable to save task. Check your information and try again.');
      return false;
    }
    try {
      await get().loadFromDatabase();
      const created = await createTask({
        title: title.trim(),
        description: description.trim(),
        due_date: dueDate,
        due_time: dueTime,
        priority,
        completed: false,
        recurrence_type: recurrenceType,
        recurrence_start_date: dueDate,
        recurrence_end_date: recurrenceEndDate || undefined,
      } as any);
      const task: TaskItem = {
        id: created.id,
        title: created.title,
        description: created.description,
        dueDate: created.due_date ?? '',
        dueTime: created.due_time,
        priority: created.priority,
        completed: Boolean(created.completed),
        recurrenceType: created.recurrence_type ?? 'none',
        recurrenceStartDate: created.recurrence_start_date ?? created.due_date ?? '',
        recurrenceEndDate: created.recurrence_end_date ?? '',
        createdAt: created.created_at,
      };
      set((state) => ({
        tasks: [task, ...state.tasks],
        completedTasks: state.completedTasks,
        activityLog: [
          makeLogEntry('task', `Created task: ${title.trim()}`, `Due: ${dueDate}`),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('task', `Created task: ${title.trim()}`, `Due: ${dueDate}`);
      get().showToast('Task saved successfully');
      return true;
    } catch (error) {
      console.error('Failed to add task:', error);
      get().showToast('Unable to save task. Please try again.');
      return false;
    }
  },

  toggleTask: async (id) => {
    const state = get();
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return false;
    const completed = !task.completed;
    try {
      await get().loadFromDatabase();
      const nextDueDate = completed && task.recurrenceType !== 'none'
        ? getNextOccurrenceDate(task.recurrenceStartDate || task.dueDate, task.dueDate, task.recurrenceType, task.recurrenceEndDate)
        : null;
      if (nextDueDate) {
        if (!await updateTask(id, { due_date: nextDueDate, completed: false } as any)) throw new Error('Recurring task could not be advanced');
      } else if (!await updateTaskCompletion(id, completed)) throw new Error('Task completion update did not affect a record');
      set((state) => ({
        tasks: state.tasks.map((t) => t.id === id ? { ...t, dueDate: nextDueDate ?? t.dueDate, completed: nextDueDate ? false : completed } : t),
        completedTasks: state.completedTasks + (nextDueDate ? 0 : completed ? 1 : -1),
        activityLog: [
          makeLogEntry('task', completed ? `Completed "${task.title}"` : `Reopened "${task.title}"`, 'Task status changed'),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('task', completed ? `Completed "${task.title}"` : `Reopened "${task.title}"`, 'Task status changed');
      get().showToast(nextDueDate ? `Task completed. Next due date: ${nextDueDate}` : completed ? 'Task marked as completed' : 'Task marked as pending');
      return true;
    } catch (error) {
      console.error('Failed to toggle task:', error);
      get().showToast('Unable to update task. Please try again.');
      return false;
    }
  },

  updateTask: async (id, updates) => {
    const state = get();
    const existing = state.tasks.find((t) => t.id === id);
    if (!existing) return false;
    try {
      await get().loadFromDatabase();
      if (!await updateTask(id, {
        title: updates.title,
        description: updates.description,
        due_date: updates.dueDate,
        due_time: updates.dueTime,
        priority: updates.priority,
        completed: updates.completed,
        recurrence_type: updates.recurrenceType,
        recurrence_start_date: updates.dueDate,
        recurrence_end_date: updates.recurrenceEndDate,
      } as any)) throw new Error('Task update did not affect a record');
      set((state) => ({
        tasks: state.tasks.map((t) =>
          t.id === id ? { ...t, ...updates } : t
        ),
        activityLog: [
          makeLogEntry('task', `Updated task: ${updates.title ?? existing.title}`, 'Task modified'),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('task', `Updated task: ${updates.title ?? existing.title}`, 'Task modified');
      get().showToast('Task updated successfully');
      return true;
    } catch (error) {
      console.error('Failed to update task:', error);
      get().showToast('Unable to update task. Please try again.');
      return false;
    }
  },

  deleteTask: async (id) => {
    const state = get();
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return false;
    try {
      await get().loadFromDatabase();
      if (!await deleteTask(id)) throw new Error('Task delete did not affect a record');
      set((state) => ({
        tasks: state.tasks.filter((t) => t.id !== id),
        completedTasks: state.completedTasks - (task.completed ? 1 : 0),
        activityLog: [
          makeLogEntry('task', `Deleted task: ${task.title}`, 'Task removed'),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('task', `Deleted task: ${task.title}`, 'Task removed');
      get().showToast('Task deleted successfully');
      return true;
    } catch (error) {
      console.error('Failed to delete task:', error);
      get().showToast('Unable to delete task. Please try again.');
      return false;
    }
  },

  // Schedule
  addEvent: async (title, date, time, endTime, description, location, recurrenceType = 'none', recurrenceEndDate = '') => {
    if (!title.trim() || !date || !time || !['none', 'daily', 'weekly', 'monthly'].includes(recurrenceType)
      || (recurrenceEndDate && (!/^\d{4}-\d{2}-\d{2}$/.test(recurrenceEndDate) || recurrenceEndDate < date))) {
      get().showToast('Unable to save event. Check your information and try again.');
      return false;
    }
    try {
      await get().loadFromDatabase();
      const state=get();
      const d=new Date(Number(date.slice(0,4)),Number(date.slice(5,7))-1,Number(date.slice(8,10)));
      const ev=state.scheduleEvents.filter(e=>occursOnDate(e.date,date,e.recurrenceType??'none',e.recurrenceEndDate)).map(e=>({id:e.id,title:e.title,startTime:e.time,endTime:e.endTime,kind:'event' as const}));
      const cl=state.classSchedule.filter(c=>c.dayOfWeek===d.getDay()&&classMatchesRotationWeek(c.weekType??'every',getRotationWeekType(d,state.rotationAnchorDate))).map(c=>({id:c.id,title:c.title,startTime:c.startTime,endTime:c.endTime,kind:'class' as const}));
      const conflict=findScheduleConflict({startTime:time,endTime:endTime||undefined},[...ev,...cl]);
      if(conflict){get().showToast('Overlaps with '+conflict.kind+': '+conflict.title+'. Choose a Free Time slot.');return false;}
      const created = await createScheduleActivity({
        title: title.trim(),
        start_time: time,
        end_time: endTime || undefined,
        description: description.trim() || undefined,
        location: location.trim() || undefined,
        date,
        recurrence_type: recurrenceType,
        recurrence_end_date: recurrenceEndDate || undefined,
      } as any);
      const event: ScheduleEvent = {
        id: created.id,
        title: created.title,
        date: created.date,
        time: created.start_time ?? '',
        endTime: created.end_time ?? '',
        description: created.description ?? '',
        location: created.location ?? '',
        recurrenceType: created.recurrence_type ?? 'none',
        recurrenceEndDate: created.recurrence_end_date ?? '',
        createdAt: created.created_at,
      };
      set((state) => ({
        scheduleEvents: [event, ...state.scheduleEvents],
        activityLog: [
          makeLogEntry('schedule', `Scheduled: ${title.trim()}`, `${date} ${time}`),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('schedule', `Scheduled: ${title.trim()}`, `${date} ${time}`);
      get().showToast('Event saved successfully');
      return true;
    } catch (error) {
      console.error('Failed to add event:', error);
      get().showToast('Unable to save event. Please try again.');
      return false;
    }
  },

  updateEvent: async (id, updates) => {
    const state = get();
    const existing = state.scheduleEvents.find((e) => e.id === id);
    if (!existing) return false;
    try {
      await get().loadFromDatabase();
      const targetDate=updates.date??existing.date;
      const d=new Date(Number(targetDate.slice(0,4)),Number(targetDate.slice(5,7))-1,Number(targetDate.slice(8,10)));
      const ev=get().scheduleEvents.filter(e=>e.id!==id&&occursOnDate(e.date,targetDate,e.recurrenceType??'none',e.recurrenceEndDate)).map(e=>({id:e.id,title:e.title,startTime:e.time,endTime:e.endTime,kind:'event' as const}));
      const cl=get().classSchedule.filter(c=>c.dayOfWeek===d.getDay()&&classMatchesRotationWeek(c.weekType??'every',getRotationWeekType(d,get().rotationAnchorDate))).map(c=>({id:c.id,title:c.title,startTime:c.startTime,endTime:c.endTime,kind:'class' as const}));
      const conflict=findScheduleConflict({startTime:updates.time??existing.time,endTime:updates.endTime??existing.endTime},[...ev,...cl]);
      if(conflict){get().showToast('Overlaps with '+conflict.kind+': '+conflict.title+'. Choose a Free Time slot.');return false;}
      if (!await updateScheduleActivity(id, {
        title: updates.title,
        start_time: updates.time,
        end_time: updates.endTime,
        description: updates.description,
        location: updates.location,
        date: updates.date,
        recurrence_type: updates.recurrenceType,
        recurrence_end_date: updates.recurrenceEndDate,
      } as any)) throw new Error('Event update did not affect a record');
      set((state) => ({
        scheduleEvents: state.scheduleEvents.map((e) =>
          e.id === id ? { ...e, ...updates } : e
        ),
        activityLog: [
          makeLogEntry('schedule', `Updated event: ${updates.title ?? existing.title}`, 'Event modified'),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('schedule', `Updated event: ${updates.title ?? existing.title}`, 'Event modified');
      get().showToast('Event updated successfully');
      return true;
    } catch (error) {
      console.error('Failed to update event:', error);
      get().showToast('Unable to update event. Please try again.');
      return false;
    }
  },

  deleteEvent: async (id) => {
    const state = get();
    const event = state.scheduleEvents.find((e) => e.id === id);
    if (!event) return false;
    try {
      await get().loadFromDatabase();
      if (!await deleteScheduleActivity(id)) throw new Error('Event delete did not affect a record');
      set((state) => ({
        scheduleEvents: state.scheduleEvents.filter((e) => e.id !== id),
        activityLog: [
          makeLogEntry('schedule', `Deleted event: ${event.title}`, 'Event removed'),
          ...state.activityLog,
        ].slice(0, 50),
      }));
      await get().logActivity('schedule', `Deleted event: ${event.title}`, 'Event removed');
      get().showToast('Event deleted successfully');
      return true;
    } catch (error) {
      console.error('Failed to delete event:', error);
      get().showToast('Unable to delete event. Please try again.');
      return false;
    }
  },

  addClass: async (title, dayOfWeek, startTime, endTime, room, weekType = 'every') => {
    const normalizedTitle = title.trim();
    const normalizedRoom = room.trim();
    if (!normalizedTitle || !Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6
      || !/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime) || endTime <= startTime
      || !['every', 'A', 'B'].includes(weekType)) {
      get().showToast('Enter a class name, day, and valid start and end times.');
      return false;
    }

    try {
      await get().loadFromDatabase();
      const state = get();
      const cl=state.classSchedule.filter(c=>c.dayOfWeek===dayOfWeek&&(weekType==='every'||c.weekType==='every'||c.weekType===weekType)).map(c=>({id:c.id,title:c.title,startTime:c.startTime,endTime:c.endTime,kind:'class' as const}));
      const ev=state.scheduleEvents.filter(e=>{const d=new Date(Number(e.date.slice(0,4)),Number(e.date.slice(5,7))-1,Number(e.date.slice(8,10)));return d.getDay()===dayOfWeek&&classMatchesRotationWeek(weekType,getRotationWeekType(d,state.rotationAnchorDate));}).map(e=>({id:e.id,title:e.title,startTime:e.time,endTime:e.endTime,kind:'event' as const}));
      const conflict=findScheduleConflict({startTime,endTime},[...cl,...ev]);
      if(conflict){get().showToast('Overlaps with '+conflict.kind+': '+conflict.title+'. Choose a Free Time slot.');return false;}
      const created = await createClass({
        title: normalizedTitle,
        day_of_week: dayOfWeek,
        start_time: startTime,
        end_time: endTime,
        room: normalizedRoom || undefined,
        week_type: weekType,
      });
      const item: ClassScheduleItem = {
        id: created.id,
        title: created.title,
        dayOfWeek: created.day_of_week,
        startTime: created.start_time,
        endTime: created.end_time,
        room: created.room ?? '',
        weekType: created.week_type ?? 'every',
        createdAt: created.created_at,
      };
      set((state) => ({ classSchedule: [...state.classSchedule, item].sort(compareClasses) }));
      get().showToast('Class added to your weekly timetable');
      return true;
    } catch (error) {
      console.error('Failed to add class:', error);
      get().showToast('Unable to save class. Please try again.');
      return false;
    }
  },

  updateClass: async (id, updates) => {
    const existing = get().classSchedule.find((item) => item.id === id);
    if (!existing) return false;

    const next: ClassScheduleItem = {
      ...existing,
      ...updates,
      title: updates.title ?? existing.title,
      dayOfWeek: updates.dayOfWeek ?? existing.dayOfWeek,
      startTime: updates.startTime ?? existing.startTime,
      endTime: updates.endTime ?? existing.endTime,
      room: updates.room ?? existing.room,
      weekType: updates.weekType ?? existing.weekType,
    };
    if (!next.title.trim() || !Number.isInteger(next.dayOfWeek) || next.dayOfWeek < 0 || next.dayOfWeek > 6
      || !/^\d{2}:\d{2}$/.test(next.startTime) || !/^\d{2}:\d{2}$/.test(next.endTime) || next.endTime <= next.startTime
      || !['every', 'A', 'B'].includes(next.weekType)) {
      get().showToast('Enter a class name, day, and valid start and end times.');
      return false;
    }

    try {
      await get().loadFromDatabase();
      const cl=get().classSchedule.filter(c=>c.id!==id&&c.dayOfWeek===next.dayOfWeek&&(next.weekType==='every'||c.weekType==='every'||c.weekType===next.weekType)).map(c=>({id:c.id,title:c.title,startTime:c.startTime,endTime:c.endTime,kind:'class' as const}));
      const ev=get().scheduleEvents.filter(e=>{const d=new Date(Number(e.date.slice(0,4)),Number(e.date.slice(5,7))-1,Number(e.date.slice(8,10)));return d.getDay()===next.dayOfWeek&&classMatchesRotationWeek(next.weekType,getRotationWeekType(d,get().rotationAnchorDate));}).map(e=>({id:e.id,title:e.title,startTime:e.time,endTime:e.endTime,kind:'event' as const}));
      const conflict=findScheduleConflict({startTime:next.startTime,endTime:next.endTime},[...cl,...ev]);
      if(conflict){get().showToast('Overlaps with '+conflict.kind+': '+conflict.title+'. Choose a Free Time slot.');return false;}
      const updated = await updateClass(id, {
        title: updates.title?.trim(),
        day_of_week: updates.dayOfWeek,
        start_time: updates.startTime,
        end_time: updates.endTime,
        room: updates.room?.trim(),
        week_type: updates.weekType,
      });
      if (!updated) throw new Error('Class update did not affect a record');
      set((state) => ({
        classSchedule: state.classSchedule
          .map((item) => item.id === id ? { ...item, ...updates, title: next.title.trim(), room: next.room.trim() } : item)
          .sort(compareClasses),
      }));
      get().showToast('Class updated');
      return true;
    } catch (error) {
      console.error('Failed to update class:', error);
      get().showToast('Unable to update class. Please try again.');
      return false;
    }
  },

  deleteClass: async (id) => {
    if (!get().classSchedule.some((item) => item.id === id)) return false;
    try {
      await get().loadFromDatabase();
      if (!await deleteClass(id)) throw new Error('Class delete did not affect a record');
      set((state) => ({ classSchedule: state.classSchedule.filter((item) => item.id !== id) }));
      get().showToast('Class removed from your timetable');
      return true;
    } catch (error) {
      console.error('Failed to delete class:', error);
      get().showToast('Unable to delete class. Please try again.');
      return false;
    }
  },

  setRotationAnchorDate: async (date) => {
    if (!isValidDateKey(date)) {
      get().showToast('Choose a valid date for the Week A anchor.');
      return false;
    }
    try {
      await get().loadFromDatabase();
      if (!await savePreference('rotation_anchor_date', date)) throw new Error('Rotation anchor preference was not saved');
      set({ rotationAnchorDate: date });
      get().showToast('Timetable rotation anchor saved');
      return true;
    } catch (error) {
      console.error('Failed to save timetable rotation anchor:', error);
      get().showToast('Unable to save the rotation anchor. Please try again.');
      return false;
    }
  },

  setProfileName: async (name) => {
    const normalizedName = name.trim();
    if (!normalizedName || normalizedName.length > 40) {
      get().showToast('Enter a name with 1 to 40 characters.');
      return false;
    }
    try {
      await get().loadFromDatabase();
      if (!await savePreference('profile_name', normalizedName)) throw new Error('Profile preference was not saved');
      set({ profileName: normalizedName });
      get().showToast('Profile name saved');
      return true;
    } catch (error) {
      console.error('Failed to save profile name:', error);
      get().showToast('Unable to save profile name. Please try again.');
      return false;
    }
  },

  setNotificationsEnabled: async (enabled) => {
    try {
      await get().loadFromDatabase();
      if (!await savePreference('notifications_enabled', enabled ? 'true' : 'false')) {
        throw new Error('Notification preference was not saved');
      }
      set({ notificationsEnabled: enabled });
      return true;
    } catch (error) {
      console.error('Failed to save notification preference:', error);
      get().showToast('Unable to save notification setting. Please try again.');
      return false;
    }
  },

  // Activity log
  logActivity: async (type, title, subtitle) => {
    try {
      const saved = await recordActivity({
        type,
        title,
        subtitle,
        related_id: undefined,
        activity_date: localDateKey(),
      });
      const activity: ActivityLogEntry = {
        id: saved.id,
        type,
        title,
        subtitle,
        createdAt: saved.timestamp,
      };
      set((state) => {
        const localIndex = state.activityLog.findIndex((entry) =>
          entry.type === type && entry.title === title && Math.abs(Date.now() - new Date(entry.createdAt).getTime()) < 5000
        );
        if (localIndex < 0) return { activityLog: [activity, ...state.activityLog].slice(0, 50) };
        const updated = [...state.activityLog];
        updated[localIndex] = activity;
        return { activityLog: updated };
      });
    } catch (error) {
      console.error('Failed to log activity:', error);
    }
  },

  // Theme
  applyTheme: async (mode, primaryColor, fontFamily, showConfirmation = true) => {
    set((state) => ({
      theme: {
        mode,
        primaryColor: primaryColor ?? state.theme.primaryColor,
        fontFamily: fontFamily ?? state.theme.fontFamily,
      },
    }));
    try {
      await savePreference('theme_mode', mode);
      if (primaryColor) await savePreference('theme_color', primaryColor);
      if (fontFamily) await savePreference('font_family', fontFamily);
    } catch {
      // prefs are optional
    }
    if (showConfirmation) get().showToast('Theme applied');
  },

  resetTheme: async () => {
    set({ theme: { mode: 'light', primaryColor: '#7854A8', fontFamily: 'Plus Jakarta Sans' } });
    try {
      await savePreference('theme_mode', 'light');
      await savePreference('theme_color', '#7854A8');
      await savePreference('font_family', 'Plus Jakarta Sans');
    } catch {
      // prefs are optional
    }
    get().showToast('Theme reset to default');
  },

  showToast: (message: string) => {
    set({ toastMessage: message, toastVisible: true });
  },
  dismissToast: () => set({ toastVisible: false }),
}), {
  name: 'dayflow-ui-preferences',
  partialize: (state) => ({
    theme: state.theme,
    taskFilter: state.taskFilter,
    walletPeriod: state.walletPeriod,
    selectedDay: state.selectedDay,
  }),
}));
