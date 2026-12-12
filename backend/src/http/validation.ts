import type { Response } from 'express';

export function sendValidationError(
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
