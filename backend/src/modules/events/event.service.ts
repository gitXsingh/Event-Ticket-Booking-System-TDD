import type {
  EventRepository,
  EventRecord,
  SearchEventsInput,
  UpdateEventInput,
} from './event.repository.js';
import type { EventCreationInput, EventSearchQuery, EventUpdateInput } from './event.validation.js';

export function serializeEvent(event: EventRecord) {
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

export async function updateEvent(
  id: string,
  input: EventUpdateInput,
  repository: EventRepository,
) {
  const repositoryInput: UpdateEventInput = {};
  if (input.name !== undefined) repositoryInput.name = input.name;
  if (input.venue !== undefined) repositoryInput.venue = input.venue;
  if (input.category !== undefined) repositoryInput.category = input.category;
  if (input.eventDateTime !== undefined) repositoryInput.eventDateTime = input.eventDateTime;
  if (input.ticketPrice !== undefined) repositoryInput.ticketPrice = input.ticketPrice;

  const event = await repository.update(id, repositoryInput);
  return serializeEvent(event);
}

export async function deleteEvent(id: string, repository: EventRepository) {
  await repository.delete(id);
  return { message: 'Event deleted successfully.', id };
}

export async function addSeats(id: string, seats: number, repository: EventRepository) {
  const event = await repository.addSeats(id, seats);
  return serializeEvent(event);
}

export async function listUpcomingEvents(
  repository: EventRepository,
  input: { page: number; limit: number; now: Date },
) {
  const result = await repository.listUpcoming({
    skip: (input.page - 1) * input.limit,
    take: input.limit,
    now: input.now,
  });

  return serializePaginatedEvents(result, input.page, input.limit);
}

function serializePaginatedEvents(
  result: { events: EventRecord[]; total: number },
  page: number,
  limit: number,
) {
  return {
    events: result.events.map(serializeEvent),
    pagination: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) },
  };
}

export async function searchEvents(
  repository: EventRepository,
  input: EventSearchQuery,
  now = new Date(),
) {
  const { page, limit, name, venue, category, startDate, endDate, minPrice, maxPrice } = input;
  const repositoryInput: SearchEventsInput = {
    skip: (page - 1) * limit,
    take: limit,
    now,
  };
  if (name !== undefined) repositoryInput.name = name;
  if (venue !== undefined) repositoryInput.venue = venue;
  if (category !== undefined) repositoryInput.category = category;
  if (startDate !== undefined) repositoryInput.startDate = startDate;
  if (endDate !== undefined) repositoryInput.endDate = endDate;
  if (minPrice !== undefined) repositoryInput.minPrice = minPrice;
  if (maxPrice !== undefined) repositoryInput.maxPrice = maxPrice;

  const result = await repository.search(repositoryInput);
  return serializePaginatedEvents(result, page, limit);
}

export async function getEventById(id: string, repository: EventRepository) {
  const event = await repository.findById(id);
  return event ? serializeEvent(event) : null;
}
