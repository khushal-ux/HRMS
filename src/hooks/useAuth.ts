import { useContext } from 'react';
import { AuthContext, type AuthContextValue } from '../context/authContext';

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider> with a signed-in user.');
  return context;
}
