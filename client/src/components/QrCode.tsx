import Box from '@mui/material/Box';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

export function QrCode({ value, alt, size = 220 }: { value: string; alt: string; size?: number }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    QRCode.toString(value, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#2B1D12', light: '#FFFFFF' } })
      .then((svg) => {
        if (!cancelled) setSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [value]);
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center' }}>
      {src ? (
        <img src={src} alt={alt} width={size} height={size} style={{ borderRadius: 12, background: '#fff' }} />
      ) : (
        <Box sx={{ width: size, height: size }} />
      )}
    </Box>
  );
}
