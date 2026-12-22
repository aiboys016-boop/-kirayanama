import { captureError } from '../config/monitoring.js';

export class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function notFound(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let status = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  // Mongoose validation
  if (err.name === 'ValidationError') {
    status = 422;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
  }
  // Duplicate key
  if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `Duplicate value for ${field}`;
  }
  // Optimistic-concurrency clash (double tap / two devices saving the same record)
  if (err.name === 'VersionError') {
    status = 409;
    message = 'This was just updated by another tap or device. Refresh to see the latest — nothing was saved twice.';
  }
  // Bad ObjectId
  if (err.name === 'CastError') {
    status = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  if (status >= 500) {
    console.error('💥', err);
    captureError(err, {
      method: req.method,
      url: req.originalUrl,
      orgId: req.user?.orgId?.toString(),
      userId: req.user?._id?.toString(),
    });
  }

  res.status(status).json({ success: false, message });
}

/** Wrap async route handlers so thrown errors hit errorHandler. */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
