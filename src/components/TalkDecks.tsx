'use client';

import { useState } from 'react';
import { ConsentGatedEmbed } from '@/components/ConsentGatedEmbed';
import { TabNavigation } from '@/components/TabNavigation';

export interface TalkDeck {
  /** Which event the deck is from, e.g. "Irish Dreamin' · March 2025". Set for a talk given at several events. */
  label?: string;
  /** The Google Slides embed URL. */
  src: string;
  /** The same deck full-page, for the new-tab link and the no-consent fallback. */
  href: string;
  /** The iframe's accessible title. */
  title: string;
  /** The fallback link's text while embedded content isn't allowed. */
  linkLabel: string;
  /** Other events that used this deck, e.g. "Also used at London Developer Group, June 2024." (WEB-314). */
  alsoUsedAt?: string;
}

function Deck({ deck }: { deck: TalkDeck }) {
  return (
    <>
      {deck.alsoUsedAt && <p className="speaking-meta talk-deck-also">{deck.alsoUsedAt}</p>}
      {/* Google sets cookies from the embed, so it waits for "Embedded content" consent like YouTube does. */}
      <ConsentGatedEmbed service="Google Slides" href={deck.href} linkLabel={deck.linkLabel}>
        <div className="talk-slides">
          <iframe src={deck.src} title={deck.title} loading="lazy" allowFullScreen />
        </div>
        <p className="speaking-meta talk-slides-link">
          <a href={deck.href} target="_blank" rel="noopener noreferrer" className="highlight-link">
            Open the slides in a new tab
          </a>
        </p>
      </ConsentGatedEmbed>
    </>
  );
}

/**
 * A talk page's slides (WEB-304). Several decks (one per event, WEB-310) get a tab each, labelled with the event,
 * newest first (WEB-314); only the selected deck is rendered, so the page loads one Google Slides embed, not all.
 */
export function TalkDecks({ decks }: { decks: TalkDeck[] }) {
  const [active, setActive] = useState('0');

  if (decks.length === 1) {
    const [deck] = decks;
    return (
      <div className="talk-deck">
        {deck.label && <h3 className="talk-subheading">{deck.label}</h3>}
        <Deck deck={deck} />
      </div>
    );
  }

  const tabs = decks.map((deck, i) => ({ id: String(i), label: deck.label ?? `Deck ${i + 1}` }));
  const deck = decks[Number(active)] ?? decks[0];
  return (
    <div className="talk-deck">
      <TabNavigation
        tabs={tabs}
        activeTab={active}
        onSelect={setActive}
        idPrefix="slides"
        label="Slides by event"
        sharedPanelId="slides-tabpanel"
      />
      <div id="slides-tabpanel" role="tabpanel" aria-labelledby={`slides-tab-${active}`}>
        {/* Keyed so switching tabs swaps the iframe rather than reusing it. */}
        <Deck key={deck.src} deck={deck} />
      </div>
    </div>
  );
}
