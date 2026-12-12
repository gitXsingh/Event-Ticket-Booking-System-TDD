import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { errorHandler } from './middleware/error-handler.js';
import { registerAuthRoutes } from './modules/auth/auth.routes.js';
import type { UserRepository } from './modules/auth/user.repository.js';

type DatabaseHealthClient = {
  $queryRaw: (query: TemplateStringsArray) => Promise<unknown>;
};

type AppOptions = {
  database: DatabaseHealthClient;
  userRepository?: UserRepository;
  jwtSecret?: string;
  cookieName?: string;
  csrfCookieName?: string;
  secureCookies?: boolean;
};

export function createApp(options: AppOptions) {
  const app = express();

  app.use(helmet());
  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/health', async (_request, response) => {
    await options.database.$queryRaw`SELECT 1`;
    response.status(200).json({ status: 'ok', database: 'up' });
  });

  if (options.userRepository && options.jwtSecret) {
    registerAuthRoutes(app, {
      userRepository: options.userRepository,
      jwtSecret: options.jwtSecret,
      cookieName: options.cookieName ?? 'event_ticket_session',
      csrfCookieName: options.csrfCookieName ?? 'event_ticket_csrf',
      secureCookies: options.secureCookies ?? false,
    });
  }

  app.use(errorHandler);

  return app;
}
