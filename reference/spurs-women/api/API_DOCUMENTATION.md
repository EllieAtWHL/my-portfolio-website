# API Documentation

This document describes all public API endpoints available on ellieatwhl.co.uk.

## Base URL
```
https://www.ellieatwhl.co.uk/spurs-women/api
```

The API moved here from `https://www.ellieatwhl.co.uk/api` in December 2026, and the news and videos endpoints lost their `spurs-women-` prefix (`/api/spurs-women-news` is now `/spurs-women/api/news`). The old URLs permanently redirect (308) to the new ones, so existing callers keep working.

## Overview
All endpoints below are publicly accessible with no authentication and return JSON data. The APIs are primarily focused on Tottenham Hotspur Women's content: news, videos, podcasts, seasons, and match information.

The site also exposes `/spurs-women/api/cache/revalidate` and `/spurs-women/api/cache/revalidate-all`, which are **not public** — they require a `Bearer` token matching the server's `CACHE_API_KEY` and are used internally to invalidate cached data. They are not documented here.

The same Spurs Women data is also available to AI assistants such as Claude through a public, read-only **MCP server** at `/spurs-women/mcp` (note: not under `/spurs-women/api`). It speaks the Model Context Protocol rather than plain REST/JSON, so it's documented separately: see `reference/spurs-women/mcp/README.md` in the repository.

---

## Public Endpoints

### 1. Spurs Women News
**GET** `/news`

Fetches the latest Tottenham Hotspur Women news by aggregating and filtering multiple RSS feeds. Cached server-side; see Details below.

#### Response
```json
{
  "news": [
    {
      "title": "Article title",
      "link": "https://example.com/article",
      "pubDate": "Wed, 15 Feb 2026 10:30:00 GMT",
      "content": "Full article content...",
      "contentSnippet": "Brief article summary...",
      "guid": "unique-article-id",
      "isoDate": "2026-02-15T10:30:00.000Z",
      "source": "BBC Sport",
      "categories": ["Women's Team"]
    }
  ]
}
```

