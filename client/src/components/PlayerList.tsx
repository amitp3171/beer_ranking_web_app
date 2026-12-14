import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import type { ReactNode } from 'react';
import type { PlayerSummary } from '../api/types';
import { he } from '../i18n/he';
import { Bdi } from './Bdi';

type Props = {
  players: PlayerSummary[];
  /** Show done / still-grading status icons. */
  showDone?: boolean;
  /** Highlight this player as "you". */
  meId?: string | null;
  /** Optional trailing element per player (e.g. a rejoin button). */
  action?: (p: PlayerSummary) => ReactNode;
};

export function PlayerList({ players, showDone, meId, action }: Props) {
  return (
    <List disablePadding>
      {players.map((p) => (
        <ListItem key={p.id} disableGutters secondaryAction={action?.(p)} sx={{ minHeight: 48 }}>
          {showDone && (
            <ListItemIcon sx={{ minWidth: 36 }}>
              {p.done ? (
                <CheckCircleIcon color="success" aria-label={he.hostTasting.doneTag} />
              ) : (
                <HourglassEmptyIcon color="disabled" aria-label={he.hostTasting.gradingTag} />
              )}
            </ListItemIcon>
          )}
          <ListItemText
            primary={
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <span style={{ fontWeight: p.id === meId ? 800 : 500 }}>
                  <Bdi>{p.nickname}</Bdi>
                </span>
                {p.isHost && <Chip size="small" label={he.hostLobby.hostTag} />}
                {!p.participates && <Chip size="small" variant="outlined" label={he.hostLobby.notGradingTag} />}
              </Stack>
            }
          />
        </ListItem>
      ))}
    </List>
  );
}
