import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import ShareIcon from '@mui/icons-material/Share';
import Button, { type ButtonProps } from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import { useState } from 'react';
import { he } from '../i18n/he';

type Props = {
  url: string;
  text?: string;
  label: string;
  variant?: ButtonProps['variant'];
  color?: ButtonProps['color'];
};

const canShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';

/** Copies text; falls back to execCommand where the Clipboard API is missing (http on a LAN, old iOS). */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for older iOS / non-secure contexts (e.g. phone testing over LAN http).
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/** Uses the native share sheet when available (phones), otherwise copies the link. */
export function ShareButton({ url, text, label, variant = 'outlined', color = 'primary' }: Props) {
  const [copied, setCopied] = useState(false);
  const onClick = async () => {
    if (canShare()) {
      try {
        await navigator.share({ url, text, title: he.app.title });
        return;
      } catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return;
      }
    }
    if (await copyToClipboard(url)) setCopied(true);
  };
  return (
    <>
      <Button
        variant={variant}
        color={color}
        fullWidth
        startIcon={canShare() ? <ShareIcon /> : <ContentCopyIcon />}
        onClick={onClick}
      >
        {label}
      </Button>
      <Snackbar
        open={copied}
        autoHideDuration={2000}
        onClose={() => setCopied(false)}
        message={he.common.copied}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </>
  );
}
