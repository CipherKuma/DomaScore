import * as tf from '@tensorflow/tfjs-node';
import { ModelMetrics } from './ml-random-forest';

export interface NeuralNetworkConfig {
  hiddenLayers: number[];
  activation: 'relu' | 'sigmoid' | 'tanh' | 'linear';
  outputActivation: 'relu' | 'sigmoid' | 'tanh' | 'linear';
  learningRate: number;
  epochs: number;
  batchSize: number;
  validationSplit: number;
  dropout: number;
  l2Regularization: number;
  earlyStopping: boolean;
  patience: number;
}

export interface TrainingHistory {
  loss: number[];
  valLoss: number[];
  mae: number[];
  valMae: number[];
  epoch: number[];
}

export class NeuralNetworkModelService {
  private model: tf.Sequential | null = null;
  private config: NeuralNetworkConfig;
  private isTrained: boolean = false;
  private trainingHistory: TrainingHistory | null = null;
  private inputDim: number = 0;

  constructor(config: Partial<NeuralNetworkConfig> = {}) {
    this.config = {
      hiddenLayers: [64, 32, 16],
      activation: 'relu',
      outputActivation: 'linear',
      learningRate: 0.001,
      epochs: 100,
      batchSize: 16,
      validationSplit: 0.2,
      dropout: 0.3,
      l2Regularization: 0.01,
      earlyStopping: true,
      patience: 10,
      ...config
    };
  }

  /**
   * Build the neural network architecture
   */
  private buildModel(inputDim: number): tf.Sequential {
    console.log('🧠 Building neural network architecture...');

    const model = tf.sequential();

    // Input layer
    model.add(tf.layers.dense({
      inputDim: inputDim,
      units: this.config.hiddenLayers[0],
      activation: this.config.activation,
      kernelRegularizer: tf.regularizers.l2({ l2: this.config.l2Regularization }),
      name: 'input_layer'
    }));

    // Add dropout after input layer
    if (this.config.dropout > 0) {
      model.add(tf.layers.dropout({ rate: this.config.dropout }));
    }

    // Hidden layers
    for (let i = 1; i < this.config.hiddenLayers.length; i++) {
      model.add(tf.layers.dense({
        units: this.config.hiddenLayers[i],
        activation: this.config.activation,
        kernelRegularizer: tf.regularizers.l2({ l2: this.config.l2Regularization }),
        name: `hidden_layer_${i}`
      }));

      // Add dropout between hidden layers
      if (this.config.dropout > 0) {
        model.add(tf.layers.dropout({ rate: this.config.dropout }));
      }
    }

    // Output layer
    model.add(tf.layers.dense({
      units: 1,
      activation: this.config.outputActivation,
      name: 'output_layer'
    }));

    // Compile model
    model.compile({
      optimizer: tf.train.adam(this.config.learningRate),
      loss: 'meanSquaredError',
      metrics: ['mae']
    });

    console.log('✅ Neural network architecture built');
    model.summary();

    return model;
  }

