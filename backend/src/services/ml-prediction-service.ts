import { MLTrainingPipelineService } from './ml-training-pipeline';
import { MLFeatureEngineeringService } from './ml-feature-engineering';
import { RandomForestModelService } from './ml-random-forest';
import { NeuralNetworkModelService } from './ml-neural-network';
import { RarityScoringService } from './ml-rarity-scoring';
import { FeatureExtractionService } from './feature-extraction';
import { DomainFeatures } from '../types/domain';
import NodeCache from 'node-cache';
import * as fs from 'fs';
import * as path from 'path';

export interface PredictionRequest {
  domain: string;
  includeBreakdown?: boolean;
  includeConfidence?: boolean;
  useCache?: boolean;
}

export interface BatchPredictionRequest {
  domains: string[];
  includeBreakdown?: boolean;
  includeConfidence?: boolean;
  useCache?: boolean;
  maxConcurrency?: number;
}

export interface PredictionResponse {
  domain: string;
  valuation: {
    estimatedValue: number;
    valueRange: {
      min: number;
      max: number;
      currency: string;
    };
    rarityScore: number;
    confidence: number;
  };
  models: {
    randomForest?: number;
    neuralNetwork?: number;
    consensus?: number;
  };
  rarity?: any;
  breakdown?: any;
  processingTime: number;
  timestamp: string;
  cached: boolean;
}

export interface BatchPredictionResponse {
  results: PredictionResponse[];
  summary: {
    total: number;
    successful: number;
    failed: number;
    averageProcessingTime: number;
    cacheHitRate: number;
  };
  timestamp: string;
}

export interface ModelStatus {
  randomForest: {
    loaded: boolean;
    ready: boolean;
    lastTrained?: string;
  };
  neuralNetwork: {
    loaded: boolean;
    ready: boolean;
    lastTrained?: string;
  };
  featureExtractor: {
    ready: boolean;
  };
  rarityScorer: {
    ready: boolean;
  };
  overallStatus: 'ready' | 'partial' | 'not_ready';
}

export class MLPredictionService {
  private trainingPipeline: MLTrainingPipelineService;
  private featureEngineer: MLFeatureEngineeringService;
  private randomForest: RandomForestModelService;
  private neuralNetwork: NeuralNetworkModelService;
  private rarityScorer: RarityScoringService;
  private featureExtractor: FeatureExtractionService;
  private cache: NodeCache;
  private isInitialized: boolean = false;
  private modelsPath: string;

  // Performance monitoring
  private predictionStats = {
    totalPredictions: 0,
    averageResponseTime: 0,
    cacheHitRate: 0,
    errorRate: 0
  };

  constructor(modelsPath?: string, cacheConfig?: { stdTTL: number; checkperiod: number }) {
    this.modelsPath = modelsPath || path.join(__dirname, '../models');

    // Initialize cache with 5-minute TTL by default
    this.cache = new NodeCache({
      stdTTL: cacheConfig?.stdTTL || 300,
      checkperiod: cacheConfig?.checkperiod || 60,
      useClones: false
    });

    // Initialize services
    this.trainingPipeline = new MLTrainingPipelineService({
      modelOutputPath: this.modelsPath
    });

    this.featureEngineer = new MLFeatureEngineeringService();
    this.randomForest = new RandomForestModelService();
    this.neuralNetwork = new NeuralNetworkModelService();
    this.rarityScorer = new RarityScoringService();
    this.featureExtractor = new FeatureExtractionService();
  }

  /**
   * Initialize the prediction service
   */
  async initialize(): Promise<void> {
    try {
      console.log('🚀 Initializing ML Prediction Service...');

      // Check if models exist, if not train them
      const modelsExist = await this.checkModelsExist();

      if (!modelsExist) {
        console.log('🔄 No trained models found. Training new models...');
        await this.trainingPipeline.runFullPipeline();
      } else {
        console.log('📦 Loading existing models...');
        await this.loadModels();
      }

      // Load dataset for feature engineering
      await this.featureEngineer.loadDataset();

      this.isInitialized = true;
      console.log('✅ ML Prediction Service initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize ML Prediction Service:', error);
      throw new Error(`Initialization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Predict domain valuation
   */
  async predict(request: PredictionRequest): Promise<PredictionResponse> {
    const startTime = Date.now();

    try {
      if (!this.isInitialized) {
        throw new Error('Service not initialized. Call initialize() first.');
      }

      // Check cache first
      const cacheKey = `prediction:${request.domain}:${JSON.stringify(request)}`;
      let cached = false;

      if (request.useCache !== false) {
        const cachedResult = this.cache.get<PredictionResponse>(cacheKey);
        if (cachedResult) {
          this.updateStats(Date.now() - startTime, true, false);
          return { ...cachedResult, cached: true };
        }
      }

      // Extract features for the domain
      console.log(`🔍 Extracting features for domain: ${request.domain}`);
      const domainFeatures = await this.featureExtractor.extractFeatures(request.domain);

      // Get ML predictions
      const mlPredictions = await this.trainingPipeline.predictDomainValue(domainFeatures);

      // Get rarity analysis
      const rarityReport = this.rarityScorer.generateRarityReport(domainFeatures);

      // Calculate final valuation
      const consensus = mlPredictions.consensus || mlPredictions.randomForest || mlPredictions.neuralNetwork || 0;
      const valuation = this.calculateValuation(consensus, rarityReport.breakdown.totalScore);

      const processingTime = Date.now() - startTime;

      const response: PredictionResponse = {
        domain: request.domain,
        valuation: {
          estimatedValue: valuation.estimated,
          valueRange: valuation.range,
          rarityScore: rarityReport.breakdown.totalScore,
          confidence: mlPredictions.confidence
        },
        models: {
          randomForest: mlPredictions.randomForest,
          neuralNetwork: mlPredictions.neuralNetwork,
          consensus: mlPredictions.consensus
        },
        rarity: request.includeBreakdown ? rarityReport : undefined,
        breakdown: request.includeBreakdown ? rarityReport.breakdown : undefined,
        processingTime,
        timestamp: new Date().toISOString(),
        cached
      };

      // Cache the result
      if (request.useCache !== false) {
        this.cache.set(cacheKey, response);
      }

      this.updateStats(processingTime, false, false);

      console.log(`✅ Prediction completed for ${request.domain} in ${processingTime}ms`);
      return response;

    } catch (error) {
      const processingTime = Date.now() - startTime;
      this.updateStats(processingTime, false, true);

      console.error(`❌ Prediction failed for ${request.domain}:`, error);
      throw new Error(`Prediction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Batch prediction for multiple domains
   */
  async batchPredict(request: BatchPredictionRequest): Promise<BatchPredictionResponse> {
    const startTime = Date.now();

    try {
      console.log(`🔄 Processing batch prediction for ${request.domains.length} domains...`);

      const maxConcurrency = request.maxConcurrency || 5;
      const results: PredictionResponse[] = [];
      let successful = 0;
      let failed = 0;
      let cacheHits = 0;

      // Process domains in batches to avoid overwhelming the system
      for (let i = 0; i < request.domains.length; i += maxConcurrency) {
        const batch = request.domains.slice(i, i + maxConcurrency);

        const batchPromises = batch.map(async (domain) => {
          try {
            const prediction = await this.predict({
              domain,
              includeBreakdown: request.includeBreakdown,
              includeConfidence: request.includeConfidence,
              useCache: request.useCache
            });

            if (prediction.cached) cacheHits++;
            successful++;
            return prediction;
          } catch (error) {
            failed++;
            console.error(`❌ Failed to predict domain ${domain}:`, error);
            return null;
          }
        });

        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults.filter(result => result !== null) as PredictionResponse[]);

        console.log(`✅ Processed batch ${Math.floor(i / maxConcurrency) + 1}/${Math.ceil(request.domains.length / maxConcurrency)}`);
      }

      const totalProcessingTime = Date.now() - startTime;
      const averageProcessingTime = results.length > 0 ? results.reduce((sum, r) => sum + r.processingTime, 0) / results.length : 0;

      const response: BatchPredictionResponse = {
        results,
        summary: {
          total: request.domains.length,
          successful,
          failed,
          averageProcessingTime,
          cacheHitRate: request.domains.length > 0 ? (cacheHits / request.domains.length) * 100 : 0
        },
        timestamp: new Date().toISOString()
      };

      console.log(`🎉 Batch prediction completed: ${successful}/${request.domains.length} successful in ${totalProcessingTime}ms`);
      return response;

    } catch (error) {
      console.error('❌ Batch prediction failed:', error);
      throw new Error(`Batch prediction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Calculate domain valuation from ML score and rarity
   */
  private calculateValuation(mlScore: number, rarityScore: number): {
    estimated: number;
    range: { min: number; max: number; currency: string };
  } {
    // Combine ML score and rarity score with weights
    const combinedScore = (mlScore * 0.7) + (rarityScore * 0.3);

    // Map score to value ranges (in ETH)
    let baseValue: number;

    if (combinedScore >= 80) {
      baseValue = 5.0; // Ultra rare domains
    } else if (combinedScore >= 65) {
      baseValue = 2.0; // Very rare domains
    } else if (combinedScore >= 50) {
      baseValue = 0.5; // Rare domains
    } else if (combinedScore >= 35) {
      baseValue = 0.1; // Uncommon domains
    } else {
      baseValue = 0.05; // Common domains
    }

    // Add some variance based on the exact score
    const scoreMultiplier = 1 + ((combinedScore - 50) / 100);
    const estimatedValue = Math.max(0.01, baseValue * scoreMultiplier);

    // Create value range (±30% of estimated)
    const variance = estimatedValue * 0.3;

    return {
      estimated: Math.round(estimatedValue * 1000) / 1000, // Round to 3 decimals
      range: {
        min: Math.max(0.01, Math.round((estimatedValue - variance) * 1000) / 1000),
        max: Math.round((estimatedValue + variance) * 1000) / 1000,
        currency: 'ETH'
      }
    };
  }

  /**
   * Get service status
   */
  getStatus(): ModelStatus {
    return {
      randomForest: {
        loaded: this.randomForest.isReady(),
        ready: this.randomForest.isReady(),
        lastTrained: undefined // Could be enhanced to track training times
      },
      neuralNetwork: {
        loaded: this.neuralNetwork.isReady(),
        ready: this.neuralNetwork.isReady(),
        lastTrained: undefined
      },
      featureExtractor: {
        ready: true // Feature extractor is always ready
      },
      rarityScorer: {
        ready: true // Rarity scorer is always ready
      },
      overallStatus: this.determineOverallStatus()
    };
  }

  /**
   * Determine overall service status
   */
  private determineOverallStatus(): 'ready' | 'partial' | 'not_ready' {
    if (!this.isInitialized) return 'not_ready';

    const hasRandomForest = this.randomForest.isReady();
    const hasNeuralNetwork = this.neuralNetwork.isReady();

    if (hasRandomForest && hasNeuralNetwork) {
      return 'ready';
    } else if (hasRandomForest || hasNeuralNetwork) {
      return 'partial';
    } else {
      return 'not_ready';
    }
  }

  /**
   * Get prediction statistics
   */
  getStats() {
    return {
      ...this.predictionStats,
      cacheSize: this.cache.keys().length,
      cacheStats: this.cache.getStats()
    };
  }

  /**
   * Clear prediction cache
   */
  clearCache(): void {
    this.cache.flushAll();
    console.log('🗑️ Prediction cache cleared');
  }

  /**
   * Retrain models with fresh data
   */
  async retrain(): Promise<void> {
    try {
      console.log('🔄 Retraining ML models...');

      // Clear existing models
      this.randomForest = new RandomForestModelService();
      this.neuralNetwork = new NeuralNetworkModelService();

      // Retrain
      await this.trainingPipeline.runFullPipeline();

      // Clear cache since models have changed
      this.clearCache();

      console.log('✅ Models retrained successfully');
    } catch (error) {
      console.error('❌ Model retraining failed:', error);
      throw error;
    }
  }

  /**
   * Check if models exist on disk
   */
  private async checkModelsExist(): Promise<boolean> {
    try {
      const requiredFiles = [
        path.join(this.modelsPath, 'random_forest_info.json'),
        path.join(this.modelsPath, 'feature_stats.json')
      ];

      return requiredFiles.every(file => fs.existsSync(file));
    } catch (error) {
      return false;
    }
  }

  /**
   * Load existing models
   */
  private async loadModels(): Promise<void> {
    try {
      await this.trainingPipeline.loadModels();
    } catch (error) {
      console.warn('⚠️ Could not load all models, will retrain if needed');
    }
  }

  /**
   * Update prediction statistics
   */
  private updateStats(responseTime: number, cacheHit: boolean, error: boolean): void {
    this.predictionStats.totalPredictions++;

    // Update average response time
    this.predictionStats.averageResponseTime =
      (this.predictionStats.averageResponseTime * (this.predictionStats.totalPredictions - 1) + responseTime) /
      this.predictionStats.totalPredictions;

    // Update cache hit rate
    if (cacheHit) {
      const currentCacheHits = this.predictionStats.cacheHitRate * (this.predictionStats.totalPredictions - 1) / 100;
      this.predictionStats.cacheHitRate = ((currentCacheHits + 1) / this.predictionStats.totalPredictions) * 100;
    }

    // Update error rate
    if (error) {
      const currentErrors = this.predictionStats.errorRate * (this.predictionStats.totalPredictions - 1) / 100;
      this.predictionStats.errorRate = ((currentErrors + 1) / this.predictionStats.totalPredictions) * 100;
    }
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{ status: string; details: any }> {
    try {
      const status = this.getStatus();
      const stats = this.getStats();

      return {
        status: status.overallStatus === 'ready' ? 'healthy' : 'degraded',
        details: {
          models: status,
          performance: stats,
          initialized: this.isInitialized,
          timestamp: new Date().toISOString()
        }
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        details: {
          error: error instanceof Error ? error.message : 'Unknown error',
          timestamp: new Date().toISOString()
        }
      };
    }
  }
}