import { z } from 'zod';

const eventCodeSchema = z
  .string()
  .trim()
  .min(2)
  .max(64)
  .transform((value) => value.toUpperCase());

const eventDateTimeSchema = z.coerce.date().refine((value) => value.getTime() > Date.now(), {
  message: 'Event date and time must be in the future.',
});

const ticketPriceSchema = z
  .number()
  .finite()
  .min(0)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-9, {
    message: 'Ticket price must have at most two decimal places.',
  });

export const eventCreationSchema = z.object({
  eventCode: eventCodeSchema,
  name: z.string().trim().min(2).max(200),
  venue: z.string().trim().min(2).max(200),
  category: z.enum(['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE']),
  eventDateTime: eventDateTimeSchema,
  ticketPrice: ticketPriceSchema,
  availableSeats: z.number().int().min(1),
});

export type EventCreationInput = z.infer<typeof eventCreationSchema>;

export const eventListingQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const eventIdSchema = z.string().uuid();

export type EventListingQuery = z.infer<typeof eventListingQuerySchema>;
