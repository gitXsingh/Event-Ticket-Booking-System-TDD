import { z } from 'zod';

export const bookingCreationSchema = z.object({
  tickets: z.number().int().min(1),
});

export type BookingCreationInput = z.infer<typeof bookingCreationSchema>;
