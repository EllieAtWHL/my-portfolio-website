'use client';

import { useId } from 'react';
import { ModalShell } from '@/components/ModalShell';
import { RulesSection } from '@/components/RulesSection';
import { RATING_LABELS, RATINGS } from '@/lib/microbrew/beer';
import { BREWMASTER_NEXT, JOB_LABELS } from '@/lib/microbrew/brewery';
import {
  COPPER_COLUMN_HEIGHT,
  COPPER_COLUMNS,
  CUSTOMERS,
  MAX_BREWERS,
  MAX_CASH,
  SECRET_REPUTATION_CARDS_PER_PLAYER,
  STARTING_BREWERS,
} from '@/lib/microbrew/data';
import { MANAGE_COSTS, MANAGE_LABELS, MANAGE_OPTIONS, type BrewmasterSpace } from '@/lib/microbrew/game';

export const MICROBREW_RULES_URL = 'https://www.onefreeelephant.co.uk/Microbrew/';

// The 2-player rules as this version plays them, in our own words (WEB-187),
// condensed from WEB-179 to WEB-184 and checked against the rulebook. Numbers
// come from the engine's constants where it has them, so this can't drift
// from how the game plays. Where the rulebook was unclear, this says what the
// game does (see reference/microbrew/README.md for each call).

const RATING_DIFFERENCES = ['no', '1', '2', '3 or more'];

function brewmasterPath(): string {
  const path: BrewmasterSpace[] = ['manage'];
  while (path.length < 3) path.push(BREWMASTER_NEXT[path[path.length - 1]]);
  return [...path, path[0]].map((space) => JOB_LABELS[space]).join(', then ');
}

