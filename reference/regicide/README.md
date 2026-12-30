# Regicide

A web port of [Regicide](https://www.badgersfrommars.com/regicide/) (Badgers
From Mars, 2020) - a cooperative-against-the-deck card game played with a
standard 52-card deck. Lives at `/regicide` as part of the personal-site
section (see root `CLAUDE.md` on the two-sections split), not Spurs Women.

The game engine was fully rewritten in [WEB-77](https://eleanormatthewman.atlassian.net/browse/WEB-77)
against the real rules (a prior AI-generated port had the wrong damage math
and was missing suits, jesters, the defend phase and combos entirely), then
the UI went through an extensive visual/layout polish pass to faithfully
match - and in places improve on - the original vanilla-JS implementation
(`myPortfolioWebsite/regicide/` in the sibling repo, kept around purely as a
visual/behavioural reference, not built or deployed). Tracked under epic
[WEB-32](https://eleanormatthewman.atlassian.net/browse/WEB-32).

## Rules reference

`reference/regicide/RegicideRulesA4.pdf` is the official rules PDF, kept
here for development reference only. It's the publisher's copyrighted
rulebook (with Sketchgoblin's art), so it's deliberately **not** served by
the app.

Players get `regicide/RulesModal.tsx` instead
([WEB-78](https://eleanormatthewman.atlassian.net/browse/WEB-78)): a
solo-only summary written in our own words, in collapsible sections, linking
out to the official PDF on the publisher's site (`OFFICIAL_RULES_URL`).
It shows only rules this port actually plays, leaving out multiplayer rules
(yielding, turn order, communication, the multiplayer Jester). Every number
it shows (hand size, Jester count, combo limits, royal attack/health, medal
grading) is read from the engine's exported constants (`HAND_LIMIT`,
`TOTAL_JESTERS`, `SET_LIMITS`, `ROYAL_STATS`, `victoryMedal`) rather than
typed into the text, so changing a rule in the engine updates the reference
too. If you change a rule's *behaviour*, also check the modal's wording.

It's opened from the rules icon (`RulesIconButton`) next to the stats icon
on both the start and play screens, and from the start screen's "Learn to
Play" card. It's an overlay owned by `RegicideGame` (`showRules` state), not
another `gameState` screen, so opening it mid-game leaves the play area
mounted underneath.

**Yield is deliberately not implemented.** It's a Step 1 option in the
rulebook, but its only restriction ("may not yield if every other player
has yielded") is meaningless with one player, and the solo rules don't need
it. Decided with Ellie on 2026-11-10, so don't add it as a "missing rule".
A guided tutorial for new players is tracked separately in
[WEB-240](https://eleanormatthewman.atlassian.net/browse/WEB-240).

## Route & top-level structure

- `src/app/regicide/page.tsx` - route, metadata, wraps `RegicideGame` in the
  shared `.content-with-footer` / `.scrollable` layout classes (see
  `CSS_ARCHITECTURE.md`)
- `src/components/RegicideGame.tsx` - top-level state machine: switches
  between `'start' | 'playing' | 'stats'` screens and wires `useRegicideGame`'s
  actions through to whichever screen is active

## Component map

| Component | Responsibility |
|---|---|
| `regicide/GameStart.tsx` | Landing screen: title, Play button, links to buy the physical game / learn the rules, roadmap, version history |
| `regicide/PlayArea.tsx` | The active game screen - royals/tavern/hand layout, game-over banner, wires toasts to `gameData.message` |
| `regicide/Card.tsx` | A single playing card face - traditional pip layout for 2-10, dedicated face art for J/Q/K, big suit icon for A (see "Card faces" below) |
| `regicide/Deck.tsx` | A card-back pile (royal deck / tavern draw pile), shows a count badge |
| `regicide/GameControls.tsx` | Attack / Use Jester / Undo buttons |
| `regicide/GameOverModal.tsx` | The win/lose overlay shown when `gameData.gameOver` is true - a dialog on the shared `ModalShell` (not a card in the page flow, to avoid reintroducing forced scroll) offering Play Again / View Stats, dismissible via its close button, backdrop click, or Escape. Shows the medal earned on a win |
| `regicide/RulesModal.tsx` | The in-app solo rules reference (see "Rules reference" above). Its collapsible sections are the shared `src/components/RulesSection.tsx`, also used by Microbrew's rules |
| `regicide/IconButton.tsx` | Shared base for the small icon-only header triggers (deliberately not the shared `Button` component - keeps the original site's quiet outlined-circle look, in soft text with the site's focus ring) |
| `regicide/StatsIconButton.tsx` / `regicide/RulesIconButton.tsx` | The stats and rules triggers, both thin wrappers around `IconButton` so they always match side by side |
| `regicide/Medal.tsx` | Medal label, colour and icon (`MEDAL_LABEL`, `MEDAL_ORDER`, `MedalIcon`), shared by the win screen, stats screen and rules |
| `regicide/StatsScreen.tsx` | Modal (on the shared `ModalShell`, like `GameOverModal` and `RulesModal`) showing games started/won/lost, win rate, wins per medal, last played |
| `regicide/Toast.tsx` / `regicide/ToastContainer.tsx` | The stacking, auto-dismissing notification system (see "Toasts" below) |

## Game engine (`src/hooks/useRegicideGame.ts`)

`useRegicideGame()` is a single hook owning all game state (`GameData`) plus
the action functions (`startGame`, `selectHandCard`, `attack`, `useJester`,
`undo`) and stats persistence (`loadStats`/`saveStats`/`winGame`/`loseGame`).
No Redux/Zustand/context - this hook is only ever used once, at the
`RegicideGame` level.

**Rules implemented**, matching the physical game:

- Royal deck: J → Q → K per suit, shuffled within each rank tier
  (`J: 10 attack/20 health`, `Q: 15/30`, `K: 20/40`)
- Suit powers, blocked when the played card's suit matches the current
  royal's suit (`SUIT_POWER_LABEL`): ♠ shields against the counter-attack,
  ♥ heals cards back from the discard pile, ♣ doubles damage, ♦ draws cards
- Same-rank combos (`isValidSelection`/`SET_LIMITS`): 2s in groups of up to 4,
  3s up to 3, 4s and 5s up to 2, so the combined value stays ≤ 10. An Ace
  (Animal Companion) pairs with exactly one other card, which can be another
  Ace, and never joins a same-rank set. (Pairs of 5s and Ace + Ace were both
  wrongly rejected before WEB-78.)
- Defend phase: a surviving royal counter-attacks for its (shield-reduced)
  attack value; the player must discard cards worth at least that much
  before attacking again
- 2 jesters per game (`TOTAL_JESTERS`) - discards the whole hand and deals a
  fresh one from the tavern deck. This is correct even when used during the
  defend phase (it does *not* clear the outstanding defend obligation -
  confirmed against the rulebook's dedicated **Solo Play** section:
  "Discard your hand and refill to 8 cards... You are allowed to use the
  Jester power a) at the start of Step 1 before you play a card or b) at
  the start of Step 4 **before you have to take damage**" - a pure hand
  refill, not a way to cancel or reduce incoming damage. Solo play swaps
  the Jester's power entirely; the multiplayer version instead cancels the
  current enemy's suit immunity, which isn't implemented here since this is
  solo-only). That timing is enforced by `isJesterTiming` (WEB-78): no cards
  chosen yet, and in the defend phase nothing discarded yet (the explicit
  `hasDiscarded` flag, set by the first defend discard and reset whenever a
  new defence starts). Before WEB-78 a Jester could be flipped mid-turn,
  which kept the chosen cards in play *and* dealt a fresh hand. Outside the
  window the button stays enabled and `useJester` answers with an error
  toast, the same way an illegal card pick does. That's deliberate: the
  toast sits in an `aria-live` region, whereas a disabled button's tooltip
  can't be reached by keyboard or screen-reader users. The button is only
  disabled once no Jesters remain
- Undo: a full move-stack (`history`), not just the last action
- Win: the royal deck is emptied, graded by `victoryMedal` from the solo
  rulebook: Gold (no Jesters used), Silver (one) or Bronze (both).
- Loss: `checkForLoss`, called after every action that changes the hand,
  when hand and jesters both hit zero. That includes `useJester`, a WEB-77
  follow-up fix: previously `useJester` could deal an empty hand with no
  jesters left, undetected, if the tavern deck ever ran out. That's
  empirically near-impossible with the standard 52-card/2-jester economy,
  but the check is correct defensive coverage regardless.
- A hand that can't cover a royal's attack is deliberately **not** an
  instant loss, even though the rulebook treats it as one. The player
  discards until the hand is empty and loses then, so Undo stays available
  right up to the last card (the controls, Undo included, disappear on game
  over). The one exception: if the hand can't cover the damage but a Jester
  could still be used (nothing discarded yet, Jesters left), the defend
  branch of `selectHandCard` refuses the discard with a "use a Jester
  first" toast. Without that, the Jester timing rule would let a player
  discard straight into a certain loss with the rescue already closed off.

**State shape**: see the `GameData` interface at the top of the file -
`phase: 'attack' | 'defend'`, `royalCard`/`royalDeck`, `tavernDeck`,
`playerHand`, `chosenCards` (mid-selection), `activeDeck` (already
committed this fight), `discardPile`, `jestersRemaining`,
`defenceRemaining`, `message` (drives toasts - see below), `gameOver`/
`victory`.

**Stats persistence**: `localStorage['regicide-stats']` -
`{ gamesStarted, gamesWon, gamesLost, goldWins, silverWins, bronzeWins, lastPlayed }`,
read and written only through the module-level `loadStats`/`saveStats`
(shared by the hook and `StatsScreen`). `loadStats` keeps only the known
fields, with the right types, layered over `DEFAULT_STATS`. A save from
before a field existed loads with that field at 0, obsolete fields (the old
reset used to write a `winRate`) are dropped, and unreadable JSON falls back
to the defaults rather than throwing during render. The medal counts were added in WEB-78, so wins from before then
weren't graded and the three counts can add up to less than `gamesWon`.
Win rate is derived on display, not stored. No `totalPlayTime` -
removed as dead code (was never incremented); see
[WEB-105](https://eleanormatthewman.atlassian.net/browse/WEB-105) for
reintroducing it properly.

## Card faces

`Card.tsx` faithfully recreates the original site's traditional pip layout
(`PIP_LAYOUTS`, keyed by rank) rather than a generic "big number" card -
each numbered card 2-10 repeats its suit symbol in the classic arrangement,
rotated 180° for the bottom half. J/Q/K use the original's dedicated face
art (`public/regicide/{jack,queen,king}-{red,black}.svg`); A uses one large
suit icon. Corner rank/suit markers are mirrored top-left and bottom-right.
Sizing (112×160px, `w-28 h-40`) was deliberately enlarged from the
original's smaller cards for on-screen legibility at this component's fixed
size - not yet responsive/viewport-relative (see WEB-106).

Both deck types (`Deck.tsx`) share one traditional diamond-lattice card
back rather than a colour per pile, since Regicide is played with one
physical 52-card deck. It follows the site's theme, like the navbar: the
brand green with pale lines in light mode, the forest panel with leaf-green
lines and edge in dark mode (WEB-359).

## Toasts

`useToasts` + `Toast`/`ToastContainer` port the original vanilla-JS
`Toast` class (`myPortfolioWebsite/scripts/toast.js`): a fixed top-right
stack of independently auto-dismissing (3s), click-to-dismiss notifications
with a depleting progress bar, rather than a single overwritten status
message. `PlayArea` watches `gameData.message` and splits it on `' · '`
back into individual stacked toasts, since the hook joins multiple
sub-events (e.g. a blocked suit power plus the attack itself) into one
string - the hook's contract didn't need to change for this.

## Styling notes

- No emoji anywhere in this section's UI chrome - monochrome stroke SVG
  icons throughout (`viewBox="0 0 24 24"`, `strokeWidth={2}`), matching the
  site-wide convention
- It shares the site's look, differing only in colour (decision
  [0022](../decisions/0022-one-look-colours-differ.md), WEB-359). Text,
  lines, links, bars and empty slots use the site's colour roles in both
  modes (`light-text-soft`/`dark-text-soft`, `light-line`/`dark-line`,
  `brand-dark`/`dark-accent`, `light-alert`/`dark-alert`, and `--warning-text`/`--warning-accent` for the amber bars),
  never Tailwind's default palette. Corners use `--card-radius`,
  `--corner-*` and `--button-radius`. The three dialogs share the site's
  `.modal-overlay`/`.modal-content`, and their close buttons, the reset
  button and the "Sort by suit" toggle are the shared `Button` (the toggle
  is tonal while off and solid while on). A selected card gets the active
  colour's ring (brand green, pearl in dark mode). The royal and tavern
  boards keep the deeper `--dark-bg-2` inset in dark mode
- The playing card faces and medals are game art: their colours are
  the `--regicide-*` variables in `variables.css`, the same in both modes
  apart from a few `-on-dark` copies for the dark panel
- The desktop play area was deliberately tightened to fit a common laptop
  viewport (1249×951 tested) with zero forced scroll - see git history on
  `PlayArea.tsx` for the iterative spacing/margin passes. Mobile is not yet
  similarly tightened (WEB-106)
- Fixed a real Tailwind v4 gotcha along the way: `translate-y-*` utilities
  set the modern standalone `translate` CSS property, which does **not**
  override a legacy `transform: translateY()` rule (like `.button:hover` in
  `main-theme.css`) - they're separate properties that compose rather than
  compete. Use an arbitrary property (`[transform:none]`) to override
  `transform` specifically when that's what needs cancelling

## Known gaps

- No dedicated Playwright E2E spec under `tests/` yet - covered by the Jest
  suite below plus manual play-testing during development

## Roadmap

`GameStart.tsx`'s "Game Roadmap" list (carried over from the original site)
has a Jira ticket per line, all under epic
[WEB-32](https://eleanormatthewman.atlassian.net/browse/WEB-32):

| Roadmap item | Ticket |
|---|---|
| Make more mobile-friendly | [WEB-106](https://eleanormatthewman.atlassian.net/browse/WEB-106) |
| Improve accessibility | [WEB-107](https://eleanormatthewman.atlassian.net/browse/WEB-107) |
| Add a guided tutorial for new players | [WEB-240](https://eleanormatthewman.atlassian.net/browse/WEB-240) (was "Include a way of teaching new players how to play" - reworded once the rules reference shipped in [WEB-78](https://eleanormatthewman.atlassian.net/browse/WEB-78)) |
| Option to restart (with same starting cards) | [WEB-108](https://eleanormatthewman.atlassian.net/browse/WEB-108) |
| Resign option | [WEB-109](https://eleanormatthewman.atlassian.net/browse/WEB-109) |
| Multi-player support | [WEB-110](https://eleanormatthewman.atlassian.net/browse/WEB-110) |

Plus, not on the roadmap list itself but tracked the same way:
[WEB-105](https://eleanormatthewman.atlassian.net/browse/WEB-105) (total
play time stat, removed as dead code during the WEB-77 rebuild - see
above).

## Testing

`useRegicideGame.ts` is the deep, mutation-tested reference example called
out in `reference/testing/README.md` - scripted turns against a
deterministic shuffle fixture (`Math.random` pinned to `0`, worked through
by hand in the test file's header comment) rather than mocking the RNG
output directly. The pure rule helpers (`isValidSelection`,
`isJesterTiming`, `checkForLoss`, `victoryMedal`) are also tested directly,
`checkForLoss` against constructed states. The "use a Jester first" refusal
is tested against a scripted line of play through the fixture deal. `Card.tsx`, `Toast.tsx`,
`ToastContainer.tsx`, `GameControls.tsx`, `GameOverModal.tsx`,
`RulesModal.tsx`, `StatsScreen.tsx` and `useToasts.ts` have their own
component/hook test suites under `src/components/regicide/__tests__/` and
`src/hooks/__tests__/`. `src/components/__tests__/RegicideGame.test.tsx`
covers opening the rules from each trigger, including mid-game without
losing the turn in progress. `RulesModal`'s tests assert against the
engine's constants, not literal numbers, so they fail if the two drift.
