import { useNavigate } from 'react-router-dom';
import { useDayflowStore, type ActivityType } from '@/store/useDayflowStore';
import { formatPesoFromCentavos } from '@/utils/format';
import { useEffect, useState } from 'react';
import { getMonthlyBudgets, type MonthlyBudget } from '@/database/repositories/monthlyBudgetRepository';
import { buildDashboardSummary } from '@/features/dashboard/utils/dashboardSummary';

const currentHour = new Date().getHours();
const DEFAULT_GREETING = currentHour < 12 ? 'Good morning!' : currentHour < 18 ? 'Good afternoon!' : 'Good evening!';

const activityRoutes: Record<ActivityType, string> = {
  expense: '/wallet',
  savings: '/savings',
  task: '/tasks',
  schedule: '/schedule',
};

export default function DashboardScreen() {
  const navigate = useNavigate();
  const { expenses, tasks, savingsGoals, activityLog, totalSavings, completedTasks, classSchedule, rotationAnchorDate } = useDayflowStore();
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [monthlyBudgets, setMonthlyBudgets] = useState<MonthlyBudget[]>([]);
  useEffect(() => {
    let active = true;
    getMonthlyBudgets(monthKey).then((rows) => { if (active) setMonthlyBudgets(rows); }).catch((error) => console.error('Dashboard monthly budget load failed:', error));
    return () => { active = false; };
  }, [monthKey]);
  const overallBudgetLimit = monthlyBudgets.find((budget) => budget.category === 'Overall')?.amount ?? 0;
  const summary = buildDashboardSummary({ now, classes: classSchedule, tasks, savingsGoals, expenses, rotationAnchorDate, overallBudgetLimit });
  const todaySpent = summary.todaySpent;
  const pendingTasks = Math.max(0, tasks.length - completedTasks);

  return (
    <div className="screen-content-natural relative flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-5 pb-[calc(112px+env(safe-area-inset-bottom))] no-scrollbar">

      <section className="mb-3">
        <h1 className="text-[22px] font-extrabold leading-tight text-ink-900">{DEFAULT_GREETING}</h1>
        <p className="text-[12px] text-ink-500 mt-1 font-medium">Here is your daily snapshot across finances and tasks.</p>
      </section>

      <section className="hero-purple-card relative mb-4 rounded-[22px] px-4 py-4 text-white shadow-hero">
        <div className="absolute -right-3 -top-7 w-28 h-28 rounded-full border border-white/10 pointer-events-none" />
        <div className="absolute -right-1 -top-1 w-20 h-20 rounded-full border border-white/10 pointer-events-none" />
        <div className="relative z-[1] flex items-start justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wide font-bold text-white/75 mb-2">Today's Overview</div>
            <button onClick={() => navigate('/wallet')} className="text-left hover:opacity-90" aria-label="Open wallet spending">
              <div className="text-[27px] leading-none font-extrabold tracking-tight tabular-nums">{formatPesoFromCentavos(todaySpent)}</div>
              <div className="text-[11px] text-white/80 font-medium mt-1">Total expenses tracked</div>
            </button>
          </div>
          <button onClick={() => navigate('/wallet')} className="rounded-full bg-white/20 px-2.5 py-1 text-[9px] font-semibold hover:bg-white/30">Wallet →</button>
        </div>
        <div className="relative z-[1] grid grid-cols-3 border-t border-white/20 mt-3.5 pt-3 text-center">
          <button onClick={() => navigate('/savings')} className="text-left pl-1 hover:opacity-90">
            <div className="text-[10px] font-medium text-white/75">Total Saved</div>
            <div className="text-[14px] font-extrabold tabular-nums mt-0.5">{formatPesoFromCentavos(totalSavings)}</div>
          </button>
          <button onClick={() => navigate('/tasks')} className="hover:opacity-90">
            <div className="text-[10px] font-medium text-white/75">Tasks Done</div>
            <div className="text-[14px] font-extrabold tabular-nums mt-0.5">{completedTasks} of {tasks.length}</div>
          </button>
          <button onClick={() => navigate('/tasks')} className="text-right pr-1 hover:opacity-90">
            <div className="text-[10px] font-medium text-white/75">Pending</div>
            <div className="text-[14px] font-extrabold tabular-nums mt-0.5">{pendingTasks}</div>
          </button>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2.5 mb-4">
        <button onClick={() => navigate('/schedule/classes')} className="min-w-0 rounded-[17px] border border-[#ECE8FA] bg-white p-3 text-left shadow-card hover:border-brand-200 transition-colors">
          <span className="block text-[10px] font-semibold text-ink-500">Classes today · Week {summary.activeWeek}</span>
          <span className="mt-1 block text-[19px] font-extrabold tabular-nums text-ink-900">{summary.classesToday.length}</span>
          <span className="mt-0.5 block truncate text-[9px] text-ink-500">{summary.nextClass ? `Next: ${summary.nextClass.startTime} · ${summary.nextClass.title}` : summary.classesToday.length ? 'No more classes today' : 'No classes scheduled'}</span>
        </button>
        <button onClick={() => navigate('/tasks')} className="min-w-0 rounded-[17px] border border-[#ECE8FA] bg-white p-3 text-left shadow-card hover:border-brand-200 transition-colors">
          <span className="block text-[10px] font-semibold text-ink-500">Tasks due today</span>
          <span className="mt-1 block text-[19px] font-extrabold tabular-nums text-ink-900">{summary.dueToday}</span>
          <span className="mt-0.5 block truncate text-[9px] text-ink-500">{summary.overdueTasks ? `${summary.overdueTasks} overdue` : `${pendingTasks} pending in total`}</span>
        </button>
        <button onClick={() => navigate('/wallet')} className="min-w-0 rounded-[17px] border border-[#ECE8FA] bg-white p-3 text-left shadow-card hover:border-brand-200 transition-colors">
          <span className="block text-[10px] font-semibold text-ink-500">This month's spending</span>
          <span className="mt-1 block truncate text-[17px] font-extrabold tabular-nums text-ink-900">{formatPesoFromCentavos(summary.monthSpent)}</span>
          <span className="mt-0.5 block text-[9px] text-ink-500">All categories · {summary.month}</span>
        </button>
        <button onClick={() => navigate('/wallet')} className="min-w-0 rounded-[17px] border border-[#ECE8FA] bg-white p-3 text-left shadow-card hover:border-brand-200 transition-colors">
          <span className="block text-[10px] font-semibold text-ink-500">Monthly budget left</span>
          <span className={`mt-1 block truncate text-[17px] font-extrabold tabular-nums ${summary.budgetUsage.overBudget ? 'text-rose-600' : 'text-ink-900'}`}>{summary.budgetUsage.remaining === null ? 'No limit set' : formatPesoFromCentavos(Math.abs(summary.budgetUsage.remaining))}</span>
          <span className="mt-0.5 block text-[9px] text-ink-500">{summary.budgetUsage.remaining === null ? 'Set a limit in Wallet' : summary.budgetUsage.overBudget ? 'Over budget' : 'Remaining this month'}</span>
        </button>
      </section>
      <section className="mb-4 rounded-[17px] border border-[#ECE8FA] bg-white p-3 shadow-card">
        <button onClick={() => navigate('/savings')} className="w-full text-left">
          <div className="flex items-center justify-between gap-2"><span className="text-[11px] font-bold text-ink-900">Savings progress</span><span className="text-[10px] font-bold text-brand-700">{summary.savingsProgressPercent}%</span></div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[9px] text-ink-500"><span>{formatPesoFromCentavos(summary.savingsCurrent)} saved</span><span>{summary.savingsTarget > 0 ? `of ${formatPesoFromCentavos(summary.savingsTarget)}` : 'Add a goal to set a target'}</span></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E9E5F1]"><div className="h-full rounded-full bg-brand-500" style={{ width: `${summary.savingsProgressPercent}%` }} /></div>
        </button>
      </section>

      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-[13px] font-bold text-ink-900">Recent Activity</h2>
          {activityLog.length > 0 && <button onClick={() => navigate('/wallet')} className="text-[10px] font-semibold text-brand-600 hover:underline">See all</button>}
        </div>
        <div className="bg-white rounded-[18px] border border-[#ECE8FA] px-3.5 py-1 shadow-card">
          {activityLog.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-7 text-center">
              <div className="w-10 h-10 rounded-full bg-[#EAE4FC] flex items-center justify-center mb-2.5 text-brand-600">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              </div>
              <h3 className="text-[14px] font-bold text-ink-900 mb-1">No recent activity</h3>
              <p className="text-[11px] text-ink-500">Add an expense, task, or goal to get started.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#F1EEF8]">
              {activityLog.slice(0, 4).map((activity) => (
                <button key={activity.id} onClick={() => navigate(activityRoutes[activity.type])} className="w-full flex items-center gap-2.5 py-2.5 text-left hover:bg-gray-50/60 transition-colors rounded-lg">
                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${activity.type === 'expense' ? 'bg-[#FCE7EE] text-[#DB4377]' : activity.type === 'savings' ? 'bg-[#E3F7ED] text-[#16A34A]' : 'bg-[#F4F1FE] text-brand-600'}`}>
                    {activity.type === 'expense' ? <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M7 3h10v18H7zM9 7h6M9 11h6M9 15h4"/></svg> : activity.type === 'savings' ? <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg> : <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m5 12 4 4L19 6"/></svg>}
                  </span>
                  <span className="flex-1 min-w-0"><span className="block text-[11px] font-bold text-ink-900 truncate">{activity.title}</span><span className="block text-[9px] text-ink-500 mt-0.5 truncate">{activity.subtitle}</span></span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
