import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Home, Download } from 'lucide-react';
import { Link } from 'react-router-dom';

type Message = {
  id: string;
  type: 'partner' | 'jake';
  content: string;
  imageUrl?: string;
};

export function ChatHistory() {
  const [messages, setMessages] = useState<Message[]>([]);

  // Load messages from localStorage
  useEffect(() => {
    const loadMessages = () => {
      const saved = localStorage.getItem('jake-talk-messages');
      if (saved) {
        try {
          setMessages(JSON.parse(saved));
        } catch (e) {
          console.error('Failed to load messages:', e);
        }
      }
    };
    
    loadMessages();
    
    // Poll for updates every second
    const interval = setInterval(loadMessages, 1000);
    return () => clearInterval(interval);
  }, []);

  const downloadConversation = () => {
    const text = messages
      .map(m => `${m.type === 'jake' ? 'Jake' : 'Partner'}: ${m.content}`)
      .join('\n\n');
    
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jake-conversation-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="relative z-40 px-6 pt-6 pb-4 bg-white/50 backdrop-blur-sm border-b border-white/20">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-2 px-5 py-3 rounded-full bg-white text-gray-700 font-medium shadow-lg hover:shadow-xl transition-all"
          >
            <Home className="w-5 h-5" />
            Back to App
          </Link>

          <h1 className="text-3xl font-bold text-gray-800">
            Conversation History
          </h1>

          <div className="flex items-center gap-3">
            {messages.length > 0 && (
              <button
                onClick={downloadConversation}
                className="flex items-center gap-2 px-5 py-3 rounded-full bg-blue-500 text-white font-medium shadow-lg hover:shadow-xl transition-all"
              >
                <Download className="w-5 h-5" />
                Download
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center text-gray-400">
              <p className="text-xl">No conversation yet</p>
              <p className="text-sm mt-2">Messages will appear here as you chat</p>
            </div>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto flex flex-col space-y-4">
            <AnimatePresence mode="popLayout">
              {messages.map(message => (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className={`flex ${message.type === 'jake' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-lg rounded-3xl px-6 py-4 ${
                    message.type === 'jake'
                      ? 'bg-gradient-to-br from-blue-500 to-purple-600 text-white'
                      : 'bg-white text-gray-800 shadow-lg'
                  }`}>
                    {message.imageUrl && (
                      <img
                        src={message.imageUrl}
                        alt={message.content}
                        className="w-24 h-24 rounded-2xl object-cover mb-3"
                      />
                    )}
                    <p className="text-lg font-medium">{message.content}</p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
