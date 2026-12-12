import type { RequestHandler } from 'express';
import { UnauthorizedError } from '../errors/app-error.js';
import { verifyToken } from '../modules/auth/jwt.js';

type AuthenticateOptions = {
  cookieName: string;
  jwtSecret: string;
};

export function authenticate(options: AuthenticateOptions): RequestHandler {
  return (request, _response, next) => {
    const token = request.cookies?.[options.cookieName];
    if (!token) {
      next(new UnauthorizedError('Authentication required.'));
      return;
    }

    try {
      request.user = verifyToken(token, options.jwtSecret);
      next();
    } catch {
      next(new UnauthorizedError('Authentication required.'));
    }
  };
}
