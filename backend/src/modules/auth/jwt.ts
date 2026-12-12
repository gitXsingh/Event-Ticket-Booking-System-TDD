import jwt, { type JwtPayload } from 'jsonwebtoken';
import { z } from 'zod';
import { UnauthorizedError } from '../../errors/app-error.js';
import type { AuthenticatedUser } from './types.js';

const jwtClaimsSchema = z.object({
  sub: z.string().min(1),
  email: z.string().email(),
  role: z.enum(['USER', 'ADMIN']),
  exp: z.number().int().positive(),
});

export function signToken(user: AuthenticatedUser, secret: string) {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, secret, {
    algorithm: 'HS256',
    expiresIn: '1h',
  });
}

export function verifyToken(token: string, secret: string): AuthenticatedUser {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    const parsed = jwtClaimsSchema.safeParse(payload as JwtPayload);
    if (!parsed.success) {
      throw new Error('Invalid claims');
    }

    return {
      id: parsed.data.sub,
      email: parsed.data.email,
      role: parsed.data.role,
    };
  } catch {
    throw new UnauthorizedError('Authentication required.');
  }
}
