// The header every screen sits under: logo, the four counter windows, packs on hand, who's at the counter.
import { useEffect, useState, type ReactNode } from 'react';

// 'proofs' is the printer's proof sheet: reachable at /#proofs, not shown as a tab.
export type Tab = 'counter' | 'album' | 'trade' | 'sort' | 'proofs';

export const TABS: { id: Tab; label: string }[] = [
  { id: 'counter', label: 'The counter' },
  { id: 'album', label: 'Album' },
  { id: 'trade', label: 'Trade-ins' },
  { id: 'sort', label: 'Sort the mail' },
];

const fromHash = (): Tab => {
  const h = window.location.hash.slice(1);
  return h === 'proofs' || TABS.some((t) => t.id === h) ? (h as Tab) : 'counter';
};

// The open tab lives in the URL hash, so refresh and the back button keep your place.
export const useTab = (): [Tab, (t: Tab) => void] => {
  const [tab, setTab] = useState<Tab>(fromHash);
  useEffect(() => {
    const onHash = (): void => setTab(fromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const go = (t: Tab): void => {
    if (t === tab) return;
    window.location.hash = t === 'counter' ? '' : t;
    setTab(t);
  };
  return [tab, go];
};

type ShellProps = {
  tab: Tab;
  onTab: (t: Tab) => void;
  packs: number;
  username: string | null;
  account?: ReactNode;
  children: ReactNode;
};

export const Shell = ({ tab, onTab, packs, username, account, children }: ShellProps): React.JSX.Element => (
  <>
    <div className="site-header">
      <header className="shell-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span className="mark" style={{ fontSize: 32, transform: 'rotate(-2deg)' }}>PERFORATE</span>
          <span className="label" style={{ fontSize: 13, lineHeight: 1.35 }}>Stamps printed from<br />your LoomSeed recipes</span>
        </div>
        <nav aria-label="Counter windows" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={'tab' + (t.id === tab ? ' tab-on' : '')}
              aria-current={t.id === tab ? 'page' : undefined}
              onClick={() => onTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <span className="chip">Packs on hand: <strong>{packs}</strong></span>
          {username ? <span className="label" style={{ fontSize: 15 }}>Signed in as {username}</span> : account ?? <span className="chip">Guest</span>}
        </div>
      </header>
      <div className="airmail-edge" aria-hidden="true" />
    </div>
    <main className="shell-main">{children}</main>
  </>
);
