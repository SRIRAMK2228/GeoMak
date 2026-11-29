import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

// Remove browser tab icon completely with transparent 1x1 pixel
const TRANSPARENT_ICON =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
try {
  document.querySelectorAll("link[rel*='icon']").forEach((el) => el.remove());
  const iconLink = document.createElement('link');
  iconLink.type = 'image/png';
  iconLink.rel = 'icon';
  iconLink.href = TRANSPARENT_ICON;
  document.head.appendChild(iconLink);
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
