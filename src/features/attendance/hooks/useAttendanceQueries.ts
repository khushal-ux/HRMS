import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getLeaveTypes } from '../../leave/leaveApi';
import { readApplications } from '../../leave/leaveStore';
import { getTodayState, listPartialDayRequests, listRegularizationRequests } from '../api/mockAttendanceStore';
import {
  cancelPartialDay,
  clockIn,
  clockOut,
  createPartialDay,
  createRegularization,
  fetchLogs,
  fetchRegularizationBalance,
  fetchTeamPartialDay,
  fetchTeamRegularization,
  reviewPartialDay,
  reviewRegularization,
} from '../api/attendanceApi';
import { buildRequestFeed } from '../utils/attendanceSelectors';
import { useAttendanceErrorToast } from '../utils/attendanceErrors';
import { todayISO } from '../../../utils/date';
import type {
  PartialDayRequestInput,
  RegularizationRequestInput,
  WorkMode,
  TeamPartialDayRequest,
  TeamRegularizationRequest,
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
    regularizationBalance: (employeeId: string, month: string) => ['attendance', employeeId, 'regularization-balance', month] as const,
  teamPartialDay: (managerEmployeeId: string) => ['attendance', managerEmployeeId, 'team-partial-day'] as const,
  teamRegularization: (managerEmployeeId: string) => ['attendance', managerEmployeeId, 'team-regularization'] as const,
};

export function useTodayStatus(employeeId: string) {
  const query = useQuery({ queryKey: attendanceKeys.today(employeeId), queryFn: async () => getTodayState(employeeId) });
  useAttendanceErrorToast(query.error);
  return query;
}

export function useAttendanceRange(employeeId: string, from: string, to: string) {
  const query = useQuery({ queryKey: attendanceKeys.range(employeeId, from, to), queryFn: () => fetchLogs(employeeId, from, to) });
  useAttendanceErrorToast(query.error);
  return query;
}

/** Alias so the name matches the task sheet. */
export const useAttendanceSummary = useAttendanceRange;

export function usePartialDayRequests(employeeId: string) {
  const query = useQuery({ queryKey: attendanceKeys.partialDay(employeeId), queryFn: async () => listPartialDayRequests(employeeId) });
  useAttendanceErrorToast(query.error);
  return query;
}

export function useRegularizationRequests(employeeId: string) {
  const query = useQuery({ queryKey: attendanceKeys.regularization(employeeId), queryFn: async () => listRegularizationRequests(employeeId) });
  useAttendanceErrorToast(query.error);
  return query;
}

/** Partial-day + regularization + leave requests of ONE employee, merged for the activity feed. */
export function useRequestFeed(employeeId: string) {
  const partial = usePartialDayRequests(employeeId);
  const regularization = useRegularizationRequests(employeeId);
  const leaveTypes = useQuery({ queryKey: ['leave', 'types'], queryFn: getLeaveTypes });
  const leaves = useQuery({ queryKey: ['attendance', employeeId, 'leave'], queryFn: async () => readApplications(employeeId) });
  useAttendanceErrorToast(leaveTypes.error);
  useAttendanceErrorToast(leaves.error);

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
    isError: partial.isError || regularization.isError || leaveTypes.isError || leaves.isError,
    error: partial.error ?? regularization.error ?? leaveTypes.error ?? leaves.error,
    retry: () => void Promise.all([partial.refetch(), regularization.refetch(), leaveTypes.refetch(), leaves.refetch()]),
  };
}

function useInvalidateEmployee(employeeId: string) {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: attendanceKeys.all(employeeId) });
}

export function useClockIn(employeeId: string) {
  const refresh = useInvalidateEmployee(employeeId);
  return useMutation({ mutationFn: (mode: WorkMode) => clockIn(employeeId, mode), onSuccess: refresh });
}

