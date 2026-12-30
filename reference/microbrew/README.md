# Microbrew

An unofficial digital port of [Microbrew](https://www.onefreeelephant.co.uk/Microbrew/)
(One Free Elephant, Kickstarted May 2019; designed by Nigel and Sarah
Kennington) - a 2-player worker-placement / sliding-token puzzle hybrid where
rival breweries mash malt, arrange their Copper, bottle and ferment beer, and
serve it to customers for cash and reputation. Lives at `/microbrew` in the
personal-site section. Tracked under epic
[WEB-1](https://eleanormatthewman.atlassian.net/browse/WEB-1).

**Status: a full 2-player game, from the deal to the final score.** Scaffolding and data landed in
[WEB-178](https://eleanormatthewman.atlassian.net/browse/WEB-178); dealing a
new game and the two setup choices (returning a recipe, the hop swaps) in
[WEB-179](https://eleanormatthewman.atlassian.net/browse/WEB-179); the Copper
board and the Brew puzzle in
[WEB-180](https://eleanormatthewman.atlassian.net/browse/WEB-180); the Brewery
and the Work phase's turns in
[WEB-181](https://eleanormatthewman.atlassian.net/browse/WEB-181); Bottle,
fermentation and Serve in
[WEB-182](https://eleanormatthewman.atlassian.net/browse/WEB-182); Mash,
Flush, Advertise, Manage and Break in
[WEB-183](https://eleanormatthewman.atlassian.net/browse/WEB-183); the Rest
phase, the end of the game and scoring in
[WEB-184](https://eleanormatthewman.atlassian.net/browse/WEB-184); the
printed-card look of the Brewery and cards in
[WEB-391](https://eleanormatthewman.atlassian.net/browse/WEB-391); phones and
touch in [WEB-185](https://eleanormatthewman.atlassian.net/browse/WEB-185);
keyboard and screen readers in
[WEB-186](https://eleanormatthewman.atlassian.net/browse/WEB-186); the in-app
rules in [WEB-187](https://eleanormatthewman.atlassian.net/browse/WEB-187).
MVP scope is 2-player local hot-seat only. Still to come before launch:
[WEB-189](https://eleanormatthewman.atlassian.net/browse/WEB-189) and
[WEB-191](https://eleanormatthewman.atlassian.net/browse/WEB-191).

It follows the same shape as Regicide (see [`../regicide/README.md`](../regicide/README.md)):
one route, one top-level screen switch, screen components in a folder, and one
hook owning all game state and actions. One difference: the rules live as pure
functions in `src/lib/microbrew/game.ts` rather than inside the hook, because
Microbrew's rules are much larger and are easier to test without React.

## Rules reference

The rulebook is One Free Elephant's 28-page "Prod Final" edition (January
2019), part of their free print-and-play download, linked from the landing page
and from the in-app rules (`MICROBREW_RULES_URL`). Every rule in this port was
checked against it, and page numbers in this doc ("rules p.14") are its PDF
pages. It's their copyrighted rulebook, so it's deliberately **not** kept in
this repo (it's public) or served by the app: players get
`microbrew/RulesModal.tsx` instead (see "The in-app rules" below), and
developers download it from the publisher. The old prototype's
`microbrew/pdf/Microbrew Rules.pdf` (on the `microbrew` branch of
`myPortfolioWebsite`) is an earlier 2-page concertina draft from October 2018,
so it wasn't used.

The card sheets (`Microbrew Recipes.pdf`, `Microbrew Face.pdf`,
`Microbrew Misc.pdf`, plus the player mats) aren't checked in either. They were
used once, to check the static data card by card (see "Data notes"), and
`data.ts` and its tests now hold everything they say. They're 4 to 15 MB each,
and they are the game's components and art rather than a reference. They're
part of One Free Elephant's free print-and-play download, linked from the
landing page, if anyone needs to check a card again.

## Rules interpretations

Where the rulebook is silent, unclear or contradicts the printed cards, this
port made a deliberate call. Each one is described in full in its section
below. Change them on purpose, not by accident.

| Question | What the game does | Why |
|---|---|---|
| Who draws the extra recipe at setup? | The player going **second**, who then chooses one to shuffle back. The first player is chosen before recipes are dealt | Setup step 9 (p.6): "The other player may draw an additional secret recipe". The rulebook picks the first player last; the game picks them first so it knows who "the other player" is. The draw is automatic rather than optional, because drawing and then returning one is never worse than not drawing |
| Who chooses which token ferments? | The beer's **owner**, every time, unless only one token is left | Ellie's call (always ask). The rulebook doesn't say |
| What are "collected" recipes for flavour reputation? | The recipes the player holds at the end: their hand plus the recipes on their bottles | The rulebook doesn't define it |
| The black badges on the Brewery card | Ignored | The second Brew space and the Serve space each carry a small black cog-edged badge with a glass on it. Neither the card nor the rulebook explains them |
| Manage prices | The printed Brewery card's: Overtime $1, 3 Recipes $2, Hire Staff $3, Copper Upgrade $4 | The rulebook's table swaps the last two; the card is what players see |
| Where does a served beer's contaminant go? | The discard pile, like the tokens that fermented away | The rulebook doesn't say. Until this was fixed, it vanished from the game |
| Does Serve below Perfect draw a new customer? | No | The WEB-182 ticket said so, but that's Advertise's text, not Serve's |
| Advertise | Pays $4 per loyal customer you have, then a new customer is drawn before you pick one to win | The rulebook's order |
| Cash | Capped at $49 | The top of the printed cash track |
| The Brewmaster's free Brew | Offered after the job, only with a legal swap, and it adds no extra fermentation | It isn't an action |
| Displacing | Unlimited, and two players could loop forever | The rulebook allows every such move |
| Brew | At least one swap; any number after, with revisits allowed | The rulebook's "power moves" tip moves a hop in a circle |
| Mash on a full Copper | Allowed (it does nothing) | Nothing forbids it |
| Overtime | Brings home one of your *other* brewers, never the Manage brewer; automatic when only one is out | The rulebook: "Take back one of your other, previously placed brewers" |
| Hire Staff | The new brewer is ready straight away | The rulebook doesn't hold it back |
| Copper Upgrade | The side tank starts empty, until the next Mash | Nothing fills it |
| 3 Recipes with fewer than 3 cards in the deck | Place what there is | There's nothing else to draw |
| The last customer | Drawn by the Rest phase, the Brewmaster or Advertise: all start the final round | They all empty the deck |
| All 12 customers loyal | The game ends straight after that Serve or Advertise | The rulebook's "immediately" |
| Who starts each round | The turn tracker keeps alternating across rounds | The rulebook's turn tracker never resets |

## Not playable on the live site yet

The game ships ticket by ticket, so `/microbrew` is only playable outside
production. `isMicrobrewPlayable()` (`src/lib/microbrew/availability.ts`) is
read by the server-rendered page and passed down as a `playable` prop:

| Where | Playable? |
|---|---|
| Production (`VERCEL_ENV=production`) | No - Play is disabled with "Coming soon" |
| Vercel PR previews (`VERCEL_ENV=preview`) | Yes - test each ticket from its PR's preview URL |
| Local `npm run dev` (no `VERCEL_ENV`) | Yes |

To launch, set `MICROBREW_ENABLED=true` in the Vercel **production**
environment and redeploy. No code change is needed. The page is statically
rendered, so the flag is read at build time.

## Attribution

This is someone else's commercial game. The landing screen must keep crediting
One Free Elephant and the designers, say the port is unofficial and not for
sale, and link to the publisher's page to print-and-play or buy the physical
game. Don't use the game's box art/logo as a primary design element or share
image - that would make the page read as official.

The Brewery and the cards (WEB-391) follow the physical game's **layout** (where
the rooms are, what each card shows), drawn from scratch in the site's own
`--microbrew-*` colours. They never use scans of the cards, the characters'
faces, the box art or the logo: customers get a pint glass of their beer
colour instead of a face, and card backs get a plain hex pattern instead of the
printed logo.

## Files

| File | Responsibility |
|---|---|
| `src/app/microbrew/page.tsx` | Route + metadata; passes `playable` down. No OG/Twitter share image yet - add `public/microbrew/microbrew.png` (a gameplay screenshot, like Regicide's) once there's a play area - tracked in [WEB-189](https://eleanormatthewman.atlassian.net/browse/WEB-189) |
| `src/components/MicrobrewGame.tsx` | Top-level screen switch: `GameStart` with no game, `GameScreen` once one is dealt |
| `src/components/microbrew/GameStart.tsx` | Landing screen: title, description, attribution/buy link, why Ellie built it (WEB-392), player name inputs and Play (disabled with "Coming soon" when `onStartGame` isn't passed), plus How to play, which works before launch too |
| `src/components/microbrew/GameScreen.tsx` | The in-game screen: an action panel for whatever `game.step` is waiting on, the Brewery, both players' breweries, the shared table and a log of recent events. A `role="status"` region reads out everything the last action did (the hook's `announcements`). The **deciding player's own Copper** (see `decidingPlayer`) is the interactive board |
| `src/components/microbrew/Brewery.tsx` | The shared Brewery, laid out like the printed 2-player Brewery card (WEB-391): the striped brewing floor (Mash, both Brews, Bottle, Flush), the Break room with Advertise below, the Manage office with its price list, and Serve. Each space shows its occupant and the Brewmaster; dashed arrows (an SVG measured against the real tiles, so it never stretches) show the Brewmaster's path. While placing, each space is a shared `Button` on a solid panel surface, disabled with the reason from `getPlacementBlock` when it can't be used |
| `src/components/microbrew/PlayerPanel.tsx` | One player's brewery: cash and brewers, public recipe backs, their secret cards (only for the deciding player, hidden until they press "Show my cards"), Copper, bottles and loyal customers |
| `src/components/microbrew/steps.tsx` | Action-panel steps for jobs that need choices: `BottleStep`, `FermentStep`, `ServeStep`, `ReturnBrewerStep`, `FlushStep`, `AdvertiseStep`, `ManageStep`, `ResearchStep` (the 3 Recipes draw, hidden until "Show my cards") |
| `src/components/microbrew/Scoring.tsx` | The end of the game: `RevealReputationStep` (each player's secret cards behind "Show my cards", saying which would score) and `FinalScores` (the score table and the winner) |
| `src/components/microbrew/RulesModal.tsx` | The in-app rules (WEB-187), on the shared `ModalShell` and `RulesSection` like Regicide's. Opened from `GameStart` and the action panel; an overlay held in `MicrobrewGame`, so the game underneath is untouched. Numbers come from the engine's constants |
| `src/components/microbrew/cards.tsx` | Portrait board-game cards (WEB-391): `RecipeCard` (dark face, beer-coloured band, bottle, malts, payouts, flavours), `CustomerCard` (light face, the country with its flag, drink, a pint glass in their beer colour, flavour bonus; face-down shows a card back that still names them), `ReputationCardFace`, `CardBack`, `RecipeBack` (the public colour tier), plus `BeerCard`, `BottleSpaces` (a recipe's 4 spaces, optionally as buttons) and `reputationLabel` |
| `src/components/microbrew/ui.ts` | Class names shared by the screen components (the touch-target minimum, the panel, muted text, the "yours to play" tint, the card grid, a chosen card's outline) |
| `src/components/microbrew/art.tsx` | Our own simple drawings: job icons, flavour icons, the bottle, the pint glass and simplified country flags (`Flag`, always beside the written country name). They follow what the physical game shows, but none of One Free Elephant's art is copied (see Attribution) |
| `src/components/microbrew/Copper.tsx` | The Copper board: hexagonal tokens (lettered Y/O/B/H so they don't rely on colour alone) on the staggered layout, with the diagonal swap lines drawn in an SVG underneath. Tokens are absolutely positioned buttons, driven by `onSlotClick` / `isSlotEnabled` / `selectedSlot` / `targetSlots`. While a token is picked, everything except it and its legal targets is muted. One Tab stop, moved with the arrow keys (see "Keyboard and screen readers"). Token and beer colours are the `--microbrew-*` variables in `variables.css`; everything else uses the site's shared colour roles and corner tokens (WEB-359) |
| `src/components/microbrew/focus.tsx` | `focusIsLost`, `useCatchFocus` and `FocusCatcher`: catch the keyboard focus when a control takes itself away (WEB-186) |
| `src/lib/microbrew/data.ts` | Typed static data: tokens, 12 customers, 16 recipes, 7 reputation cards, Copper size, component counts |
| `src/lib/microbrew/copper.ts` | The Copper as pure functions: `Copper`/`CopperSlot` types, `slotHeight`, `getNeighbours`, `isLegalSwap`, `getLegalTargets`, `swapTokens` |
| `src/lib/microbrew/deck.ts` | Pure `shuffle` (Fisher-Yates, matching the prototype) and `deal` helpers |
| `src/lib/microbrew/brewery.ts` | The Brewery's job spaces (`JOB_SPACES`, Brew has two), their labels and summaries, and the Brewmaster's path |
| `src/lib/microbrew/beer.ts` | A single bottled `Beer` as pure functions: `fermentOutcome`/`fermentBeer`, `isFullyFermented`, `maltDifferences`, `rateBeer`, `servePayout`, `suggestArrangement`, `recipeName` |
| `src/lib/microbrew/game.ts` | `GameState` types and pure transitions: `createNewGame`, `returnRecipe`, `swapSetupHop`, `placeBrewer`, `answerBrewmasterOffer`, `brewSwap`, `endBrew`, `bottle`, `chooseFermentToken`, `serve`, `returnBrewer`, `flush`, `advertise`, `manage`, `chooseResearch`, `revealReputation`, plus `getPlacementBlock`, `manageBlock`, `decidingPlayer`, `bottleableColumns`, `servableCustomers`, `returnableSpaces`, `tinMalts`, `hopSlots` and `getRecipeBacks`. Mash and Break have no transition of their own: they resolve as soon as the brewer is placed |
| `src/lib/microbrew/scoring.ts` | Final scoring as pure functions: `collectedRecipes`, `reputationCount`, `soleLeader`, `scoreGame` (`GameResult`) |
| `src/lib/microbrew/availability.ts` | `isMicrobrewPlayable()` - see above |
| `src/hooks/useMicrobrewGame.ts` | Owns the `GameState` and exposes `startGame`, `resetGame`, the public `recipeBacks`, and one action per pure transition (each wrapped the same way, so a new transition is one line). `MicrobrewActions` is the actions' type, passed to `GameScreen` as one prop |
| `src/hooks/useMediaQuery.ts` | A small `matchMedia` hook (false on the server and first render), used by `GameScreen` for the narrow-screen layout (WEB-185). Not Microbrew-specific |

## Game state

- **Copper:** `(TokenType | null)[][]` - 4 columns, each ordered bottom
  (index 0) to top; `null` is an empty slot (after a Bottle, until a Mash
  refills it). See "The Copper and Brew" below for the layout. The Copper
  Upgrade adds a 5th "side tank" column (`upgraded`), empty until a Mash.
- **`brew`:** an open Brew chain (`{ slot, swaps }`: where the moving token is
  now, and how many swaps it has made), or `null`.
- **Phases:** `returnRecipe` -> `hopSwap` (first player, then second) ->
  `playing` -> `scoring` (each player reveals a secret reputation card, first
  player first) -> `finished` (`result` holds the `GameResult`). During setup
  and scoring `currentPlayer` is whoever the game is waiting on.
- **`finalRound`:** null until the last customer leaves the deck, then the
  number of the round that ends the game.
- **`step`** (while `playing`) says what the game is waiting for: `place` (the
  current player sends a brewer to a job), `job` (a player resolving a job;
  `space` is null for the Brewmaster's free Brew), `brewmasterOffer`,
  `returnBrewer` (after a Perfect serve or Overtime; `job` says which),
  `research` (picking from Manage's 3 Recipes draw) or `ferment` (a queue of
  beers whose owners pick the fermenting token). In
  play, `currentPlayer` is whose turn it is (the turn tracker), and
  `decidingPlayer(game)` is who has to act now, which differs during an
  out-of-turn step.
- **`board.spaces`:** whose brewer is on each job space. The Brewmaster isn't
  a brewer: `board.brewmaster` sits on Manage, Flush or Advertise alongside
  whoever is there. Each player has `brewers` (2, or 3 after Hire Staff) and
  `readyBrewers` (those not on a space).
- **Beers:** each player's `beers` are bottled recipes, public. A `Beer`'s
  `bottle[i]` is the token on the space marked `recipe.malts[i]` (null once
  fermented), plus one `contaminant` slot. `board.discard` holds fermented-away
  tokens; `board.faceDown` holds the ids of customers who aren't thirsty
  (thirsty or loyal).
- **`round`** (1 from the start of play) and **`log`**: plain-sentence events,
  newest last.
- **The tin** is a bag. After setup its order is meaningless, so later draws
  (Mash) draw at random, not from the front.
- **Secret vs public:** recipe hands and each player's 2 reputation cards are
  secret. A recipe's colour tier is printed on its back, so `getRecipeBacks`
  (and the hook's `recipeBacks`) expose just that. The 2 unused reputation
  cards are dropped at setup and never appear in state.
- Invalid transitions (wrong phase, a card not in hand, swapping onto a hop,
  an illegal Brew swap) throw, because the UI only ever offers legal choices.

## Setup (`createNewGame`)

Follows the rulebook's Setup section with one digital-only change: the first
player is chosen **before** recipes are dealt, because the recipe step's extra
draw goes to the player going second.

1. Both players start on $0 with 2 ready brewers. The supply holds each
   player's 3rd brewer and the 2 Upgrade tokens. The Brewmaster starts on
   Manage.
2. The 48 malts are shuffled into the tin. Player one's Copper is drawn first,
   then player two's, each column by column from the left and bottom-up within
   a column (the order matters for the Brew puzzle). 16 malts stay in the tin.
3. Customers: 1 loyal each, then 2 thirsty; 8 left in the deck.
4. Recipes: 1 each, 3 revealed, then the second player draws an extra and
   **chooses** one to shuffle back (`returnRecipe`).
5. Reputation: 1 public, 2 secret each, 2 set aside unseen.
6. Each player, first player first, **chooses** a malt to replace with a hop
   (`swapSetupHop`); the malt goes back to the tin. After both, the other 4
   hops join the tin (16 + 2 + 4 = 22 tokens) and play begins.

Randomness is consumed in a fixed order - first player, tin, customers,
recipes, reputation - which the tests depend on.

## The Work phase (`placeBrewer`)

Checked against the rulebook's How to Play and Work Phase sections (rules
p.9-11).

- Players alternate **single actions**: the current player sends one ready
  brewer to a job space, the job resolves, all bottles ferment, and the turn
  tracker passes. A player with no ready brewers **passes** automatically
  (bottles still ferment) and the other
  carries on, until neither has a ready brewer.
- **Displacing:** a brewer may go to a space the opponent's brewer is on. The
  displaced brewer goes back to its owner's Ready Area and can be used again
  this Work phase. Replacing your **own** brewer is refused, but your second
  brewer may use the other Brew space.
- **The Brewmaster's space:** after the job there resolves, the opponent is
  offered a free Brew that uses no brewer (`brewmasterOffer`). It isn't offered
  if they have no legal swap. The free Brew doesn't count as an action, so no
  extra fermentation.
- A job can't be chosen when it couldn't do anything (`getPlacementBlock`):
  for Brew, when no token in the Copper has a legal swap; for Bottle, Serve and
  Advertise, with no beer or recipe to use; for Advertise and Manage, when the
  player can't pay. Brew must make at least one swap. Mash is never blocked,
  even on a full Copper (it then does nothing).
- **Who starts the next round:** the turn tracker keeps alternating across
  rounds, so the player after whoever acted (or passed) last goes first.
- **The Rest phase** runs when neither player has a ready brewer: see "The
  Rest phase, the end of the game and scoring" below.
- **Endless displacing:** two players could keep displacing each other (for
  example both re-sending a brewer to Mash on a full Copper) and the round
  would never end. The rulebook allows every one of those moves, and people
  don't play like that, so nothing stops it. The scripted-game test's bot
  prefers free spaces for this reason.

## Bottle, fermentation and Serve (`beer.ts`, `bottle`, `serve`)

Checked against the rulebook's Bottle, Serve and Fermenting Beer sections
(rules p.14-17).

- **Bottle** needs a recipe (hand or revealed) and a full Copper column. The
  whole column goes onto the recipe's 4 bottle spaces in the player's order;
  the UI starts from `suggestArrangement` (as many tokens as possible on their
  own malt's space) and lets the player swap spaces. A revealed recipe leaves
  the table. The column stays empty until a Mash.
- **Fermentation** runs after every action and every pass, including on a beer
  bottled that action. Each beer with tokens left ferments one: discarded (to
  `board.discard`, not the tin) if the contaminant area is already full or it's
  the malt marked on its space, and otherwise it becomes the contaminant (a hop
  always does, while the area is empty). The UI shows what each choice would
  do.
  - **Who picks:** the beer's owner, every time (Ellie's call: always ask). The
    turn player's beers go first. The one exception is a beer with a single
    token left, which has nothing to choose, so it ferments by itself.
- **Serve** needs a fully fermented beer; contamination only lowers the
  rating. The customer is a face-up thirsty customer or one of the player's
  own face-up loyal customers. The rating compares malt colours as multisets
  (Perfect / Smooth / Rough / Muddled for 0 / 1 / 2 / 3+ differences), one step
  lower if contaminated, never below Muddled. They pay the recipe's printed
  amount plus their flavour bonus if the recipe has their flavour. The recipe
  goes back to the hand, and a contaminant goes to the discard pile.
  - **Perfect:** the customer becomes loyal (if not already) and one of the
    player's brewers in the Brewery comes home (their pick; automatic when the
    Serve brewer is the only one out).
  - **Otherwise:** the customer is flipped face-down. **No new customer is
    drawn:** the WEB-182 ticket said to draw one, but the rulebook's Serve
    section doesn't (that's Advertise's text), and the rulebook wins.
- **Cash** is capped at $49, the top of the printed cash track (`MAX_CASH`).

## Mash, Flush, Advertise, Manage and Break (`flush`, `advertise`, `manage`)

Checked against the rulebook's section for each job and the
printed 2-player Brewery card.

- **Mash** fills every empty Copper slot, the side tank too, by blind draw
  from the tin: column by column from the left, bottom-up. If the tin runs out
  partway, the discard pile goes back in and filling carries on.
- **Break** earns $1 and makes every customer thirsty again (the face-down
  ones flip up).
- **Flush** puts the discard pile back in the tin as soon as the brewer is
  placed. Then the player may swap any of the hops in their Copper for malts
  of their choice from the tin; the hops go into the tin. With no hop in the
  Copper or no malt in the tin there's nothing to choose, so it ends there.
- **Advertise** costs $4 per loyal customer the player has (so at least $4,
  since everyone starts with one). They pay, a new customer is drawn first, and then the
  player wins any face-up thirsty customer with a fully fermented,
  **uncontaminated** beer. There's no tasting and no payment, and the recipe
  goes back to the hand. It's blocked without such a beer, the cash, or any
  customer to win.
- **Manage** pays for one option. The prices follow the printed Brewery card
  (Overtime $1, 3 Recipes $2, Hire Staff $3, Copper Upgrade $4); the
  rulebook's table has the last two the other way round, and the card wins
  because it's what players see on the table.
  - **Overtime:** one of the player's other brewers in the Brewery comes home
    (not the Manage brewer itself). Automatic when only one other is out.
  - **3 Recipes:** draw 3 recipes, reveal one to the table, keep one, and
    shuffle the third back into the deck. With fewer cards in the deck, the
    player places what there is. The drawn cards are secret, so they sit
    behind "Show my cards" like the hand.
  - **Hire Staff:** the third brewer joins, ready to use this Work phase.
  - **Copper Upgrade:** the side tank (a 5th column) opens, empty until the
    next Mash. Once per player, and only while Upgrade tokens last.

## The Rest phase, the end of the game and scoring (`scoring.ts`, `revealReputation`)

Checked against the rulebook's Rest Phase, End of the Game and Scoring
sections.

- **The Rest phase**, in order: the brewers come home, every face-down
  customer flips face-up, a new customer is drawn, a recipe is revealed, and
  the Brewmaster moves along its path (Manage -> Flush -> Advertise -> Manage,
  starting on Manage) and works there: on Flush the discard goes back in the
  tin, on Advertise another customer is drawn, on Manage another recipe is
  revealed.
- **The end:** when the last customer is drawn from the deck (by the Rest
  phase, the Brewmaster or a player's Advertise), that round finishes and
  then one more full round is played, Rest phase included. The game also ends
  at once, mid-round, when all 12 customers are loyal.
- **Scoring:** each player reveals one of their 2 secret reputation cards
  (first player, then second, behind "Show my cards"); only the revealed one
  can score. The step says whether each card would score, since a player's
  choice can't change the other player's score. A card (shared or revealed)
  adds one loyal customer to the player who **alone** has the most for it: a
  tie, 0 - 0 included, gives nobody the bonus. Regional cards count loyal
  customers from their countries; flavour cards count **collected** recipes
  with their flavour, which the rulebook doesn't define, so it's the recipes
  the player holds at the end: hand plus the recipes on their bottles.
- **The winner** has the most loyal customers including bonuses, then the
  most cash; if that's equal too, it's a draw ("beer itself is the winner").

## The Copper and Brew (`copper.ts`, `brewSwap`)

Checked against the rulebook's Brew section and its two worked examples
(rules p.13-14), which the tests reproduce.

**Layout.** The Copper isn't a square grid. Columns 1 and 3 (indices 0 and 2,
and the side tank at index 4) sit half a slot higher than columns 2 and 4.
Slots are joined only by **diagonal** lines between adjacent columns: no
vertical or horizontal lines. With `slotHeight = 2 * slot (+1 in a raised
column)`, two slots are neighbours exactly when their columns differ by 1 and
their heights by 1, so a slot has up to 4 neighbours. Adjacency is derived from
the Copper's own column count, so the side tank column needs no special
case here.

**Swap rules** (`isLegalSwap`), judged from the moving token's point of view:

- neither slot may be empty, and the target must be a diagonal neighbour;
- a hop can swap with anything, and anything can swap with a hop;
- a malt moving **up** must swap with a **darker** malt, and moving **down**
  with a **lighter** one (yellow < orange < brown), so equal shades never swap.

**Chains.** The first `brewSwap` starts a chain with the picked token. While
`game.brew` is open, only that token (now at `brew.slot`) may keep swapping. The
chain closes by itself when the token has no legal swap left, or earlier via
`endBrew`: the player never has to take the longest chain. There's deliberately
no limit on revisiting slots: a hop can always swap, so a hop's chain only
ends via `endBrew`, and the rulebook's tips recommend "power moves" moving a hop
in a circular path. A token picked but
not yet swapped is UI-only state in `GameScreen`, so it can be changed or
cancelled freely. Brew is resolved inside the `job` step once a brewer has
been placed on a Brew space (or the Brewmaster's free Brew accepted); closing
the chain ends the action.

## Phones and touch (WEB-185)

Everything is tap-to-select and tap-to-target (no drag), the same model as with a mouse.

- **Touch targets:** `touchTargetsClassName` (`ui.ts`, on `MicrobrewGame`'s
  wrapper) makes every button at least 44px each way below the `md`
  breakpoint and on any coarse pointer (a touch screen at any width). Desktop
  keeps the denser small buttons. Copper tokens draw a 42px hex but tap as
  44px tall: slots in a column are 56px apart, so the targets never overlap.
- **Layout:** while a player is working their Copper (the setup hop swap,
  Brew, Bottle), narrow screens move that player's brewery up under the action
  panel, with the Copper at the top of it, and the Brewery below. Desktop
  keeps one layout. This reorders the DOM (via `useMediaQuery`), not CSS
  `order`, so keyboard and screen-reader order match the screen.
- **Scrolling:** when the game moves to a new decision, `GameScreen` scrolls
  where it's made into view, but only if it's off screen or hidden under the
  site's fixed navbar: the Brewery for a placement, otherwise the action
  panel. This is instant with reduced motion.
- No horizontal scroll at 375px, at any step, with a 5-column (upgraded)
  Copper included: it's 288px wide, and a phone panel has about 309px.

## The in-app rules (WEB-187)

`RulesModal.tsx` covers the 2-player rules in our own words, condensed from
the sections above. It covers setup, a round, the Copper and Brew, the 8 jobs,
fermenting, the rating table, the Brewmaster's path, the end of the game and
scoring, and the rulebook's tips. The tips are credited to One Free Elephant
and reworded, not quoted. Where this version made a call the rulebook leaves
open (the Manage prices, collected recipes, who picks the fermenting token),
the rules say what the game does. Prices, ratings, the Brewmaster's path, the
customer count and the cash cap come from the engine's constants, so the text
can't drift from play. The 3 and 4-player rules are left out, and the last
section links to One Free Elephant for the full game.

## Keyboard and screen readers (WEB-186)

Every control is a real button, so the whole game plays from the keyboard:
Tab between controls, Enter or Space to use one.

- **The Copper** is one Tab stop (a roving `tabIndex`). The arrow keys move
  between tokens: up and down a column, and left and right to the same row
  (slot number) in the next column. That is always a diagonal neighbour, and
  opposite arrows undo each other. Enter picks a token or swaps it into a
  target, and Escape drops a pick before the first
  swap (mid-chain only End brew ends it). Slots that can't be picked are
  `aria-disabled`, not `disabled`, so they stay focusable: mid-Brew the moving
  token can't be clicked, and a disabled button would lose the focus the
  moment it moved. A target's label starts "Swap here:", because the dashed
  highlight is visual only.
- **Focus never drops to the top of the page.** Many controls take
  themselves away when used. When focus is lost like this, `GameScreen` moves
  it to the action heading, which names the new decision. This covers a
  Brewery space once taken, End brew and a step's last button. The "Show my
  cards" gates instead hand focus to what they reveal (`FocusCatcher` and
  `useCatchFocus` in `focus.tsx`).
- **Announcements:** every log entry an action adds is read out by the
  action panel's `role="status"` line: turns, placements, ratings and the Rest
  phase. A Brew chain logs nothing until it ends, so the Brew instructions
  (with the swap count) are a polite live region of their own.

## Testing

`src/lib/microbrew/__tests__/game.test.ts` pins `Math.random` to `0` (every
Fisher-Yates swap then rotates the array left by one, as in Regicide's tests)
and works the whole expected deal through by hand in its header comment, so
the assertions check exact cards and tokens rather than random output. Both
first-player branches are covered with `mockReturnValueOnce`.
`copper.test.ts` builds small Coppers from strings (`'YOBH.'` per column,
bottom-up) to cover adjacency (corner, edge, interior, side tank), every swap
rule, the rulebook's single-swap example and a multi-step chain. The hook,
`GameStart` and `MicrobrewGame` (setup plus picking, chaining and ending a
Brew) have lighter tests on top. `game.test.ts` also plays a **whole scripted
game**: a simple bot makes legal moves for both players from the fixture deal
to the final score, and the result is pinned in an inline snapshot, so a rules
change that alters that game shows up there. `scoring.test.ts` covers the
sole-leader rule, ties and the tiebreaks, and `MicrobrewScoring.test.tsx` the
end-of-game screens.

## Data notes

- The static data was checked card by card against the printed card sheets.
  Where the old vanilla-JS prototype (`myPortfolioWebsite`, `microbrew`
  branch) disagreed, the cards won: orange x4 pays Perfect $6 / Rough $3, and
  brown x4 / yellow x4 pay Perfect $7.
- The yellow/orange/orange/brown recipe prints Perfect struck through (no
  customer drinks it), so it pays $3 at every tier and carries
  `perfectStruckThrough: true`. A data test enforces that this flag matches
  "no customer drinks this combination" exactly.
- Flavours are `spicy`, `malty`, `sweet`. `hops` only ever means the green hop
  token; the prototype's `hops` flavour was a misnaming of `malty`.
- Duplicate recipe cards get distinct ids (`recipe-10`/`recipe-11` etc.) so
  they can be told apart once dealt.
- Players start with $0 (max $49, from the two-cube cash track), not the
  prototype's $2.
