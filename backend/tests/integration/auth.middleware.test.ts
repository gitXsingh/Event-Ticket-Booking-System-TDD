import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { authenticate } from '../../src/middleware/authenticate.js';
import { errorHandler } from '../../src/middleware/error-handler.js';
import { signToken } from '../../src/modules/auth/jwt.js';

const secret = 'test-secret-that-is-long-enough-for-integration';
const cookieName = 'event_ticket_session';

function createProtectedApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.post('/protected', authenticate({ cookieName, jwtSecret: secret }), (request, response) => {
    response.json({ user: request.user });
  });
  app.use(errorHandler);
  return app;
}

function tokenWithClaims(claims: Record<string, unknown>, signingSecret = secret) {
  return jwt.sign(claims, signingSecret, { algorithm: 'HS256', expiresIn: '1h' });
}

describe('protected routes using JWT cookie authentication', () => {
  it('uses verified claims instead of forged identity headers or request fields', async () => {
    const token = signToken(
      { id: 'verified-user', email: 'verified@example.com', role: 'USER' },
      secret,
    );

    const response = await request(createProtectedApp())
      .post('/protected')
      .set('Cookie', `${cookieName}=${token}`)
      .set('X-User-Id', 'attacker')
      .send({ userId: 'attacker' });

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: 'verified-user',
      email: 'verified@example.com',
      role: 'USER',
    });
  });

  it.each([
    [
      'expired',
      jwt.sign({ sub: 'user-1', email: 'user@example.com', role: 'USER' }, secret, {
        algorithm: 'HS256',
        expiresIn: -1,
      }),
    ],
    ['malformed claims', tokenWithClaims({ sub: 'user-1', role: 'USER' })],
    [
      'tampered',
      `${signToken({ id: 'user-1', email: 'user@example.com', role: 'USER' }, secret)}x`,
    ],
    [
      'incorrectly signed',
      tokenWithClaims(
        { sub: 'user-1', email: 'user@example.com', role: 'USER' },
        'other-secret-that-is-long-enough',
      ),
    ],
    ['malformed token', 'not-a-jwt'],
  ])('returns a generic 401 for a %s token', async (_scenario, token) => {
    const response = await request(createProtectedApp())
      .post('/protected')
      .set('Cookie', `${cookieName}=${token}`)
      .send({ userId: 'attacker' });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.',
        details: [],
      },
    });
    expect(JSON.stringify(response.body)).not.toContain(token);
  });
});
