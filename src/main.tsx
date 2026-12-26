import {createRoot} from 'react-dom/client';
import {initPWAUpdateManager} from './lib/pwaUpdateManager.ts';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  initPWAUpdateManager();
}

createRoot(document.getElementById('root')!).render(<App />);
