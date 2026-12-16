import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// iPhone home-screen app: with the translucent status bar, iOS sizes the page too short by the
// status bar height, so an empty strip stays at the bottom. A home-screen app always fills the
// whole screen, so take the height from the screen there. The browser is not affected.
function fitScreenHeight() {
  if ((navigator as Navigator & { standalone?: boolean }).standalone !== true) return;
  const portrait = window.matchMedia('(orientation: portrait)').matches;
  const h = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  const root = document.documentElement;
  root.classList.add('ios-app');
  root.style.setProperty('--app-h', `${h}px`);
  root.style.setProperty('--app-gap', `${Math.max(0, h - window.innerHeight)}px`);
}
fitScreenHeight();
window.addEventListener('resize', fitScreenHeight);
window.addEventListener('orientationchange', () => setTimeout(fitScreenHeight, 300));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Service worker: the app still opens when the network at the festival is slow or gone.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Ask the browser not to clear the saved orders when the phone runs low on space.
navigator.storage?.persist?.().catch(() => {});
