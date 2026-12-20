import { describe, expect, it } from 'vitest';
import { attendanceLogsToCsv, selectAttendanceLogEmployees, type AttendanceLogEmployee } from '../../features/attendance/utils/attendanceSelectors';
import type { AttendanceLogRecord } from '../../features/attendance/types/attendance.types';

const employee = (id: string, managerId: string | null = null): AttendanceLogEmployee => ({
  id,
  employeeId: `EMP-${id}`,
  firstName: id,
  lastName: 'Test',
  reportingManagerId: managerId,
  managerId,
});

describe('attendance Logs employee scope', () => {
  const manager = employee('manager');
  const employees = [
    manager,
    employee('report', manager.id),
    employee('other', 'another-manager'),
  ];

  it('limits managers to themselves and direct reports', () => {
    expect(selectAttendanceLogEmployees(employees, manager, false, false, true).map((person) => person.id))
      .toEqual(['manager', 'report']);
  });

  it('keeps organization-wide employee selection for HR and Admin', () => {
    expect(selectAttendanceLogEmployees(employees, manager, true, false, false)).toEqual(employees);
    expect(selectAttendanceLogEmployees(employees, manager, false, true, false)).toEqual(employees);
  });

  it('returns no selectable employee list for other roles', () => {
    expect(selectAttendanceLogEmployees(employees, manager, false, false, false)).toEqual([]);
  });
});

describe('attendance Logs CSV export', () => {
  it('serializes every passed row and escapes embedded quotes', () => {
    const records: AttendanceLogRecord[] = [
      {
        id: 'log-1', employee_id: 'EMP-1', log_date: '2026-12-02',
        clock_in: null, clock_out: null, total_hours: 0, status: 'ABSENT',
      },
      {
        id: 'log-2', employee_id: 'EMP-1', log_date: '2026-12-01',
        clock_in: '2026-12-01T09:00:00', clock_out: '2026-12-01T17:00:00',
        total_hours: 8, status: 'PRESENT',
      },
    ];

    const csv = attendanceLogsToCsv(records);

    expect(csv).toContain('"2026-12-02","ABSENT"');
    expect(csv).toContain('"2026-12-01","PRESENT"');
    expect(csv.split('\r\n')).toHaveLength(3);
  });
});