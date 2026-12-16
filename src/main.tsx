import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { fitScreenEdges } from './screen';

fitScreenEdges();
window.addEventListener('resize', fitScreenEdges);
window.addEventListener('orientationchange', () => setTimeout(fitScreenEdges, 300));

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
