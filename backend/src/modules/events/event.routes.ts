import type { Express } from 'express';
import { NotFoundError } from '../../errors/app-error.js';
import { sendValidationError } from '../../http/validation.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { csrfProtection } from '../../middleware/csrf-protection.js';
import {
  createEvent,
  deleteEvent,
  addSeats,
  getEventById,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
} from './event.service.js';
import type { EventRepository } from './event.repository.js';
import {
  eventCreationSchema,
  addSeatsSchema,
  eventIdSchema,
  eventListingQuerySchema,
  eventSearchQuerySchema,
  eventUpdateSchema,
} from './event.validation.js';

type EventRouteOptions = {
  eventRepository: EventRepository;
  jwtSecret: string;
  cookieName: string;
  csrfCookieName: string;
};

export function registerEventRoutes(app: Express, options: EventRouteOptions) {
  app.get('/api/events', async (request, response) => {
    const parsed = eventListingQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      sendValidationError(response, parsed.error.issues);
      return;
    }

    const result = await listUpcomingEvents(options.eventRepository, {
      ...parsed.data,
      now: new Date(),
    });
    response.status(200).json(result);
  });

  app.get('/api/events/search', async (request, response) => {
    const parsed = eventSearchQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      sendValidationError(response, parsed.error.issues);
      return;
    }

    const result = await searchEvents(options.eventRepository, parsed.data);
    response.status(200).json(result);
  });

  app.get('/api/events/:id', async (request, response) => {
    const parsed = eventIdSchema.safeParse(request.params.id);
    if (!parsed.success) {
      sendValidationError(response, parsed.error.issues);
      return;
    }

    const event = await getEventById(parsed.data, options.eventRepository);
    if (!event) {
      throw new NotFoundError('Event not found.');
    }
    response.status(200).json({ event });
  });

  app.post(
    '/api/events',
    authenticate({ cookieName: options.cookieName, jwtSecret: options.jwtSecret }),
    authorize('ADMIN'),
    csrfProtection(options.csrfCookieName),
    async (request, response) => {
      const parsed = eventCreationSchema.safeParse(request.body);
      if (!parsed.success) {
        sendValidationError(response, parsed.error.issues);
        return;
      }

      const event = await createEvent(parsed.data, options.eventRepository);
      response.status(201).json({ event });
    },
  );

  app.put(
    '/api/events/:id',
    authenticate({ cookieName: options.cookieName, jwtSecret: options.jwtSecret }),
    authorize('ADMIN'),
    csrfProtection(options.csrfCookieName),
    async (request, response) => {
      const parsedId = eventIdSchema.safeParse(request.params.id);
      if (!parsedId.success) {
        sendValidationError(response, parsedId.error.issues);
        return;
      }

      const parsed = eventUpdateSchema.safeParse(request.body);
      if (!parsed.success) {
        sendValidationError(response, parsed.error.issues);
        return;
      }

      const event = await updateEvent(parsedId.data, parsed.data, options.eventRepository);
      response.status(200).json({ event });
    },
  );

  app.delete(
    '/api/events/:id',
    authenticate({ cookieName: options.cookieName, jwtSecret: options.jwtSecret }),
    authorize('ADMIN'),
    csrfProtection(options.csrfCookieName),
    async (request, response) => {
      const parsedId = eventIdSchema.safeParse(request.params.id);
      if (!parsedId.success) {
        sendValidationError(response, parsedId.error.issues);
        return;
      }

      const result = await deleteEvent(parsedId.data, options.eventRepository);
      response.status(200).json(result);
    },
  );

  app.post(
    '/api/events/:id/add-seats',
    authenticate({ cookieName: options.cookieName, jwtSecret: options.jwtSecret }),
    authorize('ADMIN'),
    csrfProtection(options.csrfCookieName),
    async (request, response) => {
      const parsedId = eventIdSchema.safeParse(request.params.id);
      if (!parsedId.success) {
        sendValidationError(response, parsedId.error.issues);
        return;
      }

      const parsed = addSeatsSchema.safeParse(request.body);
      if (!parsed.success) {
        sendValidationError(response, parsed.error.issues);
        return;
      }

      const event = await addSeats(parsedId.data, parsed.data.seats, options.eventRepository);
      response.status(200).json({ event });
    },
  );
}
