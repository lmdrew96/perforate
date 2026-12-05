// A printer's proof sheet: every number and the misprint of one series, side by side.
// Not one of the four tabs; open it at /#proofs to check how stamps print.
import { useState } from 'react';
import { KIND } from '../shared/series';
import { useSeries } from './series';
import { Stamp } from './stamps/Stamp';
import { MISPRINT, NUMBERS } from './stamps/catalogue';

export const ProofSheet = (): React.JSX.Element => {
  const { series, loading, error } = useSeries();
  const [pick, setPick] = useState('');
  const current = series.find((s) => s.id === pick) ?? series[0];

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <p className="label-caps">Printer's proofs</p>
        <h1 style={{ fontSize: 36 }}>Proof sheet</h1>
      </div>
      {loading && <p className="label">Fetching the catalogue…</p>}
      {error && <p role="alert">{error}</p>}
      {current && (
        <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <label className="label" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            Series
            <select className="select" value={current.id} onChange={(e) => setPick(e.target.value)}>
              {series.map((s) => <option key={s.id} value={s.id}>{s.name} · {KIND[s.board]}</option>)}
            </select>
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18 }}>
            {[...NUMBERS, MISPRINT].map((n) => <Stamp key={current.id + n} series={current} number={n} width={190} enlarge />)}
          </div>
        </div>
      )}
    </section>
  );
};
