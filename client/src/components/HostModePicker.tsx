import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import type { HostMode } from '../api/types';
import { he } from '../i18n/he';

/** Two large stacked choices with the explanation of the selected mode below. */
export function HostModePicker({
  value,
  onChange,
  disabled,
}: {
  value: HostMode;
  onChange: (m: HostMode) => void;
  disabled?: boolean;
}) {
  return (
    <Stack sx={{ gap: 1.5 }}>
      <ToggleButtonGroup
        value={value}
        exclusive
        fullWidth
        color="primary"
        disabled={disabled}
        onChange={(_e, v: HostMode | null) => v && onChange(v)}
      >
        <ToggleButton value="knows" sx={{ py: 1.5, fontWeight: 700 }}>
          {he.create.modeKnows}
        </ToggleButton>
        <ToggleButton value="blind" sx={{ py: 1.5, fontWeight: 700 }}>
          {he.create.modeBlind}
        </ToggleButton>
      </ToggleButtonGroup>
      <Typography variant="body2" color="text.secondary">
        {value === 'knows' ? he.create.modeKnowsHelp : he.create.modeBlindHelp}
      </Typography>
    </Stack>
  );
}
