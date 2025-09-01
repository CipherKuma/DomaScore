import { DomainFeatures } from '../types/domain';

// Confidence levels for predictions
export enum ConfidenceLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  VERY_HIGH = 'very_high',
}

// Model types available in the system
export enum ModelType {
  VALUATION = 'valuation',
  RARITY = 'rarity',
  TREND_PREDICTION = 'trend_prediction',
  COMPARATIVE_ANALYSIS = 'comparative_analysis',
}

// Prediction confidence intervals
export interface ConfidenceInterval {
  lower: number;
  upper: number;
  confidence: number; // 0.95 for 95% confidence
}

// Base prediction result
export interface PredictionResult {
  value: number;
  confidence: ConfidenceLevel;
  confidenceScore: number; // 0-1
  confidenceInterval?: ConfidenceInterval;
  metadata: {
    modelVersion: string;
    timestamp: Date;
    processingTime: number;
    featuresUsed: string[];
  };
}

// Domain valuation prediction
export interface ValuationPrediction extends PredictionResult {
  estimatedValue: {
    min: number;
    max: number;
    predicted: number;
    currency: 'ETH' | 'USD';
  };
  factors: {
    rarity: number;
    length: number;
    tld: number;
    keywords: number;
    market: number;
  };
  comparables?: ComparableDomain[];
}

// Comparable domain for valuation context
export interface ComparableDomain {
  domain: string;
  lastSalePrice?: number;
  lastSaleDate?: Date;
  features: Partial<DomainFeatures>;
  similarity: number; // 0-1
}

// Rarity score prediction
export interface RarityPrediction extends PredictionResult {
  rarityScore: number; // 0-100
  category: 'common' | 'uncommon' | 'rare' | 'very_rare' | 'legendary';
  breakdown: {
    length: number;
    pattern: number;
    keywords: number;
    tld: number;
    phonetic: number;
  };
  rank?: number; // Rank among all domains
  percentile?: number; // Percentile ranking
}

// Market trend prediction
export interface TrendPrediction extends PredictionResult {
  trend: 'bullish' | 'bearish' | 'neutral';
  priceDirection: 'up' | 'down' | 'stable';
  marketSentiment: number; // -1 to 1
  volatility: number; // 0-1
  timeHorizon: '1d' | '7d' | '30d' | '90d';
  signals: {
    technical: string[];
    fundamental: string[];
    sentiment: string[];
  };
}

// Batch prediction request
export interface BatchPredictionRequest {
  domains: string[];
  modelTypes: ModelType[];
  options: {
    includeComparables?: boolean;
    confidenceLevel?: number;
    maxProcessingTime?: number;
  };
}

// Batch prediction response
export interface BatchPredictionResponse {
  results: {
    domain: string;
    valuation?: ValuationPrediction;
    rarity?: RarityPrediction;
    trend?: TrendPrediction;
    error?: string;
  }[];
  summary: {
    total: number;
    successful: number;
    failed: number;
    processingTime: number;
  };
}

// Model performance metrics
export interface ModelMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  lastTrainingDate: Date;
  trainingDataSize: number;
  version: string;
}

// ML Model Service Interface
export interface IMLModelService {
  // Core prediction methods
  predictValuation(domain: string, features?: DomainFeatures): Promise<ValuationPrediction>;
  predictRarity(domain: string, features?: DomainFeatures): Promise<RarityPrediction>;
  predictTrend(domain: string, timeHorizon?: string): Promise<TrendPrediction>;

  // Batch operations
  predictBatch(request: BatchPredictionRequest): Promise<BatchPredictionResponse>;

  // Model management
  getModelMetrics(modelType: ModelType): Promise<ModelMetrics>;
  isModelReady(modelType: ModelType): Promise<boolean>;
  getAvailableModels(): Promise<ModelType[]>;

  // Training and updates (for Track 3 to implement)
  retrain(modelType: ModelType, data?: any): Promise<void>;
  updateModel(modelType: ModelType, modelData: any): Promise<void>;

  // Health and status
  healthCheck(): Promise<{ status: string; models: Record<ModelType, boolean> }>;
}

// Mock ML Model Service (until Track 3 is ready)
export class MockMLModelService implements IMLModelService {
  private models = new Map<ModelType, boolean>();

  constructor() {
    // Initialize with mock availability
    this.models.set(ModelType.VALUATION, true);
    this.models.set(ModelType.RARITY, true);
    this.models.set(ModelType.TREND_PREDICTION, false); // Not ready yet
    this.models.set(ModelType.COMPARATIVE_ANALYSIS, false);
  }

  async predictValuation(domain: string, features?: DomainFeatures): Promise<ValuationPrediction> {
    // Simulate processing time
    await new Promise(resolve => setTimeout(resolve, 100));

    // Generate mock prediction based on domain characteristics
    const baseValue = this.calculateMockBaseValue(domain, features);
    const confidence = this.calculateMockConfidence(domain);

    return {
      value: baseValue,
      confidence: confidence > 0.8 ? ConfidenceLevel.HIGH :
                 confidence > 0.6 ? ConfidenceLevel.MEDIUM : ConfidenceLevel.LOW,
      confidenceScore: confidence,
      confidenceInterval: {
        lower: baseValue * 0.7,
        upper: baseValue * 1.5,
        confidence: 0.95,
      },
      estimatedValue: {
        min: baseValue * 0.8,
        max: baseValue * 1.3,
        predicted: baseValue,
        currency: 'ETH',
      },
      factors: {
        rarity: features?.overall_rarity_score || 50,
        length: Math.max(0, 100 - domain.length * 10),
        tld: domain.endsWith('.eth') ? 80 : 60,
        keywords: features?.keyword_score || 40,
        market: 70,
      },
      metadata: {
        modelVersion: 'mock-v1.0.0',
        timestamp: new Date(),
        processingTime: 100,
        featuresUsed: ['length', 'tld', 'rarity', 'keywords'],
      },
    };
  }

  async predictRarity(domain: string, features?: DomainFeatures): Promise<RarityPrediction> {
    await new Promise(resolve => setTimeout(resolve, 50));

    const rarityScore = features?.overall_rarity_score || this.calculateMockRarity(domain);

    return {
      value: rarityScore,
      confidence: ConfidenceLevel.HIGH,
      confidenceScore: 0.85,
      rarityScore,
      category: this.getRarityCategory(rarityScore),
      breakdown: {
        length: features?.length_score || 50,
        pattern: features?.pattern_score || 40,
        keywords: features?.keyword_score || 30,
        tld: features?.tld_score || 60,
        phonetic: features?.phonetic_score || 45,
      },
      metadata: {
        modelVersion: 'mock-rarity-v1.0.0',
        timestamp: new Date(),
        processingTime: 50,
        featuresUsed: ['length', 'pattern', 'keywords', 'tld', 'phonetic'],
      },
    };
  }

  async predictTrend(domain: string, timeHorizon: string = '7d'): Promise<TrendPrediction> {
    await new Promise(resolve => setTimeout(resolve, 200));

    const sentiment = Math.random() * 2 - 1; // -1 to 1

    return {
      value: sentiment,
      confidence: ConfidenceLevel.MEDIUM,
      confidenceScore: 0.65,
      trend: sentiment > 0.2 ? 'bullish' : sentiment < -0.2 ? 'bearish' : 'neutral',
      priceDirection: sentiment > 0.1 ? 'up' : sentiment < -0.1 ? 'down' : 'stable',
      marketSentiment: sentiment,
      volatility: Math.random() * 0.8,
      timeHorizon: timeHorizon as any,
      signals: {
        technical: ['volume_increase', 'price_momentum'],
        fundamental: ['domain_length_trend'],
        sentiment: ['positive_mentions'],
      },
      metadata: {
        modelVersion: 'mock-trend-v1.0.0',
        timestamp: new Date(),
        processingTime: 200,
        featuresUsed: ['volume', 'price_history', 'market_sentiment'],
      },
    };
  }

  async predictBatch(request: BatchPredictionRequest): Promise<BatchPredictionResponse> {
    const startTime = Date.now();
    const results = [];

    for (const domain of request.domains) {
      try {
        const result: any = { domain };

        if (request.modelTypes.includes(ModelType.VALUATION)) {
          result.valuation = await this.predictValuation(domain);
        }
        if (request.modelTypes.includes(ModelType.RARITY)) {
          result.rarity = await this.predictRarity(domain);
        }
        if (request.modelTypes.includes(ModelType.TREND_PREDICTION)) {
          result.trend = await this.predictTrend(domain);
        }

        results.push(result);
      } catch (error) {
        results.push({
          domain,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    const processingTime = Date.now() - startTime;
    const successful = results.filter(r => !r.error).length;

    return {
      results,
      summary: {
        total: request.domains.length,
        successful,
        failed: request.domains.length - successful,
        processingTime,
      },
    };
  }

  async getModelMetrics(modelType: ModelType): Promise<ModelMetrics> {
    return {
      accuracy: 0.75 + Math.random() * 0.2, // 75-95%
      precision: 0.7 + Math.random() * 0.25,
      recall: 0.7 + Math.random() * 0.25,
      f1Score: 0.72 + Math.random() * 0.2,
      lastTrainingDate: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000), // Last week
      trainingDataSize: Math.floor(1000 + Math.random() * 9000), // 1k-10k samples
      version: 'mock-v1.0.0',
    };
  }

  async isModelReady(modelType: ModelType): Promise<boolean> {
    return this.models.get(modelType) || false;
  }

  async getAvailableModels(): Promise<ModelType[]> {
    return Array.from(this.models.entries())
      .filter(([, ready]) => ready)
      .map(([type]) => type);
  }

  async retrain(modelType: ModelType, data?: any): Promise<void> {
    console.log(`[MOCK] Retraining ${modelType} model...`);
    // Simulate training time
    await new Promise(resolve => setTimeout(resolve, 1000));
    console.log(`[MOCK] ${modelType} model retrained successfully`);
  }

  async updateModel(modelType: ModelType, modelData: any): Promise<void> {
    console.log(`[MOCK] Updating ${modelType} model...`);
    await new Promise(resolve => setTimeout(resolve, 500));
    this.models.set(modelType, true);
    console.log(`[MOCK] ${modelType} model updated successfully`);
  }

  async healthCheck(): Promise<{ status: string; models: Record<ModelType, boolean> }> {
    const modelStatus: Record<ModelType, boolean> = {} as any;
    for (const [type, ready] of this.models.entries()) {
      modelStatus[type] = ready;
    }

    return {
      status: 'healthy',
      models: modelStatus,
    };
  }

  // Helper methods for mock calculations
  private calculateMockBaseValue(domain: string, features?: DomainFeatures): number {
    let baseValue = 0.1; // Base 0.1 ETH

    // Length factor
    if (domain.length <= 3) baseValue *= 10;
    else if (domain.length <= 5) baseValue *= 5;
    else if (domain.length <= 8) baseValue *= 2;

    // TLD factor
    if (domain.endsWith('.eth')) baseValue *= 2;

    // Rarity factor
    if (features?.overall_rarity_score) {
      baseValue *= (1 + features.overall_rarity_score / 100);
    }

    // Add some randomness
    baseValue *= (0.8 + Math.random() * 0.4);

    return Math.round(baseValue * 1000) / 1000; // Round to 3 decimals
  }

  private calculateMockRarity(domain: string): number {
    let score = 50; // Base score

    // Length bonus
    if (domain.length <= 3) score += 40;
    else if (domain.length <= 5) score += 20;
    else if (domain.length >= 12) score -= 20;

    // Pattern detection (simplified)
    if (/(.)\1{2,}/.test(domain)) score += 15; // Repeated characters
    if (/[0-9]/.test(domain)) score -= 10; // Numbers
    if (/^[a-z]+$/.test(domain)) score += 10; // Pure letters

    return Math.max(0, Math.min(100, score + Math.random() * 20 - 10));
  }

  private calculateMockConfidence(domain: string): number {
    // Shorter domains = higher confidence
    let confidence = 0.9 - (domain.length * 0.05);
    confidence = Math.max(0.2, Math.min(0.95, confidence));
    return confidence;
  }

  private getRarityCategory(score: number): 'common' | 'uncommon' | 'rare' | 'very_rare' | 'legendary' {
    if (score >= 90) return 'legendary';
    if (score >= 75) return 'very_rare';
    if (score >= 60) return 'rare';
    if (score >= 40) return 'uncommon';
    return 'common';
  }
}

// Singleton instance
export const mlModelService: IMLModelService = new MockMLModelService();

export default mlModelService;