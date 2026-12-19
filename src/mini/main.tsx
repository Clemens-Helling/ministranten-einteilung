import { createRoot } from 'react-dom/client';
import '../theme.css';
import '../index.css';
import { initTheme } from '../lib/theme';
import { registerServiceWorker } from '../lib/sw';
import { App } from './App';

initTheme();
registerServiceWorker();

// Bewusst ohne StrictMode: doppelte Effekte würden die PIN-Anmeldung doppelt abschicken (Fehlversuch-Sperre).
createRoot(document.getElementById('root')!).render(<App />);
