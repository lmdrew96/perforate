# Perforate spec

Dec 5, 2026 · @Lanae Drew

## What Perforate is

Perforate is a stamp-collecting game whose stamps are printed live from Nae's saved LoomSeed recipes, so her procgen art gets shown off without her adding anything.

- Players open packs, fill an album, trade doubles and play a sort-the-mail mini-game to earn more packs.
- The setting is a friendly post office counter. There is no fictional country for now; keep series and place names swappable so a conlang country can slot in later.
- The clickable mockup is the visual reference: [Perforate mockup](https://claude.ai/artifact/WZexLi4SC9SAhyv8hDyDjG). Where this spec and the mockup differ, this spec wins.

## Stamps

Every saved LoomSeed recipe is one series of 6 catalogue numbers plus 1 misprint, so a series can be finished.

| Stamp | How it's made | Mark | Odds per pull |
| --- | --- | --- | --- |
| No. 1, the original | The recipe exactly as Nae saved it | "original" rubber stamp | about 1 in 8 |
| Nos. 2 to 6, printings | The recipe with a fixed seed offset per number, so No. 4 always looks the same for everyone | catalogue number | the rest |
| Misprint | The recipe with a fixed misprint seed and an ink effect (offset colour, odd overprint) | "misprint" rubber stamp, lavender paper | about 1 in 20 |

- Seeds are deterministic: same recipe + same number = same stamp, so doubles and trades mean something.
- A new recipe saved in LoomSeed becomes a new series automatically.
- Stamps print on white paper with perforated edges; the art sits inside a thin rounded frame.

## Packs and earning

A pack holds 5 stamps, and players earn packs by playing, not by waiting for a daily timer.

| Way to get a pack | Rule |
| --- | --- |
| Guest first pack | Free on first visit, no account needed |
| Trade-in | Hand in 3 doubles (any series) for 1 pack |
| Series bonus | Finish all 6 numbers of a series for 1 bonus pack; the misprint is not required |
| Sort the mail | Score 6 of 8 in a round for 1 pack; no daily limit |

- After the guest's first pack is filed, a friendly nudge asks them to sign up to keep their album. "Not now" lets them keep playing as a guest.
- Packs are only earned in play; buying packs was never discussed.

## Sort the mail

Sort the mail gets harder through lookalikes and forgeries, so players have to really study the art.

1. Each round deals 8 letters, each carrying one stamp, and the player drops each letter in a cubby.
2. Early rounds: cubbies are series (Drift, Tidewater, Coastline and so on). This is what the mockup does now.
3. Later rounds (lookalikes): cubbies are catalogue numbers inside one series, so Drift No. 3 has to be told apart from Drift No. 5.
4. Forgeries: 1 or 2 letters per round carry a fake, printed from the same recipe with one thing off (clearly wrong colors, big chunky perforations, or the art printed crooked on the paper; each shows on any art). After a forgery is sorted, the game says what gave it away. Fakes go in a "Return to sender" slot.
5. Scoring: each correct letter is a point; a forgery sorted into a cubby costs a point. 6 of 8 earns a pack.

- Rounds move from series to lookalikes as the player keeps winning (exact pacing is an open question below).
- Forgery tells come from the recipe itself, not a label, so the art stays the puzzle.

## Screens

The app is one counter with four tabs plus two overlays, laptop-first and usable at phone width.

| Screen | What it does |
| --- | --- |
| The counter (home) | Packs on hand, an Open a pack button, series progress at a glance |
| Opening a pack | Tear the pack, turn over 5 face-down stamps one by one, then file them into the album |
| Album | One page per series: 6 numbered slots plus a misprint slot; owned stamps fill in, spares show a count |
| Trade-ins | Pick 3 doubles to hand in for a pack; shows series bonus progress |
| Sort the mail | The mini-game above: a letter tray and a wall of cubbies, plus Return to sender |
| Sign-up nudge (overlay) | After the guest's first pack: username and password, "Not now", "I have an account" |
| Toast (overlay) | Short rubber-stamp messages, like "Pack earned" |

- Header: logo, the four tabs, packs on hand, and Guest / Sign up or the signed-in name.

## Accounts and data

Perforate reads LoomSeed's saved recipes live and keeps player albums in Cloudflare D1 with hand-rolled sign-in, like Kenning's.

- **Recipes:** read from LoomSeed's D1 recipes, read-only. Perforate never writes to LoomSeed.
- **Accounts:** username + password, hand-rolled auth like Kenning's (no Clerk). Cody can reuse Kenning's auth approach.
- **Guests:** a guest album lives on the device until sign-up, then moves to the new account.
- **Player data in D1:** accounts, owned stamps (recipe id, catalogue number or misprint, count), packs on hand, series bonuses claimed.
- **Art:** stamps render in the browser from recipe + seed, so only the recipe id and number are stored, never images.

## Look and feel

The theme is a friendly, rounded post office counter on crumpled kraft paper, with soft blues and no cream or parchment.

| Element | Choice |
| --- | --- |
| Background | Nae's crumpled kraft paper photo, fixed while scrolling |
| Header | Solid #719FD1 with a red, white and blue airmail stripe along the bottom edge |
| Cards | Soft blue #D6E6F3; inner panels pale blue #EAF3FB |
| Ink and accent | Ink #1E1A16 for text and borders; rubber-stamp red #8E1C15 for buttons and marks |
| Stamp paper | White, perforated edges; misprints on lavender #EEE4F2 |
| Headings | Embossing Tape 1 (regular), 2 (italic), 3 (bold) |
| Body text | Angelika Playfull, about 17px |
| Labels | JetBrains Mono |
| Shapes | Pill buttons, tabs and chips; cards with about 18px corners; soft blurred shadows, no hard offset shadows |

- The mockup holds the exact files: fonts, the paper photo and every colour are in it.

## Open questions

A few choices came from the mockup and still need Nae's yes before Cody builds them.

- [x] Are 6 numbers plus 1 misprint per series right?
- [x] Are the odds right: about 1 in 8 original, 1 in 20 misprint?
- [x] How fast should sort the mail move from series rounds to lookalikes, and should that reset each visit?
- [x] Is username and password the right sign-up, matching Kenning?
- [x] Where does Perforate live (which subdomain)?
- [x] Check licenses before going public: the Embossing Tape fonts, Angelika Playfull, and the kraft paper photo (its file name suggests Pixabay).
