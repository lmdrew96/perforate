// Sort the mail: eight letters, a wall of cubbies, one per series. Drop each letter in the cubby
// for its stamp's series. Sort 6 of 8 right and the postmaster pays a pack.
import { useState } from 'react';
import { KIND, type Series } from '../../shared/series';
import { LETTERS, WIN_SCORE, type SortRound } from '../../shared/sort';
import { dealSort, finishSort } from '../album';
import { Stamp } from '../stamps/Stamp';
import type { StampNumber } from '../stamps/catalogue';
import { useToast } from '../Toast';

type Props = { series: Series[] };
type Result = { score: number; earned: boolean };

const today = (): string => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' }).toUpperCase();

export const SortScreen = ({ series }: Props): React.JSX.Element => {
  const toast = useToast();
  const [round, setRound] = useState<SortRound | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const byId = new Map(series.map((s) => [s.id, s]));

  const start = async (): Promise<void> => {
    setBusy(true);
    try {
      setRound(await dealSort(series.map((s) => s.id)));
      setAnswers([]);
      setResult(null);
    } catch (err) {
      console.error('Could not deal a round', err);
      toast(err instanceof Error ? err.message : 'Could not open the mail sack');
    } finally {
      setBusy(false);
    }
  };

  const pick = async (recipeId: string): Promise<void> => {
    if (!round || busy) return;
    const next = [...answers, recipeId];
    setAnswers(next);
    if (next.length < LETTERS) return;
    setBusy(true);
    try {
      const r = await finishSort(next);
      setResult(r);
      if (r.earned) toast('Pack earned');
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
  const last = round && i > 0 && !result ? { ok: answers[i - 1] === round.letters[i - 1].recipeId, right: byId.get(round.letters[i - 1].recipeId) } : null;
  const liveScore = round ? answers.filter((a, j) => a === round.letters[j].recipeId).length : 0;

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <p className="label-caps" style={{ marginBottom: 6 }}>Window 3 · Sorting room</p>
        <h1 style={{ fontSize: 36 }}>Sort the mail</h1>
        <p style={{ marginTop: 8, maxWidth: 640 }}>
          Each letter carries a stamp. Drop it in the cubby for its series. Sort {WIN_SCORE} of {LETTERS} right and the postmaster pays you a pack.
        </p>
      </div>

      {!round && (
        <button type="button" className="btn-stamp" style={{ alignSelf: 'flex-start' }} disabled={busy || series.length < 2} onClick={start}>
          Open the mail sack
        </button>
      )}

      {playing && letterSeries && letter && (
        <div className="counter-layout">
          <div style={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="label" style={{ fontSize: 15 }}>Letter {i + 1} of {LETTERS} · {liveScore} sorted right</p>
            <div className="panel letter">
              <div className="label" style={{ alignSelf: 'flex-end', fontSize: 15, lineHeight: 1.7 }}>To the keeper of<br />the album<br />Counter window 3</div>
              <div style={{ position: 'relative', flex: 'none' }}>
                <Stamp key={i} series={letterSeries} number={letter.number as StampNumber} width={170} caption={false} label="The stamp on this letter" />
                <div className="postmark" aria-hidden="true"><span>SORTED BY</span><span>{today()}</span></div>
              </div>
            </div>
            <p aria-live="polite" className="label" style={{ fontSize: 16, minHeight: 22, color: last ? (last.ok ? 'var(--good)' : 'var(--stamp-red)') : 'var(--ink)' }}>
              {last ? (last.ok ? `Right: that was ${last.right?.name}.` : `Not quite: that one was ${last.right?.name}.`) : 'Which cubby does this letter go in?'}
            </p>
          </div>
          <div className="cubby-wall" role="group" aria-label="Cubbies">
            {round.cubbies.map((id) => {
              const s = byId.get(id);
              if (!s) return null;
              return (
                <button key={id} type="button" className="cubby" disabled={busy} onClick={() => pick(id)}>
                  <Stamp series={s} number={1} width={96} caption={false} label="" />
                  <span className="ink" style={{ fontSize: 16 }}>{s.name}</span>
                  <span className="label" style={{ fontSize: 12 }}>{KIND[s.board]}</span>
                </button>
              );
            })}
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
