export type AttendanceStatus =
  | 'PRESENT'
  | 'WFH'
  | 'ABSENT'
  | 'ON_LEAVE'
  | 'HOLIDAY'
  | 'WEEKEND'
  | 'PARTIAL';

export type AbsenceType = 'LATE_ARRIVAL' | 'EARLY_DEPARTURE' | 'MID_DAY';

export type RegularizationType = 'TYPE_A' | 'TYPE_B';

export type PartialDayStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export type RegularizationStageStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_REQUIRED';

export type RegularizationOverallStatus =
  | 'PENDING_RM'
  | 'PENDING_DLM'
  | 'APPROVED'
  | 'REJECTED';

export interface AttendanceLogRecord {
  id: string;
  employee_id: string;
  log_date: string; // YYYY-MM-DD
  clock_in: string | null; // ISO timestamp or null
  clock_out: string | null; // ISO timestamp or null
  total_hours: number;
  status: AttendanceStatus;
  sessions?: AttendanceSession[];
}

export interface AttendanceSession {
  clock_in: string;
  clock_out: string | null;
}

export interface PartialDayRequestInput {
  request_date: string; // YYYY-MM-DD
  absence_type: AbsenceType;
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  reason: string;
}

export interface PartialDayRequestRecord extends PartialDayRequestInput {
  id: string;
  employee_id: string;
  status: PartialDayStatus;
  reviewed_by?: string | null;
  rejection_reason?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

export interface RegularizationRequestInput {
  request_date: string; // YYYY-MM-DD
  reg_type: RegularizationType;
  proposed_clock_in?: string;
  proposed_clock_out?: string;
  note: string;
}

export interface RegularizationRequestRecord extends RegularizationRequestInput {
  id: string;
  employee_id: string;
  rm_status: RegularizationStageStatus;
  rm_actor_id?: string | null;
  rm_acted_at?: string | null;
  dlm_status: RegularizationStageStatus;
  dlm_actor_id?: string | null;
  dlm_acted_at?: string | null;
  overall_status: RegularizationOverallStatus;
  rejection_reason?: string | null;
  created_at: string;
}
export interface RegularizationBalance {
  month: string; // YYYY-MM
  quota: number; // allowed per type per month
  TYPE_A: { used: number };
  TYPE_B: { used: number };
}

export interface TeamPartialDayRequest extends PartialDayRequestRecord {
  employee_name: string;
}

export interface TeamRegularizationRequest extends RegularizationRequestRecord {
  employee_name: string;
  my_step: 'RM' | 'DLM';
}

export type WorkMode = 'PRESENT' | 'WFH';

/** What kind of day a date is for one employee (decides whether they can clock in). */
export type DayType = 'WORKDAY' | 'WEEKEND' | 'HOLIDAY' | 'ON_LEAVE';

export interface TodayState {
  date: string;
  dayType: DayType;
  holidayName?: string;
  record: AttendanceLogRecord | null;
}

/* ---- Dashboard view models (calculated from the signed-in employee's own records) ---- */
export type DayMarkerType =
  | 'PRESENT'
  | 'WFH'
  | 'PARTIAL'
  | 'ABSENT'
  | 'ON_LEAVE'
  | 'HOLIDAY'
  | 'WEEKEND'
  | 'NONE';

export type LogBadgeStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';

export interface AttendanceStatMetric {
  id: string;
  title: string;
  value: string;
  subValue: string;
  footnote: string;
  accentColor: 'emerald' | 'indigo' | 'violet' | 'amber';
}

export interface CalendarDayCell {
  date: string; // YYYY-MM-DD
  day: number;
  inCurrentMonth: boolean;
  isToday?: boolean;
  marker: DayMarkerType;
  punchSummary?: string;
  clockIn?: string | null;
  clockOut?: string | null;
  totalHours?: number;
}

export interface AttendanceLogItem {
  id: string;
  title: string;
  subtitle: string;
  stageOrMeta: string;
  status: LogBadgeStatus;
  tone: 'amber' | 'indigo' | 'emerald' | 'rose' | 'slate';
}
