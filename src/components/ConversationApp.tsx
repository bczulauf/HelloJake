import React, { useEffect, useState, useRef, createElement } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, Sparkles, Download, Circle, Eye, Settings, Square } from 'lucide-react';
import { generateResponseOptions, getUnsplashImageUrl, generateNaturalResponse, textToSpeech } from '../services/openai';
import { useEyeTracking, isGazeOnElement } from '../hooks/useEyeTracking';
import { Link } from 'react-router-dom';
type Message = {
  id: string;
  type: 'partner' | 'jake';
  content: string;
  imageUrl?: string;
};
type AppState = 'idle' | 'listening' | 'thinking' | 'selecting';
type ImageOption = {
  id: string;
  url: string;
  label: string;
};

type Greeting = {
  id: string;
  text: string;
  category: 'friends-family' | 'new-people' | 'general';
};

const GREETINGS_STORAGE_KEY = 'jake-talk-greetings';

export function ConversationApp() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [state, setState] = useState<AppState>('idle');
  const [showGreetings, setShowGreetings] = useState(true);
  const [greetingCategory, setGreetingCategory] = useState<'friends-family' | 'new-people' | 'general' | null>(null);
  const [imageOptions, setImageOptions] = useState<ImageOption[]>([]);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [isListening, setIsListening] = useState(false);
  const [recordingProgress, setRecordingProgress] = useState(0);
  const [pendingPartnerMessage, setPendingPartnerMessage] = useState<string>('');
  const [eyeTrackingEnabled, setEyeTrackingEnabled] = useState(false);
  const [gazedOption, setGazedOption] = useState<string | null>(null);
  const [gazeDuration, setGazeDuration] = useState<Record<string, number>>({});
  const [isListeningForTrigger, setIsListeningForTrigger] = useState(true);
  const [captureNextSentence, setCaptureNextSentence] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const recognitionRef = useRef<any>(null);
  const captureTimerRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isPlayingAudioRef = useRef<boolean>(false);
  const finalTranscriptRef = useRef<string>('');
  const optionRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const gazeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const gazeStartTimeRef = useRef<Record<string, number>>({});
  const gazePointRef = useRef<{ x: number; y: number } | null>(null);
  const chatContainerRef = useRef<HTMLDivElement | null>(null);
  const [greetings, setGreetings] = useState<Greeting[]>([]);
  
  // Load messages from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('jake-talk-messages');
    if (saved) {
      try {
        setMessages(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to load messages:', e);
      }
    }
  }, []);
  
  // Save messages to localStorage whenever they change
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem('jake-talk-messages', JSON.stringify(messages));
    }
  }, [messages]);
  
  // Load greetings
  useEffect(() => {
    const savedGreetings = localStorage.getItem(GREETINGS_STORAGE_KEY);
    if (savedGreetings) {
      try {
        setGreetings(JSON.parse(savedGreetings));
      } catch (e) {
        console.error('Failed to load greetings:', e);
      }
    } else {
      // Default greetings
      const defaultGreetings: Greeting[] = [
        { id: '1', text: 'Hi!', category: 'general' },
        { id: '2', text: 'How are you?', category: 'friends-family' },
        { id: '3', text: 'Nice to meet you', category: 'new-people' },
        { id: '4', text: 'What\'s up?', category: 'friends-family' }
      ];
      setGreetings(defaultGreetings);
    }
  }, []);
  
  // Keep eye tracking always enabled when user enables it (preserves calibration)
  const { isReady: eyeTrackingReady, gazePoint } = useEyeTracking(eyeTrackingEnabled);
  // Initialize speech recognition for continuous listening
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      
      recognitionRef.current.onresult = (event: any) => {
        // Ignore results if audio is playing
        if (isPlayingAudioRef.current) {
          return;
        }
        
        let interimTranscript = '';
        let finalTranscript = '';
        
        // Get the latest results
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript + ' ';
          } else {
            interimTranscript += transcript;
          }
        }
        
        const fullTranscript = finalTranscript + interimTranscript;
        const lowerTranscript = fullTranscript.toLowerCase();
        
        // Check if "jake" is in the current speech
        if (lowerTranscript.includes('jake') && !captureNextSentence) {
          // Just detected "jake" for the first time - start capturing mode
          setCaptureNextSentence(true);
          
          // Play pleasant ding sound
          const audioContext = new AudioContext();
          const oscillator = audioContext.createOscillator();
          const gainNode = audioContext.createGain();
          
          oscillator.connect(gainNode);
          gainNode.connect(audioContext.destination);
          
          oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
          oscillator.frequency.setValueAtTime(1000, audioContext.currentTime + 0.1);
          
          gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
          
          oscillator.start(audioContext.currentTime);
          oscillator.stop(audioContext.currentTime + 0.3);
          
          // Extract everything after "jake" and clean it up
          const jakeIndex = lowerTranscript.lastIndexOf('jake');
          let afterJake = fullTranscript.substring(jakeIndex + 4).trim();
          
          // Remove leading punctuation like commas
          afterJake = afterJake.replace(/^[,.\s]+/, '');
          
          finalTranscriptRef.current = afterJake;
          setLiveTranscript(afterJake || 'Listening for question...');
          
          // Clear any existing timer
          if (captureTimerRef.current) {
            clearTimeout(captureTimerRef.current);
          }
          
          // Capture for 8 seconds after hearing "jake" to get complete sentences
          captureTimerRef.current = setTimeout(() => {
            const captured = finalTranscriptRef.current.trim();
            if (captured) {
              setPendingPartnerMessage(captured);
              // Clear any existing options and regenerate for the new question
              setImageOptions([]);
              setState('thinking');
              // Hide greetings if they're still showing
              if (showGreetings) {
                setShowGreetings(false);
              }
            }
            setCaptureNextSentence(false);
            setLiveTranscript('');
            finalTranscriptRef.current = '';
          }, 8000);
        } else if (captureNextSentence && !lowerTranscript.includes('jake')) {
          // Currently capturing and "jake" NOT in this phrase
          // Only append new speech that doesn't include "jake"
          if (finalTranscript.trim()) {
            finalTranscriptRef.current += ' ' + finalTranscript.trim();
            setLiveTranscript(finalTranscriptRef.current.trim());
          }
        }
      };
      
      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'no-speech' || event.error === 'aborted') {
          // Restart if it stops
          if (isListeningForTrigger) {
            try {
              recognitionRef.current.start();
            } catch (e) {
              // Already running
            }
          }
        }
      };
      
      recognitionRef.current.onend = () => {
        // Auto-restart if we're still listening for trigger
        if (isListeningForTrigger && state === 'idle') {
          try {
            recognitionRef.current.start();
          } catch (e) {
            console.log('Recognition already started');
          }
        }
      };
    }
    
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (captureTimerRef.current) {
        clearTimeout(captureTimerRef.current);
      }
    };
  }, [isListeningForTrigger, captureNextSentence, state]);
  // Start/stop continuous listening based on trigger word mode and audio playback
  useEffect(() => {
    if (isListeningForTrigger && (state === 'idle' || state === 'selecting') && !isPlayingAudio) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.start();
        } catch (e) {
          console.log('Recognition already started');
        }
      }
    } else if (!isListeningForTrigger || isPlayingAudio) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          console.log('Recognition already stopped');
        }
      }
      setCaptureNextSentence(false);
      setLiveTranscript('');
      if (captureTimerRef.current) {
        clearTimeout(captureTimerRef.current);
      }
    }
  }, [isListeningForTrigger, state, isPlayingAudio]);
  useEffect(() => {
    if (state === 'thinking') {
      // Use OpenAI to generate contextual response options
      const generateOptions = async () => {
        try {
          const options = await generateResponseOptions(messages, pendingPartnerMessage);
          
          // Convert to ImageOption format with Unsplash URLs (now async)
          const imageOptionsPromises = options.map(async opt => ({
            id: opt.id,
            url: await getUnsplashImageUrl(opt.imageQuery),
            label: opt.label
          }));
          
          const imageOptions = await Promise.all(imageOptionsPromises);
          
          setImageOptions(imageOptions);
          setState('selecting');
        } catch (error) {
          console.error('Error generating options:', error);
          // Fallback to generic options if something fails
          const fallbackOptions: ImageOption[] = [
            {
              id: '1',
              url: await getUnsplashImageUrl('happy person smiling'),
              label: 'Yes'
            },
            {
              id: '2',
              url: await getUnsplashImageUrl('person saying no'),
              label: 'No'
            },
            {
              id: '3',
              url: await getUnsplashImageUrl('thinking person'),
              label: 'Maybe'
            },
            {
              id: '4',
              url: await getUnsplashImageUrl('helping hand support'),
              label: 'Help'
            }
          ];
          setImageOptions(fallbackOptions);
          setState('selecting');
        }
      };
      
      generateOptions();
    }
  }, [state, messages, pendingPartnerMessage]);
  
  // Auto-scroll chat to bottom when messages change
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages]);

  // Update gazePointRef whenever gazePoint changes
  useEffect(() => {
    gazePointRef.current = gazePoint;
  }, [gazePoint]);
  
  // Eye tracking gaze detection
  useEffect(() => {
    // Only process gaze during selecting state, but WebGazer stays active
    if (!eyeTrackingEnabled || state !== 'selecting') {
      setGazedOption(null);
      setGazeDuration({});
      gazeStartTimeRef.current = {};
      if (gazeTimerRef.current) {
        clearTimeout(gazeTimerRef.current);
        gazeTimerRef.current = null;
      }
      return;
    }

    const interval = setInterval(() => {
      const currentGazePoint = gazePointRef.current;
      if (!currentGazePoint) return;

      // Check which option is being gazed at
      let foundOption: string | null = null;
      for (const option of imageOptions) {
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
          const option = imageOptions.find(opt => opt.id === foundOption);
          if (option) {
            handleImageSelect(option);
            gazeStartTimeRef.current = {};
          }
        }
      } else {
        // Reset duration if not gazing at anything
        setGazeDuration({});
        gazeStartTimeRef.current = {};
      }
    }, 100);

    return () => {
      clearInterval(interval);
      if (gazeTimerRef.current) {
        clearTimeout(gazeTimerRef.current);
      }
    };
  }, [eyeTrackingEnabled, state, imageOptions, selectedOption]);
  
  const toggleListening = () => {
    setIsListeningForTrigger(!isListeningForTrigger);
  };

  const cancelCapture = () => {
    if (captureTimerRef.current) {
      clearTimeout(captureTimerRef.current);
    }
    setCaptureNextSentence(false);
    setLiveTranscript('');
    finalTranscriptRef.current = '';
  };

  const selectGreetingCategory = (category: 'friends-family' | 'new-people' | 'general') => {
    setGreetingCategory(category);
  };

  const selectGreeting = async (greeting: Greeting) => {
    setShowGreetings(false);
    
    try {
      // Generate speech for the greeting
      const audioUrl = await textToSpeech(greeting.text);
      
      // Play the audio
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      setIsPlayingAudio(true);
      isPlayingAudioRef.current = true;
      
      audio.play();
      
      // Clean up audio URL and resume listening after playing
      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        // Add a delay before resuming listening to avoid catching the tail end
        setTimeout(() => {
          setIsPlayingAudio(false);
          isPlayingAudioRef.current = false;
        }, 1000);
        audioRef.current = null;
      };
      
      // Add greeting to conversation
      setMessages([{
        id: Date.now().toString(),
        type: 'jake',
        content: greeting.text
      }]);
    } catch (error) {
      console.error('Error playing greeting:', error);
      // Still add to conversation even if audio fails
      setMessages([{
        id: Date.now().toString(),
        type: 'jake',
        content: greeting.text
      }]);
    }
    
    // Start listening automatically
    setIsListeningForTrigger(true);
  };
  
  const toggleEyeTracking = () => {
    setEyeTrackingEnabled(!eyeTrackingEnabled);
  };
  
  const handleImageSelect = async (option: ImageOption) => {
    setSelectedOption(option.id);
    
    // Immediately hide options
    setImageOptions([]);
    setState('idle');
    
    try {
      // Generate natural sentence from the selected option
      const naturalSentence = await generateNaturalResponse(
        option.label,
        pendingPartnerMessage,
        messages
      );
      
      // Generate speech audio
      const audioUrl = await textToSpeech(naturalSentence);
      
      // Play the audio
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      setIsPlayingAudio(true);
      isPlayingAudioRef.current = true;
      
      audio.play();
      
      // Clean up audio URL and resume listening after playing
      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        // Add a delay before resuming listening to avoid catching the tail end
        setTimeout(() => {
          setIsPlayingAudio(false);
          isPlayingAudioRef.current = false;
        }, 1000);
        audioRef.current = null;
      };
      
      // Add both partner's question and Jake's response to conversation
      setMessages(prev => {
        const newMessages = [...prev];
        // Add partner's question first
        if (pendingPartnerMessage) {
          newMessages.push({
            id: Date.now().toString(),
            type: 'partner',
            content: pendingPartnerMessage
          });
        }
        // Then add Jake's natural sentence response
        newMessages.push({
          id: (Date.now() + 1).toString(),
          type: 'jake',
          content: naturalSentence,
          imageUrl: option.url
        });
        return newMessages;
      });
      setPendingPartnerMessage('');
      setSelectedOption(null);
      
      // Immediately generate follow-up options for Jake to continue the conversation
      setState('thinking');
      const followUpOptions = await generateResponseOptions(
        [...messages, 
          ...(pendingPartnerMessage ? [{
            id: Date.now().toString(),
            type: 'partner' as const,
            content: pendingPartnerMessage
          }] : []),
          {
            id: (Date.now() + 1).toString(),
            type: 'jake' as const,
            content: naturalSentence
          }
        ],
        '' // No specific question - generate conversation continuers
      );
      setImageOptions(followUpOptions);
      setState('selecting');
    } catch (error) {
      console.error('Error generating natural response or speech:', error);
      // Fallback to original behavior
      setMessages(prev => {
        const newMessages = [...prev];
        if (pendingPartnerMessage) {
          newMessages.push({
            id: Date.now().toString(),
            type: 'partner',
            content: pendingPartnerMessage
          });
        }
        newMessages.push({
          id: (Date.now() + 1).toString(),
          type: 'jake',
          content: option.label,
          imageUrl: option.url
        });
        return newMessages;
      });
      setPendingPartnerMessage('');
      setSelectedOption(null);
    }
  };
  const downloadConversation = () => {
    const conversationText = messages.map(msg => {
      const speaker = msg.type === 'partner' ? 'Partner' : 'Jake';
      return `${speaker}: ${msg.content}`;
    }).join('\n\n');
    const blob = new Blob([conversationText], {
      type: 'text/plain'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `conversation-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };
  return <div className="h-screen w-screen bg-gradient-to-br from-amber-50 via-orange-50 to-rose-50 flex flex-col overflow-hidden">
      {/* Gaze Cursor - shown when eye tracking is active */}
      {eyeTrackingEnabled && gazePoint && state === 'selecting' && <motion.div className="fixed pointer-events-none z-50" style={{
      left: gazePoint.x - 30,
      top: gazePoint.y - 30
    }} initial={{
      scale: 0
    }} animate={{
      scale: 1
    }}>
          <div className="w-16 h-16 rounded-full border-4 border-yellow-400 bg-yellow-400/20" />
        </motion.div>}
      
      {/* Top Controls - Fixed with z-index */}
      <div className="relative z-50 px-6 pt-6 pb-4 flex items-center justify-between bg-gradient-to-b from-amber-50 via-orange-50/80 to-transparent">
        <div className="flex items-center gap-4">
          {isListeningForTrigger && (
            <motion.button 
              whileHover={{ scale: 1.05 }} 
              whileTap={{ scale: 0.95 }} 
              onClick={() => setIsListeningForTrigger(false)}
              className="flex items-center gap-3 px-6 py-3 rounded-full font-semibold text-lg shadow-lg transition-all bg-gradient-to-r from-red-500 to-pink-500 text-white hover:shadow-xl"
            >
              <Square className="w-5 h-5" />
              Stop Listening
            </motion.button>
          )}
          
          {!isListeningForTrigger && (
            <motion.button 
              whileHover={{ scale: 1.05 }} 
              whileTap={{ scale: 0.95 }} 
              onClick={() => setIsListeningForTrigger(true)}
              disabled={state !== 'idle'}
              className={`flex items-center gap-3 px-6 py-3 rounded-full font-semibold text-lg shadow-lg transition-all ${
                state === 'idle' 
                  ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white hover:shadow-xl' 
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              <Mic className="w-5 h-5" />
              Start Listening
            </motion.button>
          )}

          {liveTranscript && captureNextSentence && <motion.div initial={{
          opacity: 0,
          x: -20
        }} animate={{
          opacity: 1,
          x: 0
        }} className="bg-green-100 backdrop-blur-sm rounded-2xl px-4 py-2 shadow-md max-w-md">
              <p className="text-green-800 font-medium text-sm">{liveTranscript}</p>
            </motion.div>}

          {state === 'selecting' && pendingPartnerMessage && <motion.div initial={{
          opacity: 0,
          x: -20
        }} animate={{
          opacity: 1,
          x: 0
        }} className="bg-white/80 backdrop-blur-sm rounded-2xl px-4 py-2 shadow-md max-w-md">
              <p className="text-gray-700 font-medium text-sm line-clamp-2">"{pendingPartnerMessage}"</p>
            </motion.div>}
        </div>

        <div className="flex items-center gap-3">
          <motion.button whileHover={{
          scale: 1.05
        }} whileTap={{
          scale: 0.95
        }} onClick={toggleEyeTracking} className={`flex items-center gap-2 px-5 py-3 rounded-full font-medium shadow-lg hover:shadow-xl transition-all ${eyeTrackingEnabled ? 'bg-blue-500 text-white' : 'bg-white text-gray-700'}`}>
            <Eye className="w-5 h-5" />
            {eyeTrackingEnabled ? 'Eye Tracking On' : 'Eye Tracking Off'}
          </motion.button>

          <Link
            to="/customize"
            className="flex items-center justify-center p-3 rounded-full bg-white text-gray-700 shadow-lg hover:shadow-xl transition-all"
          >
            <Settings className="w-5 h-5" />
          </Link>
          
          <Link
            to="/chat"
            className="flex items-center justify-center p-3 rounded-full bg-white text-gray-700 shadow-lg hover:shadow-xl transition-all"
          >
            💬
          </Link>
          
          {messages.length > 0 && <motion.button initial={{
        opacity: 0,
        scale: 0.8
      }} animate={{
        opacity: 1,
        scale: 1
      }} whileHover={{
        scale: 1.05
      }} whileTap={{
        scale: 0.95
      }} onClick={downloadConversation} className="flex items-center justify-center p-3 rounded-full bg-white text-gray-700 shadow-lg hover:shadow-xl transition-all">
            <Download className="w-5 h-5" />
          </motion.button>}
        </div>
      </div>

      {/* State Indicator & Image Grid */}
      <div className="px-6 pb-6 flex items-center justify-center overflow-hidden flex-1">
        <AnimatePresence mode="wait">
          {showGreetings && (
            <motion.div 
              key="greetings" 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full h-full max-w-6xl mx-auto"
            >
              {!greetingCategory ? (
                /* Category Selection */
                <div className="flex flex-col items-center justify-center h-full">
                  <h2 className="text-3xl font-bold text-gray-800 mb-8">Choose who you're talking to</h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl">
                    <motion.button
                      ref={(el) => (optionRefs.current['cat-general'] = el)}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => selectGreetingCategory('general')}
                      className="relative bg-gradient-to-br from-blue-400 to-blue-600 text-white rounded-3xl p-8 shadow-2xl hover:shadow-3xl transition-all"
                    >
                      <div className="text-6xl mb-4">👋</div>
                      <h3 className="text-2xl font-bold">Anyone</h3>
                      <p className="text-blue-100 mt-2">General greetings</p>
                    </motion.button>
                    
                    <motion.button
                      ref={(el) => (optionRefs.current['cat-friends'] = el)}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => selectGreetingCategory('friends-family')}
                      className="relative bg-gradient-to-br from-green-400 to-green-600 text-white rounded-3xl p-8 shadow-2xl hover:shadow-3xl transition-all"
                    >
                      <div className="text-6xl mb-4">❤️</div>
                      <h3 className="text-2xl font-bold">Friends & Family</h3>
                      <p className="text-green-100 mt-2">People I know</p>
                    </motion.button>
                    
                    <motion.button
                      ref={(el) => (optionRefs.current['cat-new'] = el)}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => selectGreetingCategory('new-people')}
                      className="relative bg-gradient-to-br from-purple-400 to-purple-600 text-white rounded-3xl p-8 shadow-2xl hover:shadow-3xl transition-all"
                    >
                      <div className="text-6xl mb-4">🤝</div>
                      <h3 className="text-2xl font-bold">New People</h3>
                      <p className="text-purple-100 mt-2">Meeting someone new</p>
                    </motion.button>
                  </div>
                </div>
              ) : (
                /* Greeting Selection */
                <div className="flex flex-col h-full">
                  <div className="mb-6 flex items-center justify-between">
                    <button
                      onClick={() => setGreetingCategory(null)}
                      className="px-6 py-3 rounded-full bg-white text-gray-700 shadow-lg hover:shadow-xl transition-all"
                    >
                      ← Back
                    </button>
                    <h2 className="text-2xl font-bold text-gray-800">
                      {greetingCategory === 'friends-family' ? 'Friends & Family' : 
                       greetingCategory === 'new-people' ? 'New People' : 'General'}
                    </h2>
                    <div className="w-24" />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 overflow-y-auto">
                    {greetings
                      .filter(g => g.category === greetingCategory)
                      .map((greeting, index) => {
                        const isGazed = gazedOption === greeting.id;
                        const gazePct = Math.min((gazeDuration[greeting.id] || 0) / 2000 * 100, 100);
                        
                        return (
                          <motion.button
                            key={greeting.id}
                            ref={(el) => (optionRefs.current[greeting.id] = el)}
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: index * 0.1 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => selectGreeting(greeting)}
                            className={`relative bg-gradient-to-br from-indigo-400 to-purple-500 text-white rounded-2xl p-8 shadow-xl hover:shadow-2xl transition-all ${
                              isGazed ? 'ring-4 ring-yellow-400' : ''
                            }`}
                          >
                            <div className="text-4xl font-bold text-center">{greeting.text}</div>
                            
                            {isGazed && gazePct > 0 && (
                              <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none">
                                <motion.div
                                  className="h-full bg-white/30"
                                  initial={{ width: '0%' }}
                                  animate={{ width: `${gazePct}%` }}
                                  transition={{ duration: 0.1 }}
                                />
                              </div>
                            )}
                          </motion.button>
                        );
                      })}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {state === 'listening' && <motion.div key="listening" initial={{
          opacity: 0,
          scale: 0.9
        }} animate={{
          opacity: 1,
          scale: 1
        }} exit={{
          opacity: 0,
          scale: 0.9
        }} className="flex flex-col items-center justify-center w-full max-w-2xl">
              <motion.div animate={{
            scale: [1, 1.2, 1]
          }} transition={{
            duration: 2,
            repeat: Infinity,
            ease: 'easeInOut'
          }} className="w-20 h-20 rounded-full bg-gradient-to-br from-red-400 to-pink-500 flex items-center justify-center mb-6 shadow-lg">
                <Mic className="w-10 h-10 text-white" />
              </motion.div>

              {/* Live Transcript Display with Progress Bar */}
              <div className="w-full space-y-4">
                <motion.div initial={{
              opacity: 0,
              height: 0
            }} animate={{
              opacity: 1,
              height: 'auto'
            }} className="w-full bg-white/80 backdrop-blur-sm rounded-3xl px-8 py-6 shadow-lg min-h-[100px] flex items-center justify-center">
                  <p className="text-xl text-gray-800 text-center">
                    {liveTranscript || 'Listening...'}
                  </p>
                </motion.div>

                {/* Progress Bar */}
                <div className="w-full bg-white/50 rounded-full h-3 overflow-hidden">
                  <motion.div className="h-full bg-gradient-to-r from-red-400 to-pink-500 rounded-full" style={{
                width: `${recordingProgress}%`
              }} />
                </div>
              </div>
            </motion.div>}

          {state === 'thinking' && <motion.div key="thinking" initial={{
          opacity: 0,
          scale: 0.9
        }} animate={{
          opacity: 1,
          scale: 1
        }} exit={{
          opacity: 0,
          scale: 0.9
        }} className="flex flex-col items-center justify-center">
              <motion.div animate={{
            rotate: 360
          }} transition={{
            duration: 2,
            repeat: Infinity,
            ease: 'linear'
          }} className="w-20 h-20 rounded-full bg-gradient-to-br from-purple-400 to-blue-500 flex items-center justify-center shadow-lg">
                <Sparkles className="w-10 h-10 text-white" />
              </motion.div>
            </motion.div>}

          {state === 'selecting' && imageOptions.length > 0 && <motion.div key="selecting" initial={{
          opacity: 0
        }} animate={{
          opacity: 1
        }} exit={{
          opacity: 0
        }} className="w-full h-full max-w-7xl mx-auto p-4">
              <div className="grid grid-cols-2 gap-3 h-full">
                {imageOptions.map((option, index) => {
                  const isGazed = gazedOption === option.id;
                  const gazePct = Math.min((gazeDuration[option.id] || 0) / 2000 * 100, 100);
                  
                  return <motion.button key={option.id} ref={(el) => optionRefs.current[option.id] = el} initial={{
              opacity: 0,
              scale: 0.8
            }} animate={{
              opacity: 1,
              scale: 1
            }} transition={{
              delay: index * 0.1
            }} whileTap={{
              scale: 0.95
            }} onClick={() => handleImageSelect(option)} disabled={selectedOption !== null} className={`relative rounded-3xl overflow-hidden transition-shadow ${selectedOption === option.id ? 'ring-8 ring-blue-500 shadow-xl' : isGazed ? 'ring-4 ring-yellow-400 shadow-2xl' : 'shadow-xl hover:shadow-2xl'}`}>
                    <img src={option.url} alt={option.label} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent flex items-end justify-center pb-4 sm:pb-6">
                      <span className="text-white text-xl sm:text-2xl font-bold drop-shadow-lg">
                        {option.label}
                      </span>
                    </div>
                    
                    {/* Gaze progress indicator */}
                    {isGazed && eyeTrackingEnabled && <div className="absolute top-0 left-0 right-0 h-2 bg-white/30">
                        <motion.div className="h-full bg-yellow-400" initial={{
                    width: 0
                  }} animate={{
                    width: `${gazePct}%`
                  }} transition={{
                    duration: 0.1
                  }} />
                      </div>}
                    {selectedOption === option.id && <motion.div initial={{
                scale: 0
              }} animate={{
                scale: 1
              }} className="absolute inset-0 bg-blue-500/20 flex items-center justify-center">
                        <div className="w-16 h-16 rounded-full bg-blue-500 flex items-center justify-center">
                          <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      </motion.div>}
                  </motion.button>;
})}
              </div>
            </motion.div>}
        </AnimatePresence>
      </div>
    </div>;
}