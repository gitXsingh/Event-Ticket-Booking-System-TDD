import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { PrismaUserRepository } from '../../src/modules/auth/user.repository.js';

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
  jwtSecret: 'test-secret-that-is-long-enough-for-registration',
});

async function csrfToken(agent: request.Agent) {
  const response = await agent.get('/api/csrf');
  return response.body.csrfToken as string;
}

describe('POST /api/auth/register', () => {
  beforeAll(async () => {
    await database.$connect();
    await database.$executeRawUnsafe(
      'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
    );
  });

  beforeEach(async () => {
    await database.$executeRawUnsafe(
      'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
    );
  });

  afterAll(async () => {
    await database.$disconnect();
  });

  it('persists a hashed USER and returns 201 without a password or JWT in the response', async () => {
    const agent = request.agent(app);
    const token = await csrfToken(agent);

    const response = await agent.post('/api/auth/register').set('X-CSRF-Token', token).send({
      name: 'Anmol Singh',
      email: ' ANMOL@example.com ',
      password: 'StrongPassword123!',
      role: 'ADMIN',
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      name: 'Anmol Singh',
      email: 'anmol@example.com',
      role: 'USER',
    });
    expect(response.body.user).not.toHaveProperty('passwordHash');
    expect(response.body).not.toHaveProperty('token');
    const cookies = response.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(Array.isArray(cookies) ? cookies.join(';') : cookies).toMatch(/HttpOnly/i);

    const storedUser = await database.user.findUnique({ where: { email: 'anmol@example.com' } });
    expect(storedUser).not.toBeNull();
    expect(storedUser?.role).toBe('USER');
    expect(storedUser?.passwordHash).not.toBe('StrongPassword123!');
    await expect(
      bcrypt.compare('StrongPassword123!', storedUser?.passwordHash ?? ''),
    ).resolves.toBe(true);
  });

  it('returns 400 for invalid registration input and does not persist a user', async () => {
    const agent = request.agent(app);
    const token = await csrfToken(agent);

    const response = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', token)
      .send({ email: 'invalid', password: 'short' });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(await database.user.count()).toBe(0);
  });

  it('returns 409 for a duplicate email', async () => {
    const agent = request.agent(app);
    const token = await csrfToken(agent);
    const payload = { name: 'A User', email: 'user@example.com', password: 'StrongPassword123!' };

    expect(
      (await agent.post('/api/auth/register').set('X-CSRF-Token', token).send(payload)).status,
    ).toBe(201);
    const duplicate = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', token)
      .send(payload);

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error).toMatchObject({ code: 'CONFLICT' });
    expect(await database.user.count()).toBe(1);
  });

  it('rejects a state-changing registration without a valid CSRF token', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'A User',
      email: 'user@example.com',
      password: 'StrongPassword123!',
    });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('CSRF_INVALID');
    expect(await database.user.count()).toBe(0);
  });
});
