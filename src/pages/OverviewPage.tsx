import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Camera,
  Cpu,
  Gauge,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { DensityIndicator, getDensityDescription } from '../components/DensityBadge';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { api, extractApiError } from '../services/api';
import type {
  AlertItem,
  AnalyticsSeriesPoint,
  DetectionHistoryItem,
  OverviewStats,
} from '../types';

const DENSITY_COLORS: Record<string, string> = {
  Low: '#22C55E',
  Medium: '#F59E0B',
  High: '#EF4444',
  Critical: '#B91C1C',
};

export function OverviewPage() {
  const { user } = useAuth();
  const { systemHealth, latestDetection, refreshHealth } = useSocket();

  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [activityFilter, setActivityFilter] = useState<'hourly' | 'daily'>('hourly');
  const [activitySeries, setActivitySeries] = useState<AnalyticsSeriesPoint[]>([]);
  const [recentDetections, setRecentDetections] = useState<DetectionHistoryItem[]>([]);
  const [recentAlerts, setRecentAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, seriesRes, detRes, altRes] = await Promise.all([
        api.get('/analytics/overview'),
        api.get(`/analytics/${activityFilter}`),
        api.get('/detection/history?limit=6'),
        api.get('/alerts?limit=5'),
      ]);

      setOverview(ovRes.data.data);
      setActivitySeries(seriesRes.data.data?.series || []);
      setRecentDetections(detRes.data.data?.items || []);
      setRecentAlerts(altRes.data.data?.items || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load dashboard telemetry'));
    } finally {
      setLoading(false);
    }
  }, [activityFilter]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Live Socket.IO updates without manual refresh
  useEffect(() => {
    if (!latestDetection) return;
    setRecentDetections((prev) => {
      if (prev.some((d) => d.id === latestDetection.id)) return prev;
      return [latestDetection, ...prev].slice(0, 6);
    });
    loadDashboard();
  }, [latestDetection, loadDashboard]);

  const aiConnected = Boolean(systemHealth?.ai.pythonYoloConnected);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-6"
    >
      {/* Top Header */}
      <div className="flex flex-col gap-4 rounded-xl bg-[#142238] border border-slate-800/80 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
            <span>Command Overview</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {clock.toLocaleDateString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}{' '}
              · {clock.toLocaleTimeString()}
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Welcome back, {user?.name || 'Operator'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg bg-[#101B2C] border border-slate-800 px-3 py-2 text-xs">
            <span className="text-[#94A3B8]">System: </span>
            <span className="font-medium text-[#22C55E]">
              {systemHealth?.backend.status === 'online' ? 'Online' : 'Checking'}
            </span>
            <span className="mx-2 text-slate-700">|</span>
            <span className="text-[#94A3B8]">AI Model: </span>
            <span
              className={`font-medium ${
                aiConnected ? 'text-[#22C55E]' : 'text-[#EF4444]'
              }`}
            >
              {aiConnected ? 'YOLOv8 Running' : 'Disconnected'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              refreshHealth();
              loadDashboard();
            }}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#080F1C] hover:bg-cyan-300 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Dashboard</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-red-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadDashboard}
            className="rounded-lg bg-[#EF4444] px-3 py-1.5 text-xs font-medium text-white hover:bg-red-600"
          >
            Retry
          </button>
        </div>
      )}

      {/* 6 KPI Cards */}
      {loading && !overview ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-xl bg-[#142238] border border-slate-800"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <KpiCard
            title="Total People Detected"
            value={overview?.totalPeopleDetected ?? 0}
            subtitle="Cumulative logged detections"
            accentClass="bg-sky-500"
            icon={<Users className="h-4 w-4 text-[#00D4FF]" />}
          />
          <KpiCard
            title="Active Cameras"
            value={overview?.activeCameras ?? 0}
            suffix={` / ${overview?.totalCameras ?? 0}`}
            subtitle="Online surveillance nodes"
            accentClass="bg-emerald-500"
            icon={<Camera className="h-4 w-4 text-[#22C55E]" />}
          />
          <div className="relative overflow-hidden rounded-xl bg-[#142238] border border-slate-800/80 p-4 transition-all duration-200 hover:-translate-y-1 hover:shadow-lg">
            <span aria-hidden="true" className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-amber-500" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#94A3B8]">
                Current Crowd Density
              </span>
              <Activity className="h-4 w-4 text-[#F59E0B]" />
            </div>
            <div className="mt-3">
              <DensityIndicator level={overview?.currentCrowdDensity || 'low'} />
            </div>
            <p className="mt-2 font-mono text-lg font-semibold text-white tabular-nums">
              {overview?.latestPeopleCount ?? 0} people
            </p>
            <p className="mt-0.5 text-[11px] text-[#94A3B8]">
              Latest frame classification
            </p>
          </div>
          <KpiCard
            title="Active Alerts"
            value={overview?.activeAlerts ?? 0}
            subtitle="Unresolved safety notices"
            accentClass="bg-rose-500"
            icon={<AlertTriangle className="h-4 w-4 text-[#EF4444]" />}
          />
          <KpiCard
            title="Avg Detection Confidence"
            value={(overview?.averageConfidence ?? 0) * 100}
            decimals={1}
            suffix="%"
            subtitle="Person class confidence"
            accentClass="bg-violet-500"
            icon={<Cpu className="h-4 w-4 text-[#3B82F6]" />}
          />
          <KpiCard
            title="Processing FPS"
            value={overview?.processingFps ?? 0}
            decimals={1}
            subtitle="Inference throughput"
            accentClass="bg-cyan-500"
            icon={<Gauge className="h-4 w-4 text-[#00D4FF]" />}
          />
        </div>
      )}

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* A. Crowd Activity Line Chart */}
        <div className="lg:col-span-2 rounded-xl bg-[#142238] border border-slate-800/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Crowd Activity Trend
              </h2>
              <p className="text-xs text-[#94A3B8]">
                People count over time ({activityFilter === 'hourly' ? 'Hourly' : 'Daily'} aggregation)
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-[#101B2C] p-1">
              <button
                type="button"
                onClick={() => setActivityFilter('hourly')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  activityFilter === 'hourly'
                    ? 'bg-[#00D4FF] text-[#080F1C]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Hourly
              </button>
              <button
                type="button"
                onClick={() => setActivityFilter('daily')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  activityFilter === 'daily'
                    ? 'bg-[#00D4FF] text-[#080F1C]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Daily
              </button>
            </div>
          </div>

          <div className="h-72 w-full">
            {activitySeries.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[#94A3B8]">
                No detection records yet. Run Live Monitoring to populate real telemetry.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activitySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#101B2C',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="averageCount"
                    name="Average People"
                    stroke="#00D4FF"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#00D4FF' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="peakCount"
                    name="Peak People"
                    stroke="#3B82F6"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* B. Crowd Density Distribution Bar Chart */}
        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-white">
              Crowd Density Distribution
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Classification counts across detection intervals
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.densityDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="level" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101B2C',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Events" radius={[6, 6, 0, 0]}>
                  {(overview?.densityDistribution || []).map((entry) => (
                    <Cell
                      key={entry.level}
                      fill={DENSITY_COLORS[entry.level] || '#00D4FF'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* C. Detection Statistics, Camera Performance, Safety Status */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-semibold text-white">
              Detection Statistics
            </h3>
            <TrendingUp className="h-4 w-4 text-[#00D4FF]" />
          </div>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <dt className="text-[#94A3B8]">Total Detections Logged</dt>
              <dd className="font-mono tabular-nums font-semibold text-white">
                {overview?.totalDetections ?? 0}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <dt className="text-[#94A3B8]">Average Crowd Count</dt>
              <dd className="font-mono tabular-nums font-semibold text-white">
                {overview?.averageCrowdCount ?? 0}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#94A3B8]">Peak Crowd Count</dt>
              <dd className="font-mono tabular-nums font-semibold text-[#00D4FF]">
                {overview?.peakCrowdCount ?? 0}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-semibold text-white">
              Camera Performance
            </h3>
            <Camera className="h-4 w-4 text-[#3B82F6]" />
          </div>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <dt className="text-[#94A3B8]">Active Cameras</dt>
              <dd className="font-mono tabular-nums font-semibold text-[#22C55E]">
                {overview?.cameraPerformance.active ?? 0}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <dt className="text-[#94A3B8]">Inactive / Offline</dt>
              <dd className="font-mono tabular-nums font-semibold text-[#94A3B8]">
                {overview?.cameraPerformance.inactive ?? 0}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#94A3B8]">Average Processing FPS</dt>
              <dd className="font-mono tabular-nums font-semibold text-white">
                {overview?.cameraPerformance.averageFps ?? 0} fps
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-sm font-semibold text-white">
                Crowd Safety Status
              </h3>
              <ShieldCheck className="h-4 w-4 text-[#22C55E]" />
            </div>
            <div className="mt-2">
              <DensityIndicator level={overview?.currentCrowdDensity || 'low'} />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
              {getDensityDescription(overview?.currentCrowdDensity || 'low')}.{' '}
              {(overview?.activeAlerts ?? 0) > 0
                ? `${overview?.activeAlerts} active alert(s) require operator attention.`
                : 'No unacknowledged overcrowding alerts active.'}
            </p>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Link
              to="/live"
              className="rounded-lg bg-[#00D4FF]/15 border border-[#00D4FF]/30 px-3 py-1.5 text-xs font-medium text-[#00D4FF] hover:bg-[#00D4FF]/25 transition-colors"
            >
              Open Live Monitoring
            </Link>
            <Link
              to="/alerts"
              className="text-xs text-[#94A3B8] hover:text-white transition-colors"
            >
              Manage Alerts
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Activity & Latest Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-white">
              Recent Detection Events
            </h2>
            <Link to="/live" className="text-xs text-[#00D4FF] hover:underline">
              Launch detector
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[#94A3B8]">
                  <th className="py-2 pr-3 font-medium">Camera</th>
                  <th className="py-2 pr-3 font-medium text-right">People</th>
                  <th className="py-2 pr-3 font-medium">Density</th>
                  <th className="py-2 font-medium text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {recentDetections.map((det) => (
                  <tr key={det.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3 text-white font-medium">
                      {det.cameraName}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-white">
                      {det.peopleCount}
                    </td>
                    <td className="py-2.5 pr-3">
                      <DensityIndicator level={det.densityLevel} />
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#94A3B8]">
                      {new Date(det.timestamp).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-white">
              Latest Alerts
            </h2>
            <Link to="/alerts" className="text-xs text-[#00D4FF] hover:underline">
              Open Alert Center
            </Link>
          </div>
          {recentAlerts.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#94A3B8]">
              No alerts generated yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentAlerts.map((alt) => (
                <div
                  key={alt.id}
                  className="flex items-start justify-between gap-3 rounded-lg bg-[#101B2C] border border-slate-800/80 p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white">
                        {alt.alertType}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#94A3B8] truncate">
                      {alt.cameraName} · {alt.message}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`block text-[11px] font-mono uppercase ${
                        alt.severity === 'critical' || alt.severity === 'high'
                          ? 'text-[#EF4444]'
                          : 'text-[#F59E0B]'
                      }`}
                    >
                      {alt.severity}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#94A3B8]">
                      {new Date(alt.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function KpiCard({
  title,
  value,
  decimals = 0,
  suffix = '',
  subtitle,
  accentClass,
  icon,
}: {
  title: string;
  value: number;
  decimals?: number;
  suffix?: string;
  subtitle: string;
  accentClass: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl bg-[#142238] border border-slate-800/80 p-4 transition-all duration-200 hover:-translate-y-1 hover:shadow-lg">
      <span aria-hidden="true" className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${accentClass}`} />
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[#94A3B8]">{title}</span>
        {icon}
      </div>
      <div className="mt-3 text-2xl font-bold text-white">
        <AnimatedCounter value={value} decimals={decimals} suffix={suffix} />
      </div>
      <p className="mt-1 text-[11px] text-[#94A3B8]">{subtitle}</p>
    </div>
  );
}
