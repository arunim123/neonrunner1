
import React, { useState, useRef, useEffect } from 'react';
import Webcam from 'react-webcam';
import { Camera, ScanFace } from 'lucide-react';
import { estimatePose, initDetector } from '../services/webcamService';

interface CalibrationProps {
  onComplete: (baseY: number, baseX: number) => void;
  onCancel: () => void;
}

export const Calibration: React.FC<CalibrationProps> = ({ onComplete, onCancel }) => {
  const webcamRef = useRef<Webcam>(null);
  const [isDetectorReady, setIsDetectorReady] = useState(false);
  const [detectedY, setDetectedY] = useState(0.5);
  const [detectedX, setDetectedX] = useState(0.5);
  const [hasPose, setHasPose] = useState(false);

  useEffect(() => {
    const init = async () => {
      await initDetector();
      setIsDetectorReady(true);
    };
    init();
  }, []);

  useEffect(() => {
    if (!isDetectorReady) return;
    let animId: number;
    let isActive = true;

    const loop = async () => {
      if (!isActive) return;

      if (webcamRef.current?.video?.readyState === 4) {
        const video = webcamRef.current.video;
        // Pass null to find the most prominent person initially
        const pose = await estimatePose(video, null);

        if (pose && pose.keypoints) {
          setHasPose(true);
          const nose = pose.keypoints.find((k: any) => k.name === 'nose');
          const leftShoulder = pose.keypoints.find((k: any) => k.name === 'left_shoulder');
          const rightShoulder = pose.keypoints.find((k: any) => k.name === 'right_shoulder');

          let y = detectedY;
          let x = detectedX;

          // Prefer nose, fallback to shoulders center
          if (nose && nose.score > 0.3) {
            y = nose.y;
            x = nose.x;
          } else if (leftShoulder && rightShoulder) {
            y = (leftShoulder.y + rightShoulder.y) / 2;
            x = (leftShoulder.x + rightShoulder.x) / 2;
          }

          // Faster convergence (0.4) for snappier UI feel than previous version
          const targetY = y / video.videoHeight;
          const targetX = x / video.videoWidth;
          
          setDetectedY(prev => prev * 0.6 + targetY * 0.4);
          setDetectedX(prev => prev * 0.6 + targetX * 0.4);
        } else {
          setHasPose(false);
        }
      }
      animId = requestAnimationFrame(loop);
    };
    loop();
    return () => { isActive = false; cancelAnimationFrame(animId); };
  }, [isDetectorReady]);

  return (
    <div className="flex flex-col items-center justify-center h-full w-full bg-slate-900 z-50">
      <div className="max-w-3xl w-full p-8 rounded-3xl text-center">
        
        {/* Header */}
        <div className="mb-8">
            <h2 className="text-4xl font-display font-bold text-white mb-3 tracking-widest uppercase">CALIBRATION</h2>
            <p className="text-slate-400 text-lg">
            Stand back so your upper body is visible. Assume a comfortable neutral standing position.
            </p>
        </div>

        {/* Video Container */}
        <div className="relative mx-auto w-full max-w-lg aspect-video bg-black rounded-2xl overflow-hidden border-4 border-slate-700 shadow-2xl mb-10 group">
          <Webcam
            ref={webcamRef}
            mirrored
            className="w-full h-full object-cover opacity-80"
          />
          
          {/* Visual Guides Layer */}
          <div className="absolute inset-0 pointer-events-none">
             
             {/* Loading State */}
             {!isDetectorReady && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 z-20">
                    <ScanFace className="text-cyan-500 animate-pulse mb-4" size={48} />
                    <span className="text-cyan-400 font-mono tracking-widest">INITIALIZING SENSORS...</span>
                </div>
             )}

             {/* Dashed Focus Circle */}
             <div className="absolute inset-0 flex items-center justify-center opacity-30">
                <div className="w-[80%] h-[80%] border-2 border-dashed border-white rounded-full"></div>
             </div>

             {/* Dynamic Nose Level Line */}
             {hasPose && (
                <div 
                    className="absolute w-full flex items-center transition-all duration-100 ease-out" 
                    style={{ top: `${detectedY * 100}%` }}
                >
                    {/* The Line */}
                    <div className="w-full h-1 bg-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.8)] relative">
                        {/* Label Badge */}
                        <div className="absolute right-4 -top-3 bg-cyan-900/80 text-cyan-300 text-[10px] font-bold px-2 py-0.5 rounded border border-cyan-500/50 uppercase tracking-wider">
                            Nose Level
                        </div>
                    </div>
                    
                    {/* Center Handle */}
                    <div 
                        className="absolute w-4 h-4 bg-white rounded-full border-2 border-cyan-500 shadow-lg transform -translate-x-1/2"
                        style={{ left: `${detectedX * 100}%` }}
                    />
                </div>
             )}
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-6">
          <button 
            onClick={() => hasPose && onComplete(detectedY, detectedX)}
            disabled={!hasPose}
            className={`
                flex items-center gap-3 px-10 py-4 rounded-xl font-display font-bold text-lg tracking-wider transition-all
                ${hasPose 
                    ? 'bg-cyan-500 hover:bg-cyan-400 text-black shadow-[0_0_20px_rgba(6,182,212,0.5)] hover:scale-105 transform cursor-pointer' 
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'}
            `}
          >
            <Camera size={24} />
            LOCK POSITION
          </button>
          
          <button 
            onClick={onCancel}
            className="px-8 py-4 text-slate-400 hover:text-white font-bold tracking-wide transition-colors"
          >
            Cancel
          </button>
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500 font-mono uppercase">
            {hasPose ? (
                <><span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"/> Tracking Active</>
            ) : (
                <><span className="w-2 h-2 rounded-full bg-red-500"/> No User Detected</>
            )}
        </div>

      </div>
    </div>
  );
};
