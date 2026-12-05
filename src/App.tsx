import { ProofSheet } from './ProofSheet';
import { Shell, useTab, type Tab } from './Shell';

const TITLES: Record<Exclude<Tab, 'proofs'>, [string, string]> = {
  counter: ['Window 1 · New issues', 'The counter'],
  album: ['Your collection', 'Your album'],
  trade: ['Window 2 · Exchange', 'Trade 3 doubles for a pack'],
  sort: ['Window 3 · Sorting room', 'Sort the mail'],
};

export const App = (): React.JSX.Element => {
  const [tab, setTab] = useTab();
  return (
    <Shell tab={tab} onTab={setTab} packs={0} username={null}>
      {tab === 'proofs' ? (
        <ProofSheet />
      ) : (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p className="label-caps">{TITLES[tab][0]}</p>
          <h1 style={{ fontSize: 36 }}>{TITLES[tab][1]}</h1>
        </section>
      )}
    </Shell>
  );
};
