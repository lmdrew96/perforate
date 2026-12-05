// Sort the mail: eight letters and a wall of cubbies. Drop each letter in its cubby; sort 6 of 8
// right and the postmaster pays a pack. Series rounds have a cubby per series; once 3 rounds are won,
// lookalike rounds have a cubby per number of one series, so the art itself is the puzzle.
import { useState } from 'react';
import { parseStampKey } from '../../shared/draw';
import { KIND, type Series } from '../../shared/series';
import { answerFor, LETTERS, LOOKALIKE_UNLOCK, RETURN_TO_SENDER, WIN_SCORE, type Letter, type RoundKind, type SortRound, type Tell } from '../../shared/sort';
import { dealSort, finishSort, type Album } from '../album';
import { Stamp } from '../stamps/Stamp';
import type { StampNumber } from '../stamps/catalogue';
import { useToast } from '../Toast';

// What gave a forgery away, said after it's sorted, so players learn what to look for.
const TELL_HINT: Record<Tell, string> = {
  palette: 'the colors are wrong',
  perf: 'the perforations are too big',
  offcenter: 'the art is printed crooked',
  mirror: 'the art is printed crooked',
};

type Props = { album: Album; series: Series[] };
type Result = { score: number; earned: boolean };

const today = (): string => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' }).toUpperCase();

