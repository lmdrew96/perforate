// The counter: home. Packs on hand, Open a pack, ways to earn more, and series progress at a glance.
import { useEffect, useState } from 'react';
import type { Series } from '../../shared/series';
import { albumStats, numbersOwned, openPack, type Album } from '../album';
import type { Tab } from '../Shell';
import { Stamp } from '../stamps/Stamp';
import type { StampNumber } from '../stamps/catalogue';
import { useToast } from '../Toast';

type Props = { album: Album; series: Series[]; onTab: (t: Tab) => void };

// Today's featured series, the same for everyone on a given local day.
const todaysSeries = (series: Series[]): Series | undefined => {
  if (series.length === 0) return undefined;
  const now = new Date();
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
  return series[day % series.length];
};

// The two stamps poking out of the counter's envelope: the next two series after today's featured
// one, each at a different printing, so the envelope looks like a mixed pack. Falls back to the
// featured series when there aren't enough others.
const envelopeStamps = (series: Series[], featured: Series | undefined): { s: Series; n: StampNumber }[] => {
  if (!featured) return [];
  const at = series.indexOf(featured);
  const pick = (k: number): Series => (series.length > k ? series[(at + k) % series.length] : featured);
  return [{ s: pick(1), n: 2 }, { s: pick(2), n: 4 }];
};

// The haiku for the series on display, written by Claude Haiku on the server and kept there.
// Nothing shows until it arrives, and nothing shows if one couldn't be written.
const useHaiku = (seriesId: string | undefined): string | null => {
  const [poem, setPoem] = useState<{ id: string; haiku: string } | null>(null);
  useEffect(() => {
    if (!seriesId) return;
    let live = true;
    fetch(`/api/haiku/${encodeURIComponent(seriesId)}`)
      .then((res) => (res.ok ? (res.json() as Promise<{ haiku: string | null }>) : { haiku: null }))
      .then((body) => { if (live && body.haiku) setPoem({ id: seriesId, haiku: body.haiku }); })
      .catch((err: unknown) => console.warn('No haiku today', err));
    return () => { live = false; };
  }, [seriesId]);
  return poem && poem.id === seriesId ? poem.haiku : null;
};

const PROGRESS_SHOWN = 5;

const EARN: { window: string; title: string; text: string; action: string; tab: Tab }[] = [
  { window: 'Window 2', title: 'Trade 3 doubles', text: 'Hand over three spare stamps, get a sealed pack back.', action: 'Go to trade-ins', tab: 'trade' },
  { window: 'The album', title: 'Finish a series', text: 'Collect all six numbers of one recipe for a bonus pack.', action: 'See your series', tab: 'album' },
  { window: 'Window 3', title: 'Sort the mail', text: 'Sort a sack of letters into the right cubbies. Good sorting pays a pack.', action: 'Grab the mail sack', tab: 'sort' },
];

