export interface LeaveType {
  id: string;
  name: string;
  policyDetails?: string;
}

export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled' | 'PENDING_RM' | 'PENDING_HR' | 'PENDING_MD' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type LeaveStatusCode = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type LeaveApprovalStage = 'RM' | 'HR' | 'MD' | 'COMPLETE' | 'REJECTED' | 'CANCELLED';
export type ApprovalDecisionStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_REQUIRED' | 'NOT_RECORDED';
export interface LeaveApprovalDecision { status: ApprovalDecisionStatus; approverId: string | null; approvedAt: string | null; rejectedAt?: string | null; rejectionReason: string | null; }
export interface LeaveApprovalHistory { rm: LeaveApprovalDecision; hr: LeaveApprovalDecision; md: LeaveApprovalDecision; }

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

export interface LeaveApprovalFilters {
  fromDate?: string;
  toDate?: string;
  status?: string | 'all';
  type?: string | 'all';
  page?: number;
  limit?: number;
}

export interface LeaveApprovalResult {
  data: LeaveApplication[];
  pagination: LeavePagination;
}

export type LeavePolicyEventType = 'DEDUCTION' | 'ACCRUAL' | 'CANCELLATION' | 'YEAR_END_RESET';
export interface LeavePolicyEvent {
  id: string;
  leaveTypeId: string;
  type: LeavePolicyEventType;
  date: string;
  days: number;
  description: string;
  previousBalance?: number;
  updatedBalance?: number;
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

export interface LeaveStatPoint { name: string; count: number; approvedCount?: number; }
export interface LeaveStats {
  leaveTypeDistribution: LeaveStatPoint[];
  weeklyLeavePattern: LeaveStatPoint[];
  monthlyLeaveStatistics: LeaveStatPoint[];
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
  approvedBy?: string | null;
  approvedAt?: string | null;
  rejectedBy?: string | null;
  rejectedAt?: string | null;
  rejectionReason?: string | null;
  rejectedAtStage?: 'RM' | 'HR' | 'MD' | null;
  cancelledAt?: string | null;
  approvalStage?: LeaveApprovalStage;
  currentApproverId?: string | null;
  approvals?: LeaveApprovalHistory;
  rm_status?: string;
  mgmt_status?: string;
  total_days?: number;
}
