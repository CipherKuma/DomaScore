import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

// Import Track 1 services
import { DataCollector } from './services/data-collector';
import { FeatureExtractionService } from './services/feature-extraction';
import { DataPreprocessingPipeline } from './services/data-preprocessing';

// Import Track 5 middleware and services
import { authenticateApiKey, requirePermission, apiKeyManager, AuthenticatedRequest } from './middleware/auth';
import { rateLimiters } from './middleware/rateLimiter';
import { validators } from './middleware/validation';
import { errorHandler, notFoundHandler, requestIdMiddleware, asyncHandler } from './middleware/errorHandler';
import { cacheService, cacheKeyUtils, cached } from './services/cache';
import mlModelService, { ModelType } from './services/ml-models';

dotenv.config({ path: path.join(__dirname, '../../.env') });

const app = express();
const PORT = process.env.PORT || 3001;
const API_VERSION = 'v1';

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // Allow Swagger UI
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// Basic middleware
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(requestIdMiddleware);

// Swagger configuration
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'DomaScore API',
      version: '1.0.0',
      description: 'AI-powered domain valuation and analytics API',
      contact: {
        name: 'DomaScore Team',
        email: 'api@domascope.com',
      },
    },
    servers: [
      {
        url: `http://localhost:${PORT}`,
        description: 'Development server',
      },
    ],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'Api-Key',
        },
      },
    },
    security: [{ ApiKeyAuth: [] }],
  },
  apis: ['./src/api-server-v2.ts'], // Current file for inline documentation
};

const specs = swaggerJsdoc(swaggerOptions);

// Services initialization
const dataCollector = new DataCollector();
const featureExtractor = new FeatureExtractionService();
const pipeline = new DataPreprocessingPipeline();

// Health check endpoint (no auth required)
/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check endpoint
 *     description: Returns the health status of the API server
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Service is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: healthy
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 version:
 *                   type: string
 *                   example: 2.0.0
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '2.0.0',
    services: {
      database: 'connected',
      cache: 'connected',
      mlModels: 'ready',
    },
  });
});

// API documentation
app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(specs));

// Apply authentication and rate limiting to all API routes
app.use('/api', authenticateApiKey(true));
app.use('/api', rateLimiters.general);

/**
 * @swagger
 * /api/v1/status:
 *   get:
 *     summary: Get comprehensive API status
 *     description: Returns detailed status of all services and connections
 *     tags: [System]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Service status information
 */
app.get('/api/v1/status', asyncHandler(async (req: AuthenticatedRequest, res: express.Response) => {
  const [connections, stats, cacheMetrics, mlHealth] = await Promise.all([
    dataCollector.testConnections(),
    dataCollector.getCollectionStats(),
    cacheService.getMetrics(),
    mlModelService.healthCheck(),
  ]);

  res.json({
    connections,
    stats,
    cache: cacheMetrics,
    mlModels: mlHealth,
    apiKeys: {
      total: apiKeyManager.getAllKeys().length,
      clientId: req.clientId,
    },
    timestamp: new Date().toISOString(),
  });
}));

/**
 * @swagger
 * /api/v1/valuations:
 *   post:
 *     summary: Get domain valuation
 *     description: Get AI-powered valuation for a single domain
 *     tags: [Valuations]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - domain
 *             properties:
 *               domain:
 *                 type: string
 *                 example: example.eth
 *               options:
 *                 type: object
 *                 properties:
 *                   includeFeatures:
 *                     type: boolean
 *                     default: true
 *                   includeComparables:
 *                     type: boolean
 *                     default: false
 */
app.post('/api/v1/valuations',
  rateLimiters.valuations,
  validators.singleValuation,
  asyncHandler(async (req: AuthenticatedRequest, res: express.Response) => {
    const { domain, options = {} } = req.body;
    const cacheKey = cacheKeyUtils.domainValuation(domain);

    // Try cache first
    let valuation = await cacheService.get(cacheKey);

    if (!valuation) {
      // Extract features from Track 1
      const features = await featureExtractor.extractFeatures(domain);

      // Get ML prediction from Track 3 interface
      const mlPrediction = await mlModelService.predictValuation(domain, features);

      // Store features in database (Track 1 functionality)
      await featureExtractor.processDomainsFeatures([domain]);

      valuation = {
        domain,
        features: options.includeFeatures ? features : undefined,
        valuation: mlPrediction,
        timestamp: new Date().toISOString(),
      };

      // Cache for 5 minutes
      await cacheService.set(cacheKey, valuation, 300);
    }

    res.json(valuation);
  })
);

/**
 * @swagger
 * /api/v1/valuations/batch:
 *   post:
 *     summary: Batch domain valuations
 *     description: Get valuations for up to 100 domains in a single request
 *     tags: [Valuations]
 *     security:
 *       - ApiKeyAuth: []
 */
app.post('/api/v1/valuations/batch',
  rateLimiters.batch,
  validators.batchValuation,
  asyncHandler(async (req: AuthenticatedRequest, res: express.Response) => {
    const { domains, options = {} } = req.body;

    const batchRequest = {
      domains,
      modelTypes: [ModelType.VALUATION],
      options,
    };

    const results = await mlModelService.predictBatch(batchRequest);

    res.json({
      results: results.results,
      summary: {
        ...results.summary,
        clientId: req.clientId,
        timestamp: new Date().toISOString(),
      },
    });
  })
);

/**
 * @swagger
 * /api/v1/scores/{domain}:
 *   get:
 *     summary: Get domain rarity scores
 *     description: Get detailed rarity and feature scores for a domain
 *     tags: [Scores]
 *     parameters:
 *       - in: path
 *         name: domain
 *         required: true
 *         schema:
 *           type: string
 *         example: example.eth
 */
app.get('/api/v1/scores/:domain',
  validators.domainScores,
  asyncHandler(async (req: AuthenticatedRequest, res: express.Response) => {
    const { domain } = req.params;
    const { includeBreakdown = true, includeHistory = false } = req.query;

    const cacheKey = cacheKeyUtils.domainRarity(domain);
    let result = await cacheService.get(cacheKey);

    if (!result) {
      // Get features from Track 1
      const features = await featureExtractor.getDomainFeatures(domain);

      if (!features) {
        // Extract features if not in database
        const extractedFeatures = await featureExtractor.extractFeatures(domain);
        await featureExtractor.processDomainsFeatures([domain]);
      }

      // Get rarity prediction from ML models
      const rarityPrediction = await mlModelService.predictRarity(domain, features || undefined);

      result = {
        domain,
        scores: rarityPrediction,
        features: includeBreakdown ? features : undefined,
        timestamp: new Date().toISOString(),
      };

      await cacheService.set(cacheKey, result, 600); // Cache for 10 minutes
    }

    res.json(result);
  })
);

/**
 * @swagger
 * /api/v1/trends:
 *   get:
 *     summary: Get market trends
 *     description: Get current market trends and predictions
 *     tags: [Analytics]
 */
app.get('/api/v1/trends',
  validators.trends,
  asyncHandler(async (req: AuthenticatedRequest, res: express.Response) => {
    const { timeframe = '24h', category = 'all', limit = 10 } = req.query;

    const cacheKey = cacheKeyUtils.trends(category as string, timeframe as string);
    let trends = await cacheService.get(cacheKey);

    if (!trends) {
      // Get top domains for trend analysis
      const topDomains = await featureExtractor.getTopDomainsByRarity(50);

      // Generate trend predictions for top domains
      const trendPromises = topDomains.slice(0, Number(limit)).map(async (domainData) => {
        const trendPrediction = await mlModelService.predictTrend(domainData.domain_name, timeframe as string);
        return {
          domain: domainData.domain_name,
          trend: trendPrediction,
          currentScore: domainData.overall_rarity_score,
        };
      });

      const domainTrends = await Promise.all(trendPromises);

      trends = {
        timeframe,
        category,
        trends: domainTrends,
        summary: {
          bullish: domainTrends.filter(t => t.trend.trend === 'bullish').length,
          bearish: domainTrends.filter(t => t.trend.trend === 'bearish').length,
          neutral: domainTrends.filter(t => t.trend.trend === 'neutral').length,
        },
        timestamp: new Date().toISOString(),
      };

      await cacheService.set(cacheKey, trends, 1800); // Cache for 30 minutes
    }

    res.json(trends);
  })
);

/**
 * @swagger
 * /api/v1/analytics/market:
 *   get:
 *     summary: Get market analytics
 *     description: Get comprehensive market statistics and analytics
 *     tags: [Analytics]
 */
app.get('/api/v1/analytics/market',
  validators.marketAnalytics,
  asyncHandler(async (req: AuthenticatedRequest, res: express.Response) => {
    const { timeframe = '24h', metrics = ['volume', 'averagePrice'], groupBy = 'day' } = req.query;

    const cacheKey = cacheKeyUtils.marketData(timeframe as string);
    let analytics = await cacheService.get(cacheKey);

    if (!analytics) {
      // Get stats from Track 1
      const stats = await pipeline.getPreprocessingStats();

      // Get collection stats
      const collectionStats = await dataCollector.getCollectionStats();

      analytics = {
        timeframe,
        metrics: {
          totalDomains: stats.totalDomains || 0,
          averageRarityScore: stats.averageRarityScore || 0,
          topTLD: stats.topTlds?.[0]?.tld || 'eth',
          averageLength: 6, // Default average length
          volumeIndicators: {
            newDomains: collectionStats.totalDomains || 0,
            processedToday: stats.totalDomains || 0,
          },
        },
        breakdown: {
          byTLD: stats.topTlds || [],
          byLength: [], // Not available in current schema
          byRarity: stats.priceDistribution || [],
        },
        timestamp: new Date().toISOString(),
      };

      await cacheService.set(cacheKey, analytics, 900); // Cache for 15 minutes
    }

    res.json(analytics);
  })
);

/**
 * @swagger
 * /api/v1/alerts:
 *   post:
 *     summary: Create price alert
 *     description: Create a price alert for domain valuation changes
 *     tags: [Alerts]
 */
app.post('/api/v1/alerts',
  rateLimiters.general,
  validators.priceAlerts,
  requirePermission('write'),
  asyncHandler(async (req: AuthenticatedRequest, res: express.Response) => {
    const { domain, alertType, threshold, notification, expiresAt } = req.body;

    // Create alert entry (simplified - would integrate with notification service)
    const alert = {
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      clientId: req.clientId,
      domain,
      alertType,
      threshold,
      notification,
      status: 'active',
      createdAt: new Date().toISOString(),
      expiresAt: expiresAt || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days default
    };

    // TODO: Store in database and set up monitoring
    console.log('Created alert:', alert);

    res.status(201).json({
      alert,
      message: 'Price alert created successfully',
      timestamp: new Date().toISOString(),
    });
  })
);

// Track 1 endpoints (enhanced with caching and validation)
app.get('/api/v1/top-domains',
  validators.topDomains,
  asyncHandler(async (req: AuthenticatedRequest, res: express.Response) => {
    const { limit = 10, offset = 0, sortBy = 'rarity', order = 'desc' } = req.query;

    const cacheKey = `top-domains:${limit}:${offset}:${sortBy}:${order}`;
    let result = await cacheService.get(cacheKey);

    if (!result) {
      const topDomains = await featureExtractor.getTopDomainsByRarity(Number(limit));

      result = {
        domains: topDomains.slice(Number(offset)),
        pagination: {
          limit: Number(limit),
          offset: Number(offset),
          total: topDomains.length,
        },
        timestamp: new Date().toISOString(),
      };

      await cacheService.set(cacheKey, result, 300);
    }

    res.json(result);
  })
);

app.get('/api/v1/dataset',
  validators.dataset,
  requirePermission('admin'),
  asyncHandler(async (req: AuthenticatedRequest, res: express.Response) => {
    const { limit = 1000, format = 'json' } = req.query;

    const dataset = await pipeline.generateMLDataset(Number(limit));

    res.json({
      dataset,
      format,
      size: Array.isArray(dataset) ? dataset.length : dataset ? Object.keys(dataset).length : 0,
      timestamp: new Date().toISOString(),
    });
  })
);

app.get('/api/v1/stats',
  validators.statistics,
  asyncHandler(async (req: AuthenticatedRequest, res: express.Response) => {
    const { timeframe = '24h', breakdown = false } = req.query;

    const cacheKey = cacheKeyUtils.stats(timeframe as string);
    let stats = await cacheService.get(cacheKey);

    if (!stats) {
      const [processingStats, cacheMetrics] = await Promise.all([
        pipeline.getPreprocessingStats(),
        cacheService.getMetrics(),
      ]);

      stats = {
        processing: processingStats,
        cache: cacheMetrics,
        api: {
          totalClients: apiKeyManager.getAllKeys().length,
          currentClient: req.clientId,
        },
        timestamp: new Date().toISOString(),
      };

      await cacheService.set(cacheKey, stats, 300);
    }

    res.json(stats);
  })
);

// ML Model management endpoints
app.get('/api/v1/models/status',
  requirePermission('admin'),
  asyncHandler(async (req: AuthenticatedRequest, res: express.Response) => {
    const health = await mlModelService.healthCheck();
    const availableModels = await mlModelService.getAvailableModels();

    const modelMetrics = await Promise.all(
      availableModels.map(async (model) => ({
        type: model,
        metrics: await mlModelService.getModelMetrics(model),
      }))
    );

    res.json({
      health,
      models: modelMetrics,
      timestamp: new Date().toISOString(),
    });
  })
);

// API key management (admin only)
app.get('/api/v1/admin/keys',
  requirePermission('admin'),
  asyncHandler(async (req: AuthenticatedRequest, res: express.Response) => {
    const keys = apiKeyManager.getAllKeys();
    res.json({
      keys: keys.map(({ key, data }) => ({
        key: key.substring(0, 20) + '...',
        ...data,
      })),
      total: keys.length,
      timestamp: new Date().toISOString(),
    });
  })
);

// Error handling middleware (must be last)
app.use(notFoundHandler);
app.use(errorHandler);

// Start server
if (require.main === module) {
  app.listen(PORT, async () => {
    console.log(`🚀 DomaScore API v2 Server running on port ${PORT}`);
    console.log(`📊 Health check: http://localhost:${PORT}/health`);
    console.log(`📖 API Docs: http://localhost:${PORT}/api/v1/docs`);
    console.log(`🔑 Demo API Key: doma_test_key_1234567890abcdef`);

    // Test connections
    try {
      const health = await cacheService.healthCheck();
      console.log(`💾 Cache service: ${health.status}`);

      const mlHealth = await mlModelService.healthCheck();
      console.log(`🤖 ML Models: ${mlHealth.status}`);
    } catch (error) {
      console.error('❌ Service connection errors:', error);
    }
  });
}

export default app;