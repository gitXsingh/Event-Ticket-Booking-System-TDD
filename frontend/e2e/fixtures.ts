import bcrypt from 'bcrypt';
import { PrismaClient, type EventCategory, type Role } from '@prisma/client';
import type { Page } from '@playwright/test';

export const E2E_PASSWORD = 'Password123!';
const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://event_ticket:event_ticket_dev_password@localhost:5432/event_ticket_test?schema=public';

export const database = new PrismaClient({
  datasources: { db: { url: testDatabaseUrl } },
});

export async function resetDatabase() {
  await database.booking.deleteMany();
  await database.event.deleteMany();
  await database.user.deleteMany();
}

export async function seedUser(email: string, role: Role = 'USER') {
  return database.user.create({
    data: {
      name: role === 'ADMIN' ? 'E2E Admin' : 'E2E User',
      email,
      passwordHash: await bcrypt.hash(E2E_PASSWORD, 10),
      role,
    },
  });
}

export async function seedEvent(input: {
  eventCode: string;
  name: string;
  venue?: string;
  category?: EventCategory;
  availableSeats?: number;
  ticketPrice?: number;
  eventDateTime?: Date;
}) {
  return database.event.create({
    data: {
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue ?? 'E2E Grand Hall',
      category: input.category ?? 'CONCERT',
      availableSeats: input.availableSeats ?? 10,
      ticketPrice: input.ticketPrice ?? 20,
      eventDateTime: input.eventDateTime ?? new Date(Date.now() + 86_400_000),
    },
  });
}

export function uniqueLabel(testId: string) {
  return `E2E-${testId.replace(/[^a-z0-9]/gi, '').slice(-10)}-${Date.now()}`;
}

export function localDateTime(value: Date) {
  const pad = (number: number) => String(number).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

export async function openNavigation(page: Page) {
  if ((page.viewportSize()?.width ?? 0) < 700) {
    await page.getByRole('button', { name: /toggle navigation/i }).click();
  }
}
