import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { api, extractApiError } from '../services/api';
import type { AlertItem } from '../types';

export function AlertsPage() {
  const { user } = useAuth();
  const { refreshAlertsBadge, recentAlerts } = useSocket();

  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [severity, setSeverity] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detailAlert, setDetailAlert] = useState<AlertItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AlertItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '15');
      if (severity !== 'all') params.set('severity', severity);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      if (dateFrom) params.set('dateFrom', dateFrom);

      const resp = await api.get(`/alerts?${params.toString()}`);
      setAlerts(resp.data.data.items || []);
      setTotal(resp.data.data.total || 0);
      setTotalPages(resp.data.data.totalPages || 1);
    } catch (err) {
      setError(extractApiError(err, 'Unable to fetch alerts'));
    } finally {
      setLoading(false);
    }
  }, [page, severity, statusFilter, search, dateFrom]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    if (recentAlerts.length > 0 && page === 1) {
      loadAlerts();
    }
  }, [recentAlerts.length, page, loadAlerts]);

  const handleAcknowledge = async (id: string) => {
    try {
      await api.put(`/alerts/${id}/acknowledge`);
      await Promise.all([loadAlerts(), refreshAlertsBadge()]);
    } catch (err) {
      setError(extractApiError(err, 'Failed to acknowledge alert'));
    }
  };

  const handleResolve = async (id: string) => {
    try {
      await api.put(`/alerts/${id}/resolve`);
      await Promise.all([loadAlerts(), refreshAlertsBadge()]);
    } catch (err) {
      setError(extractApiError(err, 'Failed to resolve alert'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/alerts/${deleteTarget.id}`);
      setDeleteTarget(null);
      await Promise.all([loadAlerts(), refreshAlertsBadge()]);
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete alert'));
    } finally {
      setDeleting(false);
    }
  };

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
            Alert Management Center
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Real-time threshold alerts with cooldown deduplication ({total} total records)
          </p>
        </div>

        <button
          type="button"
          onClick={loadAlerts}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#101B2C] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Alerts</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#142238] border border-slate-800/80 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search alert type, camera..."
            className="w-full rounded-lg bg-[#101B2C] border border-slate-700 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#00D4FF] focus:outline-none"
          />
        </div>

        <select
          value={severity}
          onChange={(e) => {
            setSeverity(e.target.value);
            setPage(1);
          }}
          className="rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-xs text-white"
        >
          <option value="all">All Severities</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
          <option value="system">System</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-xs text-white"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="resolved">Resolved</option>
        </select>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          className="rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-xs text-white"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Alerts Table */}
      <div className="rounded-xl bg-[#142238] border border-slate-800/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#101B2C] text-[#94A3B8]">
                <th className="px-4 py-3 font-medium">Alert Type</th>
                <th className="px-4 py-3 font-medium">Severity</th>
                <th className="px-4 py-3 font-medium">Camera</th>
                <th className="px-4 py-3 font-medium text-right">People</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {alerts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#94A3B8]">
                    {loading ? 'Loading alerts...' : 'No alerts match the current filters.'}
                  </td>
                </tr>
              ) : (
                alerts.map((alt) => (
                  <tr key={alt.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-medium text-white">
                      {alt.alertType}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-mono uppercase font-semibold ${
                          alt.severity === 'critical' || alt.severity === 'high'
                            ? 'text-[#EF4444]'
                            : alt.severity === 'medium'
                            ? 'text-[#F59E0B]'
                            : 'text-[#00D4FF]'
                        }`}
                      >
                        {alt.severity}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-200">{alt.cameraName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-white">
                      {alt.peopleCount}
                    </td>
                    <td className="px-4 py-3 capitalize">
                      <span
                        className={
                          alt.status === 'resolved'
                            ? 'text-[#22C55E]'
                            : alt.status === 'acknowledged'
                            ? 'text-[#00D4FF]'
                            : 'text-[#F59E0B]'
                        }
                      >
                        {alt.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#94A3B8]">
                      {new Date(alt.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailAlert(alt)}
                          title="View details"
                          className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {alt.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => handleAcknowledge(alt.id)}
                            title="Acknowledge"
                            className="rounded-md p-1.5 text-[#00D4FF] hover:bg-[#00D4FF]/15"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {alt.status !== 'resolved' && (
                          <button
                            type="button"
                            onClick={() => handleResolve(alt.id)}
                            title="Resolve"
                            className="rounded-md p-1.5 text-[#22C55E] hover:bg-[#22C55E]/15"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {user?.role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(alt)}
                            title="Delete alert"
                            className="rounded-md p-1.5 text-[#EF4444] hover:bg-[#EF4444]/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-xs text-[#94A3B8]">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-md border border-slate-700 px-3 py-1 hover:bg-slate-800 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-md border border-slate-700 px-3 py-1 hover:bg-slate-800 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Alert Details Modal */}
      {detailAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-xl bg-[#142238] border border-slate-700 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-base font-semibold text-white">
                {detailAlert.alertType}
              </h3>
              <button
                type="button"
                onClick={() => setDetailAlert(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#94A3B8]">Alert ID</dt>
                <dd className="font-mono text-white">{detailAlert.id}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#94A3B8]">Camera</dt>
                <dd className="text-white">{detailAlert.cameraName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#94A3B8]">Severity</dt>
                <dd className="font-mono uppercase text-[#F59E0B]">
                  {detailAlert.severity}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#94A3B8]">Detected Count</dt>
                <dd className="font-mono text-white">{detailAlert.peopleCount}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#94A3B8]">Status</dt>
                <dd className="capitalize text-white">{detailAlert.status}</dd>
              </div>
              {detailAlert.acknowledgedBy && (
                <div className="flex justify-between">
                  <dt className="text-[#94A3B8]">Acknowledged By</dt>
                  <dd className="text-white">{detailAlert.acknowledgedBy}</dd>
                </div>
              )}
              <div className="pt-2 border-t border-slate-800">
                <dt className="text-[#94A3B8] mb-1">Description</dt>
                <dd className="text-slate-200 leading-relaxed">{detailAlert.message}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Safety Alert"
        message={`Permanently delete alert "${deleteTarget?.alertType}" from ${deleteTarget?.cameraName}?`}
        confirmLabel="Delete Alert"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
