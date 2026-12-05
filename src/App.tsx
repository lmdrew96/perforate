// The counter. For now a single themed card; the header, tabs and screens arrive in later patches.

export const App = (): React.JSX.Element => (
  <>
    <div className="site-header">
      <header style={{ maxWidth: 1200, margin: '0 auto', padding: '18px 24px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <span className="mark" style={{ fontSize: 32, transform: 'rotate(-2deg)' }}>PERFORATE</span>
        <span className="label" style={{ fontSize: 13, lineHeight: 1.35 }}>Stamps printed from<br />your LoomSeed recipes</span>
      </header>
      <div className="airmail-edge" aria-hidden="true" />
    </div>
    <main style={{ maxWidth: 1200, margin: '0 auto', padding: '28px 24px 40px' }}>
      <div className="card" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 640 }}>
        <p className="label-caps">Window 1 · New issues</p>
        <h1 style={{ fontSize: 38 }}>The counter is opening soon</h1>
        <p>Every stamp is printed from one of your LoomSeed recipes. Most are fresh printings with a new seed. Now and then you get the original, and very rarely a misprint.</p>
      </div>
    </main>
  </>
);
