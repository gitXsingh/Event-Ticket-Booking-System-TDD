import type { Express } from 'express';
import { sendValidationError } from '../../http/validation.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { csrfProtection } from '../../middleware/csrf-protection.js';
import { cancelBooking, createBooking, listBookingHistory } from './booking.service.js';
import type { BookingRepository } from './booking.repository.js';
import {
  bookingCreationSchema,
  bookingHistoryQuerySchema,
  bookingIdSchema,
} from './booking.validation.js';
import { eventIdSchema } from '../events/event.validation.js';

type BookingRouteOptions = {
  bookingRepository: BookingRepository;
  jwtSecret: string;
  cookieName: string;
  csrfCookieName: string;
};

export function registerBookingRoutes(app: Express, options: BookingRouteOptions) {
  app.get(
    '/api/bookings/me',
    authenticate({ cookieName: options.cookieName, jwtSecret: options.jwtSecret }),
    authorize('USER', 'ADMIN'),
    async (request, response) => {
      const parsed = bookingHistoryQuerySchema.safeParse(request.query);
      if (!parsed.success) {
        sendValidationError(response, parsed.error.issues);
        return;
      }

      const result = await listBookingHistory(options.bookingRepository, {
        ...parsed.data,
        userId: request.user!.id,
      });
      response.status(200).json(result);
    },
  );

  app.post(
    '/api/bookings/:id/cancel',
    authenticate({ cookieName: options.cookieName, jwtSecret: options.jwtSecret }),
    authorize('USER', 'ADMIN'),
    csrfProtection(options.csrfCookieName),
    async (request, response) => {
      const parsedId = bookingIdSchema.safeParse(request.params.id);
      if (!parsedId.success) {
        sendValidationError(response, parsedId.error.issues);
        return;
      }

      const result = await cancelBooking(
        { bookingId: parsedId.data, userId: request.user!.id },
        options.bookingRepository,
      );
      response.status(200).json(result);
    },
  );

  app.post(
    '/api/events/:id/book',
    authenticate({ cookieName: options.cookieName, jwtSecret: options.jwtSecret }),
    authorize('USER', 'ADMIN'),
    csrfProtection(options.csrfCookieName),
    async (request, response) => {
      const parsedId = eventIdSchema.safeParse(request.params.id);
      if (!parsedId.success) {
        sendValidationError(response, parsedId.error.issues);
        return;
      }

      const parsed = bookingCreationSchema.safeParse(request.body);
      if (!parsed.success) {
        sendValidationError(response, parsed.error.issues);
        return;
      }

      const result = await createBooking(
        { userId: request.user!.id, eventId: parsedId.data, tickets: parsed.data.tickets },
        options.bookingRepository,
      );
      response.status(201).json(result);
    },
  );
}
