import * as fs from 'fs';
import * as path from 'path';

// Types
interface Event {
  id: string;
  title: string;
  start_time: string;
  end_time?: string;
  location: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  source: 'luma' | 'eventbrite';
  source_url: string;
  source_id: string;
}

interface EventsData {
  events: Event[];
  last_updated: string;
}

// SF bounding box
const SF_BOUNDS = {
  minLat: 37.70,
  maxLat: 37.82,
  minLng: -122.52,
  maxLng: -122.35,
};

// Helper: delay between requests
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Helper: check if coordinates are in SF
function isInSF(lat: number, lng: number): boolean {
  return (
    lat >= SF_BOUNDS.minLat &&
    lat <= SF_BOUNDS.maxLat &&
    lng >= SF_BOUNDS.minLng &&
    lng <= SF_BOUNDS.maxLng
  );
}

// Helper: check if date is within next 7 days
function isWithinNextWeek(dateStr: string): boolean {
  const eventDate = new Date(dateStr);
  const now = new Date();
  const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  return eventDate >= now && eventDate <= weekFromNow;
}

// Helper: geocode address using Google Maps API
async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  const apiKey = process.env.GOOGLE_MAPS_KEY;
  if (!apiKey) {
    console.warn('GOOGLE_MAPS_KEY not set, skipping geocoding');
    return null;
  }

  try {
    const encodedAddress = encodeURIComponent(address + ', San Francisco, CA');
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodedAddress}&key=${apiKey}`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.status === 'OK' && data.results.length > 0) {
      const location = data.results[0].geometry.location;
      return { lat: location.lat, lng: location.lng };
    }
  } catch (error) {
    console.error('Geocoding error:', error);
  }
  return null;
}

// Fetch events from lu.ma
async function fetchLumaEvents(): Promise<Event[]> {
  console.log('Fetching lu.ma events...');
  const events: Event[] = [];
  let cursor: string | null = null;
  let pageCount = 0;
  const maxPages = 5;

  try {
    while (pageCount < maxPages) {
      const apiUrl: string = cursor
        ? `https://api.lu.ma/discover/get-paginated-events?place_api_id=discplace-BDj7GNbGlsF7Cka&limit=40&cursor=${cursor}`
        : `https://api.lu.ma/discover/get-paginated-events?place_api_id=discplace-BDj7GNbGlsF7Cka&limit=40`;

      const response = await fetch(apiUrl);
      const data = await response.json();

      if (!data.entries || data.entries.length === 0) break;

      for (const entry of data.entries) {
        const event = entry.event;
        if (!event) continue;

        // Skip online events
        if (event.location_type === 'online') continue;

        // Check date is within next week
        if (!isWithinNextWeek(event.start_at)) continue;

        // Get coordinates
        let coords = event.coordinate;
        if (!coords && event.geo_address_info?.full_address) {
          coords = await geocodeAddress(event.geo_address_info.full_address);
          await delay(100); // Rate limit geocoding
        }

        if (!coords) continue;

        // Check if in SF
        if (!isInSF(coords.latitude || coords.lat, coords.longitude || coords.lng)) continue;

        const lumaEvent: Event = {
          id: `luma-${event.api_id}`,
          title: event.name,
          start_time: event.start_at,
          end_time: event.end_at,
          location: event.geo_address_info?.full_address || event.geo_address_info?.address || 'San Francisco',
          coordinates: {
            lat: coords.latitude || coords.lat,
            lng: coords.longitude || coords.lng,
          },
          source: 'luma',
          source_url: `https://lu.ma/${event.url}`,
          source_id: event.api_id,
        };

        events.push(lumaEvent);
      }

      if (!data.has_more) break;
      cursor = data.next_cursor;
      pageCount++;
      await delay(500);
    }
  } catch (error) {
    console.error('Error fetching lu.ma events:', error);
  }

  console.log(`Fetched ${events.length} events from lu.ma`);
  return events;
}

