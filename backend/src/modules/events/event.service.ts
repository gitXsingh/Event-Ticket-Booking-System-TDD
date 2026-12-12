import type { EventRepository, EventRecord } from './event.repository.js';
import type { EventCreationInput } from './event.validation.js';

function serializeEvent(event: EventRecord) {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    eventDateTime: event.eventDateTime.toISOString(),
    ticketPrice: Number(event.ticketPrice.toString()),
    availableSeats: event.availableSeats,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

export async function createEvent(input: EventCreationInput, repository: EventRepository) {
  const event = await repository.create(input);
  return serializeEvent(event);
}
