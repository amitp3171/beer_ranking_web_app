import '@fontsource-variable/heebo';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { warmUpServer } from './api/client';
import { App } from './App';
import { he } from './i18n/he';
import { AppThemeProvider } from './theme/AppThemeProvider';

document.documentElement.lang = 'he';
document.documentElement.dir = 'rtl';
document.title = he.app.title;
warmUpServer();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppThemeProvider>
      <App />
    </AppThemeProvider>
  </StrictMode>,
);
