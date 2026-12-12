import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError } from '../api/client';
import { getCurrentUser, loginUser, logoutUser, registerUser, type User } from './auth-api';
import { AuthContext, type AuthContextValue } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getCurrentUser()
      .then((result) => {
        if (active) setUser(result.user);
      })
      .catch((reason: unknown) => {
        if (active) {
          setUser(null);
          if (!(reason instanceof ApiError && reason.status === 401))
            setError(reason instanceof Error ? reason.message : 'Unable to restore your session.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      error,
      async login(email, password) {
        setError(null);
        try {
          const result = await loginUser({ email, password });
          setUser(result.user);
          return result.user;
        } catch (reason) {
          const message = reason instanceof Error ? reason.message : 'Unable to sign in.';
          setError(message);
          throw reason;
        }
      },
      async register(input) {
        setError(null);
        try {
          const result = await registerUser(input);
          setUser(result.user);
          return result.user;
        } catch (reason) {
          const message =
            reason instanceof Error ? reason.message : 'Unable to create your account.';
          setError(message);
          throw reason;
        }
      },
      async logout() {
        setError(null);
        try {
          await logoutUser();
        } finally {
          setUser(null);
        }
      },
    }),
    [error, loading, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
