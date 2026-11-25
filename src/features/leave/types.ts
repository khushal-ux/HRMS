export interface LeaveType {
  id: string;
  name: string;
}

export interface LeaveBalance {
  leaveTypeId: string;
  leaveTypeName: string;
  balanceRemaining: number;
  accrued: number;
  used: number;
}

export interface LeaveApplication {
  id: string;
  userId?: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status?: 'Pending' | 'Approved' | 'Rejected';
}
