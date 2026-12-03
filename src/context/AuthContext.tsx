import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, extractApiError, setApiAuthToken } from '../services/api';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  needsSetup: boolean;
  loadingBootstrap: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  bootstrapAdmin: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshBootstrapStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState<boolean>(false);
  const [loadingBootstrap, setLoadingBootstrap] = useState<boolean>(true);

  const refreshBootstrapStatus = useCallback(async () => {
    setLoadingBootstrap(true);
    try {
      const resp = await api.get('/auth/bootstrap-status');
      setNeedsSetup(Boolean(resp.data?.data?.needsSetup));
    } catch {
      setNeedsSetup(false);
    } finally {
      setLoadingBootstrap(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrapStatus();
  }, [refreshBootstrapStatus]);

  const applySession = useCallback((newToken: string, newUser: User) => {
    setApiAuthToken(newToken);
    setToken(newToken);
    setUser(newUser);
    setNeedsSetup(false);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const resp = await api.post('/auth/login', { email, password });
        applySession(resp.data.data.token, resp.data.data.user);
      } catch (err) {
        throw new Error(extractApiError(err, 'Invalid credentials'));
      }
    },
    [applySession]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      try {
        const resp = await api.post('/auth/register', { name, email, password });
        applySession(resp.data.data.token, resp.data.data.user);
      } catch (err) {
        throw new Error(extractApiError(err, 'Registration failed'));
      }
    },
    [applySession]
  );

  const bootstrapAdmin = useCallback(
    async (name: string, email: string, password: string) => {
      try {
        const resp = await api.post('/auth/bootstrap-admin', {
          name,
          email,
          password,
        });
        applySession(resp.data.data.token, resp.data.data.user);
      } catch (err) {
        throw new Error(extractApiError(err, 'Admin initialization failed'));
      }
    },
    [applySession]
  );

  const logout = useCallback(() => {
    setApiAuthToken(null);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        needsSetup,
        loadingBootstrap,
        login,
        register,
        bootstrapAdmin,
        logout,
        refreshBootstrapStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
