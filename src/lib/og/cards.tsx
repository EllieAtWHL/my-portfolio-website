import type { ReactElement, ReactNode } from 'react';
import { LEGACY_SHIELD_PATH, LEGACY_SHIELD_VIEWBOX } from '@/lib/legacy-shield';
import { SITE_URL } from '@/lib/site';
import { KIT_PATTERN_SHAPES, SHIRT_PATH, SHIRT_VIEWBOX_SIZE } from '@/components/spurs-women/TeamShirt';
import type { MatchRecord } from '@/lib/utils/match-result';
import type { MatchCardData, MatchCardSide, PlayerCardData, TeamCardData } from './card-data';

// The Spurs Women share cards (WEB-318): 1200x630, text only, no crests or
// logos (it's an unofficial fan site). Rendered by next/og's ImageResponse,
// which takes inline styles and flexbox only, and every element with more
// than one child needs display: flex.

export const CARD_SIZE = { width: 1200, height: 630 } as const;

/**
 * Satori can't read CSS variables, so these copy the dark Spurs Women theme in
 * src/styles/variables.css. card-palette.test.ts fails if one drifts from the
 * variable it's named after.
 */
export const CARD_PALETTE = {
  bg: '#081521', // --spurs-bg
  panel: '#112a40', // --spurs-panel
  line: '#1f4060', // --spurs-line
  controlEdge: '#6b89a5', // --spurs-control-edge
  text: '#f5f7fa', // --spurs-text
  textSoft: '#b8c4d0', // --spurs-text-soft
  highlight: '#f0d68c', // --spurs-highlight
  onHighlight: '#081521', // --spurs-on-highlight
  accent: '#78bee8', // --spurs-dark-accent
  accentBright: '#aad0e8', // --spurs-dark-accent-bright
  alert: '#ff9a8a', // --spurs-alert
} as const;

export const CARD_FONT_FAMILY = 'Nokora';

// The team names' column; the score or kick-off time sits just after it,
// clear of the pitch markings.
const NAMES_WIDTH = 700;

const FOOTER_URL = `${new URL(SITE_URL).host}/spurs-women`;

/** Half a centre circle and halfway line, faint, off the right-hand edge. */
function PitchMarkings({ right }: { right: number }) {
  return (
    <svg
      width="520"
      height="630"
      viewBox="0 0 520 630"
      fill="none"
      stroke={CARD_PALETTE.line}
      strokeWidth="3"
      style={{ position: 'absolute', right, top: 0 }}
    >
      <circle cx="260" cy="315" r="150" />
      <circle cx="260" cy="315" r="6" fill={CARD_PALETTE.line} />
      <line x1="260" y1="0" x2="260" y2="630" />
    </svg>
  );
}

function CardFrame({ children, markingsRight = -300 }: { children: ReactNode; markingsRight?: number }) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        padding: '64px 72px 0 72px',
        background: CARD_PALETTE.bg,
        color: CARD_PALETTE.text,
        fontFamily: CARD_FONT_FAMILY,
      }}
    >
      <PitchMarkings right={markingsRight} />
      {children}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 84,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 72px',
          background: CARD_PALETTE.panel,
          borderTop: `4px solid ${CARD_PALETTE.accent}`,
        }}
      >
        <div style={{ display: 'flex', fontSize: 26, fontWeight: 700 }}>
          EllieAtWHL · Spurs Women
          <span style={{ marginLeft: 8, fontWeight: 400, color: CARD_PALETTE.textSoft }}>(Unofficial fan site)</span>
        </div>
        <div style={{ display: 'flex', fontSize: 24, color: CARD_PALETTE.accent }}>{FOOTER_URL}</div>
      </div>
    </div>
  );
}

/** The small grey line along the top: "Women's Super League · Sun 20 Dec 2026". */
function Eyebrow({ parts }: { parts: Array<string | null> }) {
  const shown = parts.filter((part): part is string => !!part);
  return (
    <div style={{ display: 'flex', alignItems: 'center', fontSize: 26, color: CARD_PALETTE.textSoft }}>
      {shown.map((part, index) => (
        <div key={index} style={{ display: 'flex' }}>
          {index > 0 && <span style={{ margin: '0 16px', color: CARD_PALETTE.controlEdge }}>·</span>}
          {part}
        </div>
      ))}
    </div>
  );
}

function Tag({ children, outlined, color }: { children: string; outlined: boolean; color: string }) {
  return (
    <div
      style={{
        display: 'flex',
        fontSize: 22,
        fontWeight: 700,
        letterSpacing: 1,
        borderRadius: 6,
        ...(outlined
          ? { border: `2px solid ${color}`, color, padding: '4px 14px' }
          : { background: color, color: CARD_PALETTE.onHighlight, padding: '6px 16px' }),
      }}
    >
      {children}
    </div>
  );
}

