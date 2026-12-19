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
