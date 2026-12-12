import { randomBytes } from 'node:crypto';
import type { Express, RequestHandler, Response } from 'express';
import { ForbiddenError } from '../../errors/app-error.js';
import { authenticate } from '../../middleware/authenticate.js';
import { loginUser, registerUser } from './auth.service.js';
import { loginSchema, registrationSchema } from './auth.validation.js';
import { signToken } from './jwt.js';
import { hashPassword, verifyPassword } from './password.js';
import { getSessionCookieOptions } from './session-cookie.js';
import type { UserRepository } from './user.repository.js';

type AuthRouteOptions = {
  userRepository: UserRepository;
  jwtSecret: string;
  cookieName: string;
  csrfCookieName: string;
  secureCookies: boolean;
};

function sendValidationError(
  response: Response,
  issues: { path: PropertyKey[]; message: string }[],
) {
  response.status(400).json({
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: issues.map((issue) => ({
        field: issue.path.map(String).join('.') || undefined,
        message: issue.message,
      })),
    },
  });
}

function csrfProtection(cookieName: string): RequestHandler {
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

function setSessionCookie(
  response: Response,
  user: { id: string; email: string; role: 'USER' | 'ADMIN' },
  options: AuthRouteOptions,
) {
  const token = signToken({ id: user.id, email: user.email, role: user.role }, options.jwtSecret);

  response.cookie(options.cookieName, token, getSessionCookieOptions(options.secureCookies));
}

export function registerAuthRoutes(app: Express, options: AuthRouteOptions) {
  app.get('/api/csrf', (request, response) => {
    const token = randomBytes(32).toString('hex');
    response.cookie(options.csrfCookieName, token, {
      httpOnly: false,
      secure: options.secureCookies,
      sameSite: 'lax',
      path: '/',
    });
    response.status(200).json({ csrfToken: token });
  });

  app.post(
    '/api/auth/register',
    csrfProtection(options.csrfCookieName),
    async (request, response) => {
      const parsed = registrationSchema.safeParse(request.body);
      if (!parsed.success) {
        sendValidationError(response, parsed.error.issues);
        return;
      }

      const user = await registerUser(parsed.data, options.userRepository, hashPassword);
      setSessionCookie(response, user, options);
      response.status(201).json({ user });
    },
  );

  app.post('/api/auth/login', csrfProtection(options.csrfCookieName), async (request, response) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      sendValidationError(response, parsed.error.issues);
      return;
    }

    const user = await loginUser(parsed.data, options.userRepository, verifyPassword);
    setSessionCookie(response, user, options);
    response.status(200).json({ user });
  });

  app.post(
    '/api/auth/logout',
    csrfProtection(options.csrfCookieName),
    (request, response, next) => {
      if (request.cookies?.[options.cookieName]) {
        response.clearCookie(options.cookieName, getSessionCookieOptions(options.secureCookies));
      }
      next();
    },
    authenticate({ cookieName: options.cookieName, jwtSecret: options.jwtSecret }),
    (_request, response) => {
      response.status(200).json({ message: 'Logged out successfully.' });
    },
  );
}
