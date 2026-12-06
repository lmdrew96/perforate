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
  account: ReactNode;   // Guest / Sign up, or the signed-in name
  children: ReactNode;
};

export const Shell = ({ tab, onTab, packs, account, children }: ShellProps): React.JSX.Element => {
  // Phones only: the windows, packs and account fold into a menu. Picking anything in it closes it.
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <>
      <div className="site-header">
        <header className="shell-header">
          <div className="shell-brand">
            <span className="mark" style={{ fontSize: 32, transform: 'rotate(-2deg)' }}>PERFORATE</span>
            <span className="label" style={{ fontSize: 13, lineHeight: 1.35 }}>Digital stamps by Nae • Collect 'em all!</span>
          </div>
          <button
            type="button"
            className={'tab menu-toggle' + (menuOpen ? ' tab-on' : '')}
            aria-expanded={menuOpen}
            aria-controls="shell-menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span className="menu-bars" aria-hidden="true"><span /><span /><span /></span>
            Menu
          </button>
          <div id="shell-menu" className={'shell-menu' + (menuOpen ? ' shell-menu-open' : '')} onClick={() => setMenuOpen(false)}>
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
              {account}
            </div>
          </div>
        </header>
        <div className="airmail-edge" aria-hidden="true" />
      </div>
      <main className="shell-main">{children}</main>
    </>
  );
};