export function RulesModal({ onClose }: { onClose: () => void }) {
  const titleId = useId();

  return (
    <ModalShell
      onClose={onClose}
      titleId={titleId}
      closeLabel="Close rules"
      className="w-full max-w-2xl text-left"
      headerClassName="mb-2"
      title={
        <h2 id={titleId} className="!mt-0 !mb-0 text-2xl font-bold">
          How to play
        </h2>
      }
    >
      <p className="text-sm !mb-2">
        The 2-player rules, in short. Tap a section to expand it. Your game carries on where you left it.
      </p>

      <RulesSection title="Aim of the game" defaultOpen>
        <p>
          You each run a brewery. Brew beer to suit your customers&apos; tastes, and serve it well enough to win them
          over. Whoever has the most loyal customers at the end wins, with cash as the tie-break.
        </p>
      </RulesSection>

      <RulesSection title="Setup">
        <ul className="list-disc pl-5 space-y-1">
          <li>
            You each start with $0, {STARTING_BREWERS} brewers and a Copper (your kettle) of{' '}
            {COPPER_COLUMNS * COPPER_COLUMN_HEIGHT} malts drawn blind from the tin, in {COPPER_COLUMNS} columns of{' '}
            {COPPER_COLUMN_HEIGHT}.
          </li>
          <li>You each get 1 loyal customer and 1 recipe. 2 thirsty customers and 3 recipes go on the table.</li>
          <li>
            1 reputation card goes face up for everyone, and you each get {SECRET_REPUTATION_CARDS_PER_PLAYER} secret
            ones.
          </li>
          <li>
            The player going second draws an extra recipe and chooses one to shuffle back. Then you each swap a malt in
            your Copper for a hop.
          </li>
        </ul>
      </RulesSection>

      <RulesSection title="A round">
        <p>
          <strong>Work phase:</strong> take turns sending one ready brewer to a job on the Brewery and doing that job.
          After every turn, each beer in a bottle ferments (see Bottling and fermenting). If you have no ready brewers
          left, you pass, and your opponent carries on.
        </p>
        <p>
          A job space holds one brewer. You can send a brewer to a space your opponent is on: theirs goes back to them,
          ready to use again this round. You can&apos;t replace your own brewer, but Brew has two spaces.
        </p>
        <p>
          <strong>Rest phase</strong>, once neither of you has a ready brewer: your brewers come home, every customer is
          thirsty again, a new customer arrives, a new recipe is revealed, and the Brewmaster moves on (see The
          Brewmaster).
        </p>
      </RulesSection>

      <RulesSection title="The Copper and Brew">
        <p>
          Tokens swap along the diagonal lines. A light malt can rise by swapping with a darker one above it, and a dark
          malt can sink by swapping with a lighter one below it, so two malts of the same shade never swap. Hops swap
          with anything.
        </p>
        <p>
          A Brew moves one token, as many times as you like, as long as each swap is legal. You must make at least one
          swap, and you can stop whenever you choose.
        </p>
      </RulesSection>

      <RulesSection title="The jobs">
        <dl className="space-y-2">
          <div>
            <dt className="font-semibold">{JOB_LABELS.mash}</dt>
            <dd>Fill every empty slot in your Copper with malts drawn blind from the tin.</dd>
          </div>
          <div>
            <dt className="font-semibold">{JOB_LABELS.brew}</dt>
            <dd>Rearrange your Copper (see The Copper and Brew).</dd>
          </div>
          <div>
            <dt className="font-semibold">{JOB_LABELS.bottle}</dt>
            <dd>
              Pour a full column of your Copper onto a recipe from your hand or the table, placing its 4 tokens on the
              recipe&apos;s bottle spaces in the order you choose.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">{JOB_LABELS.serve}</dt>
            <dd>
              Serve a fully fermented beer to a thirsty customer or one of your own loyal customers, for cash (see
              Serving and ratings).
            </dd>
          </div>
          <div>
            <dt className="font-semibold">{JOB_LABELS.flush}</dt>
            <dd>The discarded tokens go back in the tin. Then you may swap any of your hops for malts from the tin.</dd>
          </div>
          <div>
            <dt className="font-semibold">{JOB_LABELS.advertise}</dt>
            <dd>
              Pay $4 for each loyal customer you have (so $4 to start, with your first one). A new customer arrives,
              then you win a thirsty customer with a fully fermented, uncontaminated beer. No tasting and no payment.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">{JOB_LABELS.manage}</dt>
            <dd>
              Pay for one of these:
              <ul className="list-disc pl-5 mt-1 space-y-1">
                {MANAGE_OPTIONS.map((option) => (
                  <li key={option}>
                    <strong>
                      {MANAGE_LABELS[option]} (${MANAGE_COSTS[option]}):
                    </strong>{' '}
                    {
                      {
                        overtime: 'one of your other brewers comes home, ready to use again.',
                        research:
                          'draw 3 recipes: reveal one on the table, keep one, and shuffle the last back into the deck.',
                        hireStaff: `your brewer number ${MAX_BREWERS} joins you, ready straight away.`,
                        upgrade: "open your Copper's side tank, an extra column. Once each, while the tokens last.",
                      }[option]
                    }
                  </li>
                ))}
              </ul>
            </dd>
          </div>
          <div>
            <dt className="font-semibold">{JOB_LABELS.break}</dt>
            <dd>Earn $1, and every customer is thirsty again.</dd>
          </div>
        </dl>
        <p>A job you couldn&apos;t do anything with (no beer to serve, not enough cash) can&apos;t be chosen.</p>
      </RulesSection>

      <RulesSection title="Bottling and fermenting">
        <p>
          Each recipe&apos;s 4 bottle spaces are marked with a malt. After every turn, each of your beers ferments one
          token, and you choose which:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>A token on the space marked with its own malt ferments away cleanly.</li>
          <li>
            Any other token, hops included, goes into the contaminant area if it&apos;s empty. Once that area is full,
            the rest ferment away cleanly.
          </li>
        </ul>
        <p>A beer is ready to serve once its bottle spaces are empty.</p>
      </RulesSection>

      <RulesSection title="Serving and ratings">
        <p>
          The customer compares your recipe&apos;s malts with their favourite drink, in any order. A contaminated beer
          rates one step lower, but never below {RATING_LABELS.muddled}.
        </p>
        <ul className="list-disc pl-5 space-y-1">
          {RATINGS.map((rating, i) => (
            <li key={rating}>
              <strong>{RATING_LABELS[rating]}:</strong> {RATING_DIFFERENCES[i]} {i === 1 ? 'malt is' : 'malts are'}{' '}
              different.
            </li>
          ))}
        </ul>
        <p>
          They pay what the recipe shows for that rating, plus their flavour bonus if the recipe has their flavour
          (spicy, malty or sweet). Cash tops out at ${MAX_CASH}.
        </p>
        <p>
          A <strong>{RATING_LABELS.perfect}</strong> beer makes the customer loyal to you, and one of your brewers comes
          home. Otherwise they stop being thirsty until the next Rest phase or Break. The recipe goes back to your hand.
        </p>
      </RulesSection>

      <RulesSection title="The Brewmaster">
        <p>
          The Brewmaster stands on one of the Brewery&apos;s spaces. When you use that space, your opponent may take a
          free Brew afterwards.
        </p>
        <p>
          In each Rest phase it moves along its path ({brewmasterPath()}) and does a bit of work where it lands: on
          Flush the discards go back in the tin, on Advertise another customer arrives, and on Manage another recipe is
          revealed.
        </p>
      </RulesSection>

      <RulesSection title="End of the game and scoring">
        <p>
          When the last customer comes out of the deck, you finish that round and then play one more. The game also ends
          straight away if all {CUSTOMERS.length} customers are loyal.
        </p>
        <p>
          You each reveal one of your secret reputation cards; the other is discarded. Each reputation card, the shared
          one included, gives one extra loyal customer to whoever alone has the most of what it asks for: loyal
          customers from its countries, or recipes with its flavour (in your hand or your bottles). A tie gives nobody
          the bonus.
        </p>
        <p>
          The most loyal customers wins. If that&apos;s level, the most cash wins, and if that&apos;s level too,
          it&apos;s a draw.
        </p>
      </RulesSection>

      <RulesSection title="Tips">
        <ul className="list-disc pl-5 space-y-1">
          <li>
            There are two ways to win: perfect beer for each customer, or lots of decent beer and the cash to Advertise.
            You can switch between them.
          </li>
          <li>Fill a bottle early. Even an imperfect beer should be fermenting.</li>
          <li>Plan your Brew during your opponent&apos;s turn.</li>
          <li>Moving a hop in a circle during a Brew can rearrange a lot of your Copper at once.</li>
          <li>If you can guess which job your opponent wants, take it first.</li>
          <li>
            Advertising for, or badly serving, the customer your opponent is brewing a perfect beer for is ruthless, and
            allowed.
          </li>
        </ul>
        <p className="text-sm">From the rulebook&apos;s tips, by One Free Elephant, in our own words.</p>
      </RulesSection>

      <RulesSection title="About these rules">
        <p>
          This is a short guide to 2-player Microbrew, written for this site. The 3 and 4-player rules aren&apos;t
          included, because this version is for 2 players only.
        </p>
        <p>
          For the full game, see{' '}
          <a href={MICROBREW_RULES_URL} target="_blank" rel="noopener noreferrer" className="highlight-link">
            Microbrew by One Free Elephant (opens in a new tab)
          </a>
          .
        </p>
      </RulesSection>
    </ModalShell>
  );
}
