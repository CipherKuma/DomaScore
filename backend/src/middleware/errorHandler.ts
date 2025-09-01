import { Request, Response, NextFunction } from 'express';

// Custom error classes
export class ApiError extends Error {
  public statusCode: number;
  public code: string;
  public details?: any;

  constructor(
    message: string,
    statusCode: number = 500,
    code: string = 'INTERNAL_ERROR',
    details?: any
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.name = 'ApiError';

    // Ensure the stack trace is captured
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends ApiError {
  constructor(message: string, details?: any) {
    super(message, 400, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

export class AuthenticationError extends ApiError {
  constructor(message: string = 'Authentication required') {
    super(message, 401, 'AUTHENTICATION_ERROR');
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends ApiError {
  constructor(message: string = 'Insufficient permissions') {
    super(message, 403, 'AUTHORIZATION_ERROR');
    this.name = 'AuthorizationError';
  }
}

export class NotFoundError extends ApiError {
  constructor(resource: string = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
    this.name = 'NotFoundError';
  }
}

export class RateLimitError extends ApiError {
  constructor(message: string = 'Rate limit exceeded') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
    this.name = 'RateLimitError';
  }
}

export class ServiceUnavailableError extends ApiError {
  constructor(service: string = 'Service') {
    super(`${service} is currently unavailable`, 503, 'SERVICE_UNAVAILABLE');
    this.name = 'ServiceUnavailableError';
  }
}

// Error response interface
interface ErrorResponse {
  error: string;
  message: string;
  code: string;
  statusCode: number;
  timestamp: string;
  requestId?: string;
  details?: any;
  stack?: string;
}

// Logger utility
const logger = {
  error: (message: string, meta?: any) => {
    console.error(`[ERROR] ${new Date().toISOString()} ${message}`, meta ? JSON.stringify(meta, null, 2) : '');
  },
  warn: (message: string, meta?: any) => {
    console.warn(`[WARN] ${new Date().toISOString()} ${message}`, meta ? JSON.stringify(meta, null, 2) : '');
  },
  info: (message: string, meta?: any) => {
    console.info(`[INFO] ${new Date().toISOString()} ${message}`, meta ? JSON.stringify(meta, null, 2) : '');
  },
};

// Generate request ID for tracking
const generateRequestId = (): string => {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

// Request ID middleware
export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const requestId = generateRequestId();
  req.headers['x-request-id'] = requestId;
  res.setHeader('X-Request-ID', requestId);
  next();
};

// Error classification
const classifyError = (error: Error): { statusCode: number; code: string; publicMessage: string } => {
  // Known API errors
  if (error instanceof ApiError) {
    return {
      statusCode: error.statusCode,
      code: error.code,
      publicMessage: error.message,
    };
  }

  // Database errors
  if (error.name === 'SequelizeConnectionError' || error.message.includes('connect ECONNREFUSED')) {
    return {
      statusCode: 503,
      code: 'DATABASE_UNAVAILABLE',
      publicMessage: 'Database service is temporarily unavailable',
    };
  }

  if (error.name === 'SequelizeValidationError') {
    return {
      statusCode: 400,
      code: 'DATABASE_VALIDATION_ERROR',
      publicMessage: 'Invalid data provided',
    };
  }

  // Network/timeout errors
  if (error.name === 'TimeoutError' || error.message.includes('timeout')) {
    return {
      statusCode: 408,
      code: 'REQUEST_TIMEOUT',
      publicMessage: 'Request timed out',
    };
  }

  if (error.name === 'NetworkError' || error.message.includes('ENOTFOUND') || error.message.includes('ECONNRESET')) {
    return {
      statusCode: 502,
      code: 'EXTERNAL_SERVICE_ERROR',
      publicMessage: 'External service is temporarily unavailable',
    };
  }

  // JSON parsing errors
  if (error instanceof SyntaxError && error.message.includes('JSON')) {
    return {
      statusCode: 400,
      code: 'INVALID_JSON',
      publicMessage: 'Invalid JSON format in request body',
    };
  }

  // Default to internal server error
  return {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    publicMessage: 'An internal server error occurred',
  };
};

// Main error handling middleware
export const errorHandler = (
  error: Error | ApiError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const requestId = req.headers['x-request-id'] as string;
  const { statusCode, code, publicMessage } = classifyError(error);

  // Log error details
  const errorMeta = {
    requestId,
    url: req.url,
    method: req.method,
    userAgent: req.get('User-Agent'),
    ip: req.ip,
    body: req.body,
    query: req.query,
    params: req.params,
    stackTrace: error.stack,
  };

  if (statusCode >= 500) {
    logger.error(`${error.name}: ${error.message}`, errorMeta);
  } else if (statusCode >= 400) {
    logger.warn(`${error.name}: ${error.message}`, errorMeta);
  }

  // Prepare error response
  const errorResponse: ErrorResponse = {
    error: publicMessage,
    message: publicMessage,
    code,
    statusCode,
    timestamp: new Date().toISOString(),
    requestId,
  };

  // Add details for client errors (4xx) if available
  if (statusCode < 500 && error instanceof ApiError && error.details) {
    errorResponse.details = error.details;
  }

  // Add stack trace in development mode
  if (process.env.NODE_ENV === 'development' && statusCode >= 500) {
    errorResponse.stack = error.stack;
  }

  // Set appropriate headers
  res.status(statusCode);
  res.setHeader('Content-Type', 'application/json');

  // Add CORS headers if needed
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Api-Key');
  }

  res.json(errorResponse);
};

// 404 handler
export const notFoundHandler = (req: Request, res: Response, next: NextFunction) => {
  const error = new NotFoundError(`Endpoint ${req.method} ${req.path}`);
  next(error);
};

// Async error wrapper
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Health check for error handling
export const errorHandlerHealthCheck = () => {
  return {
    status: 'healthy',
    middleware: 'error-handler',
    timestamp: new Date().toISOString(),
  };
};

// Error factory functions for common scenarios
export const createDomainNotFoundError = (domain: string) => {
  return new NotFoundError(`Domain '${domain}'`);
};

export const createInvalidDomainError = (domain: string, reason: string) => {
  return new ValidationError(`Invalid domain '${domain}': ${reason}`);
};

export const createServiceUnavailableError = (service: string) => {
  return new ServiceUnavailableError(service);
};

export const createRateLimitError = (limit: number, window: number) => {
  return new RateLimitError(`Rate limit exceeded: ${limit} requests per ${window} seconds`);
};

// Graceful shutdown handler
export const gracefulShutdownHandler = (server: any) => {
  const shutdown = (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);

    server.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });

    // Force shutdown after 10 seconds
    setTimeout(() => {
      logger.error('Could not close connections in time, forcefully shutting down');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // Handle uncaught exceptions
  process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', { error: error.message, stack: error.stack });
    process.exit(1);
  });

  // Handle unhandled promise rejections
  process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection at:', { promise, reason });
    process.exit(1);
  });
};

export default {
  ApiError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  RateLimitError,
  ServiceUnavailableError,
  errorHandler,
  notFoundHandler,
  asyncHandler,
  requestIdMiddleware,
};