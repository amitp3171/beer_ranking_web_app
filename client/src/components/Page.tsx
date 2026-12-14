import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { useKeyboardOpen } from '../hooks/useMobile';
import { he } from '../i18n/he';
import { navigate } from '../router';

type Props = {
  title?: ReactNode;
  /** Where the header back button goes (omit for no back button). */
  backTo?: string;
  /** Element at the end of the header (e.g. the game code). */
  headerEnd?: ReactNode;
  /** Sticky bottom action area (primary buttons), kept above the iOS home indicator. */
  footer?: ReactNode;
  children: ReactNode;
};

export function Page({ title, backTo, headerEnd, footer, children }: Props) {
  const keyboardOpen = useKeyboardOpen();
  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 10,
          bgcolor: 'background.default',
          borderBottom: '1px solid rgba(62, 42, 26, 0.08)',
          pt: 'env(safe-area-inset-top)',
        }}
      >
        <Container maxWidth="sm" sx={{ px: 2 }}>
          <Stack direction="row" sx={{ alignItems: 'center', minHeight: 56, gap: 1 }}>
            {backTo && (
              // In RTL "back" points right, so the forward arrow (→) is the correct glyph.
              <IconButton edge="start" aria-label={he.common.back} onClick={() => navigate(backTo)}>
                <ArrowForwardIcon />
              </IconButton>
            )}
            <Typography variant="h3" component="h1" sx={{ flex: 1, minWidth: 0 }} noWrap>
              {title ?? he.app.title}
            </Typography>
            {headerEnd}
          </Stack>
        </Container>
      </Box>

      <Container component="main" maxWidth="sm" sx={{ flex: 1, px: 2, py: 2 }}>
        {children}
      </Container>

      {footer && !keyboardOpen && (
        <Box
          sx={{
            position: 'sticky',
            bottom: 0,
            zIndex: 10,
            bgcolor: 'background.default',
            borderTop: '1px solid rgba(62, 42, 26, 0.08)',
            pb: 'calc(12px + env(safe-area-inset-bottom))',
            pt: 1.5,
          }}
        >
          <Container maxWidth="sm" sx={{ px: 2 }}>
            {footer}
          </Container>
        </Box>
      )}
    </Box>
  );
}
