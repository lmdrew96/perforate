import { useAlbum } from './album';
import { AlbumScreen } from './screens/AlbumScreen';
import { ProofSheet } from './ProofSheet';
import { Counter } from './screens/Counter';
import { PackOpening } from './screens/PackOpening';
import { useSeries } from './series';
import { Shell, useTab, type Tab } from './Shell';

const TITLES: Record<'trade' | 'sort', [string, string]> = {
  trade: ['Window 2 · Exchange', 'Trade 3 doubles for a pack'],
  sort: ['Window 3 · Sorting room', 'Sort the mail'],
};

export const App = (): React.JSX.Element => {
  const [tab, setTab] = useTab();
  const album = useAlbum();
  const { series, loading, error } = useSeries();

  const screen = (t: Tab): React.JSX.Element => {
    if (t === 'proofs') return <ProofSheet />;
    if (t === 'counter') {
      if (album.opening) return <PackOpening album={album} pack={album.opening} series={series} onFiled={() => setTab('album')} />;
      return <Counter album={album} series={series} onTab={setTab} />;
    }
    if (t === 'album') return <AlbumScreen album={album} series={series} loading={loading} />;
    return (
      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <p className="label-caps">{TITLES[t][0]}</p>
        <h1 style={{ fontSize: 36 }}>{TITLES[t][1]}</h1>
      </section>
    );
  };

  return (
    <Shell tab={tab} onTab={setTab} packs={album.packs} username={null}>
      {error && <p role="alert" className="card" style={{ padding: 16, marginBottom: 20 }}>{error}</p>}
      {screen(tab)}
    </Shell>
  );
};
