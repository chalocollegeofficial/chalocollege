import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '@/App';
import '@/index.css';

const originalRoot = document.getElementById('root');
const hasPrerenderedContent = originalRoot?.dataset?.prerendered === 'true';

let appRoot = originalRoot;
let prerenderRoot = null;

if (hasPrerenderedContent && originalRoot) {
  prerenderRoot = originalRoot;
  prerenderRoot.id = 'seo-prerender-root';

  appRoot = document.createElement('div');
  appRoot.id = 'root';
  appRoot.setAttribute('aria-hidden', 'true');
  appRoot.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;width:100%;';
  prerenderRoot.insertAdjacentElement('afterend', appRoot);
}

ReactDOM.createRoot(appRoot).render(<App />);

if (prerenderRoot) {
  let completed = false;
  let fallbackTimer;

  const completeHandoff = () => {
    if (completed) return;
    completed = true;
    observer.disconnect();
    window.clearTimeout(fallbackTimer);
    appRoot.removeAttribute('aria-hidden');
    appRoot.removeAttribute('style');
    prerenderRoot.remove();
  };

  const routeIsReady = () => Boolean(
    appRoot.querySelector('h1') && !appRoot.querySelector('[data-route-loading="true"]')
  );

  const observer = new MutationObserver(() => {
    if (routeIsReady()) requestAnimationFrame(completeHandoff);
  });
  observer.observe(appRoot, { childList: true, subtree: true });

  if (routeIsReady()) requestAnimationFrame(completeHandoff);
  fallbackTimer = window.setTimeout(completeHandoff, 15000);
}
