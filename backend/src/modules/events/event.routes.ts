import type { Express } from 'express';
import { sendValidationError } from '../../http/validation.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { csrfProtection } from '../../middleware/csrf-protection.js';
import { createEvent } from './event.service.js';
import type { EventRepository } from './event.repository.js';
import { eventCreationSchema } from './event.validation.js';

type EventRouteOptions = {
  eventRepository: EventRepository;
  jwtSecret: string;
  cookieName: string;
  csrfCookieName: string;
};

export function registerEventRoutes(app: Express, options: EventRouteOptions) {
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
}
