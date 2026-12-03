import React, { useCallback, useEffect, useState } from 'react';
import {
  Camera as CameraIcon,
  Edit3,
  MapPin,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { api, extractApiError } from '../services/api';
import type { Camera, MonitoringZone } from '../types';

export function CamerasPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [cameras, setCameras] = useState<Camera[]>([]);
  const [zones, setZones] = useState<MonitoringZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Camera Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCam, setEditingCam] = useState<Camera | null>(null);
  const [cameraName, setCameraName] = useState('');
  const [location, setLocation] = useState('');
  const [cameraType, setCameraType] = useState<'webcam' | 'uploaded_video' | 'rtsp'>('webcam');
  const [streamUrl, setStreamUrl] = useState('');
  const [status, setStatus] = useState<'online' | 'offline' | 'processing' | 'error'>('online');
  const [detectionEnabled, setDetectionEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  // Zone Modal state
  const [zoneModalCam, setZoneModalCam] = useState<Camera | null>(null);
  const [zoneName, setZoneName] = useState('');
  const [areaSquareMeters, setAreaSquareMeters] = useState(80);
  const [crowdThreshold, setCrowdThreshold] = useState(20);
  const [calibrated, setCalibrated] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Camera | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [camRes, zoneRes] = await Promise.all([
        api.get('/cameras'),
        api.get('/zones'),
      ]);
      setCameras(camRes.data.data || []);
      setZones(zoneRes.data.data || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load cameras'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingCam(null);
    setCameraName('');
    setLocation('');
    setCameraType('webcam');
    setStreamUrl('');
    setStatus('online');
    setDetectionEnabled(true);
    setModalOpen(true);
  };

  const openEditModal = (cam: Camera) => {
    setEditingCam(cam);
    setCameraName(cam.cameraName);
    setLocation(cam.location);
    setCameraType(cam.cameraType);
    setStreamUrl('');
    setStatus(cam.status);
    setDetectionEnabled(cam.detectionEnabled);
    setModalOpen(true);
  };

  const handleSaveCamera = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cameraName.trim() || !location.trim()) {
      setError('Camera name and location are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload: Record<string, unknown> = {
        cameraName: cameraName.trim(),
        location: location.trim(),
        cameraType,
        status,
        detectionEnabled,
      };
      if (streamUrl.trim()) {
        payload.streamUrl = streamUrl.trim();
      }
      if (editingCam) {
        await api.put(`/cameras/${editingCam.id}`, payload);
      } else {
        await api.post('/cameras', payload);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to save camera'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneModalCam || !zoneName.trim()) return;
    setSaving(true);
    try {
      await api.post('/zones', {
        cameraId: zoneModalCam.id,
        zoneName: zoneName.trim(),
        areaSquareMeters,
        crowdThreshold,
        calibrated,
      });
      setZoneModalCam(null);
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to save monitoring zone'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCamera = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/cameras/${deleteTarget.id}`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to delete camera'));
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
            Camera &amp; Zone Management
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Manage CCTV feeds, webcam sources, RTSP configurations, and calibrated monitoring zones
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#101B2C] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#080F1C] hover:bg-cyan-300 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Camera</span>
            </button>
          )}
        </div>
      </div>

      {!isAdmin && (
        <div className="rounded-xl border border-slate-700 bg-[#142238] p-3.5 text-xs text-[#94A3B8]">
          Signed in as Operator (read-only view). Administrator privileges are required to add, edit, or remove cameras.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Camera Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {cameras.map((cam) => {
          const camZones = zones.filter((z) => z.cameraId === cam.id);
          const statusColor =
            cam.status === 'online'
              ? 'text-[#22C55E]'
              : cam.status === 'processing'
              ? 'text-[#00D4FF]'
              : cam.status === 'error'
              ? 'text-[#EF4444]'
              : 'text-[#94A3B8]';

          return (
            <div
              key={cam.id}
              className="flex flex-col justify-between rounded-xl bg-[#142238] border border-slate-800/80 p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#101B2C] border border-slate-800 text-[#00D4FF]">
                      <CameraIcon className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-base font-semibold text-white">
                        {cam.cameraName}
                      </h2>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#94A3B8]">
                        <MapPin className="h-3 w-3" />
                        <span>{cam.location}</span>
                      </div>
                    </div>
                  </div>
                  <span className={`font-mono text-xs uppercase font-semibold ${statusColor}`}>
                    {cam.status}
                  </span>
                </div>

                <dl className="mt-4 space-y-2 border-t border-slate-800 pt-3 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#94A3B8]">Source Type</dt>
                    <dd className="font-mono text-slate-200">{cam.cameraType}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#94A3B8]">Detection</dt>
                    <dd className={cam.detectionEnabled ? 'text-[#22C55E]' : 'text-[#94A3B8]'}>
                      {cam.detectionEnabled ? 'Enabled' : 'Disabled'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#94A3B8]">Last Connected</dt>
                    <dd className="font-mono text-[#94A3B8] tabular-nums">
                      {new Date(cam.lastConnectedAt).toLocaleString()}
                    </dd>
                  </div>
                  {cam.streamConfiguration?.streamUrl && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#94A3B8] shrink-0">Stream Endpoint</dt>
                      <dd className="font-mono text-slate-300 truncate">
                        {cam.streamConfiguration.streamUrl}
                      </dd>
                    </div>
                  )}
                </dl>

                {/* Zones attached to camera */}
                <div className="mt-4 border-t border-slate-800 pt-3">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[#94A3B8]">
                      Monitoring Zones ({camZones.length})
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setZoneModalCam(cam);
                          setZoneName('');
                          setAreaSquareMeters(80);
                          setCrowdThreshold(20);
                          setCalibrated(false);
                        }}
                        className="text-[#00D4FF] hover:underline"
                      >
                        + Add Zone
                      </button>
                    )}
                  </div>
                  {camZones.length === 0 ? (
                    <p className="text-[11px] text-slate-500">No zones configured.</p>
                  ) : (
                    <div className="space-y-1">
                      {camZones.map((z) => (
                        <div
                          key={z.id}
                          className="flex items-center justify-between rounded-md bg-[#101B2C] px-2.5 py-1.5 text-[11px]"
                        >
                          <span className="text-slate-200">{z.zoneName}</span>
                          <span className="font-mono text-[#94A3B8] tabular-nums">
                            {z.areaSquareMeters} m² · max {z.crowdThreshold}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {isAdmin && (
                <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-800 pt-3">
                  <button
                    type="button"
                    onClick={() => openEditModal(cam)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(cam)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-[#EF4444] hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add / Edit Camera Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl bg-[#142238] border border-slate-700 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-white">
                {editingCam ? 'Edit Camera Node' : 'Add New Camera'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCamera} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-[#94A3B8] mb-1">Camera Name</label>
                <input
                  type="text"
                  required
                  value={cameraName}
                  onChange={(e) => setCameraName(e.target.value)}
                  placeholder="East Concourse Gate 2"
                  className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-[#94A3B8] mb-1">Location</label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Level 1 · Departure Wing"
                  className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#94A3B8] mb-1">Source Type</label>
                  <select
                    value={cameraType}
                    onChange={(e) =>
                      setCameraType(
                        e.target.value as 'webcam' | 'uploaded_video' | 'rtsp'
                      )
                    }
                    className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white"
                  >
                    <option value="webcam">Webcam</option>
                    <option value="uploaded_video">Uploaded Video</option>
                    <option value="rtsp">RTSP Stream</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#94A3B8] mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(
                        e.target.value as 'online' | 'offline' | 'processing' | 'error'
                      )
                    }
                    className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white"
                  >
                    <option value="online">Online</option>
                    <option value="offline">Offline</option>
                    <option value="processing">Processing</option>
                    <option value="error">Error</option>
                  </select>
                </div>
              </div>
              {cameraType === 'rtsp' && (
                <div>
                  <label className="block text-[#94A3B8] mb-1">
                    Stream URL (credentials automatically masked in UI responses)
                  </label>
                  <input
                    type="text"
                    value={streamUrl}
                    onChange={(e) => setStreamUrl(e.target.value)}
                    placeholder="rtsp://camera-host/stream1"
                    className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
              )}
              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={detectionEnabled}
                  onChange={(e) => setDetectionEnabled(e.target.checked)}
                  className="accent-[#00D4FF]"
                />
                <span className="text-slate-200">Enable AI Person Detection</span>
              </label>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#080F1C] hover:bg-cyan-300"
                >
                  {saving ? 'Saving...' : 'Save Camera'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Monitoring Zone Modal */}
      {zoneModalCam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl bg-[#142238] border border-slate-700 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-white">
                Configure Zone · {zoneModalCam.cameraName}
              </h3>
              <button
                type="button"
                onClick={() => setZoneModalCam(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveZone} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-[#94A3B8] mb-1">Zone Name</label>
                <input
                  type="text"
                  required
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  placeholder="Security Checkpoint Queue"
                  className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#94A3B8] mb-1">
                    Approx Area (m²)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={areaSquareMeters}
                    onChange={(e) => setAreaSquareMeters(Number(e.target.value))}
                    className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-[#94A3B8] mb-1">
                    Crowd Threshold
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={crowdThreshold}
                    onChange={(e) => setCrowdThreshold(Number(e.target.value))}
                    className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={calibrated}
                  onChange={(e) => setCalibrated(e.target.checked)}
                  className="accent-[#00D4FF]"
                />
                <span className="text-slate-200">
                  Camera perspective calibrated for physical density (persons/m²)
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setZoneModalCam(null)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#080F1C] hover:bg-cyan-300"
                >
                  {saving ? 'Saving...' : 'Save Zone'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Camera Node"
        message={`Remove "${deleteTarget?.cameraName}" from CrowdVision AI? Historical detections remain preserved in analytics.`}
        confirmLabel="Delete Camera"
        loading={deleting}
        onConfirm={handleDeleteCamera}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
