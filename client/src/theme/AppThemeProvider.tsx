/**
 * RTL setup per the MUI v9 "Right-to-left" guide:
 *  1. <html dir="rtl"> (index.html)
 *  2. createTheme({ direction: 'rtl' }) (theme.ts)
 *  3. an Emotion cache with the stylis RTL plugin, which flips CSS (margins, paddings, etc.)
 */
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import rtlPlugin from '@mui/stylis-plugin-rtl';
import type { ReactNode } from 'react';
import { prefixer } from 'stylis';
import { theme } from './theme';

const rtlCache = createCache({
  key: 'muirtl',
  stylisPlugins: [prefixer, rtlPlugin],
});

export function AppThemeProvider({ children }: { children: ReactNode }) {
  return (
    <CacheProvider value={rtlCache}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </CacheProvider>
  );
}
