// One stamp: perforated paper, a thin rounded frame around the art, and its caption.
// The original gets an ORIGINAL rubber stamp; the misprint is on lavender paper with a MISPRINT mark.
import { useEffect, useRef, useState } from 'react';
import type { Series } from '../../shared/series';
import type { Tell } from '../../shared/sort';
import { MISPRINT, printJob, stampLabel, type StampNumber } from './catalogue';
import { print } from './printer';

type StampProps = {
  series: Series;
  number: StampNumber;
  width?: number;          // CSS px across the paper
  caption?: boolean;       // name and number under the art
  label?: string;          // what screen readers hear; defaults to the stamp's name and number
  forgery?: Tell;          // a Sort the mail fake: shifted palette, mirrored art or wrong perforations
};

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

  return (
    <figure ref={ref} className={'stamp' + (misprint ? ' stamp-misprint' : '') + (forgery === 'perf' ? ' stamp-bad-perf' : '')} style={{ width }} aria-label={label ?? stampLabel(series, number)}>
      <div className="stamp-frame">
        <div className="stamp-art" style={{ aspectRatio: `${job.W} / ${job.H}` }}>
          {current && 'url' in current && <img src={current.url} alt="" style={forgery === 'mirror' ? { transform: 'scaleX(-1)' } : undefined} />}
          {current && 'error' in current && <span className="stamp-fault label">Couldn't print</span>}
        </div>
        {caption && (
          <figcaption className="stamp-caption" style={{ fontSize: small ? 10 : 12 }}>
            <span className="stamp-name">{series.name}</span>
            <span>{misprint ? 'Misprint' : `No. ${number}`}</span>
          </figcaption>
        )}
      </div>
      {number === 1 && <span className="stamp-mark" style={{ fontSize: small ? 10 : 14 }}>ORIGINAL</span>}
      {misprint && <span className="stamp-mark stamp-mark-misprint" style={{ fontSize: small ? 10 : 14 }}>MISPRINT</span>}
    </figure>
  );
};
