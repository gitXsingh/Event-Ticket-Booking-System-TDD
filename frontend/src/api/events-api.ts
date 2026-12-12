import { apiRequest } from './client';

export type EventCategory = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE';

export type EventRecord = {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  eventDateTime: string;
  ticketPrice: number;
  availableSeats: number;
  createdAt: string;
  updatedAt: string;
};

export type Pagination = { page: number; limit: number; total: number; totalPages: number };
export type EventPage = { events: EventRecord[]; pagination: Pagination };
export type SearchFilters = {
  name?: string;
  venue?: string;
  category?: EventCategory;
  startDate?: string;
  endDate?: string;
  minPrice?: number | string;
  maxPrice?: number | string;
};

type PageOptions = { page?: number; limit?: number };

function queryString(values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  return params.toString();
}

export function listEvents({ page = 1, limit = 20 }: PageOptions = {}) {
  const query = queryString({ page, limit });
  return apiRequest<EventPage>(`/events?${query}`);
}

export function searchEvents(filters: SearchFilters & PageOptions = {}) {
  const { page = 1, limit = 20, ...search } = filters;
  const query = queryString({ ...search, page, limit });
  return apiRequest<EventPage>(`/events/search?${query}`);
}

export function getEvent(id: string) {
  return apiRequest<{ event: EventRecord }>(`/events/${encodeURIComponent(id)}`);
}
