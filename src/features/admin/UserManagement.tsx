import { useState } from 'react';
import { getAllEmployees, getReportingManagers, updateReportingManager } from '../auth/auth';
import { useAuth } from '../../hooks/useAuth';
import { isHrUser } from '../auth/auth';

export default function UserManagement({ organizationView = false }: { organizationView?: boolean }) {
  const { isAdmin } = useAuth();
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState('');
  if (!isAdmin) return <div role="alert" className="rounded-xl border border-rose-200 bg-white p-6 text-sm text-rose-700">Access denied. Admin users only.</div>;
  const users = getAllEmployees();
  const managers = getReportingManagers();
  return <div className="mx-auto max-w-6xl space-y-6">
    <div><h1 className="text-2xl font-bold text-slate-900">{organizationView ? 'Organization Management' : 'User Management'}</h1><p className="mt-1 text-sm text-slate-500">{organizationView ? 'Review the reporting hierarchy and assigned managers.' : 'Manage user reporting relationships.'}</p></div>
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Employee', 'Role', 'Department', 'Reporting Manager', 'Status'].map((label) => <th key={label} className="px-5 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{users.map((person) => {
      const managerId = person.reportingManagerId ?? person.managerId ?? '';
      const reportingManager = managers.find((manager) => manager.id === managerId);
      const isHr = isHrUser(person);
      const isAdminUser = person.role === 'Admin' || person.role === 'ADMIN';
      return <tr key={`${person.id}-${revision}`}><td className="px-5 py-4 font-medium text-slate-800">{person.firstName} {person.lastName}<span className="block text-xs font-normal text-slate-500">{person.email}</span></td><td className="px-5 py-4">{person.role}</td><td className="px-5 py-4">{person.department}</td><td className="px-5 py-4">{isAdminUser ? <span className="text-slate-400">Not required</span> : isHr ? <span className="text-slate-500">Direct MD approval</span> : organizationView ? (reportingManager ? `${reportingManager.firstName} ${reportingManager.lastName}` : 'Unassigned') : <select aria-label={`Reporting manager for ${person.firstName} ${person.lastName}`} value={managerId} onChange={(event) => { try { updateReportingManager(person.id, event.target.value); setNotice('Reporting manager updated.'); setRevision((value) => value + 1); } catch (error) { setNotice(error instanceof Error ? error.message : 'Unable to update reporting manager.'); } }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="">Choose a manager</option>{managers.filter((manager) => manager.id !== person.id).map((manager) => <option key={manager.id} value={manager.id}>{manager.firstName} {manager.lastName} · {manager.designation}</option>)}</select>}</td><td className="px-5 py-4">{person.status}</td></tr>;
    })}</tbody></table></div></section>
  </div>;
}
