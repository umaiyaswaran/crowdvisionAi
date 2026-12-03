import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { api } from '../services/api';
import type { AlertItem, DetectionHistoryItem, SystemHealth } from '../types';
import { useAuth } from './AuthContext';

interface SocketContextValue {
  connected: boolean;
  systemHealth: SystemHealth | null;
  latestDetection: DetectionHistoryItem | null;
  recentAlerts: AlertItem[];
  activeAlertCount: number;
  refreshHealth: () => Promise<void>;
  refreshAlertsBadge: () => Promise<void>;
  retryDatabase: () => Promise<void>;
}

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [connected, setConnected] = useState(false);
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);
  const [latestDetection, setLatestDetection] = useState<DetectionHistoryItem | null>(
    null
  );
  const [recentAlerts, setRecentAlerts] = useState<AlertItem[]>([]);
  const [activeAlertCount, setActiveAlertCount] = useState(0);

  const refreshHealth = useCallback(async () => {
    try {
      const resp = await api.get('/health');
      setSystemHealth(resp.data.data);
    } catch {
      setSystemHealth(null);
    }
  }, []);

  const retryDatabase = useCallback(async () => {
    try {
      await api.post('/health/database/retry');
    } catch {
      // handled in health refresh
    } finally {
      await refreshHealth();
    }
  }, [refreshHealth]);

  const refreshAlertsBadge = useCallback(async () => {
    if (!token) return;
    try {
      const resp = await api.get('/alerts?limit=6');
      setRecentAlerts(resp.data.data.items || []);
      setActiveAlertCount(Number(resp.data.data.activeCount || 0));
    } catch {
      // ignore if unauthenticated
    }
  }, [token]);

  useEffect(() => {
    refreshHealth();
    const interval = setInterval(refreshHealth, 25000);
    return () => clearInterval(interval);
  }, [refreshHealth]);

  useEffect(() => {
    if (token) {
      refreshAlertsBadge();
    } else {
      setRecentAlerts([]);
      setActiveAlertCount(0);
    }
  }, [token, refreshAlertsBadge]);

  useEffect(() => {
    if (!token) {
      setConnected(false);
      return;
    }

    const socket: Socket = io('/', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('authenticate', token);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('detection:update', (payload: DetectionHistoryItem) => {
      setLatestDetection(payload);
    });

    socket.on('alert:new', (alert: AlertItem) => {
      setRecentAlerts((prev) => {
        if (prev.some((a) => a.id === alert.id)) return prev;
        return [alert, ...prev].slice(0, 6);
      });
      setActiveAlertCount((c) => c + 1);
    });

    socket.on('alert:updated', (updated: AlertItem) => {
      setRecentAlerts((prev) =>
        prev.map((a) => (a.id === updated.id ? updated : a))
      );
      refreshAlertsBadge();
    });

    socket.on('alert:deleted', ({ id }: { id: string }) => {
      setRecentAlerts((prev) => prev.filter((a) => a.id !== id));
      refreshAlertsBadge();
    });

    socket.on('system:status', () => {
      refreshHealth();
    });

    return () => {
      socket.disconnect();
    };
  }, [token, refreshAlertsBadge, refreshHealth]);

  return (
    <SocketContext.Provider
      value={{
        connected,
        systemHealth,
        latestDetection,
        recentAlerts,
        activeAlertCount,
        refreshHealth,
        refreshAlertsBadge,
        retryDatabase,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket(): SocketContextValue {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error('useSocket must be used inside SocketProvider');
  }
  return ctx;
}
