import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Layers, RefreshCw, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { api, extractApiError } from '../services/api';
import type { Camera, MonitoringZone } from '../types';

interface HeatmapApiResponse {
  cameraId: string;
  pythonHeatmap: {
    overlayImageBase64: string;
    heatmapOnlyBase64: string;
    framesAccumulated: number;
  } | null;
  spatialBuffer: {
    points: Array<{ x: number; y: number; weight: number; timestamp: number }>;
    lastFrameDataUrl: string | null;
    width: number;
    height: number;
    framesAccumulated: number;
    updatedAt: string;
  } | null;
  zones: MonitoringZone[];
  hasData: boolean;
}

export function HeatmapPage() {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [alpha, setAlpha] = useState(0.55);
  const [showZones, setShowZones] = useState(true);
  const [timeWindowMinutes, setTimeWindowMinutes] = useState(60);
  const [heatmapData, setHeatmapData] = useState<HeatmapApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    api
      .get('/cameras')
      .then((res) => {
        const list: Camera[] = res.data.data || [];
        setCameras(list);
        if (list.length > 0) setSelectedCameraId(list[0].id);
      })
      .catch((err) => setError(extractApiError(err, 'Unable to load cameras')));
  }, []);

  const loadHeatmap = useCallback(async () => {
    if (!selectedCameraId) {
      setHeatmapData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const resp = await api.get(
        `/heatmap/${encodeURIComponent(selectedCameraId)}?alpha=${alpha}`
      );
      setHeatmapData(resp.data.data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load camera heatmap'));
    } finally {
      setLoading(false);
    }
  }, [selectedCameraId, alpha]);

  useEffect(() => {
    loadHeatmap();
  }, [loadHeatmap]);

  // Render composite thermal canvas whenever data, opacity, or zone toggles change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !heatmapData) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 960;
    const height = 540;
    canvas.width = width;
    canvas.height = height;

    const drawOverlay = (bgImg?: HTMLImageElement) => {
      ctx.clearRect(0, 0, width, height);
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, width, height);
      } else {
        ctx.fillStyle = '#080F1C';
        ctx.fillRect(0, 0, width, height);
      }

      // If Python OpenCV produced an exact overlay image, use it directly
      if (heatmapData.pythonHeatmap?.overlayImageBase64) {
        const pyImg = new Image();
        pyImg.onload = () => {
          ctx.drawImage(pyImg, 0, 0, width, height);
          drawZones();
        };
        pyImg.src = `data:image/jpeg;base64,${heatmapData.pythonHeatmap.overlayImageBase64}`;
        return;
      }

      // Otherwise render multi-frame accumulated Gaussian thermal hotspots
      const cutoff = Date.now() - timeWindowMinutes * 60_000;
      const points = (heatmapData.spatialBuffer?.points || []).filter(
        (p) => p.timestamp >= cutoff
      );

      if (points.length > 0) {
        const heatCanvas = document.createElement('canvas');
        heatCanvas.width = width;
        heatCanvas.height = height;
        const hctx = heatCanvas.getContext('2d');
        if (hctx) {
          for (const pt of points) {
            const px = pt.x * width;
            const py = pt.y * height;
            const radius = 58;
            const grad = hctx.createRadialGradient(px, py, 4, px, py, radius);
            grad.addColorStop(0, `rgba(239, 68, 68, ${0.55 * pt.weight})`);
            grad.addColorStop(0.45, `rgba(245, 158, 11, ${0.38 * pt.weight})`);
            grad.addColorStop(0.8, `rgba(34, 197, 94, ${0.2 * pt.weight})`);
            grad.addColorStop(1, 'rgba(34, 197, 94, 0)');
            hctx.fillStyle = grad;
            hctx.beginPath();
            hctx.arc(px, py, radius, 0, Math.PI * 2);
            hctx.fill();
          }
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.drawImage(heatCanvas, 0, 0);
          ctx.restore();
        }
      }

      drawZones();
    };

    const drawZones = () => {
      if (!showZones || !heatmapData.zones) return;
      for (const z of heatmapData.zones) {
        if (z.polygonCoordinates.length < 3) continue;
        ctx.save();
        ctx.beginPath();
        z.polygonCoordinates.forEach(([nx, ny], idx) => {
          if (idx === 0) ctx.moveTo(nx * width, ny * height);
          else ctx.lineTo(nx * width, ny * height);
        });
        ctx.closePath();
        ctx.strokeStyle = '#00D4FF';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.fillStyle = 'rgba(0, 212, 255, 0.08)';
        ctx.fill();
        ctx.font = '600 13px "DM Sans", sans-serif';
        ctx.fillStyle = '#00D4FF';
        ctx.fillText(
          `${z.zoneName} (${z.areaSquareMeters} m²)`,
          z.polygonCoordinates[0][0] * width + 8,
          z.polygonCoordinates[0][1] * height + 20
        );
        ctx.restore();
      }
    };

    const lastFrameDataUrl = heatmapData.spatialBuffer?.lastFrameDataUrl;
    if (!lastFrameDataUrl) {
      drawOverlay();
      return;
    }

    const img = new Image();
    img.onload = () => drawOverlay(img);
    img.onerror = () => drawOverlay();
    img.src = lastFrameDataUrl;
  }, [heatmapData, alpha, showZones, timeWindowMinutes]);

  const handleDownloadHeatmap = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `crowdvision-heatmap-${selectedCameraId}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleResetHeatmap = async () => {
    await api.delete(`/heatmap/${encodeURIComponent(selectedCameraId)}`);
    setConfirmResetOpen(false);
    await loadHeatmap();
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
            Crowd Concentration Heatmap
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Multi-frame spatial density accumulation (Red: High · Yellow: Medium · Green: Low)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadHeatmap}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#101B2C] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#101B2C] px-3 py-2 text-xs font-medium text-red-300 hover:bg-slate-800"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Heatmap</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadHeatmap}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#080F1C] hover:bg-cyan-300"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download PNG</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <div className="lg:col-span-3 rounded-xl bg-[#142238] border border-slate-800/80 p-4">
          <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#080F1C] border border-slate-800">
            <canvas
              ref={canvasRef}
              className="h-full w-full object-contain"
            />
          </div>
          {!heatmapData?.hasData && (
            <p className="mt-3 text-xs text-[#F59E0B]">
              No live detection points accumulated for this camera yet. Run detection on Live Monitoring to populate real thermal concentration hotspots.
            </p>
          )}
        </div>

        {/* Heatmap Controls */}
        <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5 space-y-5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#00D4FF]" />
            <h2 className="font-display text-base font-semibold text-white">
              Overlay Controls
            </h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Camera Source
            </label>
            <select
              value={selectedCameraId}
              onChange={(e) => setSelectedCameraId(e.target.value)}
              disabled={cameras.length === 0}
              className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-xs text-white focus:border-[#00D4FF] focus:outline-none"
            >
              {cameras.length === 0 && <option value="">No cameras configured</option>}
              {cameras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.cameraName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[#94A3B8]">Heatmap Opacity</span>
              <span className="font-mono text-[#00D4FF] tabular-nums">
                {Math.round(alpha * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.15}
              max={0.95}
              step={0.05}
              value={alpha}
              onChange={(e) => setAlpha(Number(e.target.value))}
              className="w-full accent-[#00D4FF]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Time Window Filter
            </label>
            <select
              value={timeWindowMinutes}
              onChange={(e) => setTimeWindowMinutes(Number(e.target.value))}
              className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-xs text-white"
            >
              <option value={15}>Last 15 minutes</option>
              <option value={60}>Last 1 hour</option>
              <option value={360}>Last 6 hours</option>
              <option value={1440}>Last 24 hours</option>
            </select>
          </div>

          <label className="flex items-center justify-between rounded-lg bg-[#101B2C] p-3 text-xs cursor-pointer">
            <span className="text-slate-200">Show Detection Zones</span>
            <input
              type="checkbox"
              checked={showZones}
              onChange={(e) => setShowZones(e.target.checked)}
              className="accent-[#00D4FF]"
            />
          </label>

          <div className="rounded-lg bg-[#101B2C] p-3 space-y-2 text-xs">
            <p className="font-medium text-white">Thermal Legend</p>
            <div className="h-2.5 w-full rounded-full bg-gradient-to-r from-[#22C55E] via-[#F59E0B] to-[#EF4444]" />
            <div className="flex justify-between text-[11px] text-[#94A3B8]">
              <span>Low</span>
              <span>Medium</span>
              <span>High</span>
            </div>
            <p className="pt-1 text-[11px] text-[#94A3B8]">
              Accumulated Frames:{' '}
              <span className="font-mono text-white tabular-nums">
                {heatmapData?.pythonHeatmap?.framesAccumulated ??
                  heatmapData?.spatialBuffer?.framesAccumulated ??
                  0}
              </span>
            </p>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Clear Accumulated Heatmap"
        message="This will clear all accumulated spatial detection points for the selected camera. New points will begin recording on the next detection run."
        confirmLabel="Clear Heatmap"
        onConfirm={handleResetHeatmap}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </motion.div>
  );
}
