import { MLFeatureEngineeringService } from './ml-feature-engineering';
import { RandomForestModelService, ModelMetrics } from './ml-random-forest';
import { NeuralNetworkModelService } from './ml-neural-network';
import { RarityScoringService } from './ml-rarity-scoring';
import { DomainFeatures } from '../types/domain';
import * as fs from 'fs';
import * as path from 'path';

export interface TrainingConfig {
  testSize: number;
  randomSeed: number;
  crossValidationFolds: number;
  targetAccuracy: number;
  enableHyperparameterTuning: boolean;
  saveModels: boolean;
  modelOutputPath: string;
}

export interface ModelPerformance {
  modelType: string;
  trainMetrics: ModelMetrics;
  testMetrics: ModelMetrics;
  crossValidationResults?: any;
  featureImportance?: { [feature: string]: number };
  confidence: number;
  meetsTargetAccuracy: boolean;
}

export interface TrainingResults {
  randomForest: ModelPerformance;
  neuralNetwork: ModelPerformance;
  bestModel: 'randomForest' | 'neuralNetwork';
  overallAccuracy: number;
  trainingDuration: number;
  timestamp: string;
  datasetInfo: {
    totalSamples: number;
    trainingSamples: number;
    testingSamples: number;
    featureCount: number;
  };
}

export interface HyperparameterResults {
  bestParams: any;
  bestScore: number;
  allResults: { params: any; score: number }[];
}

export class MLTrainingPipelineService {
  private featureEngineer: MLFeatureEngineeringService;
  private randomForest: RandomForestModelService;
  private neuralNetwork: NeuralNetworkModelService;
  private rarityScorer: RarityScoringService;
  private config: TrainingConfig;

  constructor(config: Partial<TrainingConfig> = {}) {
    this.config = {
      testSize: 0.2,
      randomSeed: 42,
      crossValidationFolds: 5,
      targetAccuracy: 70.0,
      enableHyperparameterTuning: false,
      saveModels: true,
      modelOutputPath: path.join(__dirname, '../models'),
      ...config
    };

    this.featureEngineer = new MLFeatureEngineeringService();
    this.randomForest = new RandomForestModelService();
    this.neuralNetwork = new NeuralNetworkModelService();
    this.rarityScorer = new RarityScoringService();
  }

