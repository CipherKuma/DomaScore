import { RandomForestRegression } from 'ml-regression';
import { Matrix } from 'ml-matrix';
import { MLFeatures } from './ml-feature-engineering';

export interface RandomForestConfig {
  numTrees: number;
  maxDepth: number;
  minSamplesSplit: number;
  maxFeatures: number | string;
  bootstrap: boolean;
  randomSeed?: number;
}

export interface ModelMetrics {
  mse: number;
  rmse: number;
  mae: number;
  r2: number;
  accuracy: number;
  predictions: { actual: number; predicted: number; domain: string }[];
}

export interface CrossValidationResult {
  foldResults: ModelMetrics[];
  meanMetrics: ModelMetrics;
  stdMetrics: { mse: number; rmse: number; mae: number; r2: number; accuracy: number };
}

export class RandomForestModelService {
  private model: RandomForestRegression | null = null;
  private config: RandomForestConfig;
  private isTrained: boolean = false;
  private trainingFeatures: string[] = [];

  constructor(config: Partial<RandomForestConfig> = {}) {
    this.config = {
      numTrees: 100,
      maxDepth: 10,
      minSamplesSplit: 2,
      maxFeatures: 'sqrt',
      bootstrap: true,
      randomSeed: 42,
      ...config
    };
  }

