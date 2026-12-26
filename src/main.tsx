import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import '@fontsource-variable/atkinson-hyperlegible-mono/wght.css';
import './tokens.css';
import './base.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { fetchTheRest } from './ui/tickets';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// The tickets and the console's font would otherwise load when they're first needed, and by then
// there may be no connection. They wait until the first screen has everything it needs.
window.addEventListener('load', () => {
  setTimeout(fetchTheRest, 100);
  document.fonts.load('1em "Atkinson Hyperlegible Mono Variable"').catch(() => {});
});