#### Details
- **Caching**: 30 minutes (`CACHE_TTL.NEWS_FEEDS`, so the club's team news and line-ups land before kick-off), server-side, tag-based revalidation (`getSpursWomenNews` in `src/lib/data/news.ts`, tag `news`) — a cache miss fetches and filters all source feeds live
- **Rate limiting**: 30 requests/minute per IP (`src/lib/rate-limit.ts`); returns `429` with a `Retry-After` header when exceeded
- **Sources**: Spurs Women Blog, Veinte Futbol, Spurs Across the Pond, BBC Sport, WSL Full-Time, She Kicks, The Guardian, Cartilage Free Captain, Girls on the Ball, Tottenham Hotspur (the club's own feed)
- **Filtering**: Content is filtered to Spurs Women related articles based on source, category, and keyword matching. The club feed covers every team, so its articles are kept when the link has the `spurs-women` slug, or when they have no men's or academy wording and name a current squad member in full (or by surname alongside women's wording)
- **Links**: relative article links are made absolute against their feed's URL
- **`categories`**: Only present for feeds that publish RSS categories; otherwise an empty array
- **Limit**: Returns up to 20 most recent articles, newest first

---

### 2. Spurs Women Videos
**GET** `/videos`

Fetches the latest Tottenham Hotspur Women videos from the official YouTube channel.

#### Response
```json
{
  "videos": [
    {
      "title": "Video title",
      "link": "https://www.youtube.com/watch?v=VIDEO_ID",
      "pubDate": "Wed, 15 Feb 2026 10:30:00 GMT",
      "videoId": "VIDEO_ID",
      "thumbnail": "https://img.youtube.com/vi/VIDEO_ID/mqdefault.jpg",
      "description": "Video description..."
    }
  ],
  "count": 6,
  "lastUpdated": "2026-02-15T10:30:00.000Z"
}
```

#### Details
- **Caching**: 1 hour, server-side, tag-based revalidation (`getSpursWomenVideos` in `src/lib/data/news.ts`, tag `videos`) — a cache miss fetches from the channel's RSS feed live
- **Rate limiting**: 30 requests/minute per IP (`src/lib/rate-limit.ts`); returns `429` with a `Retry-After` header when exceeded
- **Source**: Official Tottenham Hotspur Women YouTube channel
- **Limit**: Returns up to 6 most recent videos

---

### 3. Podcasts
**GET** `/podcasts`

Fetches the latest episode from each Spurs Women related podcast.

#### Response
```json
{
  "episodes": [
    {
      "title": "Episode title",
      "episodeNumber": "N17 Women",
      "description": "Episode description...",
      "duration": "45:30",
      "publishDate": "15 Feb 2026",
      "url": "https://shows.acast.com/n17women/episodes/episode-slug",
      "podcastName": "N17 Women"
    }
  ]
}
```

#### Details
- **Caching**: 24 hours, server-side, tag-based revalidation (`getPodcasts` in `src/lib/data/news.ts`, tag `podcasts`) — a cache miss fetches each feed live
- **Rate limiting**: 30 requests/minute per IP (`src/lib/rate-limit.ts`); returns `429` with a `Retry-After` header when exceeded
- **Podcasts**: N17 Women, Hometown Glory, Inside N17: Spurs Women (configured in `PODCAST_FEEDS` in `src/lib/podcast-feeds.ts`)
- **Episodes**: Latest episode from each podcast (not a combined, paginated feed)
- **`episodeNumber`**: Despite the name, this currently just holds the podcast's name (e.g. `"N17 Women"`), the same value as `podcastName` — not a numbered episode identifier

---

### 4. Upcoming Matches
**GET** `/cache/matches/upcoming`

Fetches upcoming Tottenham Hotspur Women matches. Despite the `/cache/` path segment (shared with the internal cache-management routes), this endpoint itself is public and unauthenticated. Cancelled fixtures (`cancelled: true`, called off and never played) are left out.

#### Parameters
- `limit` (optional): Number of matches to return (default: `3`)

#### Response
```json
{
  "matches": [
    {
      "id": "bf4eb036-2ead-447c-9305-0f8b7aad4e81",
      "date": "2026-08-20T19:00:00.000Z",
      "kickoff_time": "19:00",
      "home_team": {
        "id": 3,
        "name": "Tottenham Hotspur",
        "short_name": "Spurs",
        "primary_color": "#132257",
        "secondary_color": "#ffffff",
        "is_tottenham": true
      },
      "away_team": {
        "id": 7,
        "name": "Arsenal",
        "short_name": "Arsenal",
        "primary_color": "#EF0107",
        "secondary_color": "#ffffff",
        "is_tottenham": false
      },
      "spurs_score": null,
      "opponent_score": null,
      "spurs_score_aet": null,
      "opponent_score_aet": null,
      "spurs_score_pens": null,
      "opponent_score_pens": null,
      "attended": false,
      "cancelled": false,
      "is_home_match": true,
      "is_neutral_venue": false,
      "stadium_id": "5b1e0c2a-7d3f-4e8a-9c61-2f4d8a7b3e10",
      "stadium_display_name": "Brisbane Road",
      "stadium_slug": "brisbane-road",
      "attendance": null,
      "notes": null,
      "competitions": { "name": "Women's Super League", "icon_svg": null },
      "season_id": "9998b69a-0f8f-4814-ae49-70778faddbe7",
      "home_possession": null,
      "away_possession": null,
      "home_total_shots": null,
      "away_total_shots": null,
      "home_shots_on_target": null,
      "away_shots_on_target": null,
      "home_corners": null,
      "away_corners": null
    }
  ]
}
```

#### Details
- **Cache**: 30 minutes (server-side, tag-based revalidation)
- **Default limit**: 3 matches
- **Sorting**: Chronological (soonest first)
- **Scores/stats fields**: `null` until the match is played or data is entered; `_aet`/`_pens` fields are only populated for matches decided after extra time or penalties

---

### 5. Previous Matches
**GET** `/cache/matches/previous`

Fetches previous Tottenham Hotspur Women matches. Same response shape as [Upcoming Matches](#4-upcoming-matches), typically with `spurs_score`/`opponent_score` and match statistics populated.

#### Parameters
- `limit` (optional): Number of matches to return (default: `3`)

#### Details
- **Cache**: 30 minutes (server-side, tag-based revalidation)
- **Default limit**: 3 matches
- **Sorting**: Reverse chronological (most recent first)

---

### 6. Seasons
**GET** `/seasons`

Fetches all seasons with match counts.

#### Response
```json
{
  "seasons": [
    {
      "id": "ea61bb94-165f-43ae-98fa-b7c84d4a6a58",
      "name": "2018-19",
      "match_count": 20
    },
    {
      "id": "1142cb89-0bf6-436a-9916-c4f8cae3eb78",
      "name": "2019-20",
      "match_count": 22
    }
  ],
  "count": 5
}
```

#### Details
- **Cache**: 24 hours (server-side, tag-based revalidation)
- **Data**: All seasons with a count of matches recorded for each
- **Sorting**: Oldest season first, ascending by `start_date` (`getSeasonsWithMatchCounts` in `src/lib/data/seasons.ts` orders ascending — this is not reversed anywhere before the response is returned)
- **Note**: There is no "is this the active season" flag in the response — infer the current season as the last one in the list (latest start date). Ids are UUIDs, so they carry no ordering

---

## Error Handling

All endpoints return a consistent shape on failure:

```json
{
  "error": "Error description"
}
```

Endpoints that return a collection (`matches`, `seasons`, `videos`) also include an empty array for that field on error, so consumers don't need to special-case a missing key.

### Common Status Codes
- **200**: Success
- **500**: Server error (external feed/API unavailable, database error)

## Rate Limiting

The RSS/YouTube/podcast aggregation endpoints (news, videos, podcasts) are rate-limited to 30 requests/minute per IP (`src/lib/rate-limit.ts`, in-memory/best-effort, no Redis/KV infra) — exceeding the limit returns `429` with a `Retry-After` header. The database-backed endpoints (matches, seasons) are not rate-limited.

## Caching

All endpoints are cached server-side, going through the data access layer wrappers in `src/lib/data/` rather than fetching upstream sources directly on every request:

| Endpoint | Cached? | Duration |
|---|---|---|
| News | Yes | 30 minutes |
| Videos | Yes | 1 hour |
| Podcasts | Yes | 24 hours |
| Upcoming/Previous Matches | Yes | 30 minutes |
| Seasons | Yes | 24 hours |

## Usage Examples

### Fetch latest news
```bash
curl https://www.ellieatwhl.co.uk/spurs-women/api/news
```

### Fetch latest videos
```bash
curl https://www.ellieatwhl.co.uk/spurs-women/api/videos
```

### Fetch all endpoints
```bash
curl https://www.ellieatwhl.co.uk/spurs-women/api/news
curl https://www.ellieatwhl.co.uk/spurs-women/api/videos
curl https://www.ellieatwhl.co.uk/spurs-women/api/podcasts
curl https://www.ellieatwhl.co.uk/spurs-women/api/cache/matches/upcoming
curl https://www.ellieatwhl.co.uk/spurs-women/api/cache/matches/previous
curl https://www.ellieatwhl.co.uk/spurs-women/api/seasons
```

### Fetch matches with a custom limit
```bash
curl "https://www.ellieatwhl.co.uk/spurs-women/api/cache/matches/upcoming?limit=5"
curl "https://www.ellieatwhl.co.uk/spurs-women/api/cache/matches/previous?limit=10"
```

## Data Sources

- **News**: Multiple RSS feeds (BBC Sport, The Guardian, Spurs Women Blog, and others — see [Spurs Women News](#1-spurs-women-news))
- **Videos**: Official Tottenham Hotspur Women YouTube channel
- **Podcasts**: N17 Women, Hometown Glory (via Acast), Inside N17: Spurs Women (via Spotify for Creators)
- **Matches/Seasons**: Internal Supabase database

## Support

For issues or questions about the APIs, please refer to the project documentation or contact the development team.
