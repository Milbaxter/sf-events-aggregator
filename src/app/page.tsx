'use client';

import { useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import TimeFilter from '@/components/TimeFilter';
import eventsData from '../../data/events.json';
import { Event } from '@/types/event';

// Dynamic import to avoid SSR issues with Google Maps
const EventMap = dynamic(() => import('@/components/EventMap'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full bg-gray-100">
      Loading map...
    </div>
  ),
});

type FilterOption = 'all' | 'today' | 'tomorrow' | 'weekend';

function isToday(date: Date): boolean {
  const today = new Date();
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
}

function isTomorrow(date: Date): boolean {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return (
    date.getDate() === tomorrow.getDate() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getFullYear() === tomorrow.getFullYear()
  );
}

function isThisWeekend(date: Date): boolean {
  const today = new Date();
  const dayOfWeek = today.getDay();

  // Calculate this Saturday
  const saturday = new Date(today);
  saturday.setDate(today.getDate() + (6 - dayOfWeek));
  saturday.setHours(0, 0, 0, 0);

  // Calculate this Sunday
  const sunday = new Date(saturday);
  sunday.setDate(saturday.getDate() + 1);
  sunday.setHours(23, 59, 59, 999);

  // Also include Friday evening (after 5pm)
  const fridayEvening = new Date(saturday);
  fridayEvening.setDate(saturday.getDate() - 1);
  fridayEvening.setHours(17, 0, 0, 0);

  return date >= fridayEvening && date <= sunday;
}

export default function Home() {
  const [filter, setFilter] = useState<FilterOption>('all');
  const events = eventsData.events as Event[];

  const filteredEvents = useMemo(() => {
    if (filter === 'all') return events;

    return events.filter((event) => {
      const eventDate = new Date(event.start_time);
      switch (filter) {
        case 'today':
          return isToday(eventDate);
        case 'tomorrow':
          return isTomorrow(eventDate);
        case 'weekend':
          return isThisWeekend(eventDate);
        default:
          return true;
      }
    });
  }, [events, filter]);

  const eventCounts = useMemo(() => {
    return {
      all: events.length,
      today: events.filter((e) => isToday(new Date(e.start_time))).length,
      tomorrow: events.filter((e) => isTomorrow(new Date(e.start_time))).length,
      weekend: events.filter((e) => isThisWeekend(new Date(e.start_time))).length,
    };
  }, [events]);

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white border-b px-4 py-3 flex-shrink-0">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">SF Events</h1>
            <p className="text-sm text-gray-500">
              {filteredEvents.length} events in San Francisco
            </p>
          </div>
          <TimeFilter
            selected={filter}
            onSelect={setFilter}
            eventCounts={eventCounts}
          />
        </div>
      </header>

      {/* Map */}
      <main className="flex-1 relative">
        <EventMap events={filteredEvents} />
      </main>

      {/* Footer */}
      <footer className="bg-white border-t px-4 py-2 text-center text-xs text-gray-500 flex-shrink-0">
        Data from Lu.ma & Eventbrite • Updated {eventsData.last_updated ? new Date(eventsData.last_updated).toLocaleDateString() : 'recently'}
      </footer>
    </div>
  );
}
