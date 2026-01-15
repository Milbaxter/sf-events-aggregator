'use client';

import { useState, useCallback, useMemo } from 'react';
import { GoogleMap, useJsApiLoader, MarkerF, InfoWindowF } from '@react-google-maps/api';
import { MarkerClusterer } from '@googlemaps/markerclusterer';
import { Event } from '@/types/event';

const mapContainerStyle = {
  width: '100%',
  height: '100%',
};

const center = {
  lat: 37.7749,
  lng: -122.4194,
};

const options = {
  disableDefaultUI: false,
  zoomControl: true,
  mapTypeControl: false,
  streetViewControl: false,
  fullscreenControl: true,
};

interface EventMapProps {
  events: Event[];
}

export default function EventMap({ events }: EventMapProps) {
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);

  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || '',
  });

  const onLoad = useCallback((map: google.maps.Map) => {
    setMap(map);
  }, []);

  const onUnmount = useCallback(() => {
    setMap(null);
  }, []);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  if (loadError) {
    return <div className="flex items-center justify-center h-full">Error loading maps</div>;
  }

  if (!isLoaded) {
    return <div className="flex items-center justify-center h-full">Loading map...</div>;
  }

  return (
    <GoogleMap
      mapContainerStyle={mapContainerStyle}
      center={center}
      zoom={12}
      options={options}
      onLoad={onLoad}
      onUnmount={onUnmount}
    >
      {events.map((event) => (
        <MarkerF
          key={event.id}
          position={{
            lat: event.coordinates.lat,
            lng: event.coordinates.lng,
          }}
          onClick={() => setSelectedEvent(event)}
        />
      ))}

      {selectedEvent && (
        <InfoWindowF
          position={{
            lat: selectedEvent.coordinates.lat,
            lng: selectedEvent.coordinates.lng,
          }}
          onCloseClick={() => setSelectedEvent(null)}
        >
          <div className="p-2 max-w-xs">
            <h3 className="font-semibold text-gray-900 text-sm mb-1 line-clamp-2">
              {selectedEvent.title}
            </h3>
            <p className="text-xs text-gray-600 mb-2">
              {formatDate(selectedEvent.start_time)}
            </p>
            <p className="text-xs text-gray-500 mb-2 line-clamp-1">
              {selectedEvent.location}
            </p>
            <a
              href={selectedEvent.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-600 hover:underline"
            >
              View on {selectedEvent.source === 'luma' ? 'Lu.ma' : 'Eventbrite'} →
            </a>
          </div>
        </InfoWindowF>
      )}
    </GoogleMap>
  );
}
