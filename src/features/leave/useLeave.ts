import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { applyLeave, cancelLeave, getApprovedLeaveRecords, getLeaveBalance, getLeaveHistory, getLeaveTypes, getPendingLeave } from './leaveApi';
import type { LeaveApplicationInput, LeaveHistoryFilters } from './types';

/** Query keys always include the employeeId so cached data can never be shared between users. */
export const leaveKeys = {
  all: (employeeId: string) => ['leave', employeeId] as const,
  types: () => ['leave', 'types'] as const,
  balance: (employeeId: string) => ['leave', employeeId, 'balance'] as const,
  history: (employeeId: string, filters: LeaveHistoryFilters = {}) => ['leave', employeeId, 'history', filters] as const,
  pending: (employeeId: string) => ['leave', employeeId, 'pending'] as const,
  approved: (employeeId: string) => ['leave', employeeId, 'approved'] as const,
};

export function useLeaveTypes() {
  return useQuery({ queryKey: leaveKeys.types(), queryFn: getLeaveTypes, staleTime: 5 * 60 * 1000 });
}

export function useLeaveBalance() {
  const { user } = useAuth();
  return useQuery({ queryKey: leaveKeys.balance(user.employeeId), queryFn: () => getLeaveBalance(user.employeeId), staleTime: 60 * 1000 });
}

export function useLeaveHistory(filters: LeaveHistoryFilters = {}) {
  const { user } = useAuth();
  return useQuery({ queryKey: leaveKeys.history(user.employeeId, filters), queryFn: () => getLeaveHistory(user.employeeId, filters) });
}

export function usePendingLeave() {
  const { user } = useAuth();
  return useQuery({ queryKey: leaveKeys.pending(user.employeeId), queryFn: () => getPendingLeave(user.employeeId) });
}

export function useApprovedLeave() {
  const { user } = useAuth();
  return useQuery({ queryKey: leaveKeys.approved(user.employeeId), queryFn: () => getApprovedLeaveRecords(user.employeeId) });
}

function useRefreshLeave() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: leaveKeys.all(user.employeeId) });
    void queryClient.invalidateQueries({ queryKey: leaveKeys.balance(user.employeeId) });
    // Approved/pending leave also shows up in the attendance calendar and request feed.
    void queryClient.invalidateQueries({ queryKey: ['attendance', user.employeeId] });
  };
}

export function useApplyLeave() {
  const { user } = useAuth();
  const refresh = useRefreshLeave();
  return useMutation({
    mutationFn: (payload: LeaveApplicationInput) => applyLeave(user.employeeId, payload),
    onSuccess: refresh,
  });
}

export function useCancelLeave() {
  const { user } = useAuth();
  const refresh = useRefreshLeave();
  return useMutation({
    mutationFn: (id: string) => cancelLeave(user.employeeId, id),
    onSuccess: refresh,
  });
}
