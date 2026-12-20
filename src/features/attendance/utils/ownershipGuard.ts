/**
 * Frontend mirror of the backend OwnershipGuard (attendance module).
 * Pure functions only - the UI uses them to SHOW / HIDE action buttons; the backend stays the real authority.
 *
 * Ids: `loggedInId` is the signed-in user's `user.id` (USR-xxxx). Requests carry `employee_id` (EMP-xxxx).
 */
import { getAllEmployees, isAdminUser, type HrmsUser } from '../../auth/auth';

/** Minimum a request needs for the guards below. RegularizationRequestRecord and PartialDayRequestRecord both fit. */
export interface GuardedRequest {
  employee_id: string;
  /** Partial-day requests */
  status?: string;
  /** Regularization requests */
  overall_status?: string;
}

const managerIdOf = (user: HrmsUser | undefined): string | null => user?.reportingManagerId ?? user?.managerId ?? null;

function findByEmployeeId(employeeId: string): HrmsUser | undefined {
  return getAllEmployees().find((person) => person.employeeId === employeeId);
}

/** The people who may approve a request: RM = owner's reporting manager, DLM = the RM's own manager. */
export function getApproverChain(employeeId: string): { rm: HrmsUser | null; dlm: HrmsUser | null } {
  const everyone = getAllEmployees();
  const owner = everyone.find((person) => person.employeeId === employeeId);
  const rm = everyone.find((person) => person.id === managerIdOf(owner)) ?? null;
  const admin = everyone.find((person) => person.status === 'Active' && isAdminUser(person)) ?? null;
  return { rm, dlm: admin };
}

/** True when the signed-in user owns the request (used for own-request actions such as Cancel). */
export function isOwner(loggedInEmployeeId: string, request: Pick<GuardedRequest, 'employee_id'>): boolean {
  return loggedInEmployeeId === request.employee_id;
}

/**
 * True when `loggedInId` is allowed to approve/reject `request` right now.
 * - Nobody can approve their own request.
 * - Regularization: RM acts while PENDING_RM, DLM acts while PENDING_DLM.
 * - Partial-day: only the RM, and only while PENDING.
 */
export function isApprover(loggedInId: string, request: GuardedRequest): boolean {
  const owner = findByEmployeeId(request.employee_id);
  if (!owner || owner.id === loggedInId) return false;
  const { rm, dlm } = getApproverChain(request.employee_id);

  if (request.overall_status) {
    if (request.overall_status === 'PENDING_RM') return rm?.id === loggedInId;
    if (request.overall_status === 'PENDING_DLM') return dlm?.id === loggedInId;
    return false;
  }
  if (request.status && request.status !== 'PENDING') return false;
  const everyone = getAllEmployees();
  const admin = everyone.find((person) => person.status === 'Active' && isAdminUser(person));
  return rm?.id === loggedInId || admin?.id === loggedInId;
}