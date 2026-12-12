import type { RequestHandler } from 'express';
import { ForbiddenError } from '../errors/app-error.js';

export function csrfProtection(cookieName: string): RequestHandler {
  return (request, _response, next) => {
    const cookieToken = request.cookies[cookieName];
    const headerToken = request.get('X-CSRF-Token');
    if (!cookieToken || !headerToken || cookieToken !== headerToken) {
      next(new ForbiddenError('CSRF_INVALID', 'A valid CSRF token is required.'));
      return;
    }
    next();
  };
}
