import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getLeaveTypes } from '../../leave/leaveApi';
import { readApplications } from '../../leave/leaveStore';
import {
  clockInEmployee,
  clockOutEmployee,
  getEmployeeLogs,
  getTodayState,
  listPartialDayRequests,
  listRegularizationRequests,
  savePartialDayRequest,
  saveRegularizationRequest,
} from '../api/mockAttendanceStore';
import { buildRequestFeed } from '../utils/attendanceSelectors';
import type {
  PartialDayRequestInput,
  RegularizationRequestInput,
  WorkMode,
} from '../types/attendance.types';

/**
 * Every hook REQUIRES an employeeId (no silent default user) and the id is part of every
 * query key, so React Query can never hand one employee's cached data to another.
 */
export const attendanceKeys = {
  all: (employeeId: string) => ['attendance', employeeId] as const,
  today: (employeeId: string) => ['attendance', employeeId, 'today'] as const,
  range: (employeeId: string, from: string, to: string) => ['attendance', employeeId, 'range', from, to] as const,
  partialDay: (employeeId: string) => ['attendance', employeeId, 'partial-day'] as const,
  regularization: (employeeId: string) => ['attendance', employeeId, 'regularization'] as const,
};

export function useTodayStatus(employeeId: string) {
  return useQuery({ queryKey: attendanceKeys.today(employeeId), queryFn: async () => getTodayState(employeeId) });
}

export function useAttendanceRange(employeeId: string, from: string, to: string) {
  return useQuery({ queryKey: attendanceKeys.range(employeeId, from, to), queryFn: async () => getEmployeeLogs(employeeId, from, to) });
}

export function usePartialDayRequests(employeeId: string) {
  return useQuery({ queryKey: attendanceKeys.partialDay(employeeId), queryFn: async () => listPartialDayRequests(employeeId) });
}

export function useRegularizationRequests(employeeId: string) {
  return useQuery({ queryKey: attendanceKeys.regularization(employeeId), queryFn: async () => listRegularizationRequests(employeeId) });
}

/** Partial-day + regularization + leave requests of ONE employee, merged for the activity feed. */
export function useRequestFeed(employeeId: string) {
  const partial = usePartialDayRequests(employeeId);
  const regularization = useRegularizationRequests(employeeId);
  const leaveTypes = useQuery({ queryKey: ['leave', 'types'], queryFn: getLeaveTypes });
  const leaves = useQuery({ queryKey: ['attendance', employeeId, 'leave'], queryFn: async () => readApplications(employeeId) });

  const names = new Map((leaveTypes.data ?? []).map((type) => [type.id, type.name]));
  const items = buildRequestFeed(
    partial.data ?? [],
    regularization.data ?? [],
    leaves.data ?? [],
    (id) => names.get(id) ?? 'Leave'
  );
  return {
    items,
    partial: partial.data ?? [],
    regularization: regularization.data ?? [],
    leaves: leaves.data ?? [],
    isLoading: partial.isLoading || regularization.isLoading || leaves.isLoading,
  };
}

function useInvalidateEmployee(employeeId: string) {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: attendanceKeys.all(employeeId) });
}

export function useClockIn(employeeId: string) {
  const refresh = useInvalidateEmployee(employeeId);
  return useMutation({ mutationFn: async (mode: WorkMode) => clockInEmployee(employeeId, mode), onSuccess: refresh });
}

export function useClockOut(employeeId: string) {
  const refresh = useInvalidateEmployee(employeeId);
  return useMutation({ mutationFn: async () => clockOutEmployee(employeeId), onSuccess: refresh });
}

export function useCreatePartialDayRequest(employeeId: string) {
  const refresh = useInvalidateEmployee(employeeId);
  return useMutation({ mutationFn: async (payload: PartialDayRequestInput) => savePartialDayRequest(employeeId, payload), onSuccess: refresh });
}

export function useCreateRegularizationRequest(employeeId: string) {
  const refresh = useInvalidateEmployee(employeeId);
  return useMutation({ mutationFn: async (payload: RegularizationRequestInput) => saveRegularizationRequest(employeeId, payload), onSuccess: refresh });
}
