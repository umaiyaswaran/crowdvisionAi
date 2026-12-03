import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileVideo,
  Image as ImageIcon,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Upload,
  Video,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { DensityIndicator } from '../components/DensityBadge';
import { useSocket } from '../context/SocketContext';
import { api, extractApiError } from '../services/api';
import type {
  Camera as CameraType,
  DetectedBox,
  DetectionResultPayload,
  MonitoringZone,
  SettingsData,
} from '../types';

type InputMode = 'video' | 'webcam' | 'image';

export function LiveMonitoringPage() {
  const { systemHealth, refreshHealth } = useSocket();

  const [mode, setMode] = useState<InputMode>('image');
  const [cameras, setCameras] = useState<CameraType[]>([]);
  const [zones, setZones] = useState<MonitoringZone[]>([]);
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState('');

  // Video Upload state
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);

  // Webcam state
  const [webcamActive, setWebcamActive] = useState(false);

  // Detection runtime state
  const [detecting, setDetecting] = useState(false);
  const [streamRunning, setStreamRunning] = useState(false);
  const [frameNumber, setFrameNumber] = useState(0);
  const [latestResult, setLatestResult] = useState<DetectionResultPayload | null>(
    null
  );
  const [hoveredDetection, setHoveredDetection] = useState<{
    index: number;
    x: number;
    y: number;
  } | null>(null);
  const [error, setError] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const webcamRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const loopActiveRef = useRef(false);

  useEffect(() => {
    Promise.all([
      api.get('/cameras'),
      api.get('/zones'),
      api.get('/settings'),
    ])
      .then(([camRes, zoneRes, setRes]) => {
        const camList: CameraType[] = camRes.data.data || [];
        setCameras(camList);
        if (camList.length > 0) setSelectedCameraId((current) =>
          current && camList.some((camera) => camera.id === current)
            ? current
            : camList[0].id
        );
        const zList: MonitoringZone[] = zoneRes.data.data || [];
        setZones(zList);
        if (zList.length > 0) setSelectedZoneId(zList[0].id);
        setSettings(setRes.data.data || null);
      })
      .catch((err) => setError(extractApiError(err, 'Unable to load camera configuration')));
  }, []);

  const activeZone = zones.find((z) => z.id === selectedZoneId);

  const drawBoundingBoxes = useCallback(
    (
      detections: DetectedBox[],
      sourceWidth: number,
      sourceHeight: number,
      activeZone?: MonitoringZone,
      highlightedIndex?: number,
      drawAllBoxes = true
    ) => {
      const canvas = overlayCanvasRef.current;
      if (!canvas) return;
      canvas.width = sourceWidth || 960;
      canvas.height = sourceHeight || 540;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw Monitoring Zone polygon if selected
      if (activeZone && activeZone.polygonCoordinates.length >= 3) {
        ctx.save();
        ctx.beginPath();
        activeZone.polygonCoordinates.forEach(([nx, ny], idx) => {
          const px = nx * canvas.width;
          const py = ny * canvas.height;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.fillStyle = 'rgba(59, 130, 246, 0.08)';
        ctx.fill();
        ctx.restore();
      }

      // Draw each detected person bounding box
      detections.forEach((det, index) => {
        if (!drawAllBoxes && index !== highlightedIndex) return;
        const [ymin, xmin, ymax, xmax] = det.normalizedBbox;
        const x = xmin * canvas.width;
        const y = ymin * canvas.height;
        const w = (xmax - xmin) * canvas.width;
        const h = (ymax - ymin) * canvas.height;
        const isHighlighted = index === highlightedIndex;

        ctx.strokeStyle = isHighlighted ? '#FACC15' : '#00D4FF';
        ctx.lineWidth = isHighlighted ? 4 : 2.5;
        if (isHighlighted) {
          ctx.shadowColor = 'rgba(250, 204, 21, 0.9)';
          ctx.shadowBlur = 12;
        }
        ctx.strokeRect(x, y, w, h);
        ctx.shadowBlur = 0;

        const label = `person ${Math.round(det.confidence * 100)}%`;
        ctx.font = '600 12px "JetBrains Mono", monospace';
        const textWidth = ctx.measureText(label).width;
        const badgeY = Math.max(0, y - 20);
        ctx.fillStyle = isHighlighted ? '#FACC15' : '#00D4FF';
        ctx.fillRect(x, badgeY, textWidth + 10, 20);
        ctx.fillStyle = '#080F1C';
        ctx.fillText(label, x + 5, badgeY + 14);
      });
    },
    []
  );

  const clearOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  useEffect(() => {
    if (!latestResult) {
      setHoveredDetection(null);
      clearOverlay();
      return;
    }

    const detectionsAreBurnedIn =
      mode === 'video' &&
      !streamRunning &&
      Boolean(latestResult.annotatedImageBase64);
    drawBoundingBoxes(
      latestResult.detections,
      latestResult.width,
      latestResult.height,
      activeZone,
      hoveredDetection?.index,
      !detectionsAreBurnedIn
    );
  }, [
    activeZone,
    clearOverlay,
    drawBoundingBoxes,
    hoveredDetection?.index,
    latestResult,
    mode,
    streamRunning,
  ]);

  const handleViewportPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!latestResult || latestResult.detections.length === 0) {
      setHoveredDetection(null);
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const scale = Math.min(
      bounds.width / latestResult.width,
      bounds.height / latestResult.height
    );
    if (!Number.isFinite(scale) || scale <= 0) {
      setHoveredDetection(null);
      return;
    }

    const renderedWidth = latestResult.width * scale;
    const renderedHeight = latestResult.height * scale;
    const offsetX = (bounds.width - renderedWidth) / 2;
    const offsetY = (bounds.height - renderedHeight) / 2;
    const frameX = (event.clientX - bounds.left - offsetX) / scale;
    const frameY = (event.clientY - bounds.top - offsetY) / scale;
    if (
      frameX < 0 ||
      frameY < 0 ||
      frameX >= latestResult.width ||
      frameY >= latestResult.height
    ) {
      setHoveredDetection(null);
      return;
    }

    const hit = latestResult.detections
      .map((detection, index) => {
        const [top, left, bottom, right] = detection.normalizedBbox;
        const x1 = left * latestResult.width;
        const y1 = top * latestResult.height;
        const x2 = right * latestResult.width;
        const y2 = bottom * latestResult.height;
        return {
          index,
          area: (x2 - x1) * (y2 - y1),
          containsPointer: frameX >= x1 && frameX <= x2 && frameY >= y1 && frameY <= y2,
        };
      })
      .filter((detection) => detection.containsPointer)
      .sort((a, b) => a.area - b.area)[0];

    if (!hit) {
      setHoveredDetection(null);
      return;
    }

    const pointerX = event.clientX - bounds.left;
    const pointerY = event.clientY - bounds.top;
    const tooltipWidth = 224;
    const tooltipHeight = 96;
    const x = Math.min(pointerX + 14, Math.max(8, bounds.width - tooltipWidth - 8));
    const y =
      pointerY + tooltipHeight + 14 < bounds.height
        ? pointerY + 14
        : Math.max(8, pointerY - tooltipHeight - 14);
    setHoveredDetection({ index: hit.index, x, y });
  };

  const stopWebcam = useCallback(() => {
    loopActiveRef.current = false;
    setStreamRunning(false);
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (webcamRef.current) {
      webcamRef.current.srcObject = null;
    }
    setWebcamActive(false);
    api.post('/detection/stop', { cameraId: selectedCameraId }).catch(() => {});
  }, [selectedCameraId]);

  useEffect(() => {
    return () => {
      stopWebcam();
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
  }, [stopWebcam, videoPreviewUrl]);

  const sendFrameForDetection = useCallback(
    async (dataUrl: string, sourceType: 'webcam' | 'video-frame', width: number, height: number) => {
      const resp = await api.post('/detection/frame', {
        imageBase64: dataUrl,
        cameraId: selectedCameraId,
        sourceType,
        confidence: settings?.confidenceThreshold ?? 0.15,
      });
      const result: DetectionResultPayload = resp.data.data;
      setLatestResult(result);
      setFrameNumber((n) => n + 1);
      return result;
    },
    [selectedCameraId, settings, drawBoundingBoxes, activeZone]
  );

  // 1. IMAGE / SAMPLE CCTV FRAME DETECTION
  const handleRunImageDetection = async () => {
    setError('');
    if (!selectedCameraId) {
      setError('Add and select a camera before running detection.');
      return;
    }
    setDetecting(true);
    try {
      let fileToSend = selectedImageFile;
      if (!fileToSend) {
        setError('Select an image file first.');
        setDetecting(false);
        return;
      }

      const form = new FormData();
      form.append('image', fileToSend);
      form.append('cameraId', selectedCameraId);
      form.append('confidence', String(settings?.confidenceThreshold ?? 0.15));

      const resp = await api.post('/detection/image', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const result: DetectionResultPayload = resp.data.data;
      setLatestResult(result);
      setFrameNumber((n) => n + 1);
    } catch (err) {
      setError(extractApiError(err, 'Failed to run image detection'));
    } finally {
      setDetecting(false);
    }
  };

  // 2. WEBCAM START + FRAME LOOP
  const handleStartWebcam = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 960 }, height: { ideal: 540 } },
        audio: false,
      });
      mediaStreamRef.current = stream;
      if (webcamRef.current) {
        webcamRef.current.srcObject = stream;
        await webcamRef.current.play();
      }
      setWebcamActive(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Camera permission denied or unavailable: ${err.message}`
          : 'Unable to access browser webcam'
      );
    }
  };

  const runVideoElementLoop = async (videoEl: HTMLVideoElement) => {
    if (!selectedCameraId) {
      setError('Add and select a camera before running detection.');
      return;
    }
    loopActiveRef.current = true;
    setStreamRunning(true);
    await api.post('/detection/start', { cameraId: selectedCameraId }).catch(() => {});

    const intervalMs = settings?.detectionIntervalMs ?? 1200;

    while (loopActiveRef.current) {
      if (videoEl.readyState >= 2 && !videoEl.paused && !videoEl.ended) {
        const capCanvas = captureCanvasRef.current || document.createElement('canvas');
        captureCanvasRef.current = capCanvas;
        const w = videoEl.videoWidth || 640;
        const h = videoEl.videoHeight || 360;
        capCanvas.width = w;
        capCanvas.height = h;
        const ctx = capCanvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(videoEl, 0, 0, w, h);
          const dataUrl = capCanvas.toDataURL('image/jpeg', 0.8);
          try {
            await sendFrameForDetection(dataUrl, 'webcam', w, h);
          } catch (err) {
            setError(extractApiError(err, 'Detection interrupted'));
            loopActiveRef.current = false;
            setStreamRunning(false);
            break;
          }
        }
      }
      await new Promise((r) => setTimeout(r, intervalMs));
    }

    await api.post('/detection/stop', { cameraId: selectedCameraId }).catch(() => {});
  };

  const seekVideoTo = (videoEl: HTMLVideoElement, time: number): Promise<void> => {
    if (Math.abs(videoEl.currentTime - time) < 0.01) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      const cleanup = () => {
        window.clearTimeout(timeoutId);
        videoEl.removeEventListener('seeked', onSeeked);
        videoEl.removeEventListener('error', onError);
      };
      const onSeeked = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error('Unable to read the selected video frame.'));
      };
      const timeoutId = window.setTimeout(() => {
        cleanup();
        reject(new Error('Timed out while reading a video frame.'));
      }, 10000);

      videoEl.addEventListener('seeked', onSeeked, { once: true });
      videoEl.addEventListener('error', onError, { once: true });
      videoEl.currentTime = time;
    });
  };

  const runUploadedVideoDetection = async (videoEl: HTMLVideoElement) => {
    if (!selectedCameraId) {
      setError('Add and select a camera before running detection.');
      return;
    }

    loopActiveRef.current = true;
    setStreamRunning(true);
    videoEl.pause();

    try {
      if (videoEl.readyState < 1) {
        await new Promise<void>((resolve, reject) => {
          const onLoadedMetadata = () => {
            cleanup();
            resolve();
          };
          const onError = () => {
            cleanup();
            reject(new Error('Unable to load the selected video.'));
          };
          const cleanup = () => {
            videoEl.removeEventListener('loadedmetadata', onLoadedMetadata);
            videoEl.removeEventListener('error', onError);
          };
          videoEl.addEventListener('loadedmetadata', onLoadedMetadata, { once: true });
          videoEl.addEventListener('error', onError, { once: true });
        });
      }

      const duration = videoEl.duration;
      if (!Number.isFinite(duration) || duration <= 0) {
        throw new Error('Unable to determine the selected video duration.');
      }

      await api.post('/detection/start', { cameraId: selectedCameraId }).catch(() => {});

      const sampleCount = Math.min(12, Math.max(1, Math.ceil(duration)));
      const lastSampleTime = Math.max(0, duration - 0.05);
      const canvas = captureCanvasRef.current || document.createElement('canvas');
      captureCanvasRef.current = canvas;
      const width = videoEl.videoWidth || 640;
      const height = videoEl.videoHeight || 360;
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Unable to capture video frames in this browser.');
      }

      for (let index = 0; index < sampleCount && loopActiveRef.current; index += 1) {
        const time =
          sampleCount === 1 ? 0 : (lastSampleTime * index) / (sampleCount - 1);
        await seekVideoTo(videoEl, time);
        if (!loopActiveRef.current) break;
        context.drawImage(videoEl, 0, 0, width, height);
        await sendFrameForDetection(
          canvas.toDataURL('image/jpeg', 0.8),
          'video-frame',
          width,
          height
        );
      }
    } catch (err) {
      setError(extractApiError(err, 'Video detection failed'));
    } finally {
      loopActiveRef.current = false;
      setStreamRunning(false);
      await api.post('/detection/stop', { cameraId: selectedCameraId }).catch(() => {});
    }
  };

  // 3. VIDEO UPLOAD HANDLERS
  const handleSelectVideo = (file: File) => {
    setError('');
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['mp4', 'avi', 'mov'].includes(ext)) {
      setError('Unsupported video format. Please upload MP4, AVI, or MOV.');
      return;
    }
    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
    setUploadProgress(0);
    setLatestResult(null);
    clearOverlay();
  };

  const handleStartVideoDetection = async () => {
    if (!selectedCameraId) {
      setError('Add and select a camera before running detection.');
      return;
    }
    if (!videoFile) {
      setError('Upload an MP4, AVI, or MOV video file first.');
      return;
    }
    setError('');

    if (videoRef.current) {
      setUploadProgress(100);
      await runUploadedVideoDetection(videoRef.current);
    }
  };

  const handleStopDetection = () => {
    loopActiveRef.current = false;
    setStreamRunning(false);
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
    api.post('/detection/stop', { cameraId: selectedCameraId }).catch(() => {});
  };

  const handleReset = () => {
    handleStopDetection();
    clearOverlay();
    setLatestResult(null);
    setFrameNumber(0);
    setError('');
    setUploadProgress(0);
  };

  const pythonOnline = Boolean(systemHealth?.ai.pythonYoloConnected);

  const physicalEstimate =
    activeZone && latestResult
      ? (latestResult.peopleCount / Math.max(1, activeZone.areaSquareMeters)).toFixed(3)
      : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-6"
    >
      {/* Header & Source Mode Switcher */}
      <div className="flex flex-col gap-4 rounded-xl bg-[#142238] border border-slate-800/80 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Live Crowd Monitoring
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Real-time person detection, bounding boxes, and zone density classification
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-[#101B2C] p-1">
            <button
              type="button"
              onClick={() => {
                stopWebcam();
                handleReset();
                setMode('image');
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'image'
                  ? 'bg-[#00D4FF] text-[#080F1C]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Image / CCTV Frame</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopWebcam();
                handleReset();
                setMode('video');
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'video'
                  ? 'bg-[#00D4FF] text-[#080F1C]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <FileVideo className="h-3.5 w-3.5" />
              <span>Upload CCTV Video</span>
            </button>
            <button
              type="button"
              onClick={() => {
                handleReset();
                setMode('webcam');
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'webcam'
                  ? 'bg-[#00D4FF] text-[#080F1C]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Video className="h-3.5 w-3.5" />
              <span>Webcam Live</span>
            </button>
          </div>
        </div>
      </div>

      {/* Honest AI Service Connection Banner */}
      {!pythonOnline && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#F59E0B] mt-0.5" />
            <div>
              <p className="font-semibold text-white">
                Python YOLOv8 Service Disconnected ({systemHealth?.ai.pythonYoloUrl || 'http://localhost:8000'})
              </p>
              <p className="mt-0.5 text-amber-200/90">
                Start the Python FastAPI YOLOv8 service (ai-service/main.py) to enable person detection.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => refreshHealth()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/15 px-3 py-1.5 font-medium text-amber-100 hover:bg-amber-500/25"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry YOLOv8</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-xs text-red-200">
          {error}
        </div>
      )}

      {cameras.length === 0 && (
        <div className="rounded-xl border border-slate-700 bg-[#142238] p-4 text-xs text-[#94A3B8]">
          No cameras are configured. <Link to="/cameras" className="text-[#00D4FF] hover:underline">Add a camera</Link> before running detections.
        </div>
      )}

      {/* Main Split: Video Viewport + Real-Time Detection Info Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 Columns: Video Viewport & Controls */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-4">
            {/* Viewport Frame */}
            <div
              className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#080F1C] border border-slate-800"
              onPointerMove={handleViewportPointerMove}
              onPointerLeave={() => setHoveredDetection(null)}
            >
              {mode === 'image' && (
                <>
                  {imagePreviewUrl ? (
                    <img
                      src={imagePreviewUrl}
                      alt="Surveillance frame preview"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                      <ImageIcon className="mb-3 h-10 w-10 text-[#00D4FF]" />
                      <p className="text-sm font-medium text-white">No frame selected</p>
                      <p className="mt-1 text-xs text-[#94A3B8]">
                        Upload a CCTV frame to run YOLO person detection.
                      </p>
                    </div>
                  )}
                </>
              )}

              {mode === 'video' && (
                <>
                  {latestResult?.annotatedImageBase64 && !streamRunning && (
                    <img
                      src={`data:image/jpeg;base64,${latestResult.annotatedImageBase64}`}
                      alt="Last processed CCTV video frame"
                      className="h-full w-full object-contain"
                    />
                  )}
                  {videoPreviewUrl ? (
                    <video
                      ref={videoRef}
                      src={videoPreviewUrl}
                      controls
                      muted
                      playsInline
                      className={`h-full w-full object-contain ${
                        latestResult?.annotatedImageBase64 && !streamRunning ? 'hidden' : ''
                      }`}
                    />
                  ) : (
                    <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center p-6 text-center hover:bg-[#101B2C]/60 transition-colors">
                      <Upload className="h-10 w-10 text-[#00D4FF] mb-3" />
                      <p className="text-sm font-medium text-white">
                        Drop CCTV video here or click to browse
                      </p>
                      <p className="mt-1 text-xs text-[#94A3B8]">
                        Supports MP4, AVI, and MOV formats
                      </p>
                      <input
                        type="file"
                        accept=".mp4,.avi,.mov,video/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleSelectVideo(file);
                        }}
                      />
                    </label>
                  )}
                </>
              )}

              {mode === 'webcam' && (
                <>
                  <video
                    ref={webcamRef}
                    muted
                    playsInline
                    className={`h-full w-full object-contain ${
                      webcamActive ? 'block' : 'hidden'
                    }`}
                  />
                  {!webcamActive && (
                    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                      <Camera className="h-10 w-10 text-[#00D4FF] mb-3" />
                      <p className="text-sm font-medium text-white">
                        Browser Webcam Feed Inactive
                      </p>
                      <p className="mt-1 text-xs text-[#94A3B8]">
                        Click Start Webcam to request camera permission and stream frames to the AI detector.
                      </p>
                    </div>
                  )}
                </>
              )}

              <canvas
                ref={overlayCanvasRef}
                className="pointer-events-none absolute inset-0 h-full w-full object-contain"
              />

              {hoveredDetection && latestResult && (
                <div
                  role="tooltip"
                  className="pointer-events-none absolute z-20 w-56 rounded-lg border border-amber-300/60 bg-[#080F1C]/95 p-3 text-xs shadow-xl"
                  style={{ left: hoveredDetection.x, top: hoveredDetection.y }}
                >
                  {(() => {
                    const detection = latestResult.detections[hoveredDetection.index];
                    if (!detection) return null;
                    const [x1, y1, x2, y2] = detection.bbox;
                    return (
                      <>
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="font-semibold text-amber-200">
                            Person #{hoveredDetection.index + 1}
                          </span>
                          <span className="font-mono text-amber-100">
                            {(detection.confidence * 100).toFixed(1)}% confidence
                          </span>
                        </div>
                        <p className="font-mono text-slate-300">
                          Box: ({x1}, {y1}) – ({x2}, {y2})
                        </p>
                        <p className="font-mono text-slate-400">
                          Size: {Math.max(0, x2 - x1)} × {Math.max(0, y2 - y1)} px
                        </p>
                      </>
                    );
                  })()}
                </div>
              )}

              {/* Live Overlay HUD */}
              <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2 rounded-lg bg-[#080F1C]/85 border border-slate-700/70 px-3 py-1.5 text-xs">
                <span className="font-mono font-semibold text-[#00D4FF] tabular-nums">
                  {latestResult ? `${latestResult.peopleCount} people` : 'Standby'}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-mono text-slate-300 tabular-nums">
                  {latestResult ? `${latestResult.fps} FPS` : '0 FPS'}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-mono text-slate-400 tabular-nums">
                  Frame #{frameNumber}
                </span>
              </div>
            </div>

            {/* Mode-Specific Controls */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              {mode === 'image' && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-[#101B2C] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors">
                    <Upload className="h-3.5 w-3.5 text-[#00D4FF]" />
                    <span>Upload Frame</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setSelectedImageFile(f);
                          setImagePreviewUrl(URL.createObjectURL(f));
                          setLatestResult(null);
                          clearOverlay();
                        }
                      }}
                    />
                  </label>

                </div>
              )}

              {mode === 'video' && (
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-[#101B2C] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors">
                    <Upload className="h-3.5 w-3.5 text-[#00D4FF]" />
                    <span>Browse Video</span>
                    <input
                      type="file"
                      accept=".mp4,.avi,.mov,video/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleSelectVideo(f);
                      }}
                    />
                  </label>
                  {videoFile && (
                    <span className="text-xs text-[#94A3B8] truncate max-w-[200px]">
                      {videoFile.name}
                    </span>
                  )}
                  {uploadProgress > 0 && (
                    <span className="font-mono text-xs text-[#00D4FF] tabular-nums">
                      {uploadProgress}%
                    </span>
                  )}
                </div>
              )}

              {mode === 'webcam' && (
                <div className="flex flex-wrap items-center gap-2">
                  {!webcamActive ? (
                    <button
                      type="button"
                      onClick={handleStartWebcam}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#101B2C] px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      <Camera className="h-3.5 w-3.5 text-[#00D4FF]" />
                      <span>Start Webcam</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopWebcam}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#101B2C] px-3 py-2 text-xs font-medium text-red-300 hover:bg-slate-800"
                    >
                      <Square className="h-3.5 w-3.5" />
                      <span>Stop Webcam</span>
                    </button>
                  )}
                </div>
              )}

              {/* Primary Start / Stop / Reset Buttons */}
              <div className="flex items-center gap-2">
                {mode === 'image' ? (
                  <button
                    type="button"
                    onClick={handleRunImageDetection}
                    disabled={detecting}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#080F1C] hover:bg-cyan-300 transition-colors disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{detecting ? 'Detecting...' : 'Run Person Detection'}</span>
                  </button>
                ) : !streamRunning ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (mode === 'webcam') {
                        if (webcamRef.current && webcamActive) {
                          runVideoElementLoop(webcamRef.current);
                        } else {
                          setError('Start the browser webcam first.');
                        }
                      } else {
                        handleStartVideoDetection();
                      }
                    }}
                    disabled={detecting}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#080F1C] hover:bg-cyan-300 transition-colors disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{detecting ? 'Processing...' : 'Start Detection'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopDetection}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white hover:bg-red-600 transition-colors"
                  >
                    <Square className="h-3.5 w-3.5" />
                    <span>Stop Detection</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-[#94A3B8] hover:bg-slate-800 hover:text-white transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Real-Time Detection Info & Zone Density */}
        <div className="space-y-4">
          <div className="rounded-xl bg-[#142238] border border-slate-800/80 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">
                Real-Time Telemetry
              </h2>
              <span className="text-xs font-mono text-[#94A3B8]">
                {streamRunning || detecting ? 'Processing' : 'Ready'}
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Camera Feed Assignment
              </label>
              <select
                value={selectedCameraId}
                onChange={(e) => setSelectedCameraId(e.target.value)}
                disabled={cameras.length === 0}
                className="w-full rounded-lg bg-[#101B2C] border border-slate-700 px-3 py-2 text-xs text-white focus:border-[#00D4FF] focus:outline-none"
              >
                {cameras.length === 0 && <option value="">No cameras configured</option>}
                {cameras.map((cam) => (
                  <option key={cam.id} value={cam.id}>
                    {cam.cameraName} ({cam.location})
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-lg bg-[#101B2C] border border-slate-800 p-4">
              <span className="text-xs text-[#94A3B8]">Detected People</span>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-mono text-3xl font-bold text-white tabular-nums">
                  {latestResult?.peopleCount ?? 0}
                </span>
                <DensityIndicator level={latestResult?.densityLevel || 'low'} />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-800 pt-3 text-xs">
                <div>
                  <span className="block text-[#94A3B8]">Confidence</span>
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {latestResult
                      ? `${(latestResult.averageConfidence * 100).toFixed(1)}%`
                      : '0.0%'}
                  </span>
                </div>
                <div>
                  <span className="block text-[#94A3B8]">Processing FPS</span>
                  <span className="font-mono font-semibold text-[#00D4FF] tabular-nums">
                    {latestResult?.fps ?? 0} fps
                  </span>
                </div>
              </div>
              {latestResult && (
                <div className="mt-3 border-t border-slate-800 pt-2 text-[11px] text-[#94A3B8]">
                  Engine: <span className="text-slate-200">{latestResult.engine}</span> ·{' '}
                  {new Date(latestResult.timestamp).toLocaleTimeString()}
                </div>
              )}
            </div>

            {/* Monitoring Zone & Calibrated Physical Density Estimate */}
            <div className="rounded-lg bg-[#101B2C] border border-slate-800 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">
                  Monitoring Zone Density
                </span>
                <CheckCircle2 className="h-3.5 w-3.5 text-[#3B82F6]" />
              </div>

              <select
                value={selectedZoneId}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                className="w-full rounded-lg bg-[#080F1C] border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:border-[#00D4FF] focus:outline-none"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.zoneName} ({z.areaSquareMeters} m²)
                  </option>
                ))}
              </select>

              {activeZone && (
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-[#94A3B8]">
                    <span>Configured Threshold:</span>
                    <span className="font-mono text-white tabular-nums">
                      {activeZone.crowdThreshold} people
                    </span>
                  </div>
                  <div className="flex justify-between text-[#94A3B8]">
                    <span>Physical Estimate:</span>
                    <span className="font-mono text-[#00D4FF] tabular-nums">
                      {physicalEstimate ? `${physicalEstimate} persons/m²` : '—'}
                    </span>
                  </div>
                  <p className="pt-1 text-[11px] leading-snug text-amber-300/90">
                    {activeZone.calibrated
                      ? 'Zone area calibrated for spatial density estimation.'
                      : 'Approximate estimate only — perspective camera calibration required for exact persons/m².'}
                  </p>
                </div>
              )}
            </div>

            {/* Individual Detections List */}
            <div>
              <h3 className="text-xs font-semibold text-[#94A3B8] mb-2">
                Detected Person Bounding Boxes ({latestResult?.detections.length ?? 0})
              </h3>
              <div className="max-h-44 overflow-y-auto space-y-1.5">
                {!latestResult || latestResult.detections.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Run detection on a frame, video, or webcam stream to inspect bounding boxes.
                  </p>
                ) : (
                  latestResult.detections.map((d, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-md bg-[#101B2C] px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-mono text-slate-200">
                        person #{idx + 1}
                      </span>
                      <span className="font-mono text-[#00D4FF] tabular-nums">
                        {(d.confidence * 100).toFixed(1)}%
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
