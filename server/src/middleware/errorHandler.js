import { env } from '../config/env.js';

export class AppError extends Error {
  constructor(message, statusCode = 500, fields = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.fields = fields;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      message: 'Resource not found',
    },
  });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let fields = err.fields;

  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    fields = {};
    for (const [key, val] of Object.entries(err.errors || {})) {
      fields[key] = val.message;
    }
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid identifier';
  } else if (err.code === 11000) {
    statusCode = 409;
    message = 'Duplicate resource';
    fields = {};
    for (const key of Object.keys(err.keyPattern || {})) {
      fields[key] = 'Already exists';
    }
  } else if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      statusCode = 413;
      message = 'Image exceeds 3 MB limit';
    } else if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      statusCode = 400;
      message = 'Up to 3 images are allowed';
    } else {
      statusCode = 400;
      message = err.message;
    }
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Request body is not valid JSON';
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request payload too large';
  }

  if (statusCode >= 500) {
    if (env.IS_PROD) {
      console.error(`[500] ${req.method} ${req.path}: ${err.message}\n${err.stack || ''}`);
      message = 'Internal server error';
      fields = undefined;
    } else {
      console.error(err);
    }
  }

  const payload = {
    error: {
      message,
    },
  };
  if (fields && Object.keys(fields).length > 0) {
    payload.error.fields = fields;
  }

  return res.status(statusCode).json(payload);
}
