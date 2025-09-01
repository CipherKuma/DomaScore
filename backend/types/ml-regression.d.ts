declare module 'ml-regression' {
  export class RandomForestRegression {
    constructor(options?: {
      nEstimators?: number;
      maxDepth?: number;
      minSamplesPerNode?: number;
      maxFeatures?: number | string;
      replacement?: boolean;
      seed?: number;
    });

    train(X: any, y: number[]): void;
    predict(X: any): number[];
  }
}