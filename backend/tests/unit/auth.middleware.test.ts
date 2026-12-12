import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { authenticate } from '../../src/middleware/authenticate.js';
import { errorHandler } from '../../src/middleware/error-handler.js';
import { signToken } from '../../src/modules/auth/jwt.js';

const secret = 'test-secret-that-is-long-enough-for-middleware';
const cookieName = 'event_ticket_session';

function createProtectedApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.get('/protected', authenticate({ cookieName, jwtSecret: secret }), (request, response) => {
    response.json({ user: request.user });
  });
  app.use(errorHandler);
  return app;
}

describe('authenticate middleware', () => {
  it('attaches identity verified from the session cookie', async () => {
    const token = signToken({ id: 'user-1', email: 'user@example.com', role: 'USER' }, secret);

    const response = await request(createProtectedApp())
      .get('/protected')
      .set('Cookie', `${cookieName}=${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: { id: 'user-1', email: 'user@example.com', role: 'USER' },
    });
  });

  it('rejects a missing session cookie', async () => {
    const response = await request(createProtectedApp()).get('/protected');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.',
        details: [],
      },
    });
  });
});
