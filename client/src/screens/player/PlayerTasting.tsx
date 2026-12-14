import { Page } from '../../components/Page';
import { OfflineBanner } from '../../components/Status';
import { he } from '../../i18n/he';
import { paths } from '../../router';
import { CodeBadge, type GameProps } from '../shared';
import { DoneButton, TastingGrid, useTasting } from '../tasting/TastingPanel';

export function PlayerTasting({ code, session, state }: GameProps) {
  const tasting = useTasting(code, session.token);
  return (
    <Page
      title={he.tasting.title}
      backTo={paths.home()}
      headerEnd={<CodeBadge code={code} />}
      footer={<DoneButton code={code} token={session.token} tasting={tasting} onDone={() => void state.refresh()} />}
    >
      <OfflineBanner show={!!state.error} />
      <TastingGrid code={code} tasting={tasting} />
    </Page>
  );
}