/** One team name, sized down a little when it's long so the score keeps its place. */
function TeamName({ side }: { side: MatchCardSide }) {
  return (
    <div style={{ display: 'flex', fontSize: side.name.length > 18 ? 54 : 64, fontWeight: 700, lineHeight: 1.1 }}>
      {side.name}
    </div>
  );
}

function ScoreRow({ side }: { side: MatchCardSide }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
      <div style={{ display: 'flex', width: NAMES_WIDTH }}>
        <TeamName side={side} />
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          width: 120,
          fontSize: 96,
          fontWeight: 900,
          lineHeight: 1,
          color: side.isTottenham ? CARD_PALETTE.highlight : CARD_PALETTE.text,
        }}
      >
        {String(side.score)}
      </div>
    </div>
  );
}

export function MatchCard({ card }: { card: MatchCardData }): ReactElement {
  const tag =
    card.status === 'played' ? (
      <Tag outlined={false} color={CARD_PALETTE.highlight}>
        {card.resultLabel ?? 'FULL TIME'}
      </Tag>
    ) : card.status === 'cancelled' ? (
      <Tag outlined color={CARD_PALETTE.alert}>
        CANCELLED
      </Tag>
    ) : (
      <Tag outlined color={CARD_PALETTE.highlight}>
        FIXTURE
      </Tag>
    );

  return (
    <CardFrame>
      <Eyebrow parts={[card.competition, card.date]} />
      {card.status === 'played' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 56 }}>
          <ScoreRow side={card.home} />
          <ScoreRow side={card.away} />
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 32, marginTop: 56 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: NAMES_WIDTH }}>
            <TeamName side={card.home} />
            <TeamName side={card.away} />
          </div>
          {card.status === 'fixture' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div
                style={{
                  display: 'flex',
                  fontSize: 22,
                  fontWeight: 700,
                  letterSpacing: 2,
                  color: CARD_PALETTE.textSoft,
                }}
              >
                KICK-OFF
              </div>
              <div
                style={{
                  display: 'flex',
                  fontSize: card.kickOff ? 96 : 72,
                  fontWeight: 900,
                  lineHeight: 1,
                  color: CARD_PALETTE.highlight,
                }}
              >
                {card.kickOff ?? 'TBC'}
              </div>
            </div>
          )}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 32 }}>
        {tag}
        {card.ground && (
          <div style={{ display: 'flex', fontSize: 26, color: CARD_PALETTE.textSoft }}>{card.ground}</div>
        )}
      </div>
    </CardFrame>
  );
}

/** The site's legacy-number shield (not the club crest) with the number on it. */
function LegacyShield({ number, width, fontSize }: { number: number; width: number; fontSize: number }) {
  const height = Math.round((width * 28) / 24);
  return (
    <div
      style={{ display: 'flex', position: 'relative', width, height, alignItems: 'center', justifyContent: 'center' }}
    >
      <svg
        width={width}
        height={height}
        viewBox={LEGACY_SHIELD_VIEWBOX}
        style={{ position: 'absolute', left: 0, top: 0 }}
      >
        <path d={LEGACY_SHIELD_PATH} fill={CARD_PALETTE.panel} stroke={CARD_PALETTE.accentBright} strokeWidth="0.8" />
      </svg>
      <div style={{ display: 'flex', fontSize, fontWeight: 700, lineHeight: 1, color: CARD_PALETTE.text }}>
        {String(number)}
      </div>
    </div>
  );
}

function LegacyLabel() {
  return (
    <div style={{ display: 'flex', fontSize: 20, fontWeight: 700, letterSpacing: 2, color: CARD_PALETTE.textSoft }}>
      LEGACY NO.
    </div>
  );
}

/**
 * Squad number large on the left, with her legacy number in the site's shield
 * under it. A player with no current squad number (a former player, say) gets
 * a large shield in its place. Name and flag, then position and country, then
 * whether she's a current or former player.
 */
export function PlayerCard({ card, flagSrc }: { card: PlayerCardData; flagSrc?: string | null }): ReactElement {
  const details = [card.position, card.country].filter(Boolean).join(' · ');
  const hasNumberColumn = card.squadNumber != null || card.legacyNumber != null;
  return (
    <CardFrame markingsRight={-150}>
      <Eyebrow parts={['Player profile']} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 48, marginTop: 48 }}>
        {card.squadNumber != null ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, minWidth: 200 }}>
            <div
              style={{ display: 'flex', fontSize: 160, fontWeight: 900, lineHeight: 1, color: CARD_PALETTE.highlight }}
            >
              {String(card.squadNumber)}
            </div>
            {card.legacyNumber != null && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <LegacyShield number={card.legacyNumber} width={44} fontSize={17} />
                <LegacyLabel />
              </div>
            )}
          </div>
        ) : (
          card.legacyNumber != null && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, minWidth: 200 }}>
              <LegacyShield number={card.legacyNumber} width={150} fontSize={56} />
              <LegacyLabel />
            </div>
          )
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: hasNumberColumn ? 808 : 1056 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
            <div
              style={{ display: 'flex', fontSize: card.name.length > 14 ? 64 : 80, fontWeight: 700, lineHeight: 1.05 }}
            >
              {card.name}
            </div>
            {flagSrc && (
              // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- ImageResponse needs a plain <img>, and the card is one image with its own alt text
              <img src={flagSrc} width={64} height={48} style={{ borderRadius: 4 }} />
            )}
          </div>
          {details && <div style={{ display: 'flex', fontSize: 32, color: CARD_PALETTE.textSoft }}>{details}</div>}
          <div style={{ display: 'flex', fontSize: 32, color: CARD_PALETTE.textSoft }}>{card.clubLine}</div>
        </div>
      </div>
    </CardFrame>
  );
}

/** Played / won / drawn / lost, under a small heading. */
function RecordStats({ heading, record }: { heading: string; record: MatchRecord }) {
  const stats = [
    ['PLAYED', record.played],
    ['WON', record.wins],
    ['DRAWN', record.draws],
    ['LOST', record.losses],
  ] as const;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', fontSize: 24, color: CARD_PALETTE.textSoft }}>{heading}</div>
      <div style={{ display: 'flex', gap: 40 }}>
        {stats.map(([label, value]) => (
          <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', fontSize: 56, fontWeight: 900, lineHeight: 1 }}>{String(value)}</div>
            <div
              style={{ display: 'flex', fontSize: 18, fontWeight: 700, letterSpacing: 2, color: CARD_PALETTE.textSoft }}
            >
              {label}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The site's crest-free kit shirt (TeamShirt, WEB-377) in the team's colours.
 * Its own copy because TeamShirt uses useId and a CSS variable, which the
 * image renderer can't; the outline and pattern shapes are the same.
 */
function KitShirt({ card, size }: { card: TeamCardData; size: number }) {
  const pattern =
    card.kitPattern && card.kitPattern in KIT_PATTERN_SHAPES
      ? KIT_PATTERN_SHAPES[card.kitPattern as keyof typeof KIT_PATTERN_SHAPES]
      : null;
  const strokeWidth = Math.max((1.5 * SHIRT_VIEWBOX_SIZE) / size, 1);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${SHIRT_VIEWBOX_SIZE} ${SHIRT_VIEWBOX_SIZE}`}>
      <defs>
        <clipPath id="kit-shirt">
          <path d={SHIRT_PATH} />
        </clipPath>
      </defs>
      <g clipPath="url(#kit-shirt)">
        <rect width={SHIRT_VIEWBOX_SIZE} height={SHIRT_VIEWBOX_SIZE} fill={card.primaryColor} />
        {pattern && <g fill={card.secondaryColor}>{pattern}</g>}
      </g>
      <path
        d={SHIRT_PATH}
        fill="none"
        stroke={pattern ? CARD_PALETTE.text : card.secondaryColor}
        strokeOpacity={pattern ? 0.45 : 1}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A team: its kit shirt where the player card has the number, its name, and Tottenham's record against it. */
export function TeamCard({ card }: { card: TeamCardData }): ReactElement {
  return (
    <CardFrame markingsRight={-150}>
      <Eyebrow parts={['Team']} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 48, marginTop: 48 }}>
        <div style={{ display: 'flex', justifyContent: 'center', minWidth: 220 }}>
          <KitShirt card={card} size={220} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 780 }}>
          <div
            style={{ display: 'flex', fontSize: card.name.length > 16 ? 64 : 80, fontWeight: 900, lineHeight: 1.05 }}
          >
            {card.name}
          </div>
          {card.record ? (
            <RecordStats
              heading={card.isTottenham ? 'Record in every match on file' : 'Tottenham Hotspur Women against them'}
              record={card.record}
            />
          ) : (
            <div style={{ display: 'flex', fontSize: 32, color: CARD_PALETTE.textSoft }}>Matches and players</div>
          )}
        </div>
      </div>
    </CardFrame>
  );
}

export interface TitleCardData {
  /** The small line above the title, e.g. "Season" or "Tottenham Hotspur Women". */
  eyebrow: string;
  title: string;
  subtitle?: string | null;
  /** A record to show under the subtitle, e.g. a season's. */
  record?: MatchRecord | null;
}

/** Every other page: its name, large, with an optional line under it. */
export function TitleCard({ card }: { card: TitleCardData }): ReactElement {
  return (
    <CardFrame>
      <Eyebrow parts={[card.eyebrow]} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 64, maxWidth: 980 }}>
        <div style={{ display: 'flex', fontSize: card.title.length > 24 ? 72 : 96, fontWeight: 900, lineHeight: 1.05 }}>
          {card.title}
        </div>
        {card.subtitle && (
          <div style={{ display: 'flex', fontSize: 34, lineHeight: 1.3, color: CARD_PALETTE.textSoft }}>
            {card.subtitle}
          </div>
        )}
        {card.record && (
          <div style={{ display: 'flex', marginTop: 12 }}>
            <RecordStats heading="Record" record={card.record} />
          </div>
        )}
      </div>
    </CardFrame>
  );
}
