import '@ui5/webcomponents-react/dist/Assets.js';
import { setTheme } from '@ui5/webcomponents-base/dist/config/Theme.js';
import { setLanguage } from '@ui5/webcomponents-base/dist/config/Language.js';
import { ThemeProvider } from '@ui5/webcomponents-react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

setTheme('sap_horizon');
await setLanguage('de');
document.body.style.cssText =
  'margin:0;background:var(--sapBackgroundColor);font-family:var(--sapFontFamily);color:var(--sapTextColor);';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
);
