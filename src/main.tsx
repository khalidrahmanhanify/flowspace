import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './styles/index.css';

async function start() {
  // Design preview (npm run dev:preview) swaps the backend for an in-browser mock with sample
  // data. This branch is removed from production builds because MODE is a build-time constant.
  if (import.meta.env.MODE === 'design-preview') {
    const { installMockBackend } = await import('./dev/mockBackend');
    installMockBackend();
  }
  const { App } = await import('./app/App');
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
      {import.meta.env.MODE === 'design-preview' && (
        <div
          role="status"
          className="fixed bottom-3 left-3 z-[60] rounded-full bg-amber px-4 py-2 text-xs font-medium text-ink shadow-pop"
        >
          Design preview · sample data · nothing is saved
        </div>
      )}
    </StrictMode>,
  );
}

void start();
