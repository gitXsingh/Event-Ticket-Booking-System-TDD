import { createApp } from './app.js';
import { environment } from './config/env.js';
import { prisma } from './db/prisma.js';
import { PrismaUserRepository } from './modules/auth/user.repository.js';
import { PrismaEventRepository } from './modules/events/event.repository.js';
import { PrismaBookingRepository } from './modules/bookings/booking.repository.js';

const app = createApp({
  database: prisma,
  userRepository: new PrismaUserRepository(prisma),
  eventRepository: new PrismaEventRepository(prisma),
  bookingRepository: new PrismaBookingRepository(prisma),
  jwtSecret: environment.JWT_SECRET,
  cookieName: environment.COOKIE_NAME,
  csrfCookieName: environment.CSRF_COOKIE_NAME,
  secureCookies: environment.NODE_ENV === 'production',
});
const server = app.listen(environment.PORT, () => {
  console.log(`Backend listening on port ${environment.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}; shutting down`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
