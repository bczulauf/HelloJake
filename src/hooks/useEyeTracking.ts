import { useEffect, useRef, useState } from 'react';

// Define the webgazer type
interface GazeData {
  x: number;
  y: number;
}

declare global {
  interface Window {
    webgazer: any;
  }
}

export function useEyeTracking(enabled: boolean) {
  const [isReady, setIsReady] = useState(false);
  const [gazePoint, setGazePoint] = useState<{ x: number; y: number } | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const webgazerInstanceRef = useRef<typeof window.webgazer | null>(null);

  useEffect(() => {
    if (!enabled) {
      // Just pause tracking, don't destroy WebGazer instance
      setGazePoint(null);
      if (webgazerInstanceRef.current) {
        // Pause tracking but keep calibration data
        webgazerInstanceRef.current.pause();
      }
      return;
    }

    // Resume if already initialized
    if (webgazerInstanceRef.current) {
      webgazerInstanceRef.current.resume();
      setIsReady(true);
      return;
    }

    let mounted = true;

    const initWebGazer = async () => {
      try {
        // Dynamically import webgazer
        const webgazer = (await import('webgazer')).default;
        
        if (!mounted) return;

        // Initialize WebGazer
        await webgazer
          .setGazeListener((data: GazeData | null) => {
            if (data && mounted) {
              // Ensure coordinates are properly aligned with viewport
              setGazePoint({ 
                x: data.x, 
                y: data.y 
              });
            }
          })
          .showPredictionPoints(false) // Hide the red dots
          .showVideoPreview(false) // Hide the video preview
          .showFaceOverlay(false) // Hide face overlay
          .showFaceFeedbackBox(false) // Hide face feedback box
          .begin();

        // Set regression type for better accuracy
        webgazer.setRegression('ridge');
        
        // Set tracker
        webgazer.setTracker('TFFacemesh');

        // Store instance reference
        webgazerInstanceRef.current = webgazer;

        // Wait for the model to be ready
        setTimeout(() => {
          if (mounted) {
            setIsReady(true);
          }
        }, 1000);

        // Store cleanup function (only called on unmount)
        cleanupRef.current = () => {
          // Only pause, don't destroy - preserves calibration
          if (webgazerInstanceRef.current) {
            webgazerInstanceRef.current.pause();
          }
          setIsReady(false);
          setGazePoint(null);
        };
      } catch (error) {
        console.error('Error initializing WebGazer:', error);
      }
    };

    initWebGazer();

    return () => {
      mounted = false;
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, [enabled]);

  return { isReady, gazePoint };
}

export function isGazeOnElement(
  gazePoint: { x: number; y: number } | null,
  element: HTMLElement | null
): boolean {
  if (!gazePoint || !element) return false;

  const rect = element.getBoundingClientRect();
  
  // Add some padding to make selection easier (expand hit area by 20px on each side)
  const padding = 20;
  
  const isInside = (
    gazePoint.x >= rect.left - padding &&
    gazePoint.x <= rect.right + padding &&
    gazePoint.y >= rect.top - padding &&
    gazePoint.y <= rect.bottom + padding
  );
  
  return isInside;
}
