import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

// Set GeoMak brand title icon in browser tab
const GEOMAK_FAVICON =
  'data:image/png;base64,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';
try {
  document.querySelectorAll("link[rel*='icon']").forEach((el) => el.remove());
  const iconLink = document.createElement('link');
  iconLink.type = 'image/png';
  iconLink.rel = 'icon';
  iconLink.href = GEOMAK_FAVICON;
  document.head.appendChild(iconLink);

  const shortcutLink = document.createElement('link');
  shortcutLink.rel = 'shortcut icon';
  shortcutLink.type = 'image/png';
  shortcutLink.href = GEOMAK_FAVICON;
  document.head.appendChild(shortcutLink);

  const appleLink = document.createElement('link');
  appleLink.rel = 'apple-touch-icon';
  appleLink.href = GEOMAK_FAVICON;
  document.head.appendChild(appleLink);
} catch {
  // Ignore in non-browser environments
}

// Clear old cached data when migrating to fresh geomak_db database
try {
  if (localStorage.getItem('prodesk_active_db') !== 'geomak_db') {
    localStorage.removeItem('prodesk_employees');
    localStorage.removeItem('prodesk_documents');
    localStorage.removeItem('prodesk_visas');
    localStorage.removeItem('prodesk_insurance');
    localStorage.removeItem('prodesk_licenses');
    localStorage.removeItem('prodesk_tasks');
    localStorage.removeItem('prodesk_activities');
    localStorage.setItem('prodesk_active_db', 'geomak_db');
  }
} catch {
  // Ignore in SSR/non-browser environments
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
