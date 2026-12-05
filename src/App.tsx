import { useState } from 'react';
import { AccountDialog, type AccountMode } from './AccountDialog';
import { shouldNudge, signOut, useAccount, useAlbum } from './album';
import type { StampRef } from '../shared/draw';
import type { StampNumber } from './stamps/catalogue';
import { ProofSheet } from './ProofSheet';
import { AlbumScreen } from './screens/AlbumScreen';
import { Counter } from './screens/Counter';
import { PackOpening } from './screens/PackOpening';
import { SortScreen } from './screens/SortScreen';
import { useSeries } from './series';
import { Shell, useTab, type Tab } from './Shell';
import { useToast } from './Toast';

const TITLES: Record<'trade', [string, string]> = {
  trade: ['Window 2 · Exchange', 'Trade 3 doubles for a pack'],
};

export const App = (): React.JSX.Element => {
  const toast = useToast();
  const [tab, setTab] = useTab();
  const album = useAlbum();
  const account = useAccount();
  const { series, loading, error } = useSeries();
  const [dialog, setDialog] = useState<AccountMode | null>(null);
  const [held, setHeld] = useState<StampRef[]>([]);

  // After a guest's first pack is filed, offer to keep it with an account (once).
  const filed = (pack: StampRef[]): void => {
    setTab('album');
    if (shouldNudge()) { setHeld(pack); setDialog('nudge'); }
  };

  const leave = async (): Promise<void> => {
    try {
      await signOut();
      toast('Signed out');
    } catch (err) {
      console.error('Sign out failed', err);
      toast("Couldn't sign out");
    }
  };

  const accountControls =
    account.status === 'checking' ? null : account.status === 'player' ? (
      <>
        <span className="label" style={{ fontSize: 15 }}>Signed in as {account.username}</span>
        <button type="button" className="btn label" onClick={leave}>Sign out</button>
      </>
    ) : (
      <>
        <button type="button" className="btn label" onClick={() => setDialog('signin')}>Sign in</button>
        <button type="button" className="tab tab-on" onClick={() => setDialog('signup')}>Guest · Sign up</button>
      </>
    );

  const screen = (t: Tab): React.JSX.Element => {
    if (account.status === 'checking') return <p className="label">Opening the counter…</p>;
    if (t === 'proofs') return <ProofSheet />;
    if (t === 'counter') {
      if (album.opening) return <PackOpening album={album} pack={album.opening} series={series} onFiled={() => filed(album.opening ?? [])} />;
      return <Counter album={album} series={series} onTab={setTab} />;
    }
    if (t === 'album') return <AlbumScreen album={album} series={series} loading={loading} />;
    if (t === 'sort') return <SortScreen series={series} />;
    return (
      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <p className="label-caps">{TITLES[t][0]}</p>
        <h1 style={{ fontSize: 36 }}>{TITLES[t][1]}</h1>
      </section>
    );
  };

  return (
    <Shell tab={tab} onTab={setTab} packs={album.packs} account={accountControls}>
      {error && <p role="alert" className="card" style={{ padding: 16, marginBottom: 20 }}>{error}</p>}
      {screen(tab)}
      {dialog && (
        <AccountDialog
          mode={dialog}
          onMode={setDialog}
          onClose={() => setDialog(null)}
          held={held.flatMap((h) => {
            const s = series.find((x) => x.id === h.recipeId);
            return s ? [{ series: s, number: h.number as StampNumber }] : [];
          })}
        />
      )}
    </Shell>
  );
};
