export interface Event {
  id: string;
  title: string;
  start_time: string; // ISO 8601
  end_time?: string; // ISO 8601
  location: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  source: 'luma' | 'eventbrite';
  source_url: string;
  source_id: string;
}

export interface EventsData {
  events: Event[];
  last_updated: string;
}
