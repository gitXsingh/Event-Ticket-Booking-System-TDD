import type { RequestHandler } from 'express';
import { ForbiddenError, UnauthorizedError } from '../errors/app-error.js';
import type { AuthenticatedUser } from '../modules/auth/types.js';

export function authorize(...allowedRoles: AuthenticatedUser['role'][]): RequestHandler {
  return (request, _response, next) => {
    const user = request.user;
    if (!user) {
      next(new UnauthorizedError('Authentication required.'));
      return;
    }

    if (!allowedRoles.includes(user.role)) {
      next(new ForbiddenError('FORBIDDEN', 'Insufficient permissions.'));
      return;
    }

    next();
  };
}
