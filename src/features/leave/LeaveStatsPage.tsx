import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getLeaveStats } from './leaveApi';
import type { LeaveStatPoint, LeaveStats } from './types';
import Link from '../../routes/Link';
import { useAuth } from '../../hooks/useAuth';

const key = ['leave', 'stats'] as const;
const colors = ['#4f46e5', '#0d9488', '#f59e0b', '#e11d48', '#8b5cf6', '#0891b2'];
const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const readPoints = (value: unknown): LeaveStatPoint[] => Array.isArray(value) ? value.flatMap((entry): LeaveStatPoint[] => {
  if (!entry || typeof entry !== 'object') return [];
  const record = entry as Record<string, unknown>;
  const name = record.name ?? record.leaveType ?? record.leave_type ?? record.leave_type_name ?? record.type_name ?? record.day ?? record.day_name ?? record.month ?? record.month_name;
  const count = record.count ?? record.total ?? record.total_count ?? record.total_leaves ?? record.leave_count ?? record.leaves ?? record.approvedCount ?? record.approved_count;
  return typeof name === 'string' && Number.isFinite(Number(count)) ? [{ name, count: Number(count), approvedCount: typeof (record.approvedCount ?? record.approved_count) === 'number' ? Number(record.approvedCount ?? record.approved_count) : undefined }] : [];
}) : value && typeof value === 'object' ? Object.entries(value as Record<string, unknown>).flatMap(([name, count]) => Number.isFinite(Number(count)) ? [{ name, count: Number(count) }] : []) : [];
function normalize(raw: unknown): LeaveStats {
  if (!raw || typeof raw !== 'object') return { leaveTypeDistribution: [], weeklyLeavePattern: [], monthlyLeaveStatistics: [] };
  const record = raw as Record<string, unknown>;
  if (record.data && typeof record.data === 'object') return normalize(record.data);
  return {
    leaveTypeDistribution: readPoints(record.leaveTypeDistribution ?? record.leave_type_distribution ?? record.byLeaveType ?? record.by_leave_type ?? record.leaveTypeStats ?? record.leave_type_stats ?? record.leave_types ?? record.by_type ?? record.distribution),
    weeklyLeavePattern: readPoints(record.weeklyLeavePattern ?? record.weekly_leave_pattern ?? record.byDayOfWeek ?? record.by_day_of_week ?? record.weeklyPattern ?? record.weekly_pattern ?? record.by_weekday ?? record.weekly),
    monthlyLeaveStatistics: readPoints(record.monthlyLeaveStatistics ?? record.monthly_leave_statistics ?? record.byMonth ?? record.by_month ?? record.monthlyStats ?? record.monthly_stats ?? record.monthly),
  };
}
const numeric = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0;
function complete(periods: string[], points: LeaveStatPoint[]) {
  const byKey = new Map(points.map((point) => [point.name.toLocaleLowerCase(), point]));
  return periods.map((name) => ({ name, count: numeric(byKey.get(name.toLocaleLowerCase())?.count) }));
}
function Panel({ title, children }: { title: string; children: React.ReactNode }) { return <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="font-semibold text-slate-900">{title}</h2>{children}</section>; }
function ChartSkeleton() { return <div aria-label="Loading chart" className="mt-4 h-64 animate-pulse rounded-lg bg-slate-100" />; }

export default function LeaveStatsPage() {
  const { user } = useAuth();
  const year = new Date().getFullYear();
  const query = useQuery({ queryKey: [...key, user.employeeId, year], queryFn: () => getLeaveStats(user.employeeId, year), staleTime: 5 * 60 * 1000 });
  const stats = normalize(query.data);
  const weekly = complete(weekdays, stats.weeklyLeavePattern);
  const monthly = complete(months, stats.monthlyLeaveStatistics);
  const hasAny = stats.leaveTypeDistribution.length + stats.weeklyLeavePattern.length + stats.monthlyLeaveStatistics.length > 0;
  const common = query.isLoading ? <ChartSkeleton /> : query.isError ? <div className="mt-4 flex h-64 flex-col items-center justify-center gap-2 rounded-lg bg-rose-50 text-center text-sm text-rose-700"><span>Unable to load leave statistics.</span><button type="button" onClick={() => void query.refetch()} className="font-semibold underline">Try again</button></div> : null;
  return <div className="mx-auto max-w-6xl space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-slate-900">Leave statistics</h1><p className="mt-1 text-sm text-slate-500">Leave activity dashboard · {year}</p></div><Link to="/leave" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">← Back to Leave Management</Link></div>
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Approved leave by type">
        {common ? common : !stats.leaveTypeDistribution.length ? <p className="mt-4 flex h-64 items-center justify-center rounded-lg bg-slate-50 text-sm text-slate-500">No approved leave statistics available for {year}.</p> : <div className="h-72 w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={stats.leaveTypeDistribution} dataKey="count" nameKey="name" innerRadius="55%" outerRadius="78%" paddingAngle={2}>{stats.leaveTypeDistribution.map((item, index) => <Cell key={item.name} fill={colors[index % colors.length]} />)}</Pie><Tooltip content={({ active, payload }) => active && payload?.length ? <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-lg"><p className="font-medium">{String(payload[0].name)}</p><p>{Number(payload[0].value)} approved leave{Number(payload[0].value) === 1 ? '' : 's'}</p></div> : null} /><Legend /></PieChart></ResponsiveContainer></div>}
      </Panel>
      <Panel title="Weekly leave pattern">
        {common ? common : !stats.weeklyLeavePattern.length ? <p className="mt-4 flex h-64 items-center justify-center rounded-lg bg-slate-50 text-sm text-slate-500">No weekly leave statistics available for {year}.</p> : <div className="h-72 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={weekly} margin={{ top: 12, right: 8, left: -16, bottom: 8 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip formatter={(value) => [`${value} leaves`, 'Leave count']} /><Bar dataKey="count" name="Leave count" fill="#4f46e5" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>}
      </Panel>
      <div className="lg:col-span-2"><Panel title={`Monthly leave statistics · ${year}`}>
        {common ? common : !stats.monthlyLeaveStatistics.length ? <p className="mt-4 flex h-64 items-center justify-center rounded-lg bg-slate-50 text-sm text-slate-500">No monthly leave statistics available for {year}.</p> : <div className="h-72 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={monthly} margin={{ top: 12, right: 8, left: -16, bottom: 8 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip formatter={(value) => [`${value} leaves`, 'Leave count']} /><Bar dataKey="count" name="Leave count" fill="#0d9488" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>}
      </Panel></div>
    </div>
    {query.data && !hasAny && <span className="sr-only">No statistics recorded.</span>}
  </div>;
}
