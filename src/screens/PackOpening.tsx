// Opening a pack: tear it, turn the 5 stamps over one by one, then file them in the album.
import { useState } from 'react';
import type { Series } from '../../shared/series';
import { stampKey, type StampRef } from '../../shared/draw';
import { filePack, type Album } from '../album';
import { Stamp } from '../stamps/Stamp';
import { stampLabel, type StampNumber } from '../stamps/catalogue';
import { useToast } from '../Toast';

type Props = { album: Album; pack: StampRef[]; series: Series[]; onFiled: () => void };

const STAMP_W = 190;

// "New" if the album had none before this pack and it's the first of its kind in the pack.
const tagsFor = (album: Album, pack: StampRef[]): string[] => {
  const seen: Record<string, number> = {};
  return pack.map((s) => {
    const k = stampKey(s);
    const before = (album.owned[k] ?? 0) + (seen[k] ?? 0);
    seen[k] = (seen[k] ?? 0) + 1;
    return before === 0 ? 'New!' : `Spare · you'll have ${before + 1}`;
  });
};

export const PackOpening = ({ album, pack, series, onFiled }: Props): React.JSX.Element => {
  const toast = useToast();
  const [torn, setTorn] = useState(false);
  const [shown, setShown] = useState<boolean[]>(() => pack.map(() => false));
  const byId = new Map(series.map((s) => [s.id, s]));
  const tags = tagsFor(album, pack);
  const allShown = shown.every(Boolean);

  const [filing, setFiling] = useState(false);
  const file = async (): Promise<void> => {
    setFiling(true);
    try {
      const bonuses = await filePack();
      const done = bonuses.map((id) => byId.get(id)?.name).filter(Boolean);
      toast(done.length ? `${done.join(' & ')} complete · Pack earned` : 'Filed in your album');
      onFiled();
    } catch (err) {
      console.error('Could not file the pack', err);
      toast(err instanceof Error ? err.message : 'Could not file the pack');
      setFiling(false);
    }
  };

  return (
    <section style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, textAlign: 'center' }}>
      <p className="label-caps">Window 1 · New issues</p>
      <h1 style={{ fontSize: 38 }}>{torn ? 'Five new stamps' : 'A sealed pack'}</h1>

      {!torn ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
          <div className="pack-envelope" aria-hidden="true">
            <span className="pack-envelope-flap" />
            <span className="label pack-tear-label">TEAR HERE</span>
            <span className="mark" style={{ fontSize: 30, transform: 'rotate(-6deg)' }}>5 STAMPS</span>
          </div>
          <button type="button" className="btn-stamp" onClick={() => setTorn(true)}>Tear it open</button>
        </div>
      ) : (
        <>
          <p>Tap each stamp to turn it over.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 22 }}>
            {pack.map((ref, i) => {
              const s = byId.get(ref.recipeId);
              const n = ref.number as StampNumber;
              return (
                <div key={i} className="pack-slot" style={{ width: 192 }}>
                  {!shown[i] ? (
                    <button
                      type="button"
                      className="face-down"
                      aria-label={`Turn over stamp ${i + 1}`}
                      onClick={() => setShown((v) => v.map((x, j) => (j === i ? true : x)))}
                    >
                      <span className="ink" style={{ fontSize: 22, color: 'var(--stamp-red)' }}>P</span>
                      <span className="label">Turn over</span>
                    </button>
                  ) : (
                    <div className="flip-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                      {s ? <Stamp series={s} number={n} width={STAMP_W} enlarge /> : <p className="label">A retired series</p>}
                      <span className={'chip' + (tags[i] === 'New!' ? ' chip-new' : '')} aria-label={s ? `${stampLabel(s, n)}: ${tags[i]}` : tags[i]}>{tags[i]}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
            <button type="button" className="btn label" disabled={allShown} onClick={() => setShown(pack.map(() => true))}>Turn them all over</button>
            <button type="button" className="btn-stamp" disabled={!allShown || filing} onClick={file}>Put them in my album</button>
          </div>
        </>
      )}
    </section>
  );
};
