import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { DataCollector } from './services/data-collector';
import { FeatureExtractionService } from './services/feature-extraction';
import { DataPreprocessingPipeline } from './services/data-preprocessing';
import { pool } from './utils/db-setup';

dotenv.config({ path: path.join(__dirname, '../../.env') });

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Services
const dataCollector = new DataCollector();
const featureExtractor = new FeatureExtractionService();
const pipeline = new DataPreprocessingPipeline();

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// API status endpoint
app.get('/api/v1/status', async (req, res) => {
  try {
    const connections = await dataCollector.testConnections();
    const stats = await dataCollector.getCollectionStats();

    res.json({
      connections,
      stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get API status',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Domain valuation endpoint
app.post('/api/v1/valuations', async (req, res) => {
  try {
    const { domain } = req.body;

    if (!domain) {
      return res.status(400).json({ error: 'Domain name is required' });
    }

    // Extract features
    const features = await featureExtractor.extractFeatures(domain);

    // Store features in database
    await featureExtractor.processDomainsFeatures([domain]);

    // Get stored features
    const existingFeatures = await featureExtractor.getDomainFeatures(domain);

    return res.json({
      domain,
      features: existingFeatures || features,
      valuation: {
        rarity_score: features.overall_rarity_score,
        premium_score: features.premium_score,
        estimated_value_range: {
          min: features.overall_rarity_score * 0.01, // Simple valuation logic
          max: features.overall_rarity_score * 0.05,
          currency: 'ETH',
        },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return res.status(500).json({
      error: 'Failed to get domain valuation',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Batch valuation endpoint
app.post('/api/v1/valuations/batch', async (req, res) => {
  try {
    const { domains } = req.body;

    if (!domains || !Array.isArray(domains)) {
      return res.status(400).json({ error: 'Domains array is required' });
    }

    if (domains.length > 100) {
      return res.status(400).json({ error: 'Maximum 100 domains per batch' });
    }

    const results = [];

    for (const domain of domains) {
      try {
        const features = await featureExtractor.extractFeatures(domain);
        results.push({
          domain,
          features,
          valuation: {
            rarity_score: features.overall_rarity_score,
            premium_score: features.premium_score,
            estimated_value_range: {
              min: features.overall_rarity_score * 0.01,
              max: features.overall_rarity_score * 0.05,
              currency: 'ETH',
            },
          },
        });
      } catch (error) {
        results.push({
          domain,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return res.json({
      results,
      total: domains.length,
      successful: results.filter(r => !r.error).length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return res.status(500).json({
      error: 'Failed to process batch valuation',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Get domain features endpoint
app.get('/api/v1/scores/:domain', async (req, res) => {
  try {
    const { domain } = req.params;
    const features = await featureExtractor.getDomainFeatures(domain);

    if (!features) {
      return res.status(404).json({ error: 'Domain not found' });
    }

    return res.json({
      domain,
      features,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return res.status(500).json({
      error: 'Failed to get domain features',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Get top domains by rarity
app.get('/api/v1/top-domains', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const topDomains = await featureExtractor.getTopDomainsByRarity(limit);

    res.json({
      domains: topDomains,
      total: topDomains.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get top domains',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Search domains with filters
app.get('/api/v1/domains/search', async (req, res) => {
  try {
    const filters = {
      query: req.query.q as string,
      tld: req.query.tld as string,
      minLength: req.query.minLength ? parseInt(req.query.minLength as string) : undefined,
      maxLength: req.query.maxLength ? parseInt(req.query.maxLength as string) : undefined,
      sortBy: req.query.sortBy as string,
      sortOrder: (req.query.sortOrder as 'ASC' | 'DESC') || 'DESC',
      limit: parseInt(req.query.limit as string) || 50,
      offset: parseInt(req.query.offset as string) || 0,
    };

    const result = await featureExtractor.searchDomains(filters);

    res.json({
      domains: result.domains,
      total: result.total,
      page: Math.floor(filters.offset / filters.limit) + 1,
      pages: Math.ceil(result.total / filters.limit),
      filters,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to search domains',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Generate ML dataset endpoint
app.get('/api/v1/dataset', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 100;
    const dataset = await pipeline.generateMLDataset(limit);

    res.json({
      dataset,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to generate dataset',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Collection stats endpoint
app.get('/api/v1/stats', async (req, res) => {
  try {
    const stats = await pipeline.getPreprocessingStats();

    res.json({
      stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get statistics',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Start data collection endpoint
app.post('/api/v1/collect', async (req, res) => {
  try {
    const { maxDomains = 100, batchSize = 50 } = req.body;

    // Run collection in background (don't wait for completion)
    pipeline.runPipeline(maxDomains, batchSize)
      .then(result => {
        console.log('Background collection completed:', result);
      })
      .catch(error => {
        console.error('Background collection failed:', error);
      });

    res.json({
      message: 'Data collection started',
      maxDomains,
      batchSize,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to start data collection',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Portfolio endpoints
app.get('/api/v1/portfolio/:address', async (req, res) => {
  try {
    const { address } = req.params;
    const { limit = 50 } = req.query;

    // Validate wallet address format
    if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
      return res.status(400).json({
        error: 'Invalid wallet address',
        message: 'Please provide a valid Ethereum wallet address',
      });
    }

    // Get user's current domain holdings (latest purchases where they are still the owner)
    const portfolioResult = await pool.query(`
      WITH latest_sales AS (
        SELECT DISTINCT ON (domain_name)
          domain_name,
          sale_price,
          currency,
          sale_date,
          buyer_address,
          seller_address,
          tx_hash
        FROM domain_sales
        ORDER BY domain_name, sale_date DESC
      )
      SELECT
        ls.domain_name,
        ls.sale_price as cost,
        ls.currency,
        ls.sale_date as acquired_date,
        ls.tx_hash,
        df.length,
        df.tld,
        df.tld_category as category,
        df.overall_rarity_score,
        df.premium_score,
        CASE
          WHEN df.overall_rarity_score >= 90 THEN 'low'
          WHEN df.overall_rarity_score >= 70 THEN 'medium'
          ELSE 'high'
        END as risk_level
      FROM latest_sales ls
      LEFT JOIN domain_features df ON ls.domain_name = df.domain_name
      WHERE ls.buyer_address = $1
      ORDER BY ls.sale_date DESC
      LIMIT $2
    `, [address.toLowerCase(), limit]);

    const domains = portfolioResult.rows;

    // Calculate portfolio statistics
    let totalCost = 0;
    let totalCurrentValue = 0;
    const categoryCount: { [key: string]: number } = {};
    const riskCount: { low: number; medium: number; high: number } = { low: 0, medium: 0, high: 0 };

    for (const domain of domains) {
      totalCost += parseFloat(domain.cost || '0');
      // Simulate current value (in production, would get from market data)
      const currentValue = parseFloat(domain.cost || '0') * (0.8 + Math.random() * 0.8);
      totalCurrentValue += currentValue;
      domain.current_value = currentValue.toFixed(6);
      domain.change_percent = (((currentValue - parseFloat(domain.cost || '0')) / parseFloat(domain.cost || '0')) * 100).toFixed(1);

      // Count categories
      const category = domain.category || 'other';
      categoryCount[category] = (categoryCount[category] || 0) + 1;

      // Count risk levels
      const riskLevel = domain.risk_level as 'low' | 'medium' | 'high';
      if (riskLevel in riskCount) {
        riskCount[riskLevel] = (riskCount[riskLevel] || 0) + 1;
      }
    }

    const portfolioStats = {
      totalDomains: domains.length,
      totalCost: totalCost.toFixed(6),
      totalCurrentValue: totalCurrentValue.toFixed(6),
      totalChange: totalCost > 0 ? (((totalCurrentValue - totalCost) / totalCost) * 100).toFixed(1) : '0',
      avgScore: domains.length > 0 ? (domains.reduce((sum: number, d: any) => sum + (d.overall_rarity_score || 0), 0) / domains.length).toFixed(1) : '0',
      categoryDistribution: categoryCount,
      riskDistribution: riskCount,
      bestPerformer: domains.sort((a: any, b: any) => parseFloat(b.change_percent) - parseFloat(a.change_percent))[0]?.domain_name || null
    };

    return res.json({
      address,
      stats: portfolioStats,
      domains,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Portfolio query error:', error);
    return res.status(500).json({
      error: 'Failed to fetch portfolio',
      message: error instanceof Error ? error.message : 'Database error',
    });
  }
});

// Get portfolio statistics only
app.get('/api/v1/portfolio/:address/stats', async (req, res) => {
  try {
    const { address } = req.params;

    if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
      return res.status(400).json({
        error: 'Invalid wallet address',
        message: 'Please provide a valid Ethereum wallet address',
      });
    }

    const statsResult = await pool.query(`
      WITH latest_sales AS (
        SELECT DISTINCT ON (domain_name)
          domain_name,
          sale_price,
          currency,
          sale_date,
          buyer_address
        FROM domain_sales
        ORDER BY domain_name, sale_date DESC
      ),
      user_domains AS (
        SELECT
          ls.domain_name,
          ls.sale_price,
          df.overall_rarity_score,
          df.tld_category
        FROM latest_sales ls
        LEFT JOIN domain_features df ON ls.domain_name = df.domain_name
        WHERE ls.buyer_address = $1
      )
      SELECT
        COUNT(*) as total_domains,
        SUM(sale_price) as total_cost,
        AVG(overall_rarity_score) as avg_score,
        COUNT(CASE WHEN tld_category = 'web3' THEN 1 END) as web3_domains,
        COUNT(CASE WHEN tld_category = 'tech' THEN 1 END) as tech_domains,
        COUNT(CASE WHEN tld_category = 'gaming' THEN 1 END) as gaming_domains
      FROM user_domains
    `, [address.toLowerCase()]);

    const stats = statsResult.rows[0];

    return res.json({
      address,
      totalDomains: parseInt(stats.total_domains || '0'),
      totalCost: (parseFloat(stats.total_cost || '0')).toFixed(6),
      avgScore: (parseFloat(stats.avg_score || '0')).toFixed(1),
      categoryBreakdown: {
        web3: parseInt(stats.web3_domains || '0'),
        tech: parseInt(stats.tech_domains || '0'),
        gaming: parseInt(stats.gaming_domains || '0'),
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Portfolio stats query error:', error);
    return res.status(500).json({
      error: 'Failed to fetch portfolio stats',
      message: error instanceof Error ? error.message : 'Database error',
    });
  }
});

// Get user's transaction history
app.get('/api/v1/portfolio/:address/transactions', async (req, res) => {
  try {
    const { address } = req.params;
    const { limit = 20, type = 'all' } = req.query;

    if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
      return res.status(400).json({
        error: 'Invalid wallet address',
        message: 'Please provide a valid Ethereum wallet address',
      });
    }

    let whereClause = '';
    const params = [address.toLowerCase()];

    if (type === 'purchases') {
      whereClause = 'WHERE buyer_address = $1';
    } else if (type === 'sales') {
      whereClause = 'WHERE seller_address = $1';
    } else {
      whereClause = 'WHERE buyer_address = $1 OR seller_address = $1';
    }

    params.push(limit as string);

    const transactionsResult = await pool.query(`
      SELECT
        id,
        domain_name,
        sale_price,
        currency,
        sale_date,
        tx_hash,
        seller_address,
        buyer_address,
        CASE
          WHEN buyer_address = $1 THEN 'purchase'
          WHEN seller_address = $1 THEN 'sale'
          ELSE 'unknown'
        END as transaction_type
      FROM domain_sales
      ${whereClause}
      ORDER BY sale_date DESC
      LIMIT $2
    `, params);

    return res.json({
      address,
      transactions: transactionsResult.rows,
      count: transactionsResult.rows.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Transaction history query error:', error);
    return res.status(500).json({
      error: 'Failed to fetch transaction history',
      message: error instanceof Error ? error.message : 'Database error',
    });
  }
});

// Error handling middleware
app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', error);
  res.status(500).json({
    error: 'Internal server error',
    message: error.message,
    timestamp: new Date().toISOString(),
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Endpoint not found',
    path: req.path,
    method: req.method,
    timestamp: new Date().toISOString(),
  });
});

// Start server
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 DomaScore API Server running on port ${PORT}`);
    console.log(`📊 Health check: http://localhost:${PORT}/health`);
    console.log(`📈 API Status: http://localhost:${PORT}/api/v1/status`);
  });
}

export default app;