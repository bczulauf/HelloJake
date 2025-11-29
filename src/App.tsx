import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ConversationApp } from './components/ConversationApp';
import { EyeTrackingTest } from './components/EyeTrackingTest';
import { CalibrationPage } from './components/CalibrationPage';
import { CustomizePage } from './components/CustomizePage';
import { ChatHistory } from './components/ChatHistory';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ConversationApp />} />
        <Route path="/test" element={<EyeTrackingTest />} />
        <Route path="/calibrate" element={<CalibrationPage />} />
        <Route path="/customize" element={<CustomizePage />} />
        <Route path="/chat" element={<ChatHistory />} />
      </Routes>
    </BrowserRouter>
  );
}