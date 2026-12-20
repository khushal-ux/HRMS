import { useMemo } from 'react';
import { getAllEmployees } from '../../auth/auth';
import { getApproverChain } from '../utils/ownershipGuard';
import type { RegularizationRequestRecord, RegularizationStageStatus } from '../types/attendance.types';

interface StageView {
  key: 'RM' | 'DLM';
  title: string;
  status: RegularizationStageStatus;
  actorName: string;
  /** true when actorName is the person we are still waiting for (nobody has acted yet) */
  expected: boolean;
  actedAt?: string | null;
}

const dotClass: Record<RegularizationStageStatus, string> = {
  APPROVED: 'border-emerald-500 bg-emerald-500 text-white',
  REJECTED: 'border-rose-500 bg-rose-500 text-white',
  PENDING: 'border-amber-400 bg-white text-amber-600',
  NOT_REQUIRED: 'border-slate-300 bg-slate-100 text-slate-400',
};
const dotSymbol: Record<RegularizationStageStatus, string> = { APPROVED: '✓', REJECTED: '✕', PENDING: '…', NOT_REQUIRED: '–' };
const labelClass: Record<RegularizationStageStatus, string> = {
  APPROVED: 'text-emerald-700',
  REJECTED: 'text-rose-700',
  PENDING: 'text-amber-700',
  NOT_REQUIRED: 'text-slate-500',
};
const actionText: Record<RegularizationStageStatus, string> = {
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  PENDING: 'Awaiting action',
  NOT_REQUIRED: 'Not required',
};

const formatStamp = (iso?: string | null) => {
  if (!iso) return null;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? iso : parsed.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/** Vertical RM -> DLM timeline for one regularization request, with a connector line between the two steps. */
export function ApprovalStatusTimeline({ request }: { request: RegularizationRequestRecord }) {
  const stages = useMemo<StageView[]>(() => {
    const people = getAllEmployees();
    const nameOf = (userId?: string | null) => {
      const person = people.find((item) => item.id === userId);
      return person ? `${person.firstName} ${person.lastName}` : null;
    };
    const chain = getApproverChain(request.employee_id);
    const expectedName = (person: { firstName: string; lastName: string } | null) => (person ? `${person.firstName} ${person.lastName}` : 'Not assigned');

    const rmIsAdmin = chain.rm && (chain.rm.role === 'Admin' || chain.rm.role === 'ADMIN' || chain.rm.role === 'Managing Director');
    const stages: StageView[] = [
      {
        key: 'RM', title: rmIsAdmin ? 'Admin / Managing Director' : 'Reporting Manager (RM)', status: request.rm_status,
        actorName: nameOf(request.rm_actor_id) ?? expectedName(chain.rm), expected: !request.rm_actor_id, actedAt: request.rm_acted_at,
      },
    ];
    if (!rmIsAdmin) {
      stages.push({
        key: 'DLM', title: 'Admin / Managing Director (Final Approval)', status: request.dlm_status,
        actorName: nameOf(request.dlm_actor_id) ?? expectedName(chain.dlm), expected: !request.dlm_actor_id, actedAt: request.dlm_acted_at,
      });
    }
    return stages;
  }, [request]);

  return (
    <ol aria-label="Approval status" className="relative">
      {stages.map((stage, index) => {
        const last = index === stages.length - 1;
        const stamp = formatStamp(stage.actedAt);
        return (
          <li key={stage.key} className="relative flex gap-3 pb-6 last:pb-0">
            {/* connector line to the next step */}
            {!last && <span aria-hidden="true" className={`absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-0.5 ${stage.status === 'APPROVED' ? 'bg-emerald-300' : 'bg-slate-200'}`} />}
            <span className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${dotClass[stage.status]}`}>{dotSymbol[stage.status]}</span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900">{stage.title}</p>
              <p className="mt-0.5 text-xs text-slate-600">
                {stage.expected ? 'Assigned to ' : 'By '}
                <span className="font-medium text-slate-800">{stage.actorName}</span>
              </p>
              <p className={`mt-0.5 text-xs font-semibold ${labelClass[stage.status]}`}>
                {actionText[stage.status]}
                {stamp && <span className="ml-1.5 font-normal text-slate-500">· {stamp}</span>}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}