# Match Statistics System

## Overview
The match statistics system displays key match data in a clean, responsive grid layout with team-colored visual bars. It shows possession, shots, and corners when data is available.

## Components

### MatchStats Component
**Location:** `src/components/spurs-women/MatchStats.tsx`

Displays match statistics in a responsive grid layout with team-colored visual bars.

#### Features
- Mobile-first responsive design (1 column on mobile, 2-3 columns on larger screens)
- Team-colored visual bars using primary/secondary team colors
- Conditional rendering (only shows stats that have data)
- Proportional bar representations for visual comparison

#### Props
```typescript
interface MatchStatsProps {
  possession?: {
    home: number;  // Home team possession percentage (0-100)
    away: number;  // Away team possession percentage (0-100)
  };
  shots?: {
    home: {
      total: number;     // Total shots taken by home team
      onTarget: number;   // Shots on target by home team
    };
    away: {
      total: number;     // Total shots taken by away team
      onTarget: number;   // Shots on target by away team
    };
  };
  corners?: {
    home: number;  // Home team corner kicks
    away: number;  // Away team corner kicks
  };
  homeTeam?: string;
  awayTeam?: string;
  homeTeamColor?: string;  // Tailwind color class for home team bars
  awayTeamColor?: string;  // Tailwind color class for away team bars
}
```

#### Usage
```tsx
<MatchStats 
  possession={{ home: 65, away: 35 }}
  shots={{
    home: { total: 12, onTarget: 6 },
    away: { total: 8, onTarget: 3 }
  }}
  corners={{ home: 7, away: 3 }}
  homeTeamColor="white"
  awayTeamColor="cyan-200"
/>
```

### TeamPill Component
**Location:** `src/components/spurs-women/TeamPill.tsx`

Reusable component for displaying team names in colored pills with proper team branding.

#### Features
- Uses team primary color for background
- Uses team secondary color for text
- Handles CSS override issues with WebkitTextFillColor
- Customizable className for different sizes

#### Props
```typescript
interface TeamPillProps {
  teamName: string;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  className?: string;
}
```

#### Usage
```tsx
<TeamPill 
  teamName="Tottenham Hotspur"
  primaryColor="white"
  secondaryColor="navy-600"
/>
```

### TeamShirt Component
**Location:** `src/components/spurs-women/TeamShirt.tsx`

A generic kit shirt drawn in SVG, standing in for a club crest, which the fan site can't use (WEB-377). Filled with the team's primary colour, both colours through `getTeamColor`, so a team with no colours gets the same grey as its pill. It's `aria-hidden`, since the team name is always shown beside it.

- `size` is in px (default 32). The outline is 1.5px at 32px and never under one viewBox unit (3px at 96px), so it reads at both sizes.
- `kitPattern` is the team's `kit_pattern` (WEB-378, WEB-381). The pattern is drawn in the secondary colour over the body, both inside a `clipPath` with a per-instance id (`useId`), so it stays inside the shirt. In the 32x32 viewBox: `stripes` are three vertical bands at x 9, 14.5 and 20, and `hoops` three horizontal ones at y 10, 15.5 and 21, all 2.75 wide. `halves` fills the right half (x 16-32), `sleeves` x 0-9.5 and 22.5-32, and `sash` is the band `M6 4h6l16 24h-6Z`. The body runs from x 9.5 to 22.5, and the three WEB-381 patterns sit on it: `centre_band` is x 12.5-19.5 (a broad panel, e.g. Ajax), `centre_stripe` x 14.5-17.5 (e.g. PSG) and `chest_band` the horizontal band y 11-15.5 (e.g. Motherwell).
- A plain shirt (the default, also used for a missing or unknown pattern) is outlined in the secondary colour. A patterned one already shows that colour, so it gets a faint light outline instead (`var(--spurs-text)` at 45% opacity, set as a style since SVG attributes don't resolve `var()`), which keeps dark kits like navy visible on the dark cards.
- The SVG carries `data-kit-pattern` with the pattern actually drawn, for tests.

Used before each pill on the Teams page (32px) and above the pill in the team page header (96px).

## Utilities

### Team Color Utility
**Location:** `src/lib/utils/team-colors.ts`

Converts Tailwind color class names to CSS hex colors for use in inline styles.

#### Features
- Comprehensive mapping of all Tailwind color variants (50-950)
- Fallback to gray if color not found
- Handles special cases like white teams

#### Function
```typescript
function getTeamColor(colorName?: string): string
```

#### Examples
```typescript
getTeamColor('blue-600')     // Returns '#2563eb'
getTeamColor('cyan-200')     // Returns '#a5f3fc'
getTeamColor('white')        // Returns '#f3f4f6'
getTeamColor('unknown')      // Returns '#6b7280'
```

## Data Integration

### Database Schema
The match statistics are stored in the database with the following columns:

```sql
-- Possession
home_possession   REAL
away_possession   REAL

-- Shots  
home_total_shots      SMALLINT
away_total_shots      SMALLINT
home_shots_on_target  SMALLINT
away_shots_on_target  SMALLINT

-- Corners
home_corners   SMALLINT
away_corners   SMALLINT
```

### Team Color Data
Team colors are stored in the teams table:

```sql
primary_color   VARCHAR(20)   -- Tailwind color class (e.g., 'blue-600')
secondary_color VARCHAR(20)   -- Tailwind color class (e.g., 'white')
kit_pattern     TEXT NOT NULL DEFAULT 'plain'  -- plain, stripes, hoops, halves, sleeves, sash, centre_band, centre_stripe or chest_band (TeamShirt only)
```

## Implementation Details

### Visual Bar Logic
- **Possession bars**: Width proportional to possession percentages
- **Shots bars**: Width proportional to on-target shots (since positioned below on-target numbers)
- **Corner bars**: Width proportional to corner counts

### Responsive Design
- **Mobile (<640px)**: Single column layout
- **Tablet (640px-1024px)**: Two columns
- **Desktop (>1024px)**: Three columns

### Color Handling
- Team primary colors used for bar backgrounds
- Team secondary colors used for pill text
- No automatic contrast adjustment based on lightness - the only special case is `getTeamColor('white')`, which is mapped to a light gray (`#f3f4f6`) rather than pure white for visibility against light backgrounds

## CSS Considerations

### Text Fill Color Override
The TeamPill component includes `WebkitTextFillColor` to override CSS issues with `.spurs-wrapper h1.spurs-text` (in `src/styles/spurs-theme.css`), which applies `-webkit-text-fill-color: transparent` as part of a gradient text-clip effect.

### Bar Styling
All bars use rounded-full styling with `transition-colors` for smooth color transitions (not hover-triggered - the bars have no `:hover` styling of their own).

## Integration Points

### Match Page Integration
The MatchStats component is used in:
- `src/app/spurs-women/matches/[matchId]/page.tsx`

### Team Pill Usage
The TeamPill component is used in:
- `src/components/spurs-women/MatchNavigation.tsx` (page header)
- `src/components/spurs-women/MatchCard.tsx` (match cards)
- `src/app/spurs-women/teams/[teamId]/TeamClient.tsx`
- `src/app/spurs-women/teams/page.tsx`

### Teams Page Colour Stripe
Each card on `/spurs-women/teams` has a 6px stripe down its left edge, primary colour over secondary (white included). The page sets `--team-stripe-top`/`--team-stripe-bottom` on the `Card` (via its `style` prop) from `getTeamColor`, and `.team-card::before` in `spurs-theme.css` draws it, so it lifts with the card on hover and is clipped to its rounded corners. Never put a raw `primary_color` value into CSS: they're Tailwind names like `blue-700`, which the browser drops (the bug WEB-377 fixed).

## Troubleshooting

### Common Issues

#### Text Not Visible in Pills
**Cause:** CSS `.spurs-wrapper h1.spurs-text` applies `-webkit-text-fill-color: transparent`
**Solution:** TeamPill component includes explicit `WebkitTextFillColor` override

#### Wrong Colors Displayed
**Cause:** Tailwind color class not mapped in utility
**Solution:** Add missing color to `getTeamColor` mapping in `src/lib/utils/team-colors.ts`

#### Stats Not Showing
**Cause:** No data in database columns
**Solution:** Verify database has values for possession, shots, and corners columns

## Future Enhancements

### Potential Additions
- Additional statistics (fouls, cards, offsides)
- Historical comparison data
- Interactive chart visualizations
- Export functionality for statistics

### Component Extensibility
The MatchStats component is designed to easily accommodate new statistics by:
- Adding new optional props to the interface
- Creating new StatCard instances
- Following the existing bar pattern for visual representation
