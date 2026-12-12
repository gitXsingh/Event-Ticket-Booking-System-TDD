import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { PrismaUserRepository } from '../../src/modules/auth/user.repository.js';
import { signToken } from '../../src/modules/auth/jwt.js';

const jwtSecret = 'test-secret-that-is-long-enough-for-me';
const database = new PrismaClient({
  datasources: {
    db: {
      url:
        process.env.TEST_DATABASE_URL ??
        'postgresql://event_ticket:event_ticket_dev_password@localhost:5432/event_ticket_test?schema=public',
    },
  },
});
const userRepository = new PrismaUserRepository(database);
const app = createApp({ database, userRepository, jwtSecret });

function sessionCookie(id: string, email: string, role: 'USER' | 'ADMIN' = 'USER') {
  return `event_ticket_session=${signToken({ id, email, role }, jwtSecret)}`;
}

describe('GET /api/auth/me', () => {
  beforeAll(async () => database.$connect());
  afterAll(async () => database.$disconnect());

  it.each([
    ['USER', 'user-1', 'user@example.com'],
    ['ADMIN', 'admin-1', 'admin@example.com'],
  ] as const)(
    'returns the verified %s identity without a database lookup',
    async (role, id, email) => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Cookie', sessionCookie(id, email, role));

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ user: { id, email, role } });
      expect(JSON.stringify(response.body)).not.toContain('passwordHash');
      expect(JSON.stringify(response.body)).not.toContain('event_ticket_session');
    },
  );

  it('ignores forged identity headers, query parameters, and request body fields', async () => {
    const response = await request(app)
      .get('/api/auth/me')
      .query({ userId: 'attacker', email: 'attacker@example.com', role: 'ADMIN' })
      .set('Cookie', sessionCookie('verified-user', 'verified@example.com', 'USER'))
      .set('X-User-Id', 'attacker')
      .send({ userId: 'attacker', role: 'ADMIN' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: { id: 'verified-user', email: 'verified@example.com', role: 'USER' },
    });
  });

  it.each([
    ['missing cookie', undefined],
    [
      'expired token',
      jwt.sign({ sub: 'user-1', email: 'user@example.com', role: 'USER' }, jwtSecret, {
        algorithm: 'HS256',
        expiresIn: -1,
      }),
    ],
    ['malformed token', 'not-a-jwt'],
    [
      'invalid claims',
      jwt.sign({ sub: 'user-1', role: 'USER' }, jwtSecret, { algorithm: 'HS256' }),
    ],
    [
      'incorrectly signed token',
      jwt.sign(
        { sub: 'user-1', email: 'user@example.com', role: 'USER' },
        'wrong-secret-long-enough',
        {
          algorithm: 'HS256',
        },
      ),
    ],
  ])('returns generic 401 for a %s session', async (_scenario, token) => {
    const response = await request(app)
      .get('/api/auth/me')
      .set('Cookie', token ? `event_ticket_session=${token}` : '');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: 'UNAUTHORIZED', message: 'Authentication required.', details: [] },
    });
    expect(JSON.stringify(response.body)).not.toContain(token ?? 'not-a-jwt');
  });
});
