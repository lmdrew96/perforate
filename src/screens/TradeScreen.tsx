// Trade-ins: put 3 spares in the tray and hand them over for a sealed pack.
// Only spares can be picked; your last copy of a stamp always stays in the album.
import { useState } from 'react';
import { parseStampKey, TRADE_SIZE } from '../../shared/draw';
import type { Series } from '../../shared/series';
import { numbersOwned, tradeIn, type Album } from '../album';
import { Stamp } from '../stamps/Stamp';
import { stampLabel, type StampNumber } from '../stamps/catalogue';
import { useToast } from '../Toast';

type Props = { album: Album; series: Series[] };

const STAMP_W = 130;

export const TradeScreen = ({ album, series }: Props): React.JSX.Element => {
  const toast = useToast();
  const [tray, setTray] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const byId = new Map(series.map((s) => [s.id, s]));

  // Every stamp you hold more than one of, with how many spares are still out of the tray.
  const spares = Object.entries(album.owned)
    .filter(([, n]) => n > 1)
    .flatMap(([key, n]) => {
      const ref = parseStampKey(key);
      const s = ref && byId.get(ref.recipeId);
      if (!ref || !s) return [];
      const left = n - 1 - tray.filter((k) => k === key).length;
      return [{ key, s, number: ref.number as StampNumber, left }];
    })
    .sort((a, b) => a.s.name.localeCompare(b.s.name) || a.number - b.number);

  const started = series
    .map((s) => ({ s, have: numbersOwned(album, s.id) }))
    .filter((p) => p.have > 0)
    .sort((a, b) => b.have - a.have);

  const trade = async (): Promise<void> => {
    setBusy(true);
    try {
      await tradeIn(tray);
      setTray([]);
      toast('Pack earned');
    } catch (err) {
      console.error('Trade-in failed', err);
      toast(err instanceof Error ? err.message : 'The trade didn’t go through');
    } finally {
      setBusy(false);
    }
  };

  const full = tray.length === TRADE_SIZE;
  const trayLine = full ? 'Ready to trade.' : `Pick ${TRADE_SIZE - tray.length} more spare${TRADE_SIZE - tray.length === 1 ? '' : 's'} below.`;

  return (
    <div className="counter-layout">
      <section style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <p className="label-caps" style={{ marginBottom: 6 }}>Window 2 · Exchange</p>
          <h1 style={{ fontSize: 36 }}>Trade 3 doubles for a pack</h1>
        </div>

        <div className="card" style={{ padding: 20, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 18 }}>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            {Array.from({ length: TRADE_SIZE }, (_, i) => {
              const key = tray[i];
              const ref = key ? parseStampKey(key) : null;
              const s = ref ? byId.get(ref.recipeId) : undefined;
              return ref && s ? (
                <button key={i} type="button" className="bare-button" aria-label={`Take ${stampLabel(s, ref.number as StampNumber)} back out of the tray`}
                  onClick={() => setTray((t) => t.filter((_, j) => j !== i))}>
                  <Stamp series={s} number={ref.number as StampNumber} width={STAMP_W} />
                </button>
              ) : (
                <div key={i} className="empty-slot" style={{ width: STAMP_W }}><span className="label">Spare {i + 1}</span></div>
              );
            })}
          </div>
          <div style={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p className="label" style={{ fontSize: 15 }}>{trayLine}</p>
            <button type="button" className="btn-stamp" style={{ alignSelf: 'flex-start' }} disabled={!full || busy} onClick={trade}>Trade for a pack</button>
          </div>
        </div>

        <h2 style={{ fontSize: 22 }}>Your spares</h2>
        {spares.length === 0 ? (
          <p>No doubles yet. Open a few more packs and they'll turn up here.</p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
            {spares.map((sp) => (
              <div key={sp.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <button type="button" className="bare-button" disabled={full || sp.left < 1}
                  aria-label={`Put a spare ${stampLabel(sp.s, sp.number)} in the tray (${sp.left} left)`}
                  onClick={() => setTray((t) => [...t, sp.key])}>
                  <Stamp series={sp.s} number={sp.number} width={STAMP_W} />
                </button>
                <span className="label" style={{ fontSize: 13 }}>{sp.left} spare{sp.left === 1 ? '' : 's'} left</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <aside className="panel" style={{ flex: '1 1 300px', minWidth: 0, padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <p className="label-caps" style={{ marginBottom: 6 }}>Series bonus</p>
          <p style={{ lineHeight: 1.45 }}>Fill all six numbers of a recipe and the counter pays one bonus pack. The misprint isn't needed.</p>
        </div>
        {started.length === 0 && <p className="label">No series started yet.</p>}
        {started.map(({ s, have }) => (
          <div key={s.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <span className="ink" style={{ fontSize: 17 }}>{s.name}</span>
              <span className="label">{album.claimed.includes(s.id) ? 'Bonus paid' : `${have} of 6`}</span>
            </div>
            <div className="meter" aria-hidden="true"><div style={{ width: `${(have / 6) * 100}%` }} /></div>
          </div>
        ))}
      </aside>
    </div>
  );
};
