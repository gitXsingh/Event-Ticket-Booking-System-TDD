import { z } from 'zod';

const eventCodeSchema = z
  .string()
  .trim()
  .min(2)
  .max(64)
  .transform((value) => value.toUpperCase());

const eventNameSchema = z.string().trim().min(2).max(200);
const eventVenueSchema = z.string().trim().min(2).max(200);
const eventCategorySchema = z.enum(['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE']);

const eventDateTimeSchema = z.coerce.date().refine((value) => value.getTime() > Date.now(), {
  message: 'Event date and time must be in the future.',
});

export const ticketPriceSchema = z
  .number()
  .finite()
  .min(0)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-9, {
    message: 'Ticket price must have at most two decimal places.',
  });

const queryPriceSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() !== '' ? Number(value) : value),
  ticketPriceSchema,
);

export const eventCreationSchema = z.object({
  eventCode: eventCodeSchema,
  name: eventNameSchema,
  venue: eventVenueSchema,
  category: eventCategorySchema,
  eventDateTime: eventDateTimeSchema,
  ticketPrice: ticketPriceSchema,
  availableSeats: z.number().int().min(1),
});

export type EventCreationInput = z.infer<typeof eventCreationSchema>;

export const eventUpdateSchema = z
  .object({
    name: eventNameSchema,
    venue: eventVenueSchema,
    category: eventCategorySchema,
    eventDateTime: eventDateTimeSchema,
    ticketPrice: ticketPriceSchema,
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one editable event field is required.',
  });

export type EventUpdateInput = z.infer<typeof eventUpdateSchema>;

export const addSeatsSchema = z.object({
  seats: z.number().int().min(1),
});

export type AddSeatsInput = z.infer<typeof addSeatsSchema>;

export const eventListingQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const eventIdSchema = z.string().uuid();

export type EventListingQuery = z.infer<typeof eventListingQuerySchema>;

export const eventSearchQuerySchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    venue: z.string().trim().min(1).max(200).optional(),
    category: z.enum(['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE']).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    minPrice: queryPriceSchema.optional(),
    maxPrice: queryPriceSchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .superRefine((value, context) => {
    if (value.startDate && value.endDate && value.startDate > value.endDate) {
      context.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'End date must be on or after start date.',
      });
    }
    if (
      value.minPrice !== undefined &&
      value.maxPrice !== undefined &&
      value.minPrice > value.maxPrice
    ) {
      context.addIssue({
        code: 'custom',
        path: ['maxPrice'],
        message: 'Maximum price must be greater than or equal to minimum price.',
      });
    }
  });

export type EventSearchQuery = z.infer<typeof eventSearchQuerySchema>;
