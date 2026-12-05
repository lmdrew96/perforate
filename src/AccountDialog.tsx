// Sign up or sign in: a username and a password, in a dialog over the counter.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { passwordProblem, usernameProblem, PASSWORD_MIN } from '../shared/player';
import { signIn, signUp } from './album';
import { useToast } from './Toast';

export type AccountMode = 'signup' | 'signin';

type Props = { mode: AccountMode; onMode: (m: AccountMode) => void; onClose: () => void };

export const AccountDialog = ({ mode, onMode, onClose }: Props): React.JSX.Element => {
  const toast = useToast();
  const ref = useRef<HTMLDialogElement>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const signingUp = mode === 'signup';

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
      toast(signingUp ? `Welcome, ${name}` : `Welcome back, ${name}`);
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
      <form onSubmit={submit} className="card" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 id="account-title" style={{ fontSize: 28 }}>{signingUp ? 'Open an album' : 'Welcome back'}</h2>
        <p style={{ lineHeight: 1.5 }}>
          {signingUp ? 'Pick a username and password, and your album follows you to any device.' : 'Sign in to pick up your album where you left it.'}
        </p>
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
        <button type="submit" className="btn-stamp" disabled={busy}>{busy ? 'One moment…' : signingUp ? 'Sign up' : 'Sign in'}</button>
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
