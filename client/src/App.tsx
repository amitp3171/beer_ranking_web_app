import Button from '@mui/material/Button';
import { Page } from './components/Page';
import { he } from './i18n/he';
import { navigate, paths, useRoute } from './router';
import { CreateGame } from './screens/CreateGame';
import { Game } from './screens/Game';
import { GradeBeer } from './screens/GradeBeer';
import { Home } from './screens/Home';
import { Join } from './screens/Join';
import { Pour } from './screens/Pour';
import { Rejoin } from './screens/Rejoin';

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
      return <Pour key={route.code} code={route.code} />;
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
