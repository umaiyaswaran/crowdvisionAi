import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { hasNoSqlOperators } from '../utils/sanitize.ts';

export function asyncHandler(handler: RequestHandler): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export function blockNoSqlInjection(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (
    hasNoSqlOperators(req.body) ||
    hasNoSqlOperators(req.query) ||
    hasNoSqlOperators(req.params)
  ) {
    res.status(400).json({
      success: false,
      message: 'Invalid query operators detected in request payload.',
    });
    return;
  }
  next();
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('[API Error]', err.message);
  const status = err.message.includes('MongoDB is temporarily unavailable')
    ? 503
    : err.message.includes('Unsupported') || err.message.includes('Invalid')
      ? 400
      : 500;
  res.status(status).json({
    success: false,
    message: err.message || 'Internal server error',
  });
}