// Scrape events from Eventbrite
async function scrapeEventbriteEvents(): Promise<Event[]> {
  console.log('Scraping Eventbrite events...');
  const events: Event[] = [];
  const maxPages = 10;

  try {
    for (let page = 1; page <= maxPages; page++) {
      console.log(`Fetching Eventbrite page ${page}...`);
      const url = `https://www.eventbrite.com/d/ca--san-francisco/all-events/?page=${page}`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
      });

      const html = await response.text();

      // Extract __SERVER_DATA__ JSON
      const match = html.match(/window\.__SERVER_DATA__ = ({.*?});/s);
      if (!match) {
        console.log('No server data found on page', page);
        break;
      }

      const serverData = JSON.parse(match[1]);
      const searchData = serverData.search_data;
      if (!searchData?.events?.results) {
        console.log('No events found on page', page);
        break;
      }

      const results = searchData.events.results;
      let eventsThisPage = 0;

      for (const result of results) {
        // Skip online events
        if (result.is_online_event) continue;

        // Parse date
        const startDateTime = `${result.start_date}T${result.start_time}:00`;
        if (!isWithinNextWeek(startDateTime)) continue;

        // Get coordinates
        let coords = null;
        const venue = result.primary_venue;
        if (venue?.address) {
          const addr = venue.address;
          if (addr.latitude && addr.longitude) {
            coords = {
              lat: parseFloat(addr.latitude),
              lng: parseFloat(addr.longitude),
            };
          } else if (addr.localized_address_display) {
            coords = await geocodeAddress(addr.localized_address_display);
            await delay(100);
          }
        }

        if (!coords) continue;

        // Check if in SF
        if (!isInSF(coords.lat, coords.lng)) continue;

        const eventbriteEvent: Event = {
          id: `eventbrite-${result.eventbrite_event_id}`,
          title: result.name,
          start_time: startDateTime,
          end_time: result.end_date && result.end_time
            ? `${result.end_date}T${result.end_time}:00`
            : undefined,
          location: venue?.address?.localized_address_display || venue?.name || 'San Francisco',
          coordinates: coords,
          source: 'eventbrite',
          source_url: result.url,
          source_id: result.eventbrite_event_id,
        };

        events.push(eventbriteEvent);
        eventsThisPage++;
      }

      console.log(`Found ${eventsThisPage} valid events on page ${page}`);

      // Check if we should continue
      const pagination = searchData.events.pagination;
      if (page >= pagination.page_count) break;

      // Rate limit
      await delay(1500);
    }
  } catch (error) {
    console.error('Error scraping Eventbrite:', error);
  }

  console.log(`Scraped ${events.length} events from Eventbrite`);
  return events;
}

// Deduplicate events (exact title + start_time match)
function deduplicateEvents(events: Event[]): Event[] {
  const seen = new Map<string, Event>();

  for (const event of events) {
    const key = `${event.title.toLowerCase().trim()}-${event.start_time}`;
    if (!seen.has(key)) {
      seen.set(key, event);
    }
  }

  return Array.from(seen.values());
}

// Main sync function
async function syncEvents() {
  console.log('Starting event sync...');
  console.log(`Time: ${new Date().toISOString()}`);

  // Fetch from both sources
  const [lumaEvents, eventbriteEvents] = await Promise.all([
    fetchLumaEvents(),
    scrapeEventbriteEvents(),
  ]);

  // Combine and deduplicate
  const allEvents = [...lumaEvents, ...eventbriteEvents];
  const uniqueEvents = deduplicateEvents(allEvents);

  // Sort by start time
  uniqueEvents.sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());

  console.log(`Total unique events: ${uniqueEvents.length}`);

  // Write to file
  const outputData: EventsData = {
    events: uniqueEvents,
    last_updated: new Date().toISOString(),
  };

  const outputPath = path.join(process.cwd(), 'data', 'events.json');
  fs.writeFileSync(outputPath, JSON.stringify(outputData, null, 2));
  console.log(`Wrote ${uniqueEvents.length} events to ${outputPath}`);
}

// Run
syncEvents().catch(console.error);
