import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Toaster from './components/Toaster.jsx';
import { LangProvider } from './lib/i18n.jsx';
import './index.css';

// Global error handler — catches uncaught errors and shows them on screen
// Appends to document.body (NOT #root) to avoid DOM conflicts with React's
// renderer, which would otherwise throw "removeChild" NotFoundError.
window.addEventListener('error', (e) => {
  if (document.querySelector('.global-error')) return;
  const div = document.createElement('div');
  div.className = 'global-error';
  div.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:99999;background:#fff;padding:24px;font-family:system-ui,sans-serif;overflow:auto;';
  div.innerHTML = `
    <div style="max-width:700px;margin:0 auto;">
      <h2 style="color:#e11d48;margin:0 0 12px;">❌ Runtime Error</h2>
      <pre style="background:#fef2f2;border:1px solid #fecaca;padding:16px;border-radius:8px;font-size:13px;white-space:pre-wrap;word-break:break-word;color:#991b1b;">${e.message || 'Unknown error'}\n\n${e.error?.stack || e.error || ''}</pre>
      <p style="color:#666;margin-top:12px;font-size:13px;">This is a runtime JavaScript error. Check the console for full details.</p>
    </div>
  `;
  document.body.appendChild(div);
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
    <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <LangProvider>
      <AuthProvider>
        <App />
        <Toaster />
      </AuthProvider>
      </LangProvider>
    </BrowserRouter>
    </MotionConfig>
    </ErrorBoundary>
  </React.StrictMode>,
);