export const SortScreen = ({ album, series }: Props): React.JSX.Element => {
  const toast = useToast();
  const [kind, setKind] = useState<RoundKind>(album.lookalikes ? 'lookalike' : 'series');
  const [round, setRound] = useState<SortRound | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const byId = new Map(series.map((s) => [s.id, s]));
  const chosen: RoundKind = album.lookalikes ? kind : 'series';

  // What a letter really was: the series name, "No. n" in a lookalike round, or a forgery.
  const nameOf = (r: SortRound, letter: Letter): string =>
    letter.forgery ? 'a forgery' : r.kind === 'series' ? byId.get(letter.recipeId)?.name ?? 'a retired series' : `No. ${letter.number}`;

  const start = async (): Promise<void> => {
    setBusy(true);
    try {
      setRound(await dealSort(series.map((s) => s.id), chosen));
      setAnswers([]);
      setResult(null);
    } catch (err) {
      console.error('Could not deal a round', err);
      toast(err instanceof Error ? err.message : 'Could not open the mail sack');
    } finally {
      setBusy(false);
    }
  };

  const pick = async (cubby: string): Promise<void> => {
    if (!round || busy) return;
    const next = [...answers, cubby];
    setAnswers(next);
    if (next.length < LETTERS) return;
    setBusy(true);
    try {
      const wasLocked = !album.lookalikes;
      const r = await finishSort(next);
      setResult(r);
      if (r.earned) toast(wasLocked && album.roundsWon + 1 >= LOOKALIKE_UNLOCK ? 'Pack earned · Lookalikes unlocked' : 'Pack earned');
    } catch (err) {
      console.error('Could not grade the round', err);
      toast(err instanceof Error ? err.message : 'Could not grade the round');
    } finally {
      setBusy(false);
    }
  };

  const playing = round && !result && answers.length < LETTERS;
  const i = answers.length;
  const letter = round && playing ? round.letters[i] : null;
  const letterSeries = letter ? byId.get(letter.recipeId) : undefined;
  const prev = round && i > 0 && !result ? round.letters[i - 1] : null;
  const last = round && prev ? { ok: answers[i - 1] === answerFor(round.kind, prev), right: nameOf(round, prev), forged: !!prev.forgery, tell: prev.forgery ? TELL_HINT[prev.forgery] : '' } : null;
  const liveScore = round ? answers.filter((a, j) => a === answerFor(round.kind, round.letters[j])).length : 0;
  const lookSeries = round?.kind === 'lookalike' ? byId.get(round.letters[0].recipeId) : undefined;

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <p className="label-caps" style={{ marginBottom: 6 }}>Window 3 · Sorting room</p>
        <h1 style={{ fontSize: 36 }}>Sort the mail</h1>
        <p style={{ marginTop: 8, maxWidth: 640 }}>
          {round?.kind === 'lookalike'
            ? `Every letter carries a ${lookSeries?.name ?? ''} stamp. Drop each one in the cubby for its exact number.`
            : 'Each letter carries a stamp. Drop it in the cubby for its series.'}{' '}
          Watch for forgeries: send them back, because sorting a fake costs a point. Sort {WIN_SCORE} of {LETTERS} right and the postmaster pays you a pack.
        </p>
      </div>

      {(!round || result) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {album.lookalikes ? (
            <div role="group" aria-label="Kind of round" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className={'tab' + (chosen === 'series' ? ' tab-on' : '')} aria-pressed={chosen === 'series'} onClick={() => setKind('series')}>Series</button>
              <button type="button" className={'tab' + (chosen === 'lookalike' ? ' tab-on' : '')} aria-pressed={chosen === 'lookalike'} onClick={() => setKind('lookalike')}>Lookalikes</button>
            </div>
          ) : (
            <p className="label">Lookalike rounds unlock after {LOOKALIKE_UNLOCK} won rounds · {album.roundsWon} of {LOOKALIKE_UNLOCK} won</p>
          )}
          {!round && (
            <button type="button" className="btn-stamp" style={{ alignSelf: 'flex-start' }} disabled={busy || series.length < 2} onClick={start}>
              Open the mail sack
            </button>
          )}
        </div>
      )}

      {playing && letterSeries && letter && (
        <div className="counter-layout">
          <div style={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="label" style={{ fontSize: 15 }}>Letter {i + 1} of {LETTERS} · {liveScore} sorted right</p>
            <div className="panel letter">
              <div className="label" style={{ alignSelf: 'flex-end', fontSize: 15, lineHeight: 1.7 }}>To the keeper of<br />the album<br />Counter window 3</div>
              <div style={{ position: 'relative', flex: 'none' }}>
                <Stamp key={i} series={letterSeries} number={letter.number as StampNumber} forgery={letter.forgery} width={170} caption={false} label="The stamp on this letter" />
                <div className="postmark" aria-hidden="true"><span>SORTED BY</span><span>{today()}</span></div>
              </div>
            </div>
            <p aria-live="polite" className="label" style={{ fontSize: 16, minHeight: 22, color: last ? (last.ok ? 'var(--good)' : 'var(--stamp-red)') : 'var(--ink)' }}>
              {last
                ? last.ok
                  ? last.forged ? `Good eye: that was a forgery (${last.tell}). Back it goes.` : `Right: that was ${last.right}.`
                  : last.forged ? `That was a forgery: ${last.tell}. It should have gone back to sender. (−1)` : `Not quite: that one was ${last.right}.`
                : 'Which cubby does this letter go in? Spot a fake? Return it to sender.'}
            </p>
          </div>
          <div className="cubby-wall" role="group" aria-label="Cubbies">
            {round.cubbies.map((cubby) => {
              const ref = round.kind === 'series' ? { recipeId: cubby, number: 1 } : parseStampKey(cubby);
              const s = ref ? byId.get(ref.recipeId) : undefined;
              if (!ref || !s) return null;
              return (
                <button key={cubby} type="button" className="cubby" disabled={busy} onClick={() => pick(cubby)}>
                  <Stamp series={s} number={ref.number as StampNumber} width={96} caption={false} label="" />
                  <span className="ink" style={{ fontSize: 16 }}>{round.kind === 'series' ? s.name : `No. ${ref.number}`}</span>
                  {round.kind === 'series' && <span className="label" style={{ fontSize: 12 }}>{KIND[s.board]}</span>}
                </button>
              );
            })}
            <button type="button" className="cubby cubby-return" disabled={busy} onClick={() => pick(RETURN_TO_SENDER)}>
              <span className="ink" style={{ fontSize: 18 }}>Return to sender</span>
              <span className="label" style={{ fontSize: 12, color: 'var(--ink)' }}>for forgeries</span>
            </button>
          </div>
        </div>
      )}

      {round && result && (
        <div className="card" style={{ padding: 26, maxWidth: 560, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p className="mark" style={{ fontSize: 30, alignSelf: 'flex-start', transform: 'rotate(-3deg)' }}>{result.earned ? 'PAID' : 'RETURNED'}</p>
          <p style={{ fontSize: 18 }}>
            You sorted {result.score} of {LETTERS} right.{' '}
            {result.earned ? 'The postmaster paid you a pack.' : `Get ${WIN_SCORE} right to earn a pack.`}
          </p>
          <button type="button" className="btn label" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={start}>Sort another sack</button>
        </div>
      )}
    </section>
  );
};