export const Counter = ({ album, series, onTab }: Props): React.JSX.Element => {
  const toast = useToast();
  const noPacks = album.packs < 1;
  const active = series.filter((s) => !s.retired);
  const featured = todaysSeries(active);
  const [back, front] = envelopeStamps(active, featured);
  const haiku = useHaiku(featured?.id);
  const stats = albumStats(album, series);
  // Only the few series closest to done show here, so the card stays short however many recipes
  // there are; the rest are counted, and the album has them all.
  const started = series
    .map((s) => ({ s, have: numbersOwned(album, s.id) }))
    .filter((p) => p.have > 0 && p.have < 6)
    .sort((a, b) => b.have - a.have);
  const progress = started.slice(0, PROGRESS_SHOWN);
  const moreStarted = started.length - progress.length;
  const notStarted = active.filter((s) => numbersOwned(album, s.id) === 0).length;

  const [busy, setBusy] = useState(false);
  const open = async (): Promise<void> => {
    setBusy(true);
    try {
      await openPack(active.map((s) => s.id));
    } catch (err) {
      console.error('Could not open a pack', err);
      toast(err instanceof Error ? err.message : 'Could not open a pack');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="counter-layout">
      <section style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 28 }}>
        <div className="card" style={{ padding: 28, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 28 }}>
          <div className="pack-hero" aria-hidden="true">
            <div className="pack-hero-flap" />
            {back && front && (
              <>
                <div style={{ position: 'absolute', left: 8, top: 0, transform: 'rotate(-9deg)' }}><Stamp series={back.s} number={back.n} width={120} caption={false} /></div>
                <div style={{ position: 'absolute', left: 84, top: 12, transform: 'rotate(7deg)' }}><Stamp series={front.s} number={front.n} width={120} caption={false} /></div>
              </>
            )}
            <div className="pack-hero-sleeve"><span className="chip" style={{ fontSize: 13, padding: '3px 8px' }}>PACK · 5 STAMPS</span></div>
          </div>
          <div style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="label-caps">Window 1 · New issues</p>
            <h1 style={{ fontSize: 38 }}>{noPacks ? 'No packs on hand' : `${album.packs} ${album.packs === 1 ? 'pack is' : 'packs are'} waiting`}</h1>
            <p>Every stamp is printed from one of your LoomSeed recipes. Most are fresh printings with a new seed. Now and then you get the original, and very rarely a misprint.</p>
            <button type="button" className="btn-stamp" style={{ alignSelf: 'flex-start' }} disabled={noPacks || busy || active.length === 0} onClick={open}>
              Open a pack
            </button>
            {noPacks && <p className="label">No packs on hand. Earn one at another window.</p>}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ fontSize: 24 }}>Earn more packs</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 16 }}>
            {EARN.map((e) => (
              <div key={e.title} className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span className="label-caps">{e.window}</span>
                <h3 style={{ fontSize: 19 }}>{e.title}</h3>
                <p style={{ lineHeight: 1.45, flex: 1 }}>{e.text}</p>
                <button type="button" className="btn label" style={{ alignSelf: 'flex-start' }} onClick={() => onTab(e.tab)}>{e.action}</button>
              </div>
            ))}
          </div>
        </div>

        <div className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <span className="label-caps">Closest to done</span>
          {progress.length === 0 ? (
            <p>{stats.total === 0 ? 'No series started yet. Your first pack will start a few.' : 'Every series you’ve started is done. Open a pack to start more.'}</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px 24px' }}>
              {progress.map(({ s, have }) => (
                <div key={s.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span className="ink" style={{ fontSize: 17 }}>{s.name}</span>
                    <span className="label">{have} of 6</span>
                  </div>
                  <div className="meter" aria-hidden="true"><div style={{ width: `${(have / 6) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          )}
          {(moreStarted > 0 || notStarted > 0) && (
            <p className="label" style={{ fontSize: 13 }}>
              {[moreStarted > 0 && `${moreStarted} more started`, notStarted > 0 && `${notStarted} not started yet`].filter(Boolean).join(' · ')}
            </p>
          )}
          <button type="button" className="btn label" style={{ alignSelf: 'flex-start' }} onClick={() => onTab('album')}>See every series</button>
        </div>
      </section>

      <aside className="counter-aside" style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {featured && (
          <div className="panel" style={{ padding: 22, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
            <span className="label-caps">On display today</span>
            <Stamp series={featured} number={1} width={220} enlarge />
            {haiku && (
              <p className="haiku" aria-label={`A haiku for ${featured.name}`}>
                {haiku.split('\n').map((line, i) => <span key={i}>{line}</span>)}
              </p>
            )}
            <p style={{ lineHeight: 1.45 }}>{featured.name}, the original • created in <a href="https://loom.adhdesigns.dev" target="_blank" rel="noopener">LoomSeed</a></p>
          </div>
        )}
        <div className="card" style={{ padding: 18, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, textAlign: 'center', boxShadow: 'none' }}>
          <div><div className="ink" style={{ fontSize: 26 }}>{stats.total}</div><div className="label" style={{ fontSize: 13 }}>stamps</div></div>
          <div><div className="ink" style={{ fontSize: 26 }}>{stats.kinds}</div><div className="label" style={{ fontSize: 13 }}>of {stats.ofKinds} kinds</div></div>
          <div><div className="ink" style={{ fontSize: 26 }}>{stats.done}</div><div className="label" style={{ fontSize: 13 }}>series done</div></div>
        </div>
      </aside>
    </div>
  );
};
