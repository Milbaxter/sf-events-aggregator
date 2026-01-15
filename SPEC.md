# SF Events Aggregator - Technical Specification

## Overview
A web-based events aggregator that displays public events in San Francisco on an interactive map. The system autonomously pulls event data from multiple sources and requires minimal ongoing maintenance.

---

## Scope

### Geographic Coverage
- **San Francisco general area**
- Bounding box for filtering: `37.70° to 37.82° lat, -122.52° to -122.35° lng`
- Virtual/online-only events are **excluded entirely**

### Event Sources (Initial Launch)
1. **Eventbrite** - via official API (search SF location)
2. **lu.ma** - via iCal feeds from curated SF calendars (see Data Pipeline section)

### Time Window
- **Default view:** Next 30 days
- **Data pull window:** Up to 2 months ahead
- **Past events:** Hidden completely (not displayed, can be purged from DB)

---

## Data Architecture

### Event Data Model
Each event record contains:
- `id` - Unique identifier (source + source_id hash)
- `title` - Event name
- `start_time` - Start date and time (ISO 8601)
- `end_time` - End date and time (ISO 8601, optional)
- `location` - Venue name/address
- `coordinates` - Lat/lng for map placement
- `price` - Normalized: "Free" or "$XX" or "$XX-$YY" range
- `source` - Origin platform ("luma" or "eventbrite")
- `source_url` - Direct link to original event page
- `source_id` - ID from the source platform

### Location Handling
- **Precise locations:** Standard map marker at exact coordinates
- **Fuzzy locations** (e.g., "Downtown SF"): Display as **radius/zone overlay** on the map
- Events outside SF bounding box are filtered out during ingestion

### Recurring Events
- Each occurrence is stored as a **separate event record**
- Individual markers per date on the map

### Deduplication Strategy
- **Conservative matching only**
- Events merge only if: exact title match AND exact start_time match
- When merged: Show badges indicating multiple sources (e.g., "Also on Eventbrite")
- Different sources with slight variations remain separate entries

---

## Data Pipeline

### Update Frequency
- **Scheduled batch syncs** 2-3 times daily (e.g., 6am, 2pm, 10pm PST)
- Run via GitHub Actions cron
- No real-time updates

### Event Source Details

#### Eventbrite
- Use official Eventbrite API
- Search query: Events within SF bounding box
- Filter: Physical events only (exclude online)
- **Requires:** Eventbrite API key (see Setup section)

#### Lu.ma (via iCal Feeds)
- **Approach:** Fetch iCal (.ics) feeds from popular SF-focused calendars
- No web scraping required - just HTTP GET + iCal parsing
- **Initial calendars to monitor:**
  - `luma.com/genai-sf` - Bond AI / SF tech & AI events
  - `luma.com/ai-sf` - AI events
  - `luma.com/SFUXD` - UX/Design community
  - `luma.com/sfbayea` - EA community
  - Additional calendars can be added to config over time
- iCal feed URL pattern: Found on each calendar page (RSS/iCal icon)
- **Note:** This captures events from curated calendars, not every lu.ma event in SF. More calendars can be added as discovered.

### Infrastructure
- **Data sync jobs:** GitHub Actions (scheduled workflows)
- **Web hosting:** Vercel (free tier)
- **Database:** JSON file in repo (simplest)
  - Events stored in `/data/events.json`
  - GitHub Actions updates this file, commits, triggers Vercel redeploy
  - Migrate to Supabase later if JSON file gets too large (>1MB)

### Failure Handling
- On sync failure: **Display stale data silently** to users
- **GitHub Issue auto-created** when sync job fails
- No user-facing error messages or "data outdated" warnings

---

## User Interface

### Tech Stack
- **Framework:** Next.js (React)
- **Map:** Google Maps JavaScript API
- **Styling:** Clean, minimal, functional design
- **Responsiveness:** Equal priority for mobile and desktop

### Map View
- **Default center:** San Francisco (37.7749, -122.4194)
- **Default zoom:** ~12 (shows most of SF)
- **Style:** Standard Google Maps street map
- **Clustering:** Numbered cluster markers that show event count, expand on zoom

### Event Markers
- Standard markers for precise locations
- Zone overlays for fuzzy/approximate locations
- Clusters for dense areas

### Event Popup (on marker click)
**Minimal information only:**
- Event title
- Date and time
- Price ("Free" or amount/range)
- Link to original source (opens in new tab)

Users click through to source site for full event details.

### Time Filtering
**Quick filter buttons only** (no calendar picker):
- Today
- This Weekend
- This Week
- This Month (default)

**Filtering logic:** Date-only (shows all events on selected dates regardless of whether they've started)

### Features NOT Included
- No user accounts or authentication (fully anonymous)
- No saved/favorited events
- No categories or event type filters
- No text search
- No notifications to users about event changes

---

## Analytics
- **Basic page view tracking** only
- Use Vercel Analytics (built-in, free)
- No detailed interaction tracking

---

## Deployment

### Hosting
- **Platform:** Vercel
- **Domain:** Default Vercel subdomain (project-name.vercel.app)
- Custom domain can be added later if desired

### CI/CD
- Auto-deploy from GitHub on push to main
- GitHub Actions for scheduled data sync jobs

---

## Monitoring & Alerts

### Sync Job Monitoring
- GitHub Actions logs for debugging
- **GitHub Issues auto-created** on job failure (using `actions/github-script`)
- No public-facing error states

---

## Setup Requirements

### API Keys Needed

#### 1. Eventbrite API Key
- Go to: https://www.eventbrite.com/platform/api-keys
- Create an account and generate an API key
- Store as GitHub secret: `EVENTBRITE_API_KEY`

#### 2. Google Maps API Key
- Go to: https://console.cloud.google.com/
- Create a new project
- Enable "Maps JavaScript API"
- Create credentials (API key)
- Restrict key to your Vercel domain (optional but recommended)
- Store as environment variable in Vercel: `NEXT_PUBLIC_GOOGLE_MAPS_KEY`

### Repository Secrets (GitHub)
```
EVENTBRITE_API_KEY - for data sync jobs
```

### Environment Variables (Vercel)
```
NEXT_PUBLIC_GOOGLE_MAPS_KEY - for frontend map
```

---

## Future Considerations (Not in Initial Scope)
- Additional cities
- More event sources (Meetup, Facebook Events)
- More lu.ma calendars
- Category filtering
- User accounts and saved events
- Search functionality
- Custom domain

---

## Summary of Key Decisions

| Aspect | Decision |
|--------|----------|
| Geographic scope | SF general area |
| Event sources | Eventbrite API + lu.ma iCal feeds |
| Virtual events | Excluded |
| Update frequency | 2-3x daily batches |
| Deduplication | Conservative (exact match only) |
| Categories | None |
| User accounts | None (fully anonymous) |
| Event detail level | Minimal popup, link to source |
| Time filtering | Quick buttons only |
| Map provider | Google Maps |
| Hosting | Vercel |
| Data sync | GitHub Actions |
| Data storage | JSON file in repo |
| Failure alerts | GitHub Issues |
| Analytics | Vercel Analytics |
| Design | Clean and functional |
