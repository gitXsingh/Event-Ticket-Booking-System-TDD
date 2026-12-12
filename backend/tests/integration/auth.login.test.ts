import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { PrismaUserRepository } from '../../src/modules/auth/user.repository.js';

const jwtSecret = 'test-secret-that-is-long-enough-for-login';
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

async function createCsrfToken() {
  const response = await request(app).get('/api/csrf');
  return response.body.csrfToken as string;
}

function sessionCookie(response: request.Response) {
  const cookies = response.headers['set-cookie'];
  const cookie = (Array.isArray(cookies) ? cookies : [cookies]).find((value) =>
    value?.startsWith('event_ticket_session='),
  );
  return cookie?.split(';')[0]?.split('=').slice(1).join('=');
}

describe('POST /api/auth/login', () => {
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

  it('authenticates normalized credentials and issues a safe JWT session cookie', async () => {
    const csrfToken = await createCsrfToken();
    const response = await request(app)
      .post('/api/auth/login')
      .set('Cookie', `event_ticket_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: ' USER@example.com ', password: 'CorrectPassword123!' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: {
        id: expect.any(String),
        name: 'A User',
        email: 'user@example.com',
        role: 'USER',
        createdAt: expect.any(String),
      },
    });
    expect(response.body).not.toHaveProperty('token');
    expect(response.body.user).not.toHaveProperty('passwordHash');

    const rawCookies = response.headers['set-cookie'];
    const cookies = Array.isArray(rawCookies) ? rawCookies : rawCookies ? [rawCookies] : [];
    const session = cookies.find((cookie) => cookie.startsWith('event_ticket_session='));
    expect(session).toMatch(/HttpOnly/i);
    expect(session).toMatch(/Secure/i);
    expect(session).toMatch(/SameSite=Lax/i);

    const claims = jwt.verify(sessionCookie(response) ?? '', jwtSecret) as jwt.JwtPayload;
    expect(claims).toMatchObject({
      email: 'user@example.com',
      role: 'USER',
    });
    expect(claims.sub).toEqual(response.body.user.id);
  });

  it.each([
    ['incorrect password', { email: 'user@example.com', password: 'WrongPassword123!' }],
    ['unregistered email', { email: 'missing@example.com', password: 'CorrectPassword123!' }],
  ])('returns the same generic 401 response for %s', async (_scenario, payload) => {
    const csrfToken = await createCsrfToken();
    const response = await request(app)
      .post('/api/auth/login')
      .set('Cookie', `event_ticket_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send(payload);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid email or password.',
        details: [],
      },
    });
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  it('returns 400 for malformed input', async () => {
    const csrfToken = await createCsrfToken();
    const response = await request(app)
      .post('/api/auth/login')
      .set('Cookie', `event_ticket_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'invalid', password: '' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects login without a valid CSRF token', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: 'CorrectPassword123!',
    });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('CSRF_INVALID');
  });
});
