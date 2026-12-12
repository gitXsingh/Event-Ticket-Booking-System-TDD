import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { signToken, verifyToken } from '../../src/modules/auth/jwt.js';

const secret = 'test-secret-that-is-long-enough-for-jwt';
const identity = { id: 'user-1', email: 'user@example.com', role: 'USER' as const };

describe('JWT utilities', () => {
  it('signs and verifies the authenticated identity with HS256 and expiration', () => {
    const token = signToken(identity, secret);

    expect(verifyToken(token, secret)).toEqual(identity);
    expect(jwt.decode(token)).toMatchObject({ sub: 'user-1', email: identity.email, role: 'USER' });
  });

  it.each([
    ['tampered', `${signToken(identity, secret)}tampered`],
    ['wrong secret', signToken(identity, 'different-secret-that-is-long-enough')],
    [
      'expired',
      jwt.sign({ sub: identity.id, email: identity.email, role: identity.role }, secret, {
        algorithm: 'HS256',
        expiresIn: -1,
      }),
    ],
    ['malformed', 'not-a-jwt'],
    [
      'missing claims',
      jwt.sign({ sub: identity.id, email: identity.email }, secret, {
        algorithm: 'HS256',
        expiresIn: '1h',
      }),
    ],
    [
      'invalid role claim',
      jwt.sign({ sub: identity.id, email: identity.email, role: 'ADMINISTRATOR' }, secret, {
        algorithm: 'HS256',
        expiresIn: '1h',
      }),
    ],
  ])('rejects a %s token with a generic unauthorized error', (_scenario, token) => {
    expect(() => verifyToken(token, secret)).toThrowError(
      expect.objectContaining({ code: 'UNAUTHORIZED', statusCode: 401 }),
    );
  });
});
