// Sign up or sign in: a username and a password, in a dialog over the counter.
// 'nudge' is sign-up after a guest's first pack: it shows the stamps it would keep.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { passwordProblem, usernameProblem, PASSWORD_MIN } from '../shared/player';
import type { Series } from '../shared/series';
import { signIn, signUp } from './album';
import { Stamp } from './stamps/Stamp';
import type { StampNumber } from './stamps/catalogue';
import { useToast } from './Toast';

export type AccountMode = 'signup' | 'signin' | 'nudge';

type Props = {
  mode: AccountMode;
  onMode: (m: AccountMode) => void;
  onClose: () => void;
  held?: { series: Series; number: StampNumber }[];   // the first pack, for the nudge
};

export const AccountDialog = ({ mode, onMode, onClose, held = [] }: Props): React.JSX.Element => {
  const toast = useToast();
  const ref = useRef<HTMLDialogElement>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const signingUp = mode !== 'signin';
  const nudge = mode === 'nudge';

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  useEffect(() => setError(''), [mode]);

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const name = username.trim();
    const problem = signingUp ? usernameProblem(name) ?? passwordProblem(password) : !name || !password ? 'Enter your username and password.' : null;
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError('');
    try {
      await (signingUp ? signUp(name, password) : signIn(name, password));
      toast(nudge ? 'Your stamps are safe' : signingUp ? `Welcome, ${name}` : `Welcome back, ${name}`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog ref={ref} className="account-dialog" aria-labelledby="account-title" onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <form onSubmit={submit} className="card" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 14, position: 'relative' }}>
        {nudge && <span className="mark nudge-mark" aria-hidden="true">HELD FOR YOU</span>}
        <h2 id="account-title" style={{ fontSize: 28, paddingRight: nudge ? 110 : 0 }}>
          {nudge ? 'Keep your first pack?' : signingUp ? 'Open an album' : 'Welcome back'}
        </h2>
        <p style={{ lineHeight: 1.5 }}>
          {nudge
            ? "These stamps are in this browser only. Sign up and they're yours on any device. Skip it and they stay here."
            : signingUp
              ? 'Pick a username and password. Your stamps and packs come with you, and your album follows you to any device.'
              : 'Sign in to pick up your album. Stamps you collected as a guest stay in this browser.'}
        </p>
        {nudge && held.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} aria-label="Your first pack">
            {held.map((h, i) => <Stamp key={i} series={h.series} number={h.number} width={72} caption={false} />)}
          </div>
        )}
        <label className="label field">
          Username
          <input autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
        </label>
        <label className="label field">
          Password
          <input type="password" autoComplete={signingUp ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
          {signingUp && <span style={{ fontSize: 13 }}>At least {PASSWORD_MIN} characters.</span>}
        </label>
        {error && <p role="alert" className="label" style={{ color: 'var(--stamp-red)', fontSize: 15 }}>{error}</p>}
        <button type="submit" className="btn-stamp" disabled={busy}>{busy ? 'One moment…' : nudge ? 'Sign up and keep them' : signingUp ? 'Sign up' : 'Sign in'}</button>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 }}>
          <button type="button" className="link-button label" onClick={() => ref.current?.close()}>Not now</button>
          <button type="button" className="link-button label" onClick={() => onMode(signingUp ? 'signin' : 'signup')}>
            {signingUp ? 'I have an account' : 'I need an account'}
          </button>
        </div>
      </form>
    </dialog>
  );
};
