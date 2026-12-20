import { createContext } from 'react';
import type { HrmsUser } from '../features/auth/auth';

export interface AuthContextValue {
  /** The signed-in employee. Every data module reads `user.employeeId` from here. */
  user: HrmsUser;
  isHr: boolean;
  isManager: boolean;
  isAdmin: boolean;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
