import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Home, Eye, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEyeTracking } from '../hooks/useEyeTracking';

const CALIBRATION_POINTS = [
  { id: 1, x: '10%', y: '10%', label: 'Top Left' },
  { id: 2, x: '50%', y: '10%', label: 'Top Center' },
  { id: 3, x: '90%', y: '10%', label: 'Top Right' },
  { id: 4, x: '10%', y: '50%', label: 'Middle Left' },
  { id: 5, x: '50%', y: '50%', label: 'Center' },
  { id: 6, x: '90%', y: '50%', label: 'Middle Right' },
  { id: 7, x: '10%', y: '90%', label: 'Bottom Left' },
  { id: 8, x: '50%', y: '90%', label: 'Bottom Center' },
  { id: 9, x: '90%', y: '90%', label: 'Bottom Right' },
];

export function CalibrationPage() {
  const [currentPointIndex, setCurrentPointIndex] = useState(0);
  const [clickedPoints, setClickedPoints] = useState<number[]>([]);
  const [isComplete, setIsComplete] = useState(false);
  const [calibrationRound, setCalibrationRound] = useState(1);
  
  const { isReady, gazePoint } = useEyeTracking(true);

  const handlePointClick = (pointId: number) => {
    if (!clickedPoints.includes(pointId)) {
      setClickedPoints([...clickedPoints, pointId]);
      
      if (clickedPoints.length + 1 === CALIBRATION_POINTS.length) {
        if (calibrationRound < 2) {
          // Do another round for better accuracy
          setTimeout(() => {
            setCalibrationRound(calibrationRound + 1);
            setClickedPoints([]);
          }, 1000);
        } else {
          setIsComplete(true);
        }
      }
    }
  };

  const restartCalibration = () => {
    setClickedPoints([]);
    setIsComplete(false);
    setCalibrationRound(1);
  };

  const currentPoint = CALIBRATION_POINTS[currentPointIndex];
  const allClicked = clickedPoints.length === CALIBRATION_POINTS.length;

  useEffect(() => {
    if (allClicked && calibrationRound < 2) {
      const timer = setTimeout(() => {
        setCurrentPointIndex(0);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [allClicked, calibrationRound]);

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 flex flex-col overflow-hidden">
      {/* Gaze Cursor */}
      {gazePoint && (
        <motion.div
          className="fixed pointer-events-none z-50"
          style={{
            left: gazePoint.x - 30,
            top: gazePoint.y - 30
          }}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
        >
          <div className="w-16 h-16 rounded-full border-4 border-green-400 bg-green-400/20" />
        </motion.div>
      )}

      {/* Header */}
      <div className="relative z-40 px-6 pt-6 pb-4 flex items-center justify-between">
        <Link
          to="/"
          className="flex items-center gap-2 px-5 py-3 rounded-full bg-white text-gray-700 font-medium shadow-lg hover:shadow-xl transition-all"
        >
          <Home className="w-5 h-5" />
          Back to App
        </Link>

        <Link
          to="/test"
          className="flex items-center gap-2 px-5 py-3 rounded-full bg-blue-500 text-white font-medium shadow-lg hover:shadow-xl transition-all"
        >
          <Eye className="w-5 h-5" />
          Test Eye Tracking
        </Link>
      </div>

      {/* Calibration Area */}
      <div className="flex-1 relative">
        <AnimatePresence mode="wait">
          {!isComplete ? (
            <motion.div
              key="calibration"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0"
            >
              {/* Instructions */}
              <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none z-10">
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="bg-white/90 backdrop-blur-sm rounded-3xl px-8 py-6 shadow-2xl"
                >
                  <h2 className="text-3xl font-bold text-gray-800 mb-3">
                    Calibration Round {calibrationRound} of 2
                  </h2>
                  <p className="text-lg text-gray-600 mb-2">
                    Click each blue dot while looking directly at it
                  </p>
                  <div className="text-sm text-gray-500">
                    Progress: {clickedPoints.length} / {CALIBRATION_POINTS.length}
                  </div>
                </motion.div>
              </div>

              {/* Calibration Points */}
              {CALIBRATION_POINTS.map((point) => {
                const isClicked = clickedPoints.includes(point.id);
                const isNext = !allClicked && clickedPoints.length === CALIBRATION_POINTS.indexOf(point);
                
                return (
                  <motion.button
                    key={`${calibrationRound}-${point.id}`}
                    className={`absolute z-20 ${isClicked ? 'pointer-events-none' : ''}`}
                    style={{
                      left: point.x,
                      top: point.y,
                      transform: 'translate(-50%, -50%)'
                    }}
                    initial={{ scale: 0 }}
                    animate={{
                      scale: isClicked ? 0 : 1,
                      opacity: isClicked ? 0 : 1
                    }}
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => handlePointClick(point.id)}
                  >
                    <motion.div
                      className={`w-20 h-20 rounded-full flex items-center justify-center shadow-2xl ${
                        isClicked
                          ? 'bg-green-500'
                          : isNext
                          ? 'bg-yellow-400'
                          : 'bg-blue-500'
                      }`}
                      animate={
                        isNext && !isClicked
                          ? {
                              scale: [1, 1.2, 1],
                              boxShadow: [
                                '0 10px 40px rgba(59, 130, 246, 0.5)',
                                '0 10px 60px rgba(59, 130, 246, 0.8)',
                                '0 10px 40px rgba(59, 130, 246, 0.5)'
                              ]
                            }
                          : {}
                      }
                      transition={{
                        duration: 1.5,
                        repeat: Infinity,
                        ease: 'easeInOut'
                      }}
                    >
                      {isClicked ? (
                        <CheckCircle className="w-10 h-10 text-white" />
                      ) : (
                        <div className="w-4 h-4 rounded-full bg-white" />
                      )}
                    </motion.div>
                  </motion.button>
                );
              })}
            </motion.div>
          ) : (
            <motion.div
              key="complete"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute inset-0 flex items-center justify-center"
            >
              <div className="bg-white rounded-3xl px-12 py-10 shadow-2xl text-center max-w-md">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: 'spring' }}
                >
                  <CheckCircle className="w-24 h-24 text-green-500 mx-auto mb-6" />
                </motion.div>
                <h2 className="text-3xl font-bold text-gray-800 mb-4">
                  Calibration Complete!
                </h2>
                <p className="text-gray-600 mb-8">
                  Your eye tracker is now calibrated. Try it out on the test page!
                </p>
                <div className="flex gap-3 justify-center">
                  <button
                    onClick={restartCalibration}
                    className="px-6 py-3 rounded-full bg-gray-200 text-gray-700 font-medium hover:bg-gray-300 transition-all"
                  >
                    Recalibrate
                  </button>
                  <Link
                    to="/test"
                    className="px-6 py-3 rounded-full bg-blue-500 text-white font-medium hover:bg-blue-600 transition-all flex items-center gap-2"
                  >
                    <Eye className="w-5 h-5" />
                    Test It Out
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
