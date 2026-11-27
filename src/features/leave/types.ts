export interface LeaveType {
  id: string;
  name: string;
}

export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
export type LeaveStatusCode = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface LeaveHistoryFilters {
  page?: number;
  limit?: number;
  type?: string;
  status?: LeaveStatus | LeaveStatusCode | 'all';
}

export interface LeavePagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface LeaveHistoryResult {
  data: LeaveApplication[];
  pagination?: LeavePagination;
}

export interface LeaveBalance {
  leaveTypeId: string;
  leaveTypeName: string;
  accrued: number;
  used: number;
  /** Days in applications that are still waiting for approval (reserved, not yet used). */
  pending: number;
  balanceRemaining: number;
}

export interface LeaveApplicationInput {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  reason: string;
  halfDay?: boolean;
  halfDaySession?: HalfDaySession;
}

export type HalfDaySession = 'FIRST_HALF' | 'SECOND_HALF';

export interface LeaveApplication extends LeaveApplicationInput {
  id: string;
  employeeId?: string;
  status?: LeaveStatus;
  createdAt?: string;
}
