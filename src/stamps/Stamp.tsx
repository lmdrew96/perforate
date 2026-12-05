// One stamp, built like Kenning's: paper with a perforated edge cut by a CSS mask, the art
// straight on the paper, and a one-line caption under it. The paper is sized to a whole number
// of perforation pitches in both directions, so every hole lands centred on an edge.
// The original gets an ORIGINAL rubber stamp; the misprint is on lavender paper with a MISPRINT mark.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Series } from '../../shared/series';
import type { Tell } from '../../shared/sort';
import { MISPRINT, printJob, stampLabel, type StampNumber } from './catalogue';
import { print } from './printer';

type StampProps = {
  series: Series;
  number: StampNumber;
  width?: number;          // CSS px across the paper (snapped to the perforation pitch)
  caption?: boolean;       // name and number under the art
  label?: string;          // what screen readers hear; defaults to the stamp's name and number
  forgery?: Tell;          // a Sort the mail fake: shifted palette, mirrored art or wrong perforations
};

// Real sheets: a 2.5px hole every 8px (Kenning's). A forgery's perforator is set wrong.
const PERF = { pitch: 8, hole: 2.5 };
const BAD_PERF = { pitch: 12, hole: 2 };
const CAPTION_GAP = 5;

const snap = (n: number, pitch: number, up = false): number => Math.max(4, up ? Math.ceil(n / pitch) : Math.round(n / pitch)) * pitch;

export const Stamp = ({ series, number, width = 160, caption = true, label, forgery }: StampProps): React.JSX.Element => {
  const job = printJob(series, number, forgery);
  const [art, setArt] = useState<{ key: string; url: string } | { key: string; error: true } | null>(null);
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);

  // Only print once the stamp is near the screen, so a long album doesn't grow every stamp at once.
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    if (!('IntersectionObserver' in window)) { setNear(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); }
    }, { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near) return;
    let live = true;
    print(job).then(
      (url) => { if (live) setArt({ key: job.key, url }); },
      (err) => {
        console.error('Could not print', job.key, err);
        if (live) setArt({ key: job.key, error: true });
      },
    );
    return () => { live = false; };
    // The key covers everything that changes the print.
  }, [job.key, near]);

  const current = art && art.key === job.key ? art : null;
  const misprint = number === MISPRINT;
  const small = width < 130;

  // Paper size: whole pitches across; art keeps LoomSeed's shape; height rounds up to whole pitches.
  const perf = forgery === 'perf' ? BAD_PERF : PERF;
  const pad = Math.max(perf.pitch, Math.round(width * 0.06));
  const paperW = snap(width, perf.pitch);
  const artW = paperW - pad * 2;
  const artH = Math.round((artW * job.H) / job.W);
  const fontSize = small ? 9 : 11;
  const paperH = snap(pad + artH + (caption ? CAPTION_GAP + fontSize : 0) + pad * 0.75, perf.pitch, true);

  const paperStyle = {
    width: paperW,
    height: paperH,
    padding: `${pad}px ${pad}px 0`,
    '--perf-pitch': `${perf.pitch}px`,
    '--perf-hole': `${perf.hole}px`,
  } as CSSProperties;

  return (
    <figure ref={ref} className={'stamp' + (misprint ? ' stamp-misprint' : '')} aria-label={label ?? stampLabel(series, number)}>
      <div className="stamp-paper" style={paperStyle}>
        <div className="stamp-art" style={{ width: artW, height: artH }}>
          {current && 'url' in current && <img src={current.url} alt="" style={forgery === 'mirror' ? { transform: 'scaleX(-1)' } : undefined} />}
          {current && 'error' in current && <span className="stamp-fault label">Couldn't print</span>}
        </div>
        {caption && (
          <figcaption className="stamp-caption" style={{ fontSize, marginTop: CAPTION_GAP }}>
            <span className="stamp-name">{series.name}</span>
            <span className="stamp-no">{misprint ? 'Misprint' : `No. ${number}`}</span>
          </figcaption>
        )}
      </div>
      {number === 1 && <span className="stamp-mark" style={{ fontSize: small ? 10 : 14 }}>ORIGINAL</span>}
      {misprint && <span className="stamp-mark stamp-mark-misprint" style={{ fontSize: small ? 10 : 14 }}>MISPRINT</span>}
    </figure>
  );
};
