import React, { useRef, useState, useEffect } from 'react';
import { Camera, RefreshCw, Upload, Image as ImageIcon, AlertCircle } from 'lucide-react';

interface CameraCaptureProps {
  onCapture: (photoDataUrl: string) => void;
  label: string;
}

export default function CameraCapture({ onCapture, label }: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Stop camera stream on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  const startCamera = async () => {
    setError(null);
    setCapturedPhoto(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }, // Default to back camera on mobile (perfect for packages!)
        audio: false,
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setCameraActive(true);
    } catch (err: any) {
      console.error("Camera error: ", err);
      setError("Não foi possível acessar a câmera. Usando fallback de upload de arquivo.");
      setCameraActive(false);
    }
  };

  const compressImage = (rawDataUrl: string, callback: (compressed: string) => void) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        let width = img.width;
        let height = img.height;
        const maxDim = 640;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);
        // Compress to 0.7 quality for JPEG (results in approx ~40KB - 80KB)
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.7);
        callback(compressedUrl);
      } else {
        callback(rawDataUrl);
      }
    };
    img.onerror = () => {
      callback(rawDataUrl);
    };
    img.src = rawDataUrl;
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (context) {
        // Calculate downscaled dimensions directly from video frame
        let width = video.videoWidth || 640;
        let height = video.videoHeight || 480;
        const maxDim = 640;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        context.drawImage(video, 0, 0, width, height);
        
        // Quality 0.70 jpeg guarantees tiny weight (~50kb) while keeping full legibility
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        setCapturedPhoto(dataUrl);
        onCapture(dataUrl);
        
        // Stop the stream
        stopCamera();
      }
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setCameraActive(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const rawDataUrl = reader.result as string;
        compressImage(rawDataUrl, (compressed) => {
          setCapturedPhoto(compressed);
          onCapture(compressed);
        });
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 shadow-sm" id="camera-capture-container">
      <span className="block text-sm font-medium text-slate-700 mb-2">{label}</span>
      
      {/* Photo Preview or Camera Viewfinder */}
      <div className="relative aspect-video w-full max-w-md mx-auto bg-slate-800 rounded-lg overflow-hidden flex items-center justify-center border border-slate-300">
        {capturedPhoto ? (
          <div className="relative w-full h-full">
            <img 
              src={capturedPhoto} 
              alt="Capturada" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute bottom-2 right-2 bg-emerald-500 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1 shadow">
              <ImageIcon className="w-3.5 h-3.5" /> Foto Salva
            </div>
          </div>
        ) : cameraActive ? (
          <video 
            ref={videoRef} 
            autoPlay 
            playsInline 
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="text-center p-4 text-slate-400 flex flex-col items-center gap-2">
            <Camera className="w-12 h-12 stroke-1" />
            <p className="text-xs">Câmera desativada</p>
          </div>
        )}
      </div>

      {/* Control Buttons */}
      <div className="mt-4 flex flex-wrap gap-2 justify-center">
        {!capturedPhoto && !cameraActive && (
          <button
            type="button"
            id="btn-start-camera"
            onClick={startCamera}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition shadow-sm active:scale-95"
          >
            <Camera className="w-4 h-4" /> Abrir Câmera
          </button>
        )}

        {cameraActive && (
          <button
            type="button"
            id="btn-capture"
            onClick={capturePhoto}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition shadow-sm animate-pulse"
          >
            <Camera className="w-4 h-4" /> Tirar Foto
          </button>
        )}

        {(cameraActive || capturedPhoto) && (
          <button
            type="button"
            id="btn-reset-camera"
            onClick={() => {
              stopCamera();
              startCamera();
            }}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition"
          >
            <RefreshCw className="w-4 h-4" /> {capturedPhoto ? "Tirar Outra" : "Reiniciar Câmera"}
          </button>
        )}

        {cameraActive && (
          <button
            type="button"
            id="btn-cancel-camera"
            onClick={stopCamera}
            className="px-3 py-2 text-sm font-medium text-slate-500 bg-slate-200 hover:bg-slate-300 rounded-lg transition"
          >
            Fechar
          </button>
        )}

        {/* File Upload Fallback always available for convenience */}
        <label className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition cursor-pointer shadow-sm">
          <Upload className="w-4 h-4" />
          <span>Upload de Imagem</span>
          <input 
            type="file" 
            accept="image/*" 
            className="hidden" 
            onChange={handleFileUpload} 
          />
        </label>
      </div>

      {error && (
        <div className="mt-3 flex items-start gap-2 text-xs text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Hidden Canvas for capture rendering */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
