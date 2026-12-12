import 'dotenv/config';
import { z } from 'zod';

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  COOKIE_NAME: z.string().min(1).default('event_ticket_session'),
  CSRF_COOKIE_NAME: z.string().min(1).default('event_ticket_csrf'),
});

export const environment = environmentSchema.parse(process.env);
