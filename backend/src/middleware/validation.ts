import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';

interface ValidationSchemas {
  body?: Joi.ObjectSchema;
  query?: Joi.ObjectSchema;
  params?: Joi.ObjectSchema;
}

// Domain validation helpers
const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

const domainSchema = Joi.string()
  .pattern(domainRegex)
  .min(1)
  .max(253)
  .required()
  .messages({
    'string.pattern.base': 'Domain name must be a valid domain format',
    'string.empty': 'Domain name cannot be empty',
    'string.min': 'Domain name must be at least 1 character long',
    'string.max': 'Domain name cannot exceed 253 characters',
  });

// Common validation schemas
export const validationSchemas = {
  // Domain valuation endpoints
  singleValuation: {
    body: Joi.object({
      domain: domainSchema,
      options: Joi.object({
        includeFeatures: Joi.boolean().default(true),
        includeComparables: Joi.boolean().default(false),
        confidenceLevel: Joi.number().min(0.1).max(0.99).default(0.95),
      }).optional(),
    }),
  },

  batchValuation: {
    body: Joi.object({
      domains: Joi.array()
        .items(domainSchema)
        .min(1)
        .max(100)
        .unique()
        .required()
        .messages({
          'array.min': 'At least one domain is required',
          'array.max': 'Maximum 100 domains allowed per batch',
          'array.unique': 'Duplicate domains are not allowed',
        }),
      options: Joi.object({
        includeFeatures: Joi.boolean().default(true),
        includeComparables: Joi.boolean().default(false),
        confidenceLevel: Joi.number().min(0.1).max(0.99).default(0.95),
        failFast: Joi.boolean().default(false),
      }).optional(),
    }),
  },

  // Domain scores endpoint
  domainScores: {
    params: Joi.object({
      domain: domainSchema,
    }),
    query: Joi.object({
      includeBreakdown: Joi.boolean().default(true),
      includeHistory: Joi.boolean().default(false),
    }),
  },

  // Top domains endpoint
  topDomains: {
    query: Joi.object({
      limit: Joi.number().integer().min(1).max(100).default(10),
      offset: Joi.number().integer().min(0).default(0),
      sortBy: Joi.string().valid('rarity', 'premium', 'length', 'created').default('rarity'),
      order: Joi.string().valid('asc', 'desc').default('desc'),
      tld: Joi.string().optional(),
      minLength: Joi.number().integer().min(1).max(63).optional(),
      maxLength: Joi.number().integer().min(1).max(63).optional(),
    }),
  },

  // Trends endpoint
  trends: {
    query: Joi.object({
      timeframe: Joi.string().valid('1h', '24h', '7d', '30d', '90d').default('24h'),
      category: Joi.string().valid('all', 'premium', 'common', 'short', 'long').default('all'),
      limit: Joi.number().integer().min(1).max(50).default(10),
      includePredictions: Joi.boolean().default(false),
    }),
  },

  // Market analytics endpoint
  marketAnalytics: {
    query: Joi.object({
      timeframe: Joi.string().valid('1h', '24h', '7d', '30d', '90d').default('24h'),
      metrics: Joi.array()
        .items(Joi.string().valid('volume', 'averagePrice', 'medianPrice', 'totalSales', 'uniqueBuyers'))
        .default(['volume', 'averagePrice']),
      groupBy: Joi.string().valid('hour', 'day', 'week').default('day'),
    }),
  },

  // Price alerts endpoint
  priceAlerts: {
    body: Joi.object({
      domain: domainSchema,
      alertType: Joi.string().valid('price_increase', 'price_decrease', 'availability').required(),
      threshold: Joi.object({
        value: Joi.number().positive().required(),
        currency: Joi.string().valid('ETH', 'USD').default('ETH'),
        percentage: Joi.number().min(1).max(100).optional(),
      }).required(),
      notification: Joi.object({
        email: Joi.string().email().optional(),
        webhook: Joi.string().uri().optional(),
      }).or('email', 'webhook').required(),
      expiresAt: Joi.date().greater('now').optional(),
    }),
  },

  // Dataset generation endpoint
  dataset: {
    query: Joi.object({
      limit: Joi.number().integer().min(10).max(10000).default(1000),
      format: Joi.string().valid('json', 'csv').default('json'),
      includeFeatures: Joi.boolean().default(true),
      minRarity: Joi.number().min(0).max(100).optional(),
      maxRarity: Joi.number().min(0).max(100).optional(),
    }),
  },

  // Statistics endpoint
  statistics: {
    query: Joi.object({
      timeframe: Joi.string().valid('1h', '24h', '7d', '30d', 'all').default('24h'),
      breakdown: Joi.boolean().default(false),
    }),
  },
};

// Validation middleware factory
export const validate = (schemas: ValidationSchemas) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const errors: { [key: string]: string } = {};

    // Validate body
    if (schemas.body) {
      const { error } = schemas.body.validate(req.body, {
        abortEarly: false,
        allowUnknown: false,
        stripUnknown: true,
      });

      if (error) {
        errors.body = error.details.map(detail => detail.message).join(', ');
      } else {
        // Apply validated and sanitized data back to request
        req.body = schemas.body.validate(req.body, { stripUnknown: true }).value;
      }
    }

    // Validate query parameters
    if (schemas.query) {
      const { error, value } = schemas.query.validate(req.query, {
        abortEarly: false,
        allowUnknown: false,
        stripUnknown: true,
      });

      if (error) {
        errors.query = error.details.map(detail => detail.message).join(', ');
      } else {
        req.query = value;
      }
    }

    // Validate path parameters
    if (schemas.params) {
      const { error, value } = schemas.params.validate(req.params, {
        abortEarly: false,
        allowUnknown: false,
        stripUnknown: true,
      });

      if (error) {
        errors.params = error.details.map(detail => detail.message).join(', ');
      } else {
        req.params = value;
      }
    }

    // If there are validation errors, return them
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        error: 'Validation failed',
        message: 'The request contains invalid data',
        code: 'VALIDATION_ERROR',
        details: errors,
        timestamp: new Date().toISOString(),
      });
    }

    next();
  };
};

// Utility function to validate domain name
export const validateDomainName = (domain: string): { valid: boolean; error?: string } => {
  const { error } = domainSchema.validate(domain);
  return {
    valid: !error,
    error: error?.details[0]?.message,
  };
};

// Pre-configured validation middleware for common endpoints
export const validators = {
  singleValuation: validate(validationSchemas.singleValuation),
  batchValuation: validate(validationSchemas.batchValuation),
  domainScores: validate(validationSchemas.domainScores),
  topDomains: validate(validationSchemas.topDomains),
  trends: validate(validationSchemas.trends),
  marketAnalytics: validate(validationSchemas.marketAnalytics),
  priceAlerts: validate(validationSchemas.priceAlerts),
  dataset: validate(validationSchemas.dataset),
  statistics: validate(validationSchemas.statistics),
};

export default { validate, validators, validateDomainName, validationSchemas };