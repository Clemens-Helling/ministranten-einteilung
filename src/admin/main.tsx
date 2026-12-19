import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../theme.css';
import '../index.css';
import './admin.css';
import { initTheme } from '../lib/theme';
import { registerServiceWorker } from '../lib/sw';
import { App } from './App';

initTheme();
registerServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
