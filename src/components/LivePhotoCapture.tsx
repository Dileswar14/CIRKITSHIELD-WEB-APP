import { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { EvidencePhoto } from '../types/hazard';

interface LivePhotoCaptureProps {
  label: string;
  helperText: string;
  value?: EvidencePhoto;
  onChange: (photo: EvidencePhoto | undefined) => void;
  /** Optional demo sample image path for quick testing without a camera */
  sampleDemoPhotoUrl?: string;
  sampleDemoCaption?: string;
}

function compressImageToDataUrl(
  source: HTMLVideoElement | HTMLImageElement,
  naturalWidth: number,
  naturalHeight: number
): string {
  const maxWidth = 720;
  const scale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;
  const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
  let encoded = canvas.toDataURL('image/jpeg', 0.65);
  if (encoded.length > 220000) {
    encoded = canvas.toDataURL('image/jpeg', 0.45);
  }
  return encoded;
}

export function LivePhotoCapture({
  label,
  helperText,
  value,
  onChange,
  sampleDemoPhotoUrl,
  sampleDemoCaption,
}: LivePhotoCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [caption, setCaption] = useState(value?.caption ?? '');

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraOpen]);

  const handleOpenCamera = async () => {
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Live camera preview is not supported in this browser. Use Upload / Mobile Camera below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
    } catch {
      setCameraError(
        'Camera permission denied or no camera device detected. You can still upload a photo below.'
      );
    }
  };

  const handleCaptureSnap = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const dataUrl = compressImageToDataUrl(
      video,
      video.videoWidth,
      video.videoHeight
    );
    stopCameraStream();

    if (dataUrl) {
      onChange({
        dataUrl,
        capturedAt: new Date().toISOString(),
        source: 'live_camera',
        caption: caption.trim() || undefined,
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCameraError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setCameraError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const dataUrl = compressImageToDataUrl(
          img,
          img.naturalWidth,
          img.naturalHeight
        );
        if (dataUrl) {
          onChange({
            dataUrl,
            capturedAt: new Date().toISOString(),
            source: 'file_upload',
            caption: caption.trim() || undefined,
          });
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCaptionUpdate = (nextCaption: string) => {
    setCaption(nextCaption);
    if (value) {
      onChange({
        ...value,
        caption: nextCaption.trim() || undefined,
      });
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-[#011C4A] dark:text-slate-100">{label}</span>
        {sampleDemoPhotoUrl && !value && !cameraOpen && (
          <button
            type="button"
            onClick={() =>
              onChange({
                dataUrl: sampleDemoPhotoUrl,
                capturedAt: new Date().toISOString(),
                source: 'demo_sample',
                caption: sampleDemoCaption,
              })
            }
            className="text-xs font-medium text-[#0064FE] dark:text-blue-400 hover:underline cursor-pointer"
          >
            Load sample demo photo
          </button>
        )}
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{helperText}</p>

      {/* Hidden File Input with Mobile Rear Camera Support */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
        aria-label={label}
      />

      {cameraOpen ? (
        <div className="rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-[#011C4A] space-y-0">
          <div className="relative aspect-[4/3] bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={stopCameraStream}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-[#F3F6FB] dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </button>
            <button
              type="button"
              onClick={handleCaptureSnap}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-lg cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Capture Live Photo</span>
            </button>
          </div>
        </div>
      ) : value ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F6FB] dark:bg-slate-800 overflow-hidden">
          <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-900 relative">
            <img
              src={value.dataUrl}
              alt={value.caption || label}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-3.5 space-y-2.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>
                Source:{' '}
                <strong className="text-[#011C4A] dark:text-slate-100">
                  {value.source === 'live_camera'
                    ? 'Live Camera Capture'
                    : value.source === 'demo_sample'
                      ? 'Demo Sample Photo'
                      : 'Uploaded Image'}
                </strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenCamera}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0064FE] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>Retake</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChange(undefined)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF6500] dark:text-orange-400 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            </div>

            <input
              type="text"
              value={caption}
              onChange={(e) => handleCaptionUpdate(e.target.value)}
              placeholder="Optional photo note (e.g., Taken from opposite side of road)"
              className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#011C4A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleOpenCamera}
            className="flex items-center justify-center gap-2 h-11 px-4 rounded-lg border border-[#0064FE] dark:border-blue-500 bg-[#0064FE]/5 dark:bg-[#0064FE]/15 hover:bg-[#0064FE]/10 dark:hover:bg-[#0064FE]/25 text-xs font-semibold text-[#0064FE] dark:text-blue-400 transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            <span>Click Live Photo (Camera)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 h-11 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-[#F3F6FB] dark:hover:bg-slate-800 text-xs font-semibold text-[#011C4A] dark:text-slate-100 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#0064FE] dark:text-blue-400" aria-hidden="true" />
            <span>Upload Photo from Device</span>
          </button>
        </div>
      )}

      {cameraError && (
        <p role="alert" className="text-xs text-[#FF6500] dark:text-orange-400 font-medium">
          {cameraError}
        </p>
      )}
    </div>
  );
}
