import { validationResult } from 'express-validator';
import { AppError } from './errorHandler.js';

export function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const fields = {};
  for (const err of result.array({ onlyFirstError: true })) {
    const key = err.path || 'body';
    if (!fields[key]) {
      fields[key] = err.msg;
    }
  }

  return next(new AppError('Validation failed', 400, fields));
}
