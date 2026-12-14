import CheckIcon from '@mui/icons-material/Check';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { useEffect, useState } from 'react';
import { he } from '../i18n/he';
import { copyToClipboard } from './ShareButton';

/** Shows a URL as plain, selectable text with a "copy" button that confirms for 2 s. */
export function CopyLink({ url, label }: { url: string; label: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <Stack sx={{ gap: 1 }}>
      <Box
        dir="ltr"
        sx={{
          px: 1.5,
          py: 1.25,
          borderRadius: '10px',
          bgcolor: 'rgba(62, 42, 26, 0.06)',
          border: '1px solid rgba(62, 42, 26, 0.15)',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '0.95rem',
          // Logical value: 'left' would be flipped to 'right' by the RTL stylis plugin.
          textAlign: 'start',
          overflowWrap: 'anywhere',
          userSelect: 'all', // one tap/click selects the whole link
          WebkitUserSelect: 'all',
        }}
      >
        {url}
      </Box>
      <Button
        variant="contained"
        fullWidth
        color={copied ? 'success' : 'primary'}
        startIcon={copied ? <CheckIcon /> : <ContentCopyIcon />}
        onClick={async () => setCopied(await copyToClipboard(url))}
        aria-live="polite"
      >
        {copied ? he.common.copied : label}
      </Button>
    </Stack>
  );
}