  /**
   * Train the neural network
   */
  async train(
    xTrain: number[][],
    yTrain: number[],
    xVal?: number[][],
    yVal?: number[]
  ): Promise<ModelMetrics> {
    try {
      console.log('🧠 Training neural network...');
      console.log(`📊 Training data: ${xTrain.length} samples, ${xTrain[0].length} features`);

      this.inputDim = xTrain[0].length;
      this.model = this.buildModel(this.inputDim);

      // Convert to tensors
      const xTrainTensor = tf.tensor2d(xTrain);
      const yTrainTensor = tf.tensor2d(yTrain, [yTrain.length, 1]);

      let xValTensor: tf.Tensor2D | undefined;
      let yValTensor: tf.Tensor2D | undefined;

      if (xVal && yVal) {
        xValTensor = tf.tensor2d(xVal);
        yValTensor = tf.tensor2d(yVal, [yVal.length, 1]);
      }

      // Prepare callbacks
      const callbacks: tf.CustomCallback[] = [];

      // Early stopping callback
      if (this.config.earlyStopping) {
        const earlyStopping = tf.callbacks.earlyStopping({
          monitor: 'val_loss',
          patience: this.config.patience,
          restoreBestWeights: true
        });
        callbacks.push(earlyStopping as any);
      }

      // Training history callback
      const historyCallback = new tf.CustomCallback({
        onEpochEnd: (epoch, logs) => {
          if (epoch % 10 === 0) {
            console.log(`Epoch ${epoch + 1}: loss=${logs?.loss?.toFixed(4)}, val_loss=${logs?.val_loss?.toFixed(4)}`);
          }
        }
      });
      callbacks.push(historyCallback);

      // Train the model
      const fitConfig: tf.ModelFitArgs = {
        epochs: this.config.epochs,
        batchSize: this.config.batchSize,
        validationSplit: xVal && yVal ? undefined : this.config.validationSplit,
        validationData: xVal && yVal && xValTensor && yValTensor ? [xValTensor, yValTensor] : undefined,
        callbacks: callbacks,
        verbose: 0
      };

      const history = await this.model.fit(xTrainTensor, yTrainTensor, fitConfig);

      // Store training history
      this.trainingHistory = {
        loss: history.history.loss as number[],
        valLoss: history.history.val_loss as number[],
        mae: history.history.mae as number[],
        valMae: history.history.val_mae as number[],
        epoch: Array.from({ length: history.epoch.length }, (_, i) => i + 1)
      };

      this.isTrained = true;

      console.log('✅ Neural network training completed');

      // Calculate training metrics
      const predictions = await this.predict(xTrain);
      const metrics = this.calculateMetrics(yTrain, predictions);

      console.log(`📈 Training Metrics:
        - RMSE: ${metrics.rmse.toFixed(4)}
        - MAE: ${metrics.mae.toFixed(4)}
        - R²: ${metrics.r2.toFixed(4)}
        - Accuracy: ${metrics.accuracy.toFixed(2)}%`);

      // Clean up tensors
      xTrainTensor.dispose();
      yTrainTensor.dispose();
      if (xValTensor) xValTensor.dispose();
      if (yValTensor) yValTensor.dispose();

      return metrics;
    } catch (error) {
      console.error('❌ Neural network training failed:', error);
      throw new Error(`Neural network training failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Make predictions
   */
  async predict(xTest: number[][]): Promise<number[]> {
    if (!this.model || !this.isTrained) {
      throw new Error('Model not trained. Call train() first.');
    }

    try {
      const xTestTensor = tf.tensor2d(xTest);
      const predictionsTensor = this.model.predict(xTestTensor) as tf.Tensor;
      const predictions = await predictionsTensor.data();

      // Clean up tensors
      xTestTensor.dispose();
      predictionsTensor.dispose();

      // Convert to array and clamp values between 0-100
      return Array.from(predictions).map(pred => Math.max(0, Math.min(100, pred)));
    } catch (error) {
      console.error('❌ Neural network prediction failed:', error);
      throw new Error(`Prediction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Predict single domain
   */
  async predictSingle(features: number[]): Promise<number> {
    const predictions = await this.predict([features]);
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
  ): Promise<{ foldResults: ModelMetrics[]; meanMetrics: ModelMetrics }> {
    console.log(`🔄 Performing ${kFolds}-fold cross-validation with neural network...`);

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

      // Create new model for this fold
      const foldModel = new NeuralNetworkModelService({
        ...this.config,
        epochs: Math.min(this.config.epochs, 50) // Reduce epochs for CV
      });

      // Train fold model
      await foldModel.train(xTrain, yTrain);

      // Make predictions
      const valPredictions = await foldModel.predict(xVal);

      // Calculate metrics for this fold
      const foldMetrics = this.calculateMetrics(yVal, valPredictions, valDomains);
      foldResults.push(foldMetrics);

      console.log(`✅ Fold ${fold + 1} - RMSE: ${foldMetrics.rmse.toFixed(4)}, R²: ${foldMetrics.r2.toFixed(4)}, Accuracy: ${foldMetrics.accuracy.toFixed(2)}%`);

      // Clean up fold model
      if (foldModel.model) {
        foldModel.model.dispose();
      }
    }

    // Calculate mean metrics
    const meanMetrics = this.calculateMeanMetrics(foldResults);

    console.log(`📊 Neural Network Cross-Validation Results:
      - Mean RMSE: ${meanMetrics.rmse.toFixed(4)}
      - Mean R²: ${meanMetrics.r2.toFixed(4)}
      - Mean Accuracy: ${meanMetrics.accuracy.toFixed(2)}%`);

    return { foldResults, meanMetrics };
  }

  /**
   * Calculate mean metrics across folds
   */
  private calculateMeanMetrics(foldResults: ModelMetrics[]): ModelMetrics {
    const n = foldResults.length;
    return {
      mse: foldResults.reduce((sum, m) => sum + m.mse, 0) / n,
      rmse: foldResults.reduce((sum, m) => sum + m.rmse, 0) / n,
      mae: foldResults.reduce((sum, m) => sum + m.mae, 0) / n,
      r2: foldResults.reduce((sum, m) => sum + m.r2, 0) / n,
      accuracy: foldResults.reduce((sum, m) => sum + m.accuracy, 0) / n,
      predictions: []
    };
  }

  /**
   * Get training history
   */
  getTrainingHistory(): TrainingHistory | null {
    return this.trainingHistory;
  }

  /**
   * Save model to file
   */
  async saveModel(modelPath: string): Promise<void> {
    if (!this.model || !this.isTrained) {
      throw new Error('Model not trained. Call train() first.');
    }

    try {
      await this.model.save(`file://${modelPath}`);
      console.log(`✅ Model saved to ${modelPath}`);
    } catch (error) {
      console.error('❌ Failed to save model:', error);
      throw new Error(`Failed to save model: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Load model from file
   */
  async loadModel(modelPath: string): Promise<void> {
    try {
      this.model = await tf.loadLayersModel(`file://${modelPath}`) as tf.Sequential;
      this.isTrained = true;
      console.log(`✅ Model loaded from ${modelPath}`);
    } catch (error) {
      console.error('❌ Failed to load model:', error);
      throw new Error(`Failed to load model: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get model summary
   */
  getModelSummary(): string {
    if (!this.model) {
      return 'Model not built yet';
    }

    // Capture the summary output
    let summary = '';
    const originalLog = console.log;
    console.log = (message: any) => {
      summary += message + '\n';
    };

    this.model.summary();
    console.log = originalLog;

    return summary;
  }

  /**
   * Get model configuration
   */
  getModelInfo(): {
    config: NeuralNetworkConfig;
    isTrained: boolean;
    inputDim: number;
    modelType: string;
    totalParams?: number;
  } {
    let totalParams;
    if (this.model) {
      totalParams = this.model.countParams();
    }

    return {
      config: this.config,
      isTrained: this.isTrained,
      inputDim: this.inputDim,
      modelType: 'NeuralNetwork',
      totalParams
    };
  }

  /**
   * Check if model is ready for predictions
   */
  isReady(): boolean {
    return this.isTrained && this.model !== null;
  }

  /**
   * Dispose of the model to free memory
   */
  dispose(): void {
    if (this.model) {
      this.model.dispose();
      this.model = null;
      this.isTrained = false;
      console.log('✅ Neural network model disposed');
    }
  }

  /**
   * Get memory usage
   */
  getMemoryUsage(): { numTensors: number; numBytes: number } {
    return tf.memory();
  }
}