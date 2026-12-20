import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getCurrentUser, isAdminUser, isHrUser, isManagerUser, loginUser, logoutUser, registerUser, type HrmsUser } from '../features/auth/auth';
import LoginPage from '../features/auth/LoginPage';
import { AuthContext } from './authContext';
import { navigate } from '../routes/navigation';

/**
 * Owns the signed-in user. Children only render when someone is signed in,
 * so every page can rely on `useAuth()` returning a real employee.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<HrmsUser | null>(() => getCurrentUser());

  const handleAuthenticated = useCallback(
    (next: HrmsUser) => {
      // Drop anything cached for a previous user before showing the new one.
      queryClient.clear();
      setUser(next);
    },
    [queryClient]
  );

  const logout = useCallback(() => {
    logoutUser();
    queryClient.clear();
    setUser(null);
    navigate('/', { replace: true });
  }, [queryClient]);

  const value = useMemo(() => (user ? { user, isHr: isHrUser(user), isManager: isManagerUser(user), isAdmin: isAdminUser(user), logout } : null), [user, logout]);

  if (!user || !value) {
    return (
      <LoginPage
        onLogin={async (email, password) => handleAuthenticated(await loginUser(email, password))}
        onRegister={async (input) => handleAuthenticated(await registerUser(input))}
      />
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