  /**
   * Train the Random Forest model
   */
  async train(
    xTrain: number[][],
    yTrain: number[],
    featureNames: string[] = []
  ): Promise<ModelMetrics> {
    try {
      console.log('🌲 Training Random Forest model...');
      console.log(`📊 Training data: ${xTrain.length} samples, ${xTrain[0].length} features`);

      // Create Random Forest model
      this.model = new RandomForestRegression({
        nEstimators: this.config.numTrees,
        maxDepth: this.config.maxDepth,
        minSamplesPerNode: this.config.minSamplesSplit,
        maxFeatures: this.config.maxFeatures as any,
        replacement: this.config.bootstrap,
        seed: this.config.randomSeed
      });

      // Convert to ml-matrix format
      const X = new Matrix(xTrain);
      const y = yTrain;

      // Train the model
      this.model.train(X, y);
      this.isTrained = true;
      this.trainingFeatures = featureNames;

      console.log('✅ Random Forest training completed');

      // Calculate training metrics
      const predictions = this.predict(xTrain);
      const metrics = this.calculateMetrics(yTrain, predictions);

      console.log(`📈 Training Metrics:
        - RMSE: ${metrics.rmse.toFixed(4)}
        - MAE: ${metrics.mae.toFixed(4)}
        - R²: ${metrics.r2.toFixed(4)}
        - Accuracy: ${metrics.accuracy.toFixed(2)}%`);

      return metrics;
    } catch (error) {
      console.error('❌ Random Forest training failed:', error);
      throw new Error(`Random Forest training failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Make predictions
   */
  predict(xTest: number[][]): number[] {
    if (!this.model || !this.isTrained) {
      throw new Error('Model not trained. Call train() first.');
    }

    try {
      const X = new Matrix(xTest);
      const predictions = this.model.predict(X);

      // Ensure predictions are within reasonable bounds (0-100 for rarity scores)
      return predictions.map((pred: number) => Math.max(0, Math.min(100, pred)));
    } catch (error) {
      console.error('❌ Prediction failed:', error);
      throw new Error(`Prediction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Predict single domain
   */
  predictSingle(features: number[]): number {
    const predictions = this.predict([features]);
    return predictions[0];
  }

  /**
   * Calculate model performance metrics
   */
  calculateMetrics(yTrue: number[], yPred: number[], domains: string[] = []): ModelMetrics {
    const n = yTrue.length;
    const predictions: { actual: number; predicted: number; domain: string }[] = [];

    // Calculate basic metrics
    let sumSquaredError = 0;
    let sumAbsoluteError = 0;
    let sumActual = 0;
    let accurateWithinThreshold = 0;
    const threshold = 5; // Consider prediction accurate if within 5 points

    for (let i = 0; i < n; i++) {
      const actual = yTrue[i];
      const predicted = yPred[i];
      const error = actual - predicted;

      sumSquaredError += error * error;
      sumAbsoluteError += Math.abs(error);
      sumActual += actual;

      if (Math.abs(error) <= threshold) {
        accurateWithinThreshold++;
      }

      predictions.push({
        actual,
        predicted,
        domain: domains[i] || `domain_${i}`
      });
    }

    const mse = sumSquaredError / n;
    const rmse = Math.sqrt(mse);
    const mae = sumAbsoluteError / n;

    // Calculate R-squared
    const meanActual = sumActual / n;
    let sumSquaredTotal = 0;
    for (let i = 0; i < n; i++) {
      sumSquaredTotal += Math.pow(yTrue[i] - meanActual, 2);
    }
    const r2 = 1 - (sumSquaredError / sumSquaredTotal);

    // Calculate accuracy (percentage within threshold)
    const accuracy = (accurateWithinThreshold / n) * 100;

    return {
      mse,
      rmse,
      mae,
      r2,
      accuracy,
      predictions
    };
  }

  /**
   * Perform k-fold cross-validation
   */
  async crossValidate(
    xData: number[][],
    yData: number[],
    domains: string[] = [],
    kFolds: number = 5
  ): Promise<CrossValidationResult> {
    console.log(`🔄 Performing ${kFolds}-fold cross-validation...`);

    const foldSize = Math.floor(xData.length / kFolds);
    const foldResults: ModelMetrics[] = [];

    for (let fold = 0; fold < kFolds; fold++) {
      console.log(`📊 Processing fold ${fold + 1}/${kFolds}...`);

      // Split data into train and validation sets
      const valStart = fold * foldSize;
      const valEnd = fold === kFolds - 1 ? xData.length : valStart + foldSize;

      const xVal = xData.slice(valStart, valEnd);
      const yVal = yData.slice(valStart, valEnd);
      const valDomains = domains.slice(valStart, valEnd);

      const xTrain = [...xData.slice(0, valStart), ...xData.slice(valEnd)];
      const yTrain = [...yData.slice(0, valStart), ...yData.slice(valEnd)];

      // Create and train model for this fold
      const foldModel = new RandomForestRegression({
        nEstimators: this.config.numTrees,
        maxDepth: this.config.maxDepth,
        minSamplesPerNode: this.config.minSamplesSplit,
        maxFeatures: this.config.maxFeatures as any,
        replacement: this.config.bootstrap,
        seed: this.config.randomSeed ? this.config.randomSeed + fold : undefined
      });

      // Train fold model
      const X = new Matrix(xTrain);
      foldModel.train(X, yTrain);

      // Make predictions
      const valPredictions = foldModel.predict(new Matrix(xVal));
      const clampedPredictions = valPredictions.map((pred: number) => Math.max(0, Math.min(100, pred)));

      // Calculate metrics for this fold
      const foldMetrics = this.calculateMetrics(yVal, clampedPredictions, valDomains);
      foldResults.push(foldMetrics);

      console.log(`✅ Fold ${fold + 1} - RMSE: ${foldMetrics.rmse.toFixed(4)}, R²: ${foldMetrics.r2.toFixed(4)}, Accuracy: ${foldMetrics.accuracy.toFixed(2)}%`);
    }

    // Calculate mean and standard deviation of metrics
    const meanMetrics = this.calculateMeanMetrics(foldResults);
    const stdMetrics = this.calculateStdMetrics(foldResults, meanMetrics);

    console.log(`📊 Cross-Validation Results:
      - Mean RMSE: ${meanMetrics.rmse.toFixed(4)} ± ${stdMetrics.rmse.toFixed(4)}
      - Mean R²: ${meanMetrics.r2.toFixed(4)} ± ${stdMetrics.r2.toFixed(4)}
      - Mean Accuracy: ${meanMetrics.accuracy.toFixed(2)}% ± ${stdMetrics.accuracy.toFixed(2)}%`);

    return {
      foldResults,
      meanMetrics,
      stdMetrics
    };
  }

  /**
   * Calculate mean metrics across folds
   */
  private calculateMeanMetrics(foldResults: ModelMetrics[]): ModelMetrics {
    const n = foldResults.length;
    const meanMetrics = {
      mse: foldResults.reduce((sum, m) => sum + m.mse, 0) / n,
      rmse: foldResults.reduce((sum, m) => sum + m.rmse, 0) / n,
      mae: foldResults.reduce((sum, m) => sum + m.mae, 0) / n,
      r2: foldResults.reduce((sum, m) => sum + m.r2, 0) / n,
      accuracy: foldResults.reduce((sum, m) => sum + m.accuracy, 0) / n,
      predictions: []
    };

    return meanMetrics;
  }

  /**
   * Calculate standard deviation of metrics across folds
   */
  private calculateStdMetrics(foldResults: ModelMetrics[], meanMetrics: ModelMetrics): {
    mse: number; rmse: number; mae: number; r2: number; accuracy: number
  } {
    const n = foldResults.length;

    const stdMse = Math.sqrt(foldResults.reduce((sum, m) => sum + Math.pow(m.mse - meanMetrics.mse, 2), 0) / n);
    const stdRmse = Math.sqrt(foldResults.reduce((sum, m) => sum + Math.pow(m.rmse - meanMetrics.rmse, 2), 0) / n);
    const stdMae = Math.sqrt(foldResults.reduce((sum, m) => sum + Math.pow(m.mae - meanMetrics.mae, 2), 0) / n);
    const stdR2 = Math.sqrt(foldResults.reduce((sum, m) => sum + Math.pow(m.r2 - meanMetrics.r2, 2), 0) / n);
    const stdAccuracy = Math.sqrt(foldResults.reduce((sum, m) => sum + Math.pow(m.accuracy - meanMetrics.accuracy, 2), 0) / n);

    return { mse: stdMse, rmse: stdRmse, mae: stdMae, r2: stdR2, accuracy: stdAccuracy };
  }

  /**
   * Get feature importance (approximation using permutation importance)
   */
  async getFeatureImportance(
    xTest: number[][],
    yTest: number[],
    featureNames: string[] = []
  ): Promise<{ [feature: string]: number }> {
    if (!this.model || !this.isTrained) {
      throw new Error('Model not trained. Call train() first.');
    }

    console.log('🔍 Calculating feature importance...');

    // Get baseline performance
    const baselinePredictions = this.predict(xTest);
    const baselineMetrics = this.calculateMetrics(yTest, baselinePredictions);

    const importance: { [feature: string]: number } = {};

    // Calculate permutation importance for each feature
    for (let featureIdx = 0; featureIdx < xTest[0].length; featureIdx++) {
      const featureName = featureNames[featureIdx] || `feature_${featureIdx}`;

      // Create permuted version of test data
      const permutedX = xTest.map(row => [...row]);
      const originalColumn = permutedX.map(row => row[featureIdx]);

      // Shuffle the feature column
      for (let i = originalColumn.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [originalColumn[i], originalColumn[j]] = [originalColumn[j], originalColumn[i]];
      }

      // Apply shuffled values
      permutedX.forEach((row, idx) => {
        row[featureIdx] = originalColumn[idx];
      });

      // Get predictions with permuted feature
      const permutedPredictions = this.predict(permutedX);
      const permutedMetrics = this.calculateMetrics(yTest, permutedPredictions);

      // Calculate importance as decrease in R²
      importance[featureName] = Math.max(0, baselineMetrics.r2 - permutedMetrics.r2);
    }

    console.log('📊 Feature importance calculated:', importance);
    return importance;
  }

  /**
   * Save model configuration and weights (simplified serialization)
   */
  getModelInfo(): {
    config: RandomForestConfig;
    isTrained: boolean;
    trainingFeatures: string[];
    modelType: string;
  } {
    return {
      config: this.config,
      isTrained: this.isTrained,
      trainingFeatures: this.trainingFeatures,
      modelType: 'RandomForest'
    };
  }

  /**
   * Check if model is ready for predictions
   */
  isReady(): boolean {
    return this.isTrained && this.model !== null;
  }

  /**
   * Get model configuration
   */
  getConfig(): RandomForestConfig {
    return { ...this.config };
  }
}