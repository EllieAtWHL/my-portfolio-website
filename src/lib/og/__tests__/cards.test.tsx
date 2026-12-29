import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react';
import { CARD_PALETTE, MatchCard, PlayerCard, TeamCard, TitleCard } from '../cards';
import type { MatchCardData, PlayerCardData, TeamCardData } from '../card-data';
import { INDEX_TITLE_CARDS, titleCardAlt } from '../title-cards';

const played: MatchCardData = {
  status: 'played',
  competition: "Women's Super League",
  date: 'Sun 20 Dec 2026',
  home: { name: 'Manchester United', score: 0, isTottenham: false },
  away: { name: 'Tottenham Hotspur', score: 1, isTottenham: true },
  kickOff: '14:30',
  extraTime: false,
  penalties: null,
  resultLabel: 'FULL TIME',
  ground: 'The Progress With Unity Stadium',
};

function expectFooter() {
  expect(screen.getByText(/EllieAtWHL · Spurs Women/)).toBeInTheDocument();
  expect(screen.getByText('(Unofficial fan site)')).toBeInTheDocument();
  expect(screen.getByText('ellieatwhl.co.uk/spurs-women')).toBeInTheDocument();
}

describe('MatchCard', () => {
  it('shows a played match: competition, date, teams with scores, FULL TIME and the ground', () => {
    render(<MatchCard card={played} />);
    for (const text of [
      "Women's Super League",
      'Sun 20 Dec 2026',
      'Manchester United',
      'Tottenham Hotspur',
      '0',
      '1',
      'FULL TIME',
      'The Progress With Unity Stadium',
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.queryByText('KICK-OFF')).not.toBeInTheDocument();
    expectFooter();
  });

  it('highlights the Tottenham score', () => {
    render(<MatchCard card={played} />);
    expect(screen.getByText('1')).toHaveStyle({ color: CARD_PALETTE.highlight });
    expect(screen.getByText('0')).toHaveStyle({ color: CARD_PALETTE.text });
  });

  it('shows the kick-off time in the score’s place, and a FIXTURE tag, for an unplayed match', () => {
    render(
      <MatchCard
        card={{
          ...played,
          status: 'fixture',
          home: { ...played.home, score: null },
          away: { ...played.away, score: null },
          resultLabel: null,
        }}
      />
    );
    expect(screen.getByText('KICK-OFF')).toBeInTheDocument();
    expect(screen.getByText('14:30')).toBeInTheDocument();
    expect(screen.getByText('FIXTURE')).toHaveStyle({ border: `2px solid ${CARD_PALETTE.highlight}` });
    expect(screen.queryByText('FULL TIME')).not.toBeInTheDocument();
  });

  it('shows TBC when a fixture has no kick-off time', () => {
    render(<MatchCard card={{ ...played, status: 'fixture', kickOff: null, resultLabel: null }} />);
    expect(screen.getByText('TBC')).toBeInTheDocument();
  });

  it('shows a cancelled match with no score or kick-off time', () => {
    render(<MatchCard card={{ ...played, status: 'cancelled', resultLabel: null }} />);
    expect(screen.getByText('CANCELLED')).toBeInTheDocument();
    expect(screen.queryByText('KICK-OFF')).not.toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('leaves out a missing competition and ground', () => {
    render(<MatchCard card={{ ...played, competition: null, ground: null }} />);
    expect(screen.queryByText("Women's Super League")).not.toBeInTheDocument();
    expect(screen.getByText('Sun 20 Dec 2026')).toBeInTheDocument();
    expect(screen.queryByText('·')).not.toBeInTheDocument();
  });
});

const koga: PlayerCardData = {
  name: 'Tōko Koga',
  squadNumber: 32,
  legacyNumber: 177,
  position: 'Defender',
  flag: '🇯🇵',
  country: 'Japan',
  clubLine: 'Tottenham Hotspur Women',
};

describe('PlayerCard', () => {
  it('shows her squad number, legacy shield, name, flag, position, country and club', () => {
    const { container } = render(<PlayerCard card={koga} flagSrc="data:image/svg+xml;base64,AA==" />);
    expect(screen.getByText('32')).toBeInTheDocument();
    expect(screen.getByText('177')).toBeInTheDocument();
    expect(screen.getByText('LEGACY NO.')).toBeInTheDocument();
    expect(screen.getByText('Tōko Koga')).toBeInTheDocument();
    expect(screen.getByText('Defender · Japan')).toBeInTheDocument();
    expect(screen.getByText('Tottenham Hotspur Women')).toBeInTheDocument();
    expect(container.querySelector('img')).toHaveAttribute('src', 'data:image/svg+xml;base64,AA==');
    expectFooter();
  });

  it('puts a large legacy shield in the squad number’s place for a former player', () => {
    render(
      <PlayerCard
        card={{
          ...koga,
          name: 'Ria Percival',
          squadNumber: null,
          legacyNumber: 111,
          clubLine: 'Former Tottenham Hotspur Women player',
        }}
      />
    );
    expect(screen.getByText('111')).toBeInTheDocument();
    expect(screen.getByText('Former Tottenham Hotspur Women player')).toBeInTheDocument();
  });

  it('leaves out the flag when it couldn’t be loaded, and what she doesn’t have', () => {
    const { container } = render(
      <PlayerCard
        card={{ ...koga, squadNumber: null, legacyNumber: null, position: null, country: null }}
        flagSrc={null}
      />
    );
    expect(container.querySelector('img')).toBeNull();
    expect(screen.queryByText('LEGACY NO.')).not.toBeInTheDocument();
    expect(screen.queryByText(/^Defender|Japan/)).toBeNull();
    expect(screen.getByText('Tottenham Hotspur Women')).toBeInTheDocument();
  });
});

describe('TitleCard', () => {
  it.each(Object.entries(INDEX_TITLE_CARDS))('renders the %s index card', (_key, card) => {
    render(<TitleCard card={card} />);
    expect(screen.getByText(card.title)).toBeInTheDocument();
    expect(screen.getByText(card.subtitle)).toBeInTheDocument();
    expectFooter();
  });

  it('works without a subtitle', () => {
    render(<TitleCard card={{ eyebrow: 'Season', title: '2026/2027' }} />);
    expect(screen.getByText('2026/2027')).toBeInTheDocument();
  });

  it('builds alt text from the title and subtitle', () => {
    expect(titleCardAlt({ eyebrow: 'x', title: 'Players', subtitle: 'The squad' })).toBe('Players: The squad');
    expect(titleCardAlt({ eyebrow: 'x', title: 'Players' })).toBe('Players');
  });
});

// The cards can't read CSS variables, so CARD_PALETTE copies them.
describe('CARD_PALETTE', () => {
  const variablesCss = fs.readFileSync(path.join(process.cwd(), 'src/styles/variables.css'), 'utf8');
  const source = fs.readFileSync(path.join(__dirname, '..', 'cards.tsx'), 'utf8');

  it.each(Object.entries(CARD_PALETTE))('%s matches the variable it is named after', (key, value) => {
    const variable = source.match(new RegExp(`${key}: '#[0-9a-f]+', // (--[\\w-]+)`))?.[1];
    expect(variable).toBeDefined();
    const cssValue = variablesCss.match(new RegExp(`${variable}:\\s*(#[0-9a-fA-F]+);`))?.[1];
    expect(cssValue?.toLowerCase()).toBe(value);
  });
});

const brighton: TeamCardData = {
  name: 'Brighton & Hove Albion',
  primaryColor: '#2563eb',
  secondaryColor: '#f3f4f6',
  kitPattern: 'stripes',
  isTottenham: false,
  record: { played: 16, wins: 10, draws: 3, losses: 3 },
};

function expectRecord(played: string, won: string, drawn: string, lost: string) {
  const values = ['PLAYED', 'WON', 'DRAWN', 'LOST'].map(
    (label) => screen.getByText(label).parentElement?.firstElementChild?.textContent
  );
  expect(values).toEqual([played, won, drawn, lost]);
}

describe('TeamCard', () => {
  it("shows the kit shirt, the name and Tottenham's record against them", () => {
    const { container } = render(<TeamCard card={brighton} />);
    expect(screen.getByText('Brighton & Hove Albion')).toBeInTheDocument();
    expect(screen.getByText('Tottenham Hotspur Women against them')).toBeInTheDocument();
    expectRecord('16', '10', '3', '3');
    expect(container.querySelector('rect')).toHaveAttribute('fill', '#2563eb');
    expect(container.querySelector('g[fill="#f3f4f6"]')).not.toBeNull();
    expectFooter();
  });

  it("calls Tottenham's own record the record in every match on file", () => {
    render(<TeamCard card={{ ...brighton, name: 'Tottenham Hotspur', isTottenham: true, kitPattern: null }} />);
    expect(screen.getByText('Record in every match on file')).toBeInTheDocument();
  });

  it('draws a plain shirt outlined in the second colour, and a plain line with no record', () => {
    const { container } = render(<TeamCard card={{ ...brighton, kitPattern: null, record: null }} />);
    expect(screen.getByText('Matches and players')).toBeInTheDocument();
    expect(screen.queryByText('PLAYED')).not.toBeInTheDocument();
    expect(container.querySelector('path[fill="none"]')).toHaveAttribute('stroke', '#f3f4f6');
  });
});

describe('TitleCard with a record', () => {
  it("shows a season's record under the subtitle", () => {
    render(
      <TitleCard
        card={{
          eyebrow: 'Season',
          title: '2026/2027',
          subtitle: 'Tottenham Hotspur Women results and statistics',
          record: { played: 23, wins: 15, draws: 4, losses: 4 },
        }}
      />
    );
    expect(screen.getByText('Record')).toBeInTheDocument();
    expectRecord('23', '15', '4', '4');
  });
});
