import { useState, useEffect, useRef } from 'react';
import { Camera, Upload, X, Sparkles, AlertTriangle } from 'lucide-react';

interface CameraCaptureModalProps {
  onClose: () => void;
  onCapture: (payload: {
    base64: string;
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
    note: string;
  }) => void;
}

export function CameraCaptureModal({
  onClose,
  onCapture,
}: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<
    'image/jpeg' | 'image/png' | 'image/webp'
  >('image/jpeg');
  const [note, setNote] = useState('');

  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  }

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  async function handleStartCamera() {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Live webcam is unavailable in this browser. Use Upload Image below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setIsCameraActive(true);
      setPreviewDataUrl(null);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch (err: unknown) {
      setCameraError(
        err instanceof Error
          ? `Camera permission denied or unavailable: ${err.message}`
          : 'Could not access camera.'
      );
    }
  }

  function handleSnapPhoto() {
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setMimeType('image/jpeg');
    setPreviewDataUrl(dataUrl);
    stopCameraStream();
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    stopCameraStream();
    setCameraError(null);

    const detectedType: 'image/jpeg' | 'image/png' | 'image/webp' =
      file.type === 'image/png'
        ? 'image/png'
        : file.type === 'image/webp'
          ? 'image/webp'
          : 'image/jpeg';

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMimeType(detectedType);
        setPreviewDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleAnalyze() {
    if (!previewDataUrl) return;
    const base64 = previewDataUrl.split(',')[1] ?? '';
    if (!base64) return;
    onCapture({
      base64,
      mimeType,
      note: note.trim(),
    });
  }

  return (
    <div
      className="cs-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Visual AI Capture"
    >
      <div className="cs-modal-glass">
        <div className="cs-modal-header">
          <div className="cs-modal-title-wrap">
            <Camera size={18} className="cs-inline-icon" />
            <h3>Visual AI Capture</h3>
          </div>
          <button
            type="button"
            className="cs-modal-close"
            onClick={() => {
              stopCameraStream();
              onClose();
            }}
            aria-label="Close camera capture"
          >
            <X size={18} />
          </button>
        </div>

        <p className="cs-modal-hint">
          Point your camera at a product label, receipt, or handwritten note — or
          upload an image. AI will extract fields and ask you to confirm before
          saving.
        </p>

        {cameraError && (
          <div className="cs-error-banner" role="alert">
            <AlertTriangle size={15} />
            <span>{cameraError}</span>
          </div>
        )}

        <div className="cs-capture-stage">
          {isCameraActive ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="cs-camera-video"
            />
          ) : previewDataUrl ? (
            <img
              src={previewDataUrl}
              alt="Captured preview"
              className="cs-camera-preview"
            />
          ) : (
            <div className="cs-capture-placeholder">
              <Camera size={32} />
              <span>Start live camera or upload an image</span>
            </div>
          )}
        </div>

        <div className="cs-capture-controls">
          {!isCameraActive ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleStartCamera}
            >
              <Camera size={14} />
              <span>Start Webcam</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleSnapPhoto}
            >
              <Camera size={14} />
              <span>Take Snapshot</span>
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="cs-hidden-file"
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} />
            <span>Upload Image</span>
          </button>
        </div>

        <input
          type="text"
          className="cs-input"
          placeholder="Optional note (e.g. 'Add 20 units from this label')"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <div className="cs-modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              stopCameraStream();
              onClose();
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!previewDataUrl}
            onClick={handleAnalyze}
          >
            <Sparkles size={15} />
            <span>Extract Record</span>
          </button>
        </div>
      </div>
    </div>
  );
}

