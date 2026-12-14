import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Chip from '@mui/material/Chip';
import Collapse from '@mui/material/Collapse';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { api } from '../api/client';
import type { ResultBeer, ResultsResponse } from '../api/types';
import { Bdi, Ltr } from '../components/Bdi';
import { Page } from '../components/Page';
import { ErrorState, Loading } from '../components/Status';
import { usePolling } from '../hooks/usePolling';
import { he } from '../i18n/he';
import { navigate, paths } from '../router';
import { CodeBadge } from './shared';

export function Results({ code, token }: { code: string; token: string }) {
  // Results are final once revealed: fetch once.
  const results = usePolling(() => api.results(code, token), `results:${code}:${token}`, null);
  const [open, setOpen] = useState<number | null>(null);

  return (
    <Page
      title={he.results.title}
      backTo={paths.home()}
      headerEnd={<CodeBadge code={code} />}
      footer={
        <Button variant="outlined" fullWidth onClick={() => navigate(paths.home())}>
          {he.common.home}
        </Button>
      }
    >
      {!results.data ? (
        results.loading ? (
          <Loading />
        ) : (
          <ErrorState error={results.error} onRetry={results.refresh} />
        )
      ) : (
        <Stack sx={{ gap: 1.5 }}>
          <Typography variant="body2" color="text.secondary">
            {he.results.tapHint}
          </Typography>
          {results.data.beers.map((b) => (
            <ResultRow
              key={b.number}
              beer={b}
              data={results.data!}
              open={open === b.number}
              onToggle={() => setOpen((o) => (o === b.number ? null : b.number))}
            />
          ))}
          <GraderLines data={results.data} />
        </Stack>
      )}
    </Page>
  );
}

function ResultRow({ beer, data, open, onToggle }: { beer: ResultBeer; data: ResultsResponse; open: boolean; onToggle: () => void }) {
  const medal = beer.average !== null ? he.results.medals[beer.rank - 1] : undefined;
  const notBlind = new Set(data.players.filter((p) => p.notBlind).map((p) => p.id));
  const top = beer.rank === 1 && beer.average !== null;

  return (
    <Paper sx={{ overflow: 'hidden', borderColor: top ? 'primary.light' : undefined, borderWidth: top ? 2 : 1 }}>
      <ButtonBase onClick={onToggle} aria-expanded={open} sx={{ width: '100%', display: 'block', textAlign: 'start', p: 1.5 }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 32, flexShrink: 0, textAlign: 'center', fontSize: medal ? '1.6rem' : '1.2rem', fontWeight: 800 }}>
            {medal ?? <Ltr>{he.results.rank(beer.rank)}</Ltr>}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 700, fontSize: { xs: '1.05rem', sm: '1.15rem' }, lineHeight: 1.3 }}>
              <Bdi>{beer.name}</Bdi>
            </Typography>
            <Typography variant="body2" color="text.secondary">
              <Ltr>{he.results.beerNumber(beer.number)}</Ltr> · {he.results.ratings(beer.ratingCount)}
            </Typography>
          </Box>
          <Typography sx={{ flexShrink: 0, fontSize: { xs: '1.4rem', sm: '1.6rem' }, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
            <Ltr>{beer.average === null ? he.results.noAverage : he.results.average(beer.average)}</Ltr>
          </Typography>
          <ExpandMoreIcon
            fontSize="small"
            sx={{ flexShrink: 0, transition: 'transform 150ms', transform: open ? 'rotate(180deg)' : 'none', color: 'text.secondary' }}
          />
        </Stack>
      </ButtonBase>
      <Collapse in={open} unmountOnExit>
        <List dense sx={{ px: 2, pb: 1.5, pt: 0 }}>
          {beer.grades.map((g) => (
            <ListItem key={g.playerId} disableGutters sx={{ justifyContent: 'space-between', gap: 1 }}>
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1, minWidth: 0 }}>
                <Typography sx={{ overflowWrap: 'anywhere' }}>
                  <Bdi>{g.nickname}</Bdi>
                </Typography>
                {notBlind.has(g.playerId) && <Chip size="small" color="warning" variant="outlined" label={he.results.notBlind} />}
              </Stack>
              <Typography sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                <Ltr>{he.results.score(g.score)}</Ltr>
              </Typography>
            </ListItem>
          ))}
        </List>
      </Collapse>
    </Paper>
  );
}

function GraderLines({ data }: { data: ResultsResponse }) {
  if (!data.mostGenerous || !data.harshest) return null;
  return (
    <Paper sx={{ p: 2, mt: 1, bgcolor: 'rgba(232, 163, 23, 0.08)' }}>
      <Stack sx={{ gap: 0.75 }}>
        <Typography>{he.results.mostGenerous(data.mostGenerous.nickname, data.mostGenerous.average)}</Typography>
        <Typography>{he.results.harshest(data.harshest.nickname, data.harshest.average)}</Typography>
      </Stack>
    </Paper>
  );
}
