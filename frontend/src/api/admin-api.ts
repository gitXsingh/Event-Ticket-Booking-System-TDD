import { apiRequest } from './client';
import type { EventCategory, EventRecord } from './events-api';

export type CreateEventInput = {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  eventDateTime: string;
  ticketPrice: number;
  availableSeats: number;
};

export type UpdateEventInput = Partial<
  Pick<CreateEventInput, 'name' | 'venue' | 'category' | 'eventDateTime' | 'ticketPrice'>
>;

export function createEvent(input: CreateEventInput) {
  return apiRequest<{ event: EventRecord }>('/events', { method: 'POST', body: input });
}

export function updateEvent(id: string, input: UpdateEventInput) {
  return apiRequest<{ event: EventRecord }>(`/events/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: input,
  });
}

export function deleteEvent(id: string) {
  return apiRequest<{ message: string; id: string }>(`/events/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: {},
  });
}

export function addEventSeats(id: string, seats: number) {
  return apiRequest<{ event: EventRecord }>(`/events/${encodeURIComponent(id)}/add-seats`, {
    method: 'POST',
    body: { seats },
  });
}