export function useClockOut(employeeId: string) {
  const refresh = useInvalidateEmployee(employeeId);
  return useMutation({ mutationFn: () => clockOut(employeeId), onSuccess: refresh });
}

export function useCreatePartialDayRequest(employeeId: string) {
  const refresh = useInvalidateEmployee(employeeId);
  return useMutation({ mutationFn: (payload: PartialDayRequestInput) => createPartialDay(employeeId, payload), onSuccess: refresh });
}

export function useCreateRegularizationRequest(employeeId: string) {
  const refresh = useInvalidateEmployee(employeeId);
  return useMutation({ mutationFn: (payload: RegularizationRequestInput) => createRegularization(employeeId, payload), onSuccess: refresh });
}

/** GET /attendance/regularization/balance (re-fetched automatically after any attendance mutation). */
export function useRegularizationBalance(employeeId: string, month: string = todayISO().slice(0, 7)) {
  const query = useQuery({
    queryKey: attendanceKeys.regularizationBalance(employeeId, month),
    queryFn: () => fetchRegularizationBalance(employeeId, month),
  });
  useAttendanceErrorToast(query.error);
  return query;
}

export function useCancelPartialDayRequest(employeeId: string) {
  const refresh = useInvalidateEmployee(employeeId);
  return useMutation({ mutationFn: (requestId: string) => cancelPartialDay(employeeId, requestId), onSuccess: refresh });
}

/** Partial-day requests of the signed-in manager's team. */
export function useTeamPartialDayRequests(managerEmployeeId: string) {
  const query = useQuery({ queryKey: attendanceKeys.teamPartialDay(managerEmployeeId), queryFn: fetchTeamPartialDay });
  useAttendanceErrorToast(query.error);
  return query;
}

interface ReviewVariables {
  request: TeamPartialDayRequest;
  decision: 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
}

/** Approve / reject with an optimistic status chip: the row updates immediately and rolls back if the API fails. */
export function useReviewPartialDayRequest(managerEmployeeId: string) {
  const queryClient = useQueryClient();
  const key = attendanceKeys.teamPartialDay(managerEmployeeId);
  return useMutation({
    mutationFn: ({ request, decision, rejectionReason }: ReviewVariables) =>
      reviewPartialDay(request.id, request.employee_id, decision, rejectionReason),
    onMutate: async ({ request, decision, rejectionReason }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<TeamPartialDayRequest[]>(key);
      queryClient.setQueryData<TeamPartialDayRequest[]>(key, (rows) =>
        (rows ?? []).map((row) =>
          row.id === request.id ? { ...row, status: decision, rejection_reason: decision === 'REJECTED' ? rejectionReason ?? null : null } : row
        )
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: (_data, _error, { request }) => {
      void queryClient.invalidateQueries({ queryKey: key });
      // the employee's own list / feed / stats must reflect the decision too
      void queryClient.invalidateQueries({ queryKey: attendanceKeys.all(request.employee_id) });
    },
  });
}

export function useTeamRegularizationRequests(managerEmployeeId: string) {
  const query = useQuery({
    queryKey: attendanceKeys.teamRegularization(managerEmployeeId),
    queryFn: fetchTeamRegularization,
  });
  useAttendanceErrorToast(query.error);
  return query;
}

interface ReviewRegularizationVariables {
  request: TeamRegularizationRequest;
  decision: 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
}

export function useReviewRegularizationRequest(managerEmployeeId: string) {
  const queryClient = useQueryClient();
  const teamKey = attendanceKeys.teamRegularization(managerEmployeeId);
  return useMutation({
    mutationFn: ({ request, decision, rejectionReason }: ReviewRegularizationVariables) =>
      reviewRegularization(request.id, request.employee_id, decision, rejectionReason),
    onSettled: (_data, _error, { request }) => {
      void queryClient.invalidateQueries({ queryKey: teamKey });
      void queryClient.invalidateQueries({ queryKey: attendanceKeys.all(request.employee_id) });
    },
  });
}