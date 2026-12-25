import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { getSavedLanguage, LanguageProvider, TRANSLATIONS } from './lib/i18n.tsx';
import './index.css';

function renderFatalError(rootEl: HTMLElement, message: string): void {
  const lang = getSavedLanguage();
  const t = TRANSLATIONS[lang];
  const wrapper = document.createElement('div');
  wrapper.dir = lang === 'ar' ? 'rtl' : 'ltr';
  wrapper.style.cssText =
    'min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;background:#141418;color:#f5f5f4;font-family:system-ui,sans-serif;text-align:center;';

  const title = document.createElement('h1');
  title.textContent = t.app.fatalErrorTitle;
  title.style.cssText = 'font-size:20px;font-weight:600;margin:0 0 12px;';

  const detail = document.createElement('p');
  detail.dir = 'ltr';
  detail.textContent = message;
  detail.style.cssText =
    'max-width:480px;word-break:break-word;background:#221215;border:1px solid rgba(153,27,27,0.65);color:#fecaca;padding:12px 16px;border-radius:10px;font-size:12px;font-family:monospace;';

  const btn = document.createElement('button');
  btn.textContent = t.common.reload;
  btn.style.cssText =
    'margin-top:20px;background:#dc2626;color:#fff;border:0;border-radius:8px;padding:10px 20px;font-size:14px;cursor:pointer;';
  btn.onclick = () => window.location.reload();

  wrapper.append(title, detail, btn);
  rootEl.replaceChildren(wrapper);
}

const rootEl = document.getElementById('root');
if (rootEl) {
  window.addEventListener('error', (event) => {
    if (rootEl.childElementCount === 0) {
      renderFatalError(rootEl, event.message || TRANSLATIONS[getSavedLanguage()].app.runtimeErrorFallback);
    }
  });

  try {
    createRoot(rootEl).render(
      <LanguageProvider>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </LanguageProvider>
    );
  } catch (err) {
    renderFatalError(
      rootEl,
      err instanceof Error ? err.message : TRANSLATIONS[getSavedLanguage()].app.runtimeErrorFallback
    );
  }
}
