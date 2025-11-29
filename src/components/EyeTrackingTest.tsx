import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Eye, Home } from 'lucide-react';
import { useEyeTracking, isGazeOnElement } from '../hooks/useEyeTracking';
import { Link } from 'react-router-dom';

type TestOption = {
  id: string;
  url: string;
  label: string;
  color: string;
};

const TEST_OPTIONS: TestOption[] = [
  {
    id: '1',
    url: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&h=400&fit=crop',
    label: 'Pizza',
    color: 'from-red-500 to-orange-500'
  },
  {
    id: '2',
    url: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&h=400&fit=crop',
    label: 'Salad',
    color: 'from-green-500 to-emerald-500'
  },
  {
    id: '3',
    url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&h=400&fit=crop',
    label: 'Burger',
    color: 'from-yellow-500 to-amber-500'
  },
  {
    id: '4',
    url: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=400&fit=crop',
    label: 'Water',
    color: 'from-blue-500 to-cyan-500'
  }
];

export function EyeTrackingTest() {
  const [eyeTrackingEnabled, setEyeTrackingEnabled] = useState(true);
  const [gazedOption, setGazedOption] = useState<string | null>(null);
  const [gazeDuration, setGazeDuration] = useState<Record<string, number>>({});
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [selectionHistory, setSelectionHistory] = useState<string[]>([]);
  
  const optionRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const gazeStartTimeRef = useRef<Record<string, number>>({});
  const gazePointRef = useRef<{ x: number; y: number } | null>(null);
  
  const { isReady: eyeTrackingReady, gazePoint } = useEyeTracking(eyeTrackingEnabled);

  // Update ref when gazePoint changes
  useEffect(() => {
    gazePointRef.current = gazePoint;
  }, [gazePoint]);

  // Eye tracking gaze detection
  useEffect(() => {
    if (!eyeTrackingEnabled) {
      setGazedOption(null);
      setGazeDuration({});
      gazeStartTimeRef.current = {};
      return;
    }

    const interval = setInterval(() => {
      const currentGazePoint = gazePointRef.current;
      
      if (!currentGazePoint) {
        setGazedOption(null);
        setGazeDuration({});
        gazeStartTimeRef.current = {};
        return;
      }

      // Check which option is being gazed at
      let foundOption: string | null = null;
      for (const option of TEST_OPTIONS) {
        const element = optionRefs.current[option.id];
        if (isGazeOnElement(currentGazePoint, element)) {
          foundOption = option.id;
          break;
        }
      }

      setGazedOption(foundOption);

      if (foundOption) {
        // Initialize start time if this is the first gaze on this option
        if (!gazeStartTimeRef.current[foundOption]) {
          gazeStartTimeRef.current[foundOption] = Date.now();
        }

        // Calculate how long we've been gazing
        const elapsedTime = Date.now() - gazeStartTimeRef.current[foundOption];
        
        setGazeDuration(prev => ({
          ...prev,
          [foundOption]: elapsedTime
        }));

        // Auto-select after 2 seconds of continuous gaze
        if (elapsedTime >= 2000 && !selectedOption) {
          handleSelect(foundOption);
          gazeStartTimeRef.current = {};
        }
      } else {
        // Reset duration if not gazing at anything
        setGazeDuration({});
        gazeStartTimeRef.current = {};
      }
    }, 100);

    return () => {
      clearInterval(interval);
    };
  }, [eyeTrackingEnabled, selectedOption]);

  const handleSelect = (optionId: string) => {
    const option = TEST_OPTIONS.find(opt => opt.id === optionId);
    if (!option) return;

    setSelectedOption(optionId);
    setSelectionHistory(prev => [...prev, option.label]);
    
    // Reset after 1 second
    setTimeout(() => {
      setSelectedOption(null);
      setGazeDuration({});
    }, 1000);
  };

  const toggleEyeTracking = () => {
    setEyeTrackingEnabled(!eyeTrackingEnabled);
    setGazeDuration({});
    setGazedOption(null);
  };

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-purple-50 via-pink-50 to-orange-50 flex flex-col overflow-hidden">
      {/* Gaze Cursor */}
      {eyeTrackingEnabled && gazePoint && (
        <motion.div
          className="fixed pointer-events-none z-50"
          style={{
            left: gazePoint.x - 30,
            top: gazePoint.y - 30
          }}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
        >
          <div className="w-16 h-16 rounded-full border-4 border-yellow-400 bg-yellow-400/20" />
        </motion.div>
      )}

      {/* Header */}
      <div className="relative z-50 px-6 pt-6 pb-4 flex items-center justify-between bg-gradient-to-b from-purple-50 via-pink-50/80 to-transparent">
        <Link
          to="/"
          className="flex items-center gap-2 px-5 py-3 rounded-full bg-white text-gray-700 font-medium shadow-lg hover:shadow-xl transition-all"
        >
          <Home className="w-5 h-5" />
          Back to App
        </Link>

        <div className="flex items-center gap-4">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={toggleEyeTracking}
            className={`flex items-center gap-2 px-5 py-3 rounded-full font-medium shadow-lg hover:shadow-xl transition-all ${
              eyeTrackingEnabled ? 'bg-blue-500 text-white' : 'bg-white text-gray-700'
            }`}
          >
            <Eye className="w-5 h-5" />
            {eyeTrackingEnabled ? 'Eye Tracking On' : 'Eye Tracking Off'}
          </motion.button>
        </div>
      </div>

      {/* Info Section */}
      <div className="px-6 py-4 text-center">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Eye Tracking Test</h1>
        <p className="text-gray-600">Look at an option for 3 seconds to select it</p>
        {selectionHistory.length > 0 && (
          <p className="mt-2 text-sm text-gray-500">
            Selected: {selectionHistory.join(', ')}
          </p>
        )}
      </div>

      {/* Image Grid */}
      <div className="flex-1 px-6 pb-6 flex items-center justify-center overflow-hidden">
        <div className="w-full h-full max-w-7xl mx-auto p-4">
          <div className="grid grid-cols-2 gap-3 h-full">
            {TEST_OPTIONS.map((option, index) => {
              const isGazed = gazedOption === option.id;
              const gazePct = Math.min((gazeDuration[option.id] || 0) / 2000 * 100, 100);

              return (
                <motion.button
                  key={option.id}
                  ref={(el) => (optionRefs.current[option.id] = el)}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{
                    opacity: 1,
                    scale: 1
                  }}
                  transition={{
                    delay: index * 0.1
                  }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleSelect(option.id)}
                  className={`relative rounded-3xl overflow-hidden transition-shadow ${
                    selectedOption === option.id
                      ? 'ring-8 ring-blue-500 shadow-xl'
                      : isGazed
                      ? 'ring-4 ring-yellow-400 shadow-2xl'
                      : 'shadow-xl hover:shadow-2xl'
                  }`}
                >
                  <img
                    src={option.url}
                    alt={option.label}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent flex items-end justify-center pb-4 sm:pb-6">
                    <span className="text-white text-xl sm:text-2xl font-bold drop-shadow-lg">
                      {option.label}
                    </span>
                  </div>

                  {/* Gaze progress indicator */}
                  {isGazed && eyeTrackingEnabled && (
                    <div className="absolute top-0 left-0 right-0 h-2 bg-white/30">
                      <motion.div
                        className="h-full bg-yellow-400"
                        initial={{ width: 0 }}
                        animate={{ width: `${gazePct}%` }}
                        transition={{ duration: 0.1 }}
                      />
                    </div>
                  )}

                  {/* Selection checkmark */}
                  {selectedOption === option.id && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="absolute inset-0 bg-blue-500/20 flex items-center justify-center"
                    >
                      <div className="w-16 h-16 rounded-full bg-blue-500 flex items-center justify-center">
                        <svg
                          className="w-10 h-10 text-white"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={3}
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      </div>
                    </motion.div>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
