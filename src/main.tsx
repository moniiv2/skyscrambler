import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker for offline play & automatic cache updates
registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    // Periodically check for updated deployments without interrupting gameplay
    window.setInterval(() => {
      registration.update().catch(() => {});
    }, 60 * 60 * 1000);
  },
});

createRoot(document.getElementById('root')!).render(<App />);
