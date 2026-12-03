import { useCallback, useEffect, useState } from 'react';
import { Calendar, Download, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, extractApiError } from '../services/api';
import type { AnalyticsResponse, Camera, OverviewStats } from '../types';

type Granularity = 'hourly' | 'daily' | 'weekly' | 'monthly';
type RangePreset = 'today' | '7d' | '30d' | 'custom';

const PIE_COLORS = ['#22C55E', '#F59E0B', '#EF4444', '#B91C1C'];

export function AnalyticsPage() {
  const [granularity, setGranularity] = useState<Granularity>('daily');
  const [rangePreset, setRangePreset] = useState<RangePreset>('30d');
  const [cameraId, setCameraId] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [cameras, setCameras] = useState<Camera[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/cameras')
      .then((res) => setCameras(res.data.data || []))
      .catch(() => {});
  }, []);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('cameraId', cameraId);

      if (rangePreset === 'today') {
        params.set('days', '1');
      } else if (rangePreset === '7d') {
        params.set('days', '7');
      } else if (rangePreset === '30d') {
        params.set('days', '30');
      } else if (rangePreset === 'custom') {
        if (dateFrom) params.set('dateFrom', dateFrom);
        if (dateTo) params.set('dateTo', dateTo);
      }

      const [seriesRes, ovRes] = await Promise.all([
        api.get(`/analytics/${granularity}?${params.toString()}`),
        api.get('/analytics/overview'),
      ]);
      setAnalytics(seriesRes.data.data);
      setOverview(ovRes.data.data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load analytics data'));
    } finally {
      setLoading(false);
    }
  }, [granularity, rangePreset, cameraId, dateFrom, dateTo]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExportCsv = () => {
    if (!analytics || analytics.series.length === 0) return;
    const headers = [
      'Period',
      'AverageCount',
      'PeakCount',
      'TotalPeople',
      'Samples',
      'RecordType',
    ];
    const rows = analytics.series.map((row) => [
      `"${row.label}"`,
      row.averageCount,
      row.peakCount,
      row.totalPeople,
      row.samples,
      'LIVE_MEASUREMENT',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `crowdvision-analytics-${granularity}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const series = analytics?.series || [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-xl bg-[#142238] border border-slate-800/80 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <span>Historical &amp; Live Crowd Analytics</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Crowd Analytics &amp; Trends
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAnalytics}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#101B2C] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={series.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#080F1C] hover:bg-cyan-300 transition-colors disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#142238] border border-slate-800/80 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-[#101B2C] p-1">
            {(['hourly', 'daily', 'weekly', 'monthly'] as Granularity[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  granularity === g
                    ? 'bg-[#00D4FF] text-[#080F1C]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#101B2C] p-1">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: '7d', label: 'Last 7 days' },
                { id: '30d', label: 'Last 30 days' },
                { id: 'custom', label: 'Custom' },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRangePreset(r.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  rangePreset === r.id
                    ? 'bg-[#3B82F6] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {rangePreset === 'custom' && (
            <div className="flex items-center gap-2 text-xs">
              <Calendar className="h-3.5 w-3.5 text-[#94A3B8]" />
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="rounded-lg bg-[#101B2C] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
              />
              <span className="text-[#94A3B8]">to</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="rounded-lg bg-[#101B2C] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
              />
            </div>
          )}

          <select
            value={cameraId}
            onChange={(e) => setCameraId(e.target.value)}
            className="rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-1.5 text-xs text-white focus:border-[#00D4FF] focus:outline-none"
          >
            <option value="all">All Cameras</option>
            {cameras.map((c) => (
              <option key={c.id} value={c.id}>
                {c.cameraName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-4">
          <span className="text-xs text-[#94A3B8]">Average Crowd Count</span>
          <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            {analytics?.summary.averageCount ?? 0}
          </p>
        </div>
        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-4">
          <span className="text-xs text-[#94A3B8]">Highest Crowd Count</span>
          <p className="mt-2 font-mono text-2xl font-bold text-[#00D4FF] tabular-nums">
            {analytics?.summary.highestCount ?? 0}
          </p>
        </div>
        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-4">
          <span className="text-xs text-[#94A3B8]">Peak Crowd Period</span>
          <p className="mt-2 font-mono text-xl font-bold text-white tabular-nums truncate">
            {analytics?.summary.peakPeriodLabel || 'N/A'}
          </p>
        </div>
        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-4">
          <span className="text-xs text-[#94A3B8]">Detection Performance</span>
          <p className="mt-2 font-mono text-2xl font-bold text-[#22C55E] tabular-nums">
            {((overview?.averageConfidence ?? 0) * 100).toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Charts Grid: Line, Bar, Area, Pie */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5">
          <h2 className="font-display text-base font-semibold text-white mb-1">
            Crowd Volume Over Time (Line)
          </h2>
          <p className="text-xs text-[#94A3B8] mb-4">
            Average vs peak detected people per interval
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101B2C',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="averageCount"
                  name="Average"
                  stroke="#00D4FF"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="peakCount"
                  name="Peak"
                  stroke="#F59E0B"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5">
          <h2 className="font-display text-base font-semibold text-white mb-1">
            Period Peak Comparison (Bar)
          </h2>
          <p className="text-xs text-[#94A3B8] mb-4">
            Maximum crowd density per bucket
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101B2C',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="peakCount"
                  name="Peak People"
                  fill="#3B82F6"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5">
          <h2 className="font-display text-base font-semibold text-white mb-1">
            Cumulative Traffic Flow (Area)
          </h2>
          <p className="text-xs text-[#94A3B8] mb-4">
            Total people observed across captured samples
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101B2C',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="totalPeople"
                  name="Total Detections"
                  stroke="#00D4FF"
                  fill="#00D4FF"
                  fillOpacity={0.18}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5">
          <h2 className="font-display text-base font-semibold text-white mb-1">
            Density Severity Share (Pie)
          </h2>
          <p className="text-xs text-[#94A3B8] mb-4">
            Proportion of Low, Medium, High, and Critical events
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={overview?.densityDistribution || []}
                  dataKey="count"
                  nameKey="level"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={95}
                  paddingAngle={3}
                  label
                >
                  {(overview?.densityDistribution || []).map((entry, idx) => (
                    <Cell
                      key={entry.level}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101B2C',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
