import { createTheme } from '@mui/material/styles';

const FONT = '"Heebo Variable", "Heebo", system-ui, -apple-system, "Segoe UI", Arial, sans-serif';

export const theme = createTheme({
  direction: 'rtl',
  palette: {
    mode: 'light',
    primary: { main: '#A35200', light: '#E8A317', dark: '#6E3700', contrastText: '#FFFFFF' },
    secondary: { main: '#3E2A1A', contrastText: '#FFFFFF' },
    success: { main: '#2E7D32' },
    background: { default: '#FFF8EC', paper: '#FFFFFF' },
    text: { primary: '#2B1D12', secondary: '#6B5A4B' },
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: FONT,
    h1: { fontSize: '2rem', fontWeight: 800 },
    h2: { fontSize: '1.6rem', fontWeight: 800 },
    h3: { fontSize: '1.3rem', fontWeight: 700 },
    h4: { fontSize: '1.15rem', fontWeight: 700 },
    button: { fontWeight: 700, textTransform: 'none', fontSize: '1rem' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        html: {
          // iOS: don't inflate text in landscape; keep our sizes.
          WebkitTextSizeAdjust: '100%',
          textSizeAdjust: '100%',
        },
        body: {
          // Landscape on notched iPhones: keep content out from under the notch.
          paddingLeft: 'env(safe-area-inset-left)',
          paddingRight: 'env(safe-area-inset-right)',
          WebkitTapHighlightColor: 'transparent',
          // Break over-long words (e.g. a 60-char beer name) only when they can't fit a line.
          overflowWrap: 'break-word',
        },
        // No double-tap-to-zoom delay on controls (iOS Safari / Android Chrome).
        'button, a, [role="button"], [role="tab"], input, label': {
          touchAction: 'manipulation',
        },
        // Inputs must be >= 16px or iOS Safari zooms the page on focus.
        'input, textarea, select': { fontSize: 'max(16px, 1em)' },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 12, minHeight: 48 },
        sizeLarge: { minHeight: 56, fontSize: '1.1rem' },
      },
    },
    MuiIconButton: {
      styleOverrides: { root: { minWidth: 44, minHeight: 44 } },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { border: '1px solid rgba(62, 42, 26, 0.12)' } },
    },
    MuiTextField: {
      defaultProps: { fullWidth: true },
    },
    MuiDialog: {
      styleOverrides: { paper: { margin: 16, width: 'calc(100% - 32px)' } },
    },
  },
});
