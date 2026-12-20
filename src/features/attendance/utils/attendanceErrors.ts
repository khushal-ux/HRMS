import { useEffect } from 'react';
import { isAxiosError } from 'axios';
import toast from 'react-hot-toast';
import { getErrorMessage } from '../../../utils/apiError';

const shownErrors = new WeakSet<object>();

export function getAttendanceErrorMessage(error: unknown): string {
  const status = isAxiosError(error)
    ? error.response?.status
    : typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number'
      ? error.status
      : undefined;
  const message = getErrorMessage(error);
  return status ? `HTTP ${status}: ${message}` : message;
}

export function useAttendanceErrorToast(error: unknown): void {
  useEffect(() => {
    if (!error) return;
    if (typeof error === 'object') {
      if (shownErrors.has(error)) return;
      shownErrors.add(error);
    }
    toast.error(getAttendanceErrorMessage(error));
  }, [error]);
}