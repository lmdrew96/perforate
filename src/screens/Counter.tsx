// The counter: home. Packs on hand and the Open a pack button.
import type { Series } from '../../shared/series';
import { openPack, type Album } from '../album';
import { useToast } from '../Toast';

type Props = { album: Album; series: Series[] };

export const Counter = ({ album, series }: Props): React.JSX.Element => {
  const toast = useToast();
  const noPacks = album.packs < 1;
  const ready = series.length > 0;

  const open = (): void => {
    try {
      openPack(series.map((s) => s.id));
    } catch (err) {
      console.error('Could not open a pack', err);
      toast('No packs on hand');
    }
  };

  return (
    <div className="card" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 640 }}>
      <p className="label-caps">Window 1 · New issues</p>
      <h1 style={{ fontSize: 38 }}>{noPacks ? 'No packs on hand' : `${album.packs} ${album.packs === 1 ? 'pack is' : 'packs are'} waiting`}</h1>
      <p>Every stamp is printed from one of your LoomSeed recipes. Most are fresh printings with a new seed. Now and then you get the original, and very rarely a misprint.</p>
      <button type="button" className="btn-stamp" style={{ alignSelf: 'flex-start' }} disabled={noPacks || !ready} onClick={open}>
        Open a pack
      </button>
      {noPacks && <p className="label">No packs on hand. Earn one at another window.</p>}
    </div>
  );
};
