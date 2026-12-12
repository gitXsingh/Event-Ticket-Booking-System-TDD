import { z } from 'zod';

export const bookingCreationSchema = z.object({
  tickets: z.number().int().min(1),
});

export type BookingCreationInput = z.infer<typeof bookingCreationSchema>;

export const bookingHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type BookingHistoryQuery = z.infer<typeof bookingHistoryQuerySchema>;

export const bookingIdSchema = z.string().uuid();
