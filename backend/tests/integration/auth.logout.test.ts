import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { PrismaUserRepository } from '../../src/modules/auth/user.repository.js';

const jwtSecret = 'test-secret-that-is-long-enough-for-logout';
const database = new PrismaClient({
  datasources: {
    db: {
      url:
        process.env.TEST_DATABASE_URL ??
        'postgresql://event_ticket:event_ticket_dev_password@localhost:5432/event_ticket_test?schema=public',
    },
  },
});
const app = createApp({
  database,
  userRepository: new PrismaUserRepository(database),
  jwtSecret,
  secureCookies: true,
});

function responseCookies(response: request.Response) {
  const cookies = response.headers['set-cookie'];
  return Array.isArray(cookies) ? cookies : cookies ? [cookies] : [];
}

describe('POST /api/auth/logout', () => {
  beforeAll(async () => {
    await database.$connect();
  });

  beforeEach(async () => {
    await database.$executeRawUnsafe(
      'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
    );
    await database.user.create({
      data: {
        name: 'A User',
        email: 'user@example.com',
        passwordHash: await bcrypt.hash('CorrectPassword123!', 12),
        role: 'USER',
      },
    });
  });

  afterAll(async () => {
    await database.$disconnect();
  });

  async function authenticatedSession() {
    const csrf = await request(app).get('/api/csrf');
    const login = await request(app)
      .post('/api/auth/login')
      .set('Cookie', `event_ticket_csrf=${csrf.body.csrfToken}`)
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ email: 'user@example.com', password: 'CorrectPassword123!' });
    expect(login.status).toBe(200);
    const sessionCookie = responseCookies(login)
      .find((cookie) => cookie.startsWith('event_ticket_session='))
      ?.split(';')[0];
    return { csrfToken: csrf.body.csrfToken as string, sessionCookie };
  }

  it('clears the authenticated session cookie with matching security attributes', async () => {
    const { csrfToken, sessionCookie: authenticatedSessionCookie } = await authenticatedSession();

    const response = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [`event_ticket_csrf=${csrfToken}`, authenticatedSessionCookie ?? ''])
      .set('X-CSRF-Token', csrfToken)
      .expect(200);

    expect(response.body).toEqual({ message: 'Logged out successfully.' });
    expect(response.body).not.toHaveProperty('token');
    const sessionCookie = responseCookies(response).find((cookie) =>
      cookie.startsWith('event_ticket_session='),
    );
    expect(sessionCookie).toMatch(/Expires=Thu, 01 Jan 1970 00:00:00 GMT/i);
    expect(sessionCookie).toMatch(/HttpOnly/i);
    expect(sessionCookie).toMatch(/Secure/i);
    expect(sessionCookie).toMatch(/SameSite=Lax/i);
    expect(sessionCookie).toMatch(/Path=\//i);

    await request(app)
      .post('/api/auth/logout')
      .set('Cookie', `event_ticket_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .expect(401);
  });

  it('requires authentication and csrf protection', async () => {
    const csrf = await request(app).get('/api/csrf');

    await request(app)
      .post('/api/auth/logout')
      .set('Cookie', `event_ticket_csrf=${csrf.body.csrfToken}`)
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .expect(401);

    const { csrfToken: authenticatedCsrf, sessionCookie } = await authenticatedSession();
    await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [`event_ticket_csrf=${authenticatedCsrf}`, sessionCookie ?? ''])
      .expect(403);
  });

  it('clears an invalid session cookie while returning the generic authentication error', async () => {
    const csrf = await request(app).get('/api/csrf');
    const response = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [
        `event_ticket_csrf=${csrf.body.csrfToken}`,
        'event_ticket_session=expired-or-forged-token',
      ])
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .expect(401);

    expect(response.body).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.',
        details: [],
      },
    });
    expect(
      responseCookies(response).some((cookie) => cookie.startsWith('event_ticket_session=')),
    ).toBe(true);
  });

  it('prevents the cleared session from authenticating again', async () => {
    const { csrfToken, sessionCookie } = await authenticatedSession();
    await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [`event_ticket_csrf=${csrfToken}`, sessionCookie ?? ''])
      .set('X-CSRF-Token', csrfToken)
      .expect(200);

    await request(app)
      .post('/api/auth/logout')
      .set('Cookie', `event_ticket_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .expect(401);
  });
});
