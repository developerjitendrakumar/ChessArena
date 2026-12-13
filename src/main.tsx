import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Prevent third-party browser extension script errors (e.g. attempting to overwrite window.fetch) from disrupting the app
if (typeof window !== 'undefined') {
  const isExtensionError = (source?: string | null) =>
    typeof source === 'string' &&
    (source.includes('chrome-extension://') || source.includes('moz-extension://'));

  window.addEventListener(
    'error',
    (event) => {
      if (isExtensionError(event.filename) || isExtensionError(event.error?.stack)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );

  window.addEventListener(
    'unhandledrejection',
    (event) => {
      const stack = typeof event.reason?.stack === 'string' ? event.reason.stack : '';
      if (stack.includes('chrome-extension://') || stack.includes('moz-extension://')) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(registration => {
      console.log('SW registered: ', registration);
    }).catch(registrationError => {
      console.log('SW registration failed: ', registrationError);
    });
  });
}
