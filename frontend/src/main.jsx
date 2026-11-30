import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import '@fontsource-variable/playfair-display';           // Regular
import '@fontsource-variable/playfair-display/wght-italic.css'; // Italique

// Feuilles de style existantes (réutilisées sans modification)
import './styles/style.css';
import './styles/detail.css';
import './styles/agent.css';
import './styles/identite.css';
import './styles/home.css';
import './styles/app.css';

import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import App from './App';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HashRouter>
      <AuthProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </HashRouter>
  </StrictMode>
);
