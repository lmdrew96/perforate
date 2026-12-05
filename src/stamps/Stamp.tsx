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
  forgery?: Tell;          // a Sort the mail fake: wrong colours, chunky perforations or crooked art
  enlarge?: boolean;       // clicking opens the stamp enlarged over a dimmed screen
  fullName?: boolean;      // wrap a long name onto more lines instead of cutting it off
  marks?: boolean;         // ORIGINAL / MISPRINT rubber stamps (off when enlarged, to see the art)
};

// Real sheets: a 2.5px hole every 8px (Kenning's). A forgery's perforator is set badly wrong:
// big holes spaced wide, so the edge looks chunky next to any real stamp.
const PERF = { pitch: 8, hole: 2.5 };
const BAD_PERF = { pitch: 16, hole: 5.5 };
const CAPTION_GAP = 5;

const snap = (n: number, pitch: number, up = false): number => Math.max(4, up ? Math.ceil(n / pitch) : Math.round(n / pitch)) * pitch;

// How many lines a caption name needs at a given width, measured the way the caption draws it
// (uppercase label font, 0.04em letter spacing), wrapping between words like the browser does.
let measurer: CanvasRenderingContext2D | null = null;
const textWidth = (text: string, fontSize: number): number => {
  measurer ??= document.createElement('canvas').getContext('2d');
  if (!measurer) return text.length * fontSize * 0.64;
  measurer.font = `500 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
  return measurer.measureText(text).width + text.length * fontSize * 0.04;
};
const nameLines = (name: string, room: number, fontSize: number): number => {
  let lines = 1;
  let line = '';
  for (const word of name.toUpperCase().split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, fontSize) > room) { lines += 1; line = word; } else line = next;
  }
  return lines;
};
const NAME_LINE_HEIGHT = 1.15;

export const Stamp = ({ series, number, width = 160, caption = true, label, forgery, enlarge = false, fullName = false, marks = true }: StampProps): React.JSX.Element => {
  const job = printJob(series, number, forgery);
  const [art, setArt] = useState<{ key: string; url: string } | { key: string; error: true } | null>(null);
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [big, setBig] = useState(false);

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
  const noText = misprint ? 'Misprint' : `No. ${number}`;
  const lines = caption && fullName ? nameLines(series.name, artW - textWidth(noText.toUpperCase(), fontSize) - 6, fontSize) : 1;
  const captionH = lines > 1 ? Math.ceil(lines * fontSize * NAME_LINE_HEIGHT) : fontSize;
  const paperH = snap(pad + artH + (caption ? CAPTION_GAP + captionH : 0) + pad * 0.75, perf.pitch, true);

  // An off-centre forgery: the art printed crooked, slid toward one corner, so the margins are lopsided.
  const crooked = forgery === 'offcenter' || forgery === 'mirror';
  const artStyle: CSSProperties = { width: artW, height: artH, ...(crooked ? { transform: `translate(${Math.round(pad * 0.85)}px, ${Math.round(pad * 0.55)}px) rotate(-3deg)` } : {}) };

  const paperStyle = {
    width: paperW,
    height: paperH,
    padding: `${pad}px ${pad}px 0`,
    '--perf-pitch': `${perf.pitch}px`,
    '--perf-hole': `${perf.hole}px`,
  } as CSSProperties;

  return (
    <figure ref={ref} className={'stamp' + (misprint ? ' stamp-misprint' : '')} aria-label={label ?? stampLabel(series, number)}>
      {enlarge && <button type="button" className="stamp-enlarge" aria-label={`Enlarge ${stampLabel(series, number)}`} onClick={() => setBig(true)} />}
      <div className="stamp-paper" style={paperStyle}>
        <div className="stamp-art" style={artStyle}>
          {current && 'url' in current && <img src={current.url} alt="" />}
          {current && 'error' in current && <span className="stamp-fault label">Couldn't print</span>}
        </div>
        {caption && (
          <figcaption className={'stamp-caption' + (lines > 1 ? ' stamp-caption-full' : '')} style={{ fontSize, marginTop: CAPTION_GAP }}>
            <span className="stamp-name">{series.name}</span>
            <span className="stamp-no">{noText}</span>
          </figcaption>
        )}
      </div>
      {number === 1 && marks && <span className="stamp-mark" style={{ fontSize: small ? 10 : 14 }}>ORIGINAL</span>}
      {misprint && marks && <span className="stamp-mark stamp-mark-misprint" style={{ fontSize: small ? 10 : 14 }}>MISPRINT</span>}
      {big && <EnlargedStamp series={series} number={number} onClose={() => setBig(false)} />}
    </figure>
  );
};

// The enlargement: just the stamp, zoomed whole over a dimmed screen, with an x off its top-right
// corner. It's drawn at its usual size and zoomed, so its perforations and caption grow with it.
// The name wraps instead of being cut off, since there's room to read it here.
const BASE_W = 160;
const CLOSE_ROOM = 28; // space kept around the stamp for the x that sits off its corner

const EnlargedStamp = ({ series, number, onClose }: { series: Series; number: StampNumber; onClose: () => void }): React.JSX.Element => {
  const dialog = useRef<HTMLDialogElement>(null);
  const job = printJob(series, number);

  // As big as the window allows, up to 3.5×, leaving a margin and room for the x.
  const fitW = (window.innerWidth - 32 - CLOSE_ROOM * 2) / BASE_W;
  const fitH = (window.innerHeight - 32 - CLOSE_ROOM * 2) / (BASE_W * (job.H / job.W) + 48);
  const zoom = Math.max(1, Math.min(3.5, fitW, fitH));

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="stamp-dialog" aria-label={stampLabel(series, number)} onClose={onClose}
      onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}>
      <div className="stamp-big">
        <div style={{ zoom }}>
          <Stamp series={series} number={number} width={BASE_W} fullName marks={false} />
        </div>
        <button type="button" className="stamp-close" aria-label="Close" autoFocus onClick={() => dialog.current?.close()}>×</button>
      </div>
    </dialog>
  );
};
