import { useEffect, useState, type FormEvent } from 'react';
import ModalShell from './ModalShell';
import { searchEmployees } from '../employeeSearch';
import type { HrmsUser } from '../../auth/auth';
import type { Asset } from '../types';
import { todayISO } from '../../../utils/date';
import type { AssetAssignmentInput, AssignmentCondition } from '../types';

interface AssignAssetModalProps {
  asset: Asset;
  employees: HrmsUser[];
  onAssign: (input: AssetAssignmentInput) => Promise<unknown>;
  onClose: () => void;
}

const fieldClass = 'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';
const RESULT_LIMIT = 8;

export default function AssignAssetModal({ asset, employees, onAssign, onClose }: AssignAssetModalProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selected, setSelected] = useState<HrmsUser | null>(null);
  const [assignedDate, setAssignedDate] = useState(todayISO());
  const [condition, setCondition] = useState<AssignmentCondition>('Good');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const { results, total } = searchEmployees(employees, debouncedSearch, RESULT_LIMIT);
  const hasQuery = search.trim().length > 0;

  function choose(person: HrmsUser) {
    setSelected(person);
    setError('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) { setError('Search for an employee and select them first.'); return; }
    setSaving(true);
    setError('');
    try {
      await onAssign({ employeeId: selected.employeeId, assignedDate, condition, notes });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Asset could not be assigned.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell title="Assign asset" titleId="assign-asset-title" onClose={onClose}>
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5" noValidate>
        <p className="text-sm text-slate-600"><span className="font-semibold text-slate-800">{asset.name}</span> ({asset.assetTag}) will be given to the employee you choose.</p>
        {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

        {selected ? (
          <div>
            <span className="block text-sm font-medium text-slate-700">Assign to</span>
            <div className="mt-1.5 flex items-center justify-between gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{selected.firstName} {selected.lastName}</p>
                <p className="truncate text-xs text-slate-600">{selected.employeeId} - {selected.department}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="shrink-0 text-sm font-medium text-indigo-700 hover:text-indigo-900">Change</button>
            </div>
          </div>
        ) : (
          <div>
            <label htmlFor="assign-employee-search" className="block text-sm font-medium text-slate-700">Find employee</label>
            <input
              id="assign-employee-search"
              type="search"
              autoFocus
              autoComplete="off"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                // Enter picks the top match instead of submitting the form.
                if (event.key === 'Enter') { event.preventDefault(); if (results[0]) choose(results[0]); }
              }}
              placeholder="Type a name, employee ID, email or department"
              className={fieldClass}
            />
            {!hasQuery ? (
              <p className="mt-2 text-xs text-slate-500">Start typing to search {employees.length} employees.</p>
            ) : debouncedSearch.trim() !== search.trim() ? (
              <p role="status" className="mt-2 text-xs text-slate-500">Searching employees…</p>
            ) : results.length === 0 ? (
              <p className="mt-2 rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">No employees match “{search.trim()}”.</p>
            ) : (
              <>
                <ul aria-label="Matching employees" className="mt-2 max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                  {results.map((person) => (
                    <li key={person.employeeId}>
                      <button type="button" onClick={() => choose(person)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-indigo-50 focus:bg-indigo-50 focus:outline-none">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-slate-900">{person.firstName} {person.lastName}</span>
                          <span className="block truncate text-xs text-slate-500">{person.designation} - {person.department}</span>
                        </span>
                        <span className="shrink-0 text-xs text-slate-500">{person.employeeId}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                {total > results.length && <p className="mt-2 text-xs text-slate-500">Showing {results.length} of {total} matches. Keep typing to narrow it down.</p>}
              </>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="assignment-date" className="block text-sm font-medium text-slate-700">Assignment date</label><input id="assignment-date" type="date" required value={assignedDate} onChange={(event) => setAssignedDate(event.target.value)} className={fieldClass} /></div>
          <div><label htmlFor="assignment-condition" className="block text-sm font-medium text-slate-700">Condition at assignment</label><select id="assignment-condition" value={condition} onChange={(event) => setCondition(event.target.value as AssignmentCondition)} className={fieldClass}><option>Good</option><option>Fair</option><option>Poor</option></select></div>
        </div>
        <div><label htmlFor="assignment-notes" className="block text-sm font-medium text-slate-700">Assignment notes</label><textarea id="assignment-notes" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add any handover details" className={fieldClass} /></div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
          <button type="submit" disabled={saving || !selected} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{saving ? 'Assigning...' : 'Assign asset'}</button>
        </div>
      </form>
    </ModalShell>
  );
}
