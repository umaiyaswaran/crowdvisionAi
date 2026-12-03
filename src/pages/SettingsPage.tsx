import React, { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, Database, RefreshCw, Save, Server } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { api, extractApiError } from '../services/api';
import type { SettingsData } from '../types';

export function SettingsPage() {
  const { user } = useAuth();
  const { systemHealth, refreshHealth, retryDatabase } = useSocket();
  const isAdmin = user?.role === 'admin';

  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/settings')
      .then((res) => setSettings(res.data.data))
      .catch((err) => setError(extractApiError(err, 'Unable to load settings')))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || !isAdmin) return;
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const resp = await api.put('/settings', settings);
      setSettings(resp.data.data);
      setMessage('Configuration saved successfully.');
    } catch (err) {
      setError(extractApiError(err, 'Failed to save configuration'));
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-xl bg-[#142238]" />
        <div className="h-64 animate-pulse rounded-xl bg-[#142238]" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-6"
    >
      <div className="flex flex-col gap-4 rounded-xl bg-[#142238] border border-slate-800/80 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Platform Settings &amp; System Health
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Configure AI detection sensitivity, density thresholds, notifications, and inspect service connections
          </p>
        </div>

        <button
          type="button"
          onClick={() => refreshHealth()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#101B2C] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Run Health Check</span>
        </button>
      </div>

      {/* System Health Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">Node.js Backend</span>
            <Server className="h-4 w-4 text-[#22C55E]" />
          </div>
          <p className="mt-2 text-sm font-semibold text-white">
            {systemHealth?.backend.status === 'online' ? 'Online & Healthy' : 'Unavailable'}
          </p>
          <p className="mt-1 font-mono text-xs text-[#94A3B8] tabular-nums">
            Uptime: {systemHealth?.backend.uptimeSec ?? 0}s
          </p>
        </div>

        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">MongoDB Atlas</span>
            <Database
              className={`h-4 w-4 ${
                systemHealth?.database.connected ? 'text-[#22C55E]' : 'text-[#F59E0B]'
              }`}
            />
          </div>
          <p className="mt-2 text-sm font-semibold text-white">
            {systemHealth?.database.connected ? 'Connected' : 'Unavailable'}
          </p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#94A3B8] truncate">
              {systemHealth?.database.message}
            </span>
            {!systemHealth?.database.connected && (
              <button
                type="button"
                onClick={retryDatabase}
                className="text-[11px] text-[#00D4FF] hover:underline shrink-0"
              >
                Retry
              </button>
            )}
          </div>
        </div>

        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">AI Vision Engine</span>
            <Cpu
              className={`h-4 w-4 ${
                systemHealth?.ai.pythonYoloConnected
                  ? 'text-[#22C55E]'
                  : 'text-[#EF4444]'
              }`}
            />
          </div>
          <p className="mt-2 text-sm font-semibold text-white">
            {systemHealth?.ai.pythonYoloConnected
              ? `Python YOLOv8 (${systemHealth.ai.pythonModel})`
              : 'Disconnected'}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8] truncate">
            {systemHealth?.ai.message}
          </p>
        </div>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 p-3.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5 text-xs text-red-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* General & AI Settings */}
        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">
            General &amp; AI Inference Settings
          </h2>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Application Name</label>
            <input
              type="text"
              disabled={!isAdmin}
              value={settings.appName}
              onChange={(e) => setSettings({ ...settings, appName: e.target.value })}
              className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white disabled:opacity-60"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">YOLOv8 Model</label>
              <select
                disabled={!isAdmin}
                value={settings.aiModel}
                onChange={(e) => setSettings({ ...settings, aiModel: e.target.value })}
                className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white disabled:opacity-60"
              >
                <option value="yolov8n">YOLOv8n (Nano · Fastest)</option>
                <option value="yolov8s">YOLOv8s (Small · Balanced)</option>
                <option value="yolov8m">YOLOv8m (Medium · High Accuracy)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Frame Resolution</label>
              <select
                disabled={!isAdmin}
                value={settings.frameResolution}
                onChange={(e) =>
                  setSettings({ ...settings, frameResolution: e.target.value })
                }
                className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white disabled:opacity-60"
              >
                <option value="480x360">480 × 360</option>
                <option value="640x480">640 × 480</option>
                <option value="1280x720">1280 × 720 (HD)</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#94A3B8]">Confidence Threshold</span>
              <span className="font-mono text-[#00D4FF] tabular-nums">
                {Math.round(settings.confidenceThreshold * 100)}%
              </span>
            </div>
            <input
              type="range"
              disabled={!isAdmin}
              min={0.1}
              max={0.9}
              step={0.05}
              value={settings.confidenceThreshold}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  confidenceThreshold: Number(e.target.value),
                })
              }
              className="w-full accent-[#00D4FF]"
            />
            <p className="mt-1 text-[11px] text-[#64748B]">
              Lower values detect more distant people but can add false positives.
            </p>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">
              Stream Sampling Interval (ms)
            </label>
            <input
              type="number"
              disabled={!isAdmin}
              min={250}
              max={10000}
              step={100}
              value={settings.detectionIntervalMs}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  detectionIntervalMs: Number(e.target.value),
                })
              }
              className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white disabled:opacity-60"
            />
          </div>
        </div>

        {/* Crowd Density Thresholds & Notifications */}
        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">
            Crowd Thresholds &amp; Alert Cooldown
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#22C55E] mb-1">Low Max (People)</label>
              <input
                type="number"
                disabled={!isAdmin}
                min={1}
                value={settings.densityThresholds.low}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    densityThresholds: {
                      ...settings.densityThresholds,
                      low: Number(e.target.value),
                    },
                  })
                }
                className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs text-[#F59E0B] mb-1">
                Medium Trigger (People)
              </label>
              <input
                type="number"
                disabled={!isAdmin}
                min={2}
                value={settings.densityThresholds.medium}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    densityThresholds: {
                      ...settings.densityThresholds,
                      medium: Number(e.target.value),
                    },
                  })
                }
                className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs text-[#EF4444] mb-1">
                High Alert (People)
              </label>
              <input
                type="number"
                disabled={!isAdmin}
                min={3}
                value={settings.densityThresholds.high}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    densityThresholds: {
                      ...settings.densityThresholds,
                      high: Number(e.target.value),
                    },
                  })
                }
                className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs text-rose-400 mb-1">
                Critical Alert (People)
              </label>
              <input
                type="number"
                disabled={!isAdmin}
                min={4}
                value={settings.densityThresholds.critical}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    densityThresholds: {
                      ...settings.densityThresholds,
                      critical: Number(e.target.value),
                    },
                  })
                }
                className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">
              Alert Cooldown Window (seconds)
            </label>
            <input
              type="number"
              disabled={!isAdmin}
              min={10}
              max={600}
              value={settings.notificationSettings.cooldownSeconds}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  notificationSettings: {
                    ...settings.notificationSettings,
                    cooldownSeconds: Number(e.target.value),
                  },
                })
              }
              className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white disabled:opacity-60"
            />
          </div>

          <label className="flex items-center justify-between rounded-lg bg-[#101B2C] p-3 text-xs cursor-pointer">
            <span className="text-slate-200">Enable Real-Time Alert Notifications</span>
            <input
              type="checkbox"
              disabled={!isAdmin}
              checked={settings.notificationSettings.realTimeToast}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  notificationSettings: {
                    ...settings.notificationSettings,
                    realTimeToast: e.target.checked,
                  },
                })
              }
              className="accent-[#00D4FF]"
            />
          </label>

          {isAdmin ? (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#00D4FF] px-5 py-2.5 text-xs font-semibold text-[#080F1C] hover:bg-cyan-300 transition-colors disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
            </button>
          ) : (
            <p className="text-xs text-[#94A3B8]">
              Administrator access required to modify system configuration.
            </p>
          )}
        </div>
      </form>
    </motion.div>
  );
}
