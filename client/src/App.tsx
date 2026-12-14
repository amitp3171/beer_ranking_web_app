import Button from '@mui/material/Button';
import { lazy, Suspense } from 'react';
import { Page } from './components/Page';
import { Loading } from './components/Status';
import { he } from './i18n/he';
import { navigate, paths, useRoute } from './router';
import { CreateGame } from './screens/CreateGame';
import { Game } from './screens/Game';
import { GradeBeer } from './screens/GradeBeer';
import { Home } from './screens/Home';
import { Join } from './screens/Join';
import { Rejoin } from './screens/Rejoin';

// Only the (single) pourer device needs this screen.
const Pour = lazy(() => import('./screens/Pour').then((m) => ({ default: m.Pour })));

export function App() {
  const route = useRoute();
  switch (route.name) {
    case 'home':
      return <Home />;
    case 'new':
      return <CreateGame />;
    case 'join':
      return <Join key={route.code} code={route.code} />;
    case 'game':
      return <Game key={route.code} code={route.code} />;
    case 'beer':
      return <GradeBeer key={route.code} code={route.code} n={route.n} />;
    case 'pour':
      return (
        <Suspense fallback={<Loading />}>
          <Pour key={route.code} code={route.code} />
        </Suspense>
      );
    case 'rejoin':
      return <Rejoin key={route.code} code={route.code} />;
    case 'notFound':
      return (
        <Page>
          <Button variant="contained" onClick={() => navigate(paths.home())}>
            {he.common.home}
          </Button>
        </Page>
      );
  }
}
