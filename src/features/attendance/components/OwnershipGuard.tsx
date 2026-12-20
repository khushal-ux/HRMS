import type { ReactNode } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { isOwner } from '../utils/ownershipGuard';

interface OwnershipGuardProps {
  /** `employee_id` of the record the children act on. */
  ownerEmployeeId: string;
  children: ReactNode;
  /** Shown to everybody who is not the owner (defaults to nothing). */
  fallback?: ReactNode;
}

/** Renders its children only for the owner of the record (e.g. the Cancel button on a partial-day request). */
export function OwnershipGuard({ ownerEmployeeId, children, fallback = null }: OwnershipGuardProps) {
  const { user } = useAuth();
  return <>{isOwner(user.employeeId, { employee_id: ownerEmployeeId }) ? children : fallback}</>;
}