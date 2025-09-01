import { readFileSync } from 'fs';
import { join } from 'path';
import * as tf from '@tensorflow/tfjs-node';
import { Matrix } from 'ml-matrix';
import { DomainFeatures } from '../types/domain';

export interface MLFeatures {
  domain_name: string;
  features: number[];
  target: number;
  normalized_features: number[];
}

export interface FeatureEngineeringConfig {
  useNormalization: boolean;
  usePolynomialFeatures: boolean;
  polynomialDegree: number;
  featureSelection: string[];
}

export class MLFeatureEngineeringService {
  private features: DomainFeatures[] = [];
  private featureStats: { [key: string]: { mean: number; std: number; min: number; max: number } } = {};
  private config: FeatureEngineeringConfig;

  constructor(config: Partial<FeatureEngineeringConfig> = {}) {
    this.config = {
      useNormalization: true,
      usePolynomialFeatures: false,
      polynomialDegree: 2,
      featureSelection: [
        'length',
        'character_count',
        'digit_count',
        'is_palindrome',
        'has_repeating_chars',
        'has_sequence',
        'keyword_relevance_score',
        'phonetic_quality_score',
        'pattern_score',
        'premium_score'
      ],
      ...config
    };
  }

  /**
   * Load dataset from JSON file or API endpoint
   */
  async loadDataset(filePath?: string): Promise<void> {
    try {
      let data;
      if (filePath) {
        const rawData = readFileSync(filePath, 'utf-8');
        data = JSON.parse(rawData);
      } else {
        // Load from saved dataset
        const datasetPath = join(__dirname, '../data/training_dataset.json');
        const rawData = readFileSync(datasetPath, 'utf-8');
        data = JSON.parse(rawData);
      }

      this.features = data.dataset.domains;
      console.log(`✅ Loaded ${this.features.length} domain features for ML training`);
    } catch (error) {
      console.error('❌ Failed to load dataset:', error);
      throw new Error(`Failed to load dataset: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Calculate feature statistics for normalization
   */
  private calculateFeatureStats(): void {
    if (this.features.length === 0) {
      throw new Error('No features loaded. Call loadDataset() first.');
    }

    // Initialize stats object
    this.config.featureSelection.forEach(feature => {
      this.featureStats[feature] = { mean: 0, std: 0, min: 0, max: 0 };
    });

    // Calculate statistics
    this.config.featureSelection.forEach(feature => {
      const values = this.features.map(f => this.getFeatureValue(f, feature));
      const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
      const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
      const std = Math.sqrt(variance);
      const min = Math.min(...values);
      const max = Math.max(...values);

      this.featureStats[feature] = { mean, std, min, max };
    });

    console.log('📊 Feature statistics calculated:', this.featureStats);
  }

  /**
   * Get feature value from domain object
   */
  private getFeatureValue(domain: DomainFeatures, feature: string): number {
    switch (feature) {
      case 'length':
        return domain.length;
      case 'character_count':
        return domain.character_count;
      case 'digit_count':
        return domain.digit_count;
      case 'is_palindrome':
        return domain.is_palindrome ? 1 : 0;
      case 'has_repeating_chars':
        return domain.has_repeating_chars ? 1 : 0;
      case 'has_sequence':
        return domain.has_sequence ? 1 : 0;
      case 'keyword_relevance_score':
        return domain.keyword_relevance_score;
      case 'phonetic_quality_score':
        return domain.phonetic_quality_score;
      case 'pattern_score':
        return domain.pattern_score;
      case 'premium_score':
        return domain.premium_score;
      default:
        return 0;
    }
  }

  /**
   * Normalize feature using z-score normalization
   */
  private normalizeFeature(value: number, feature: string): number {
    if (!this.featureStats[feature]) {
      return value;
    }

    const { mean, std } = this.featureStats[feature];
    return std === 0 ? 0 : (value - mean) / std;
  }

  /**
   * Min-max scaling for features
   */
  private minMaxScale(value: number, feature: string): number {
    if (!this.featureStats[feature]) {
      return value;
    }

    const { min, max } = this.featureStats[feature];
    return max === min ? 0 : (value - min) / (max - min);
  }

  /**
   * Create polynomial features
   */
  private createPolynomialFeatures(features: number[], degree: number): number[] {
    if (degree === 1) return features;

    const polyFeatures = [...features];

    // Add squared terms
    if (degree >= 2) {
      features.forEach(feature => {
        polyFeatures.push(feature * feature);
      });
    }

    // Add interaction terms for degree 2+
    if (degree >= 2) {
      for (let i = 0; i < features.length; i++) {
        for (let j = i + 1; j < features.length; j++) {
          polyFeatures.push(features[i] * features[j]);
        }
      }
    }

    return polyFeatures;
  }

  /**
   * Extract and engineer features for ML models
   */
  extractMLFeatures(): MLFeatures[] {
    if (this.features.length === 0) {
      throw new Error('No features loaded. Call loadDataset() first.');
    }

    // Calculate feature statistics
    this.calculateFeatureStats();

    const mlFeatures: MLFeatures[] = this.features.map(domain => {
      // Extract raw features
      const rawFeatures = this.config.featureSelection.map(feature =>
        this.getFeatureValue(domain, feature)
      );

      // Apply normalization
      let processedFeatures = rawFeatures;
      if (this.config.useNormalization) {
        processedFeatures = rawFeatures.map((value, index) =>
          this.minMaxScale(value, this.config.featureSelection[index])
        );
      }

      // Add polynomial features if enabled
      if (this.config.usePolynomialFeatures) {
        processedFeatures = this.createPolynomialFeatures(processedFeatures, this.config.polynomialDegree);
      }

      // Use overall_rarity_score as target variable
      const target = domain.overall_rarity_score;

      return {
        domain_name: domain.domain_name,
        features: rawFeatures,
        target,
        normalized_features: processedFeatures
      };
    });

    console.log(`🔧 Engineered features for ${mlFeatures.length} domains`);
    console.log(`📏 Feature vector length: ${mlFeatures[0].normalized_features.length}`);

    return mlFeatures;
  }

  /**
   * Split dataset into training and testing sets
   */
  trainTestSplit(features: MLFeatures[], testSize: number = 0.2, randomSeed?: number): {
    xTrain: number[][];
    xTest: number[][];
    yTrain: number[];
    yTest: number[];
    trainDomains: string[];
    testDomains: string[];
  } {
    if (randomSeed !== undefined) {
      // Simple seeded shuffle
      const shuffled = [...features];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(((randomSeed + i) % 1000000) / 1000000 * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      features = shuffled;
    } else {
      // Random shuffle
      features = features.sort(() => Math.random() - 0.5);
    }

    const splitIndex = Math.floor(features.length * (1 - testSize));

    const trainFeatures = features.slice(0, splitIndex);
    const testFeatures = features.slice(splitIndex);

    return {
      xTrain: trainFeatures.map(f => f.normalized_features),
      xTest: testFeatures.map(f => f.normalized_features),
      yTrain: trainFeatures.map(f => f.target),
      yTest: testFeatures.map(f => f.target),
      trainDomains: trainFeatures.map(f => f.domain_name),
      testDomains: testFeatures.map(f => f.domain_name)
    };
  }

  /**
   * Convert to TensorFlow tensors
   */
  toTensorFlow(data: {
    xTrain: number[][];
    xTest: number[][];
    yTrain: number[];
    yTest: number[];
  }): {
    xTrain: tf.Tensor2D;
    xTest: tf.Tensor2D;
    yTrain: tf.Tensor2D;
    yTest: tf.Tensor2D;
  } {
    return {
      xTrain: tf.tensor2d(data.xTrain),
      xTest: tf.tensor2d(data.xTest),
      yTrain: tf.tensor2d(data.yTrain, [data.yTrain.length, 1]),
      yTest: tf.tensor2d(data.yTest, [data.yTest.length, 1])
    };
  }

  /**
   * Feature importance analysis
   */
  analyzeFeatureImportance(features: MLFeatures[]): { [feature: string]: number } {
    const importance: { [feature: string]: number } = {};

    this.config.featureSelection.forEach((feature, index) => {
      const values = features.map(f => f.features[index]);
      const targets = features.map(f => f.target);

      // Calculate correlation with target
      const correlation = this.calculateCorrelation(values, targets);
      importance[feature] = Math.abs(correlation);
    });

    return importance;
  }

  /**
   * Calculate Pearson correlation coefficient
   */
  private calculateCorrelation(x: number[], y: number[]): number {
    const n = x.length;
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
    const sumXX = x.reduce((sum, xi) => sum + xi * xi, 0);
    const sumYY = y.reduce((sum, yi) => sum + yi * yi, 0);

    const numerator = n * sumXY - sumX * sumY;
    const denominator = Math.sqrt((n * sumXX - sumX * sumX) * (n * sumYY - sumY * sumY));

    return denominator === 0 ? 0 : numerator / denominator;
  }

  /**
   * Get feature statistics summary
   */
  getFeatureStats(): { [key: string]: { mean: number; std: number; min: number; max: number } } {
    return this.featureStats;
  }

  /**
   * Transform new domain for prediction
   */
  transformForPrediction(domain: DomainFeatures): number[] {
    const rawFeatures = this.config.featureSelection.map(feature =>
      this.getFeatureValue(domain, feature)
    );

    // Apply same normalization as training data
    let processedFeatures = rawFeatures;
    if (this.config.useNormalization) {
      processedFeatures = rawFeatures.map((value, index) =>
        this.minMaxScale(value, this.config.featureSelection[index])
      );
    }

    // Add polynomial features if enabled
    if (this.config.usePolynomialFeatures) {
      processedFeatures = this.createPolynomialFeatures(processedFeatures, this.config.polynomialDegree);
    }

    return processedFeatures;
  }
}