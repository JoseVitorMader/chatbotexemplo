import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Sidebar    from './components/Sidebar';
import Dashboard  from './pages/Dashboard';
import FlowEditor from './pages/FlowEditor';
import History    from './pages/History';
import Settings   from './pages/Settings';
import socket     from './socket';
import './App.css';

export default function App() {
  const [status, setStatus] = useState('disconnected');

  useEffect(() => {
    socket.on('connection-status', (s) => setStatus(s.status));
    return () => socket.off('connection-status');
  }, []);

  return (
    <BrowserRouter>
      <div className="app-shell">
        <Sidebar status={status} />
        <main className="app-content">
          <Routes>
            <Route path="/"          element={<Dashboard />} />
            <Route path="/fluxo"     element={<FlowEditor />} />
            <Route path="/historico" element={<History />} />
            <Route path="/settings"  element={<Settings />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
