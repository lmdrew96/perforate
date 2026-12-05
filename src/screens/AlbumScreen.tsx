// The album: one page per series, six numbered slots plus the misprint slot.
// Owned stamps fill their slot; spares show a count. Started series show first by default.
import { useState } from 'react';
import { KIND, type Series } from '../../shared/series';
import { albumStats, numbersOwned, type Album } from '../album';
import { Stamp } from '../stamps/Stamp';
import { MISPRINT, NUMBERS, type StampNumber } from '../stamps/catalogue';

type Props = { album: Album; series: Series[]; loading: boolean };

const SLOT_W = 150;
const SLOTS: StampNumber[] = [...NUMBERS, MISPRINT];

const started = (a: Album, s: Series): boolean => SLOTS.some((n) => (a.owned[`${s.id}:${n}`] ?? 0) > 0);

const SeriesPage = ({ album, s }: { album: Album; s: Series }): React.JSX.Element => {
  const have = numbersOwned(album, s.id);
  return (
    <article className="album-page">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '6px 14px' }}>
        <h2 style={{ fontSize: 26 }}>{s.name}</h2>
        {s.retired && <span className="mark retired-mark">RETIRED</span>}
        <span className="label">{KIND[s.board]} · {s.retired ? 'no longer issued' : 'LoomSeed recipe'}</span>
        <span className={'chip' + (have === 6 ? ' chip-new' : '')} style={{ marginLeft: 'auto', padding: '4px 10px', fontSize: 14 }}>
          {have === 6 ? 'Series complete' : `${have} of 6`}
        </span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
        {SLOTS.map((n) => {
          const count = album.owned[`${s.id}:${n}`] ?? 0;
          const name = n === MISPRINT ? 'Misprint' : `No. ${n}`;
          return (
            <div key={n} className="album-slot" style={{ width: SLOT_W }}>
              {count > 0 ? (
                <Stamp series={s} number={n} width={SLOT_W} enlarge />
              ) : (
                <div className={'empty-slot' + (n === MISPRINT ? ' empty-slot-misprint' : '')}><span className="label">{name}</span></div>
              )}
              <span className="label" style={{ fontSize: 13 }}>
                {count === 0 ? 'Not yet' : count === 1 ? name : `${name} · ${count - 1} spare${count > 2 ? 's' : ''}`}
              </span>
            </div>
          );
        })}
      </div>
    </article>
  );
};

export const AlbumScreen = ({ album, series, loading }: Props): React.JSX.Element => {
  const stats = albumStats(album, series);
  const mine = series.filter((s) => started(album, s));
  const [showAll, setShowAll] = useState(false);
  const all = showAll || mine.length === 0;
  // Retired series only have a page for players who own stamps from them.
  const pages = all ? series.filter((s) => !s.retired || started(album, s)) : mine;
  const issued = series.filter((s) => !s.retired).length;

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
        <h1 style={{ fontSize: 36 }}>Your album</h1>
        <p className="label" style={{ fontSize: 15 }}>
          {stats.total} stamps · {stats.kinds} of {stats.ofKinds} kinds · {stats.done} series done
        </p>
      </div>
      {mine.length > 0 && (
        <div role="group" aria-label="Which pages to show" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className={'tab' + (!all ? ' tab-on' : '')} aria-pressed={!all} onClick={() => setShowAll(false)}>
            Started ({mine.length})
          </button>
          <button type="button" className={'tab' + (all ? ' tab-on' : '')} aria-pressed={all} onClick={() => setShowAll(true)}>
            Every series ({issued})
          </button>
        </div>
      )}
      {loading && <p className="label">Fetching the catalogue…</p>}
      {!loading && mine.length === 0 && issued > 0 && (
        <p className="panel" style={{ padding: '12px 16px' }}>Your album is empty so far. Open a pack at the counter and your first stamps land here.</p>
      )}
      {pages.map((s) => <SeriesPage key={s.id} album={album} s={s} />)}
    </section>
  );
};