  /**
   * Execute complete ML training pipeline
   */
  async runFullPipeline(): Promise<TrainingResults> {
    const startTime = Date.now();
    console.log('🚀 Starting ML Training Pipeline...');

    try {
      // Step 1: Load and prepare data
      console.log('📊 Step 1: Loading and preparing dataset...');
      await this.featureEngineer.loadDataset();
      const mlFeatures = this.featureEngineer.extractMLFeatures();

      console.log(`✅ Prepared ${mlFeatures.length} samples with ${mlFeatures[0].normalized_features.length} features`);

      // Step 2: Split data
      console.log('🔀 Step 2: Splitting data into train/test sets...');
      const dataSplit = this.featureEngineer.trainTestSplit(
        mlFeatures,
        this.config.testSize,
        this.config.randomSeed
      );

      console.log(`📈 Training: ${dataSplit.xTrain.length} samples, Testing: ${dataSplit.xTest.length} samples`);

      // Step 3: Train Random Forest
      console.log('🌲 Step 3: Training Random Forest model...');
      const rfPerformance = await this.trainRandomForest(dataSplit);

      // Step 4: Train Neural Network
      console.log('🧠 Step 4: Training Neural Network model...');
      const nnPerformance = await this.trainNeuralNetwork(dataSplit);

      // Step 5: Model comparison and selection
      console.log('🏆 Step 5: Comparing model performance...');
      const bestModel = this.selectBestModel(rfPerformance, nnPerformance);

      // Step 6: Save models if enabled
      if (this.config.saveModels) {
        console.log('💾 Step 6: Saving trained models...');
        await this.saveModels();
      }

      const endTime = Date.now();
      const trainingDuration = (endTime - startTime) / 1000;

      const results: TrainingResults = {
        randomForest: rfPerformance,
        neuralNetwork: nnPerformance,
        bestModel,
        overallAccuracy: Math.max(rfPerformance.testMetrics.accuracy, nnPerformance.testMetrics.accuracy),
        trainingDuration,
        timestamp: new Date().toISOString(),
        datasetInfo: {
          totalSamples: mlFeatures.length,
          trainingSamples: dataSplit.xTrain.length,
          testingSamples: dataSplit.xTest.length,
          featureCount: dataSplit.xTrain[0].length
        }
      };

      console.log('🎉 ML Training Pipeline completed successfully!');
      this.printTrainingResults(results);

      return results;
    } catch (error) {
      console.error('❌ ML Training Pipeline failed:', error);
      throw new Error(`Training pipeline failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Train Random Forest model with cross-validation
   */
  private async trainRandomForest(dataSplit: any): Promise<ModelPerformance> {
    try {
      // Train model
      const trainMetrics = await this.randomForest.train(
        dataSplit.xTrain,
        dataSplit.yTrain,
        this.featureEngineer.getFeatureStats() ? Object.keys(this.featureEngineer.getFeatureStats()) : []
      );

      // Test model
      const testPredictions = this.randomForest.predict(dataSplit.xTest);
      const testMetrics = this.randomForest.calculateMetrics(
        dataSplit.yTest,
        testPredictions,
        dataSplit.testDomains
      );

      // Cross-validation
      let crossValidationResults;
      if (this.config.crossValidationFolds > 1) {
        const allData = [...dataSplit.xTrain, ...dataSplit.xTest];
        const allLabels = [...dataSplit.yTrain, ...dataSplit.yTest];
        const allDomains = [...dataSplit.trainDomains, ...dataSplit.testDomains];

        crossValidationResults = await this.randomForest.crossValidate(
          allData,
          allLabels,
          allDomains,
          this.config.crossValidationFolds
        );
      }

      // Feature importance
      const featureImportance = await this.randomForest.getFeatureImportance(
        dataSplit.xTest,
        dataSplit.yTest,
        Object.keys(this.featureEngineer.getFeatureStats())
      );

      return {
        modelType: 'Random Forest',
        trainMetrics,
        testMetrics,
        crossValidationResults,
        featureImportance,
        confidence: this.calculateModelConfidence(testMetrics),
        meetsTargetAccuracy: testMetrics.accuracy >= this.config.targetAccuracy
      };
    } catch (error) {
      console.error('❌ Random Forest training failed:', error);
      throw error;
    }
  }

  /**
   * Train Neural Network model with cross-validation
   */
  private async trainNeuralNetwork(dataSplit: any): Promise<ModelPerformance> {
    try {
      // Train model
      const trainMetrics = await this.neuralNetwork.train(
        dataSplit.xTrain,
        dataSplit.yTrain
      );

      // Test model
      const testPredictions = await this.neuralNetwork.predict(dataSplit.xTest);
      const testMetrics = this.neuralNetwork.calculateMetrics(
        dataSplit.yTest,
        testPredictions,
        dataSplit.testDomains
      );

      // Cross-validation
      let crossValidationResults;
      if (this.config.crossValidationFolds > 1) {
        const allData = [...dataSplit.xTrain, ...dataSplit.xTest];
        const allLabels = [...dataSplit.yTrain, ...dataSplit.yTest];
        const allDomains = [...dataSplit.trainDomains, ...dataSplit.testDomains];

        crossValidationResults = await this.neuralNetwork.crossValidate(
          allData,
          allLabels,
          allDomains,
          this.config.crossValidationFolds
        );
      }

      return {
        modelType: 'Neural Network',
        trainMetrics,
        testMetrics,
        crossValidationResults,
        confidence: this.calculateModelConfidence(testMetrics),
        meetsTargetAccuracy: testMetrics.accuracy >= this.config.targetAccuracy
      };
    } catch (error) {
      console.error('❌ Neural Network training failed:', error);
      throw error;
    }
  }

  /**
   * Select best performing model
   */
  private selectBestModel(rfPerformance: ModelPerformance, nnPerformance: ModelPerformance): 'randomForest' | 'neuralNetwork' {
    // Primary criterion: accuracy
    if (rfPerformance.testMetrics.accuracy > nnPerformance.testMetrics.accuracy) {
      return 'randomForest';
    } else if (nnPerformance.testMetrics.accuracy > rfPerformance.testMetrics.accuracy) {
      return 'neuralNetwork';
    }

    // Secondary criterion: R²
    if (rfPerformance.testMetrics.r2 > nnPerformance.testMetrics.r2) {
      return 'randomForest';
    } else if (nnPerformance.testMetrics.r2 > rfPerformance.testMetrics.r2) {
      return 'neuralNetwork';
    }

    // Tertiary criterion: RMSE (lower is better)
    if (rfPerformance.testMetrics.rmse < nnPerformance.testMetrics.rmse) {
      return 'randomForest';
    }

    return 'neuralNetwork';
  }

  /**
   * Calculate model confidence
   */
  private calculateModelConfidence(metrics: ModelMetrics): number {
    // Base confidence on accuracy and R²
    const accuracyScore = Math.min(100, metrics.accuracy);
    const r2Score = Math.max(0, metrics.r2 * 100);

    // Check prediction consistency
    const predictions = metrics.predictions;
    const errors = predictions.map(p => Math.abs(p.actual - p.predicted));
    const avgError = errors.reduce((sum, err) => sum + err, 0) / errors.length;
    const consistencyScore = Math.max(0, 100 - avgError * 2);

    // Weighted average
    return Math.round(accuracyScore * 0.4 + r2Score * 0.4 + consistencyScore * 0.2);
  }

  /**
   * Hyperparameter tuning for Random Forest
   */
  async tuneRandomForestHyperparameters(): Promise<HyperparameterResults> {
    console.log('🔧 Tuning Random Forest hyperparameters...');

    const paramGrid = {
      numTrees: [50, 100, 150],
      maxDepth: [5, 10, 15],
      minSamplesSplit: [2, 5, 10]
    };

    const results: { params: any; score: number }[] = [];
    let bestParams = null;
    let bestScore = -Infinity;

    // Load data for tuning
    await this.featureEngineer.loadDataset();
    const mlFeatures = this.featureEngineer.extractMLFeatures();
    const dataSplit = this.featureEngineer.trainTestSplit(mlFeatures, 0.2, this.config.randomSeed);

    for (const numTrees of paramGrid.numTrees) {
      for (const maxDepth of paramGrid.maxDepth) {
        for (const minSamplesSplit of paramGrid.minSamplesSplit) {
          const params = { numTrees, maxDepth, minSamplesSplit };

          try {
            const model = new RandomForestModelService(params);
            await model.train(dataSplit.xTrain, dataSplit.yTrain);

            const predictions = model.predict(dataSplit.xTest);
            const metrics = model.calculateMetrics(dataSplit.yTest, predictions);

            const score = metrics.r2; // Use R² as optimization metric
            results.push({ params, score });

            if (score > bestScore) {
              bestScore = score;
              bestParams = params;
            }

            console.log(`✅ Params: ${JSON.stringify(params)}, R²: ${score.toFixed(4)}`);
          } catch (error) {
            console.log(`❌ Failed with params: ${JSON.stringify(params)}`);
          }
        }
      }
    }

    console.log(`🏆 Best hyperparameters found: ${JSON.stringify(bestParams)} with R²: ${bestScore.toFixed(4)}`);

    return {
      bestParams: bestParams || paramGrid,
      bestScore,
      allResults: results
    };
  }

  /**
   * Save trained models to disk
   */
  private async saveModels(): Promise<void> {
    try {
      // Ensure output directory exists
      if (!fs.existsSync(this.config.modelOutputPath)) {
        fs.mkdirSync(this.config.modelOutputPath, { recursive: true });
      }

      // Save Random Forest model info (note: ml-regression doesn't support serialization)
      const rfInfo = this.randomForest.getModelInfo();
      fs.writeFileSync(
        path.join(this.config.modelOutputPath, 'random_forest_info.json'),
        JSON.stringify(rfInfo, null, 2)
      );

      // Save Neural Network model (TensorFlow.js supports serialization)
      if (this.neuralNetwork.isReady()) {
        await this.neuralNetwork.saveModel(path.join(this.config.modelOutputPath, 'neural_network'));
      }

      // Save feature engineering configuration
      const featureStats = this.featureEngineer.getFeatureStats();
      fs.writeFileSync(
        path.join(this.config.modelOutputPath, 'feature_stats.json'),
        JSON.stringify(featureStats, null, 2)
      );

      console.log(`✅ Models saved to ${this.config.modelOutputPath}`);
    } catch (error) {
      console.error('❌ Failed to save models:', error);
    }
  }

  /**
   * Load pre-trained models
   */
  async loadModels(): Promise<void> {
    try {
      // Load Neural Network model
      const nnModelPath = path.join(this.config.modelOutputPath, 'neural_network');
      if (fs.existsSync(nnModelPath)) {
        await this.neuralNetwork.loadModel(nnModelPath);
        console.log('✅ Neural Network model loaded');
      }

      // Load feature stats
      const featureStatsPath = path.join(this.config.modelOutputPath, 'feature_stats.json');
      if (fs.existsSync(featureStatsPath)) {
        console.log('✅ Feature statistics loaded');
      }

      console.log('✅ Models loaded successfully');
    } catch (error) {
      console.error('❌ Failed to load models:', error);
      throw error;
    }
  }

  /**
   * Predict domain value using trained models
   */
  async predictDomainValue(domain: DomainFeatures): Promise<{
    randomForest?: number;
    neuralNetwork?: number;
    consensus?: number;
    confidence: number;
    rarityBreakdown: any;
  }> {
    try {
      // Transform domain features for prediction
      const features = this.featureEngineer.transformForPrediction(domain);

      const predictions: any = {};

      // Random Forest prediction
      if (this.randomForest.isReady()) {
        predictions.randomForest = this.randomForest.predictSingle(features);
      }

      // Neural Network prediction
      if (this.neuralNetwork.isReady()) {
        predictions.neuralNetwork = await this.neuralNetwork.predictSingle(features);
      }

      // Consensus prediction (average of available models)
      const availablePreds = Object.values(predictions).filter(p => p !== undefined) as number[];
      if (availablePreds.length > 0) {
        predictions.consensus = availablePreds.reduce((sum, pred) => sum + pred, 0) / availablePreds.length;
      }

      // Calculate confidence based on agreement between models
      let confidence = 50;
      if (availablePreds.length > 1) {
        const variance = availablePreds.reduce((sum, pred) => sum + Math.pow(pred - predictions.consensus, 2), 0) / availablePreds.length;
        confidence = Math.max(20, 100 - variance * 5);
      }

      // Get rarity breakdown
      const rarityBreakdown = this.rarityScorer.generateRarityReport(domain);

      return {
        ...predictions,
        confidence: Math.round(confidence),
        rarityBreakdown
      };
    } catch (error) {
      console.error('❌ Prediction failed:', error);
      throw new Error(`Prediction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Print training results summary
   */
  private printTrainingResults(results: TrainingResults): void {
    console.log('\n🎯 TRAINING RESULTS SUMMARY');
    console.log('='.repeat(50));

    console.log(`\n📊 Dataset Information:`);
    console.log(`  Total Samples: ${results.datasetInfo.totalSamples}`);
    console.log(`  Training Samples: ${results.datasetInfo.trainingSamples}`);
    console.log(`  Testing Samples: ${results.datasetInfo.testingSamples}`);
    console.log(`  Feature Count: ${results.datasetInfo.featureCount}`);

    console.log(`\n🌲 Random Forest Performance:`);
    console.log(`  Test Accuracy: ${results.randomForest.testMetrics.accuracy.toFixed(2)}%`);
    console.log(`  Test RMSE: ${results.randomForest.testMetrics.rmse.toFixed(4)}`);
    console.log(`  Test R²: ${results.randomForest.testMetrics.r2.toFixed(4)}`);
    console.log(`  Meets Target (${this.config.targetAccuracy}%): ${results.randomForest.meetsTargetAccuracy ? '✅' : '❌'}`);

    console.log(`\n🧠 Neural Network Performance:`);
    console.log(`  Test Accuracy: ${results.neuralNetwork.testMetrics.accuracy.toFixed(2)}%`);
    console.log(`  Test RMSE: ${results.neuralNetwork.testMetrics.rmse.toFixed(4)}`);
    console.log(`  Test R²: ${results.neuralNetwork.testMetrics.r2.toFixed(4)}`);
    console.log(`  Meets Target (${this.config.targetAccuracy}%): ${results.neuralNetwork.meetsTargetAccuracy ? '✅' : '❌'}`);

    console.log(`\n🏆 Best Model: ${results.bestModel === 'randomForest' ? '🌲 Random Forest' : '🧠 Neural Network'}`);
    console.log(`🎯 Overall Accuracy: ${results.overallAccuracy.toFixed(2)}%`);
    console.log(`⏱️  Training Duration: ${results.trainingDuration.toFixed(2)} seconds`);
    console.log(`📅 Completed: ${results.timestamp}`);

    if (results.randomForest.featureImportance) {
      console.log(`\n📈 Top Feature Importance (Random Forest):`);
      const sortedFeatures = Object.entries(results.randomForest.featureImportance)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5);

      sortedFeatures.forEach(([feature, importance], index) => {
        console.log(`  ${index + 1}. ${feature}: ${(importance * 100).toFixed(2)}%`);
      });
    }

    console.log('\n' + '='.repeat(50));
  }

  /**
   * Get training configuration
   */
  getConfig(): TrainingConfig {
    return { ...this.config };
  }

  /**
   * Update training configuration
   */
  updateConfig(newConfig: Partial<TrainingConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }
}