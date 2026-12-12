# Event Ticket Booking System

Full-stack event ticket booking system built with TypeScript, Express, PostgreSQL, Prisma, React,
Tailwind CSS, Vitest, Supertest, React Testing Library, and Playwright.

## Development status

This repository currently contains the approved product specifications and the initial application
tooling/database skeleton. Authentication, event management, and booking behavior are intentionally
not implemented yet.

## Quick start

```powershell
docker compose up -d postgres
Copy-Item backend/.env.example backend/.env
npm install
npm run db:migrate --workspace backend
npm run dev --workspace backend
npm run dev --workspace frontend
```

Run quality checks from the repository root:

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
```

See [docs/local-development.md](docs/local-development.md) for database, testing, and cookie/CSRF
configuration details.
