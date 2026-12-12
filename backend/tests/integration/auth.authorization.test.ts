import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { authenticate } from '../../src/middleware/authenticate.js';
import { authorize } from '../../src/middleware/authorize.js';
import { errorHandler } from '../../src/middleware/error-handler.js';
import { signToken } from '../../src/modules/auth/jwt.js';

const secret = 'test-secret-that-is-long-enough-for-authorization';
const cookieName = 'event_ticket_session';

function createProtectedApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.get(
    '/admin',
    authenticate({ cookieName, jwtSecret: secret }),
    authorize('ADMIN'),
    (request, response) => response.json({ user: request.user }),
  );
  app.get(
    '/user-or-admin',
    authenticate({ cookieName, jwtSecret: secret }),
    authorize('USER', 'ADMIN'),
    (request, response) => response.json({ user: request.user }),
  );
  app.post(
    '/admin',
    authenticate({ cookieName, jwtSecret: secret }),
    authorize('ADMIN'),
    (request, response) => response.json({ user: request.user }),
  );
  app.use(errorHandler);
  return app;
}

function sessionCookie(role: 'USER' | 'ADMIN') {
  const token = signToken(
    { id: `${role.toLowerCase()}-1`, email: `${role.toLowerCase()}@example.com`, role },
    secret,
  );
  return `${cookieName}=${token}`;
}

describe('role authorization on protected routes', () => {
  it('allows ADMIN access to an ADMIN-only route', async () => {
    const response = await request(createProtectedApp())
      .get('/admin')
      .set('Cookie', sessionCookie('ADMIN'));

    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe('ADMIN');
  });

  it('allows USER and ADMIN access when multiple roles are allowed', async () => {
    const app = createProtectedApp();

    const userResponse = await request(app)
      .get('/user-or-admin')
      .set('Cookie', sessionCookie('USER'));
    const adminResponse = await request(app)
      .get('/user-or-admin')
      .set('Cookie', sessionCookie('ADMIN'));

    expect(userResponse.status).toBe(200);
    expect(adminResponse.status).toBe(200);
  });

  it('rejects USER access to an ADMIN-only route with a distinct 403 response', async () => {
    const response = await request(createProtectedApp())
      .get('/admin')
      .set('Cookie', sessionCookie('USER'));

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      error: {
        code: 'FORBIDDEN',
        message: 'Insufficient permissions.',
        details: [],
      },
    });
  });

  it('returns 401 for an unauthenticated request before authorization runs', async () => {
    const response = await request(createProtectedApp()).get('/admin');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects an invalid role claim as authentication failure', async () => {
    const token = jwt.sign(
      { sub: 'user-1', email: 'user@example.com', role: 'SUPERADMIN' },
      secret,
      { algorithm: 'HS256', expiresIn: '1h' },
    );

    const response = await request(createProtectedApp())
      .get('/admin')
      .set('Cookie', `${cookieName}=${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('uses verified request.user and ignores forged identity headers, body, and query values', async () => {
    const userResponse = await request(createProtectedApp())
      .post('/admin?role=ADMIN')
      .set('Cookie', sessionCookie('USER'))
      .set('X-User-Role', 'ADMIN')
      .send({ role: 'ADMIN', userId: 'admin-1' });
    const adminResponse = await request(createProtectedApp())
      .post('/admin?role=USER')
      .set('Cookie', sessionCookie('ADMIN'))
      .set('X-User-Role', 'USER')
      .send({ role: 'USER', userId: 'user-1' });

    expect(userResponse.status).toBe(403);
    expect(adminResponse.status).toBe(200);
    expect(adminResponse.body.user).toEqual({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'ADMIN',
    });
  });
});
