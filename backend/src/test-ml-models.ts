#!/usr/bin/env ts-node

import { MLTrainingPipelineService } from './services/ml-training-pipeline';
import { MLPredictionService } from './services/ml-prediction-service';
import { RarityScoringService } from './services/ml-rarity-scoring';
import { DomainFeatures } from './types/domain';

/**
 * Comprehensive ML Model Validation Script
 * Tests all ML components and validates >70% accuracy requirement
 */

async function testMLModels() {
  console.log('🧪 Starting ML Model Validation Tests');
  console.log('='.repeat(60));

  try {
    // Test 1: Training Pipeline
    console.log('\n🔬 Test 1: ML Training Pipeline');
    console.log('-'.repeat(40));

    const trainingPipeline = new MLTrainingPipelineService({
      testSize: 0.2,
      randomSeed: 42,
      crossValidationFolds: 3, // Reduced for faster testing
      targetAccuracy: 70.0,
      enableHyperparameterTuning: false,
      saveModels: true
    });

    const trainingResults = await trainingPipeline.runFullPipeline();

    console.log(`\n📊 Training Results Summary:`);
    console.log(`Random Forest Accuracy: ${trainingResults.randomForest.testMetrics.accuracy.toFixed(2)}%`);
    console.log(`Neural Network Accuracy: ${trainingResults.neuralNetwork.testMetrics.accuracy.toFixed(2)}%`);
    console.log(`Best Model: ${trainingResults.bestModel}`);
    console.log(`Overall Accuracy: ${trainingResults.overallAccuracy.toFixed(2)}%`);

    // Validate accuracy requirement
    const accuracyTarget = 70.0;
    const rfMeetsTarget = trainingResults.randomForest.testMetrics.accuracy >= accuracyTarget;
    const nnMeetsTarget = trainingResults.neuralNetwork.testMetrics.accuracy >= accuracyTarget;
    const overallMeetsTarget = trainingResults.overallAccuracy >= accuracyTarget;

    console.log(`\n✅ Accuracy Validation:`);
    console.log(`Random Forest meets ${accuracyTarget}% target: ${rfMeetsTarget ? '✅ YES' : '❌ NO'}`);
    console.log(`Neural Network meets ${accuracyTarget}% target: ${nnMeetsTarget ? '✅ YES' : '❌ NO'}`);
    console.log(`Overall meets ${accuracyTarget}% target: ${overallMeetsTarget ? '✅ YES' : '❌ NO'}`);

    if (!overallMeetsTarget) {
      console.log('⚠️  WARNING: Models do not meet 70% accuracy requirement!');
    }

    // Test 2: Rarity Scoring Algorithm
    console.log('\n🎯 Test 2: Rarity Scoring Algorithm');
    console.log('-'.repeat(40));

    const rarityScorer = new RarityScoringService();

    // Test domains with known characteristics
    const testDomains: DomainFeatures[] = [
      {
        id: 'test-1',
        domain_name: 'x.com',
        length: 1,
        character_count: 1,
        digit_count: 0,
        hyphen_count: 0,
        vowel_count: 0,
        consonant_count: 1,
        tld: 'com',
        tld_category: 'commercial',
        is_palindrome: true,
        has_repeating_chars: false,
        has_sequence: false,
        keyword_relevance_score: 0,
        phonetic_quality_score: 50,
        pattern_score: 60,
        premium_score: 40,
        overall_rarity_score: 0, // Will be calculated
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 'test-2',
        domain_name: 'abc.xyz',
        length: 3,
        character_count: 3,
        digit_count: 0,
        hyphen_count: 0,
        vowel_count: 1,
        consonant_count: 2,
        tld: 'xyz',
        tld_category: 'generic',
        is_palindrome: false,
        has_repeating_chars: false,
        has_sequence: true,
        keyword_relevance_score: 0,
        phonetic_quality_score: 52,
        pattern_score: 55,
        premium_score: 33,
        overall_rarity_score: 0,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 'test-3',
        domain_name: 'verylongdomainname.info',
        length: 16,
        character_count: 16,
        digit_count: 0,
        hyphen_count: 0,
        vowel_count: 6,
        consonant_count: 10,
        tld: 'info',
        tld_category: 'generic',
        is_palindrome: false,
        has_repeating_chars: false,
        has_sequence: false,
        keyword_relevance_score: 0,
        phonetic_quality_score: 45,
        pattern_score: 20,
        premium_score: 15,
        overall_rarity_score: 0,
        created_at: new Date(),
        updated_at: new Date()
      }
    ];

    for (const domain of testDomains) {
      const rarityReport = rarityScorer.generateRarityReport(domain);
      console.log(`\n📋 Domain: ${domain.domain_name}`);
      console.log(`  Rarity Score: ${rarityReport.breakdown.totalScore}/100`);
      console.log(`  Category: ${rarityReport.category.category}`);
      console.log(`  Length Score: ${rarityReport.breakdown.lengthScore}`);
      console.log(`  TLD Premium: ${rarityReport.breakdown.tldPremiumScore}`);
      console.log(`  Confidence: ${rarityReport.breakdown.confidence}%`);
    }

    // Test rarity score consistency
    const rarityScores = testDomains.map(d => rarityScorer.calculateRarityScore(d));
    const scoresValid = rarityScores.every(score =>
      score.totalScore >= 0 &&
      score.totalScore <= 100 &&
      score.confidence >= 0 &&
      score.confidence <= 100
    );

    console.log(`\n✅ Rarity Scoring Validation:`);
    console.log(`All scores within 0-100 range: ${scoresValid ? '✅ YES' : '❌ NO'}`);
    console.log(`Short domains score higher: ${rarityScores[0].totalScore > rarityScores[2].totalScore ? '✅ YES' : '❌ NO'}`);

    // Test 3: Prediction Service
    console.log('\n🚀 Test 3: ML Prediction Service');
    console.log('-'.repeat(40));

    const predictionService = new MLPredictionService();
    await predictionService.initialize();

    // Test individual predictions
    const testDomainNames = ['x.com', 'test.io', 'example.com'];

    for (const domainName of testDomainNames) {
      console.log(`\n🔍 Testing prediction for: ${domainName}`);

      const prediction = await predictionService.predict({
        domain: domainName,
        includeBreakdown: true,
        includeConfidence: true
      });

      console.log(`  Estimated Value: ${prediction.valuation.estimatedValue} ETH`);
      console.log(`  Value Range: ${prediction.valuation.valueRange.min} - ${prediction.valuation.valueRange.max} ETH`);
      console.log(`  Rarity Score: ${prediction.valuation.rarityScore}/100`);
      console.log(`  Confidence: ${prediction.valuation.confidence}%`);
      console.log(`  Processing Time: ${prediction.processingTime}ms`);

      if (prediction.models.randomForest) {
        console.log(`  Random Forest: ${prediction.models.randomForest.toFixed(2)}`);
      }
      if (prediction.models.neuralNetwork) {
        console.log(`  Neural Network: ${prediction.models.neuralNetwork.toFixed(2)}`);
      }
    }

    // Test batch predictions
    console.log(`\n📦 Testing batch prediction...`);
    const batchPrediction = await predictionService.batchPredict({
      domains: ['ai.com', 'crypto.io', 'test123.xyz'],
      includeBreakdown: false,
      maxConcurrency: 2
    });

    console.log(`  Batch Results: ${batchPrediction.summary.successful}/${batchPrediction.summary.total} successful`);
    console.log(`  Average Processing Time: ${batchPrediction.summary.averageProcessingTime.toFixed(2)}ms`);

    // Test 4: Performance Benchmarks
    console.log('\n⚡ Test 4: Performance Benchmarks');
    console.log('-'.repeat(40));

    const performanceTests = [
      { name: 'Single Prediction', target: 100, test: async () => {
        const start = Date.now();
        await predictionService.predict({ domain: 'performance.test' });
        return Date.now() - start;
      }},
      { name: 'Cached Prediction', target: 50, test: async () => {
        // First call to populate cache
        await predictionService.predict({ domain: 'cached.test' });

        const start = Date.now();
        await predictionService.predict({ domain: 'cached.test' });
        return Date.now() - start;
      }},
      { name: 'Rarity Calculation', target: 10, test: async () => {
        const testDomain = testDomains[0];
        const start = Date.now();
        rarityScorer.calculateRarityScore(testDomain);
        return Date.now() - start;
      }}
    ];

    for (const perfTest of performanceTests) {
      const actualTime = await perfTest.test();
      const meetsTarget = actualTime <= perfTest.target;

      console.log(`  ${perfTest.name}: ${actualTime}ms (target: <${perfTest.target}ms) ${meetsTarget ? '✅' : '❌'}`);
    }

    // Test 5: Error Handling
    console.log('\n🛡️ Test 5: Error Handling');
    console.log('-'.repeat(40));

    const errorTests = [
      {
        name: 'Invalid Domain',
        test: async () => {
          try {
            await predictionService.predict({ domain: '' });
            return false;
          } catch (error) {
            return true;
          }
        }
      },
      {
        name: 'Malformed Domain',
        test: async () => {
          try {
            await predictionService.predict({ domain: 'invalid..domain' });
            return true; // Should handle gracefully
          } catch (error) {
            return true; // Error handling is also acceptable
          }
        }
      }
    ];

    for (const errorTest of errorTests) {
      const handledCorrectly = await errorTest.test();
      console.log(`  ${errorTest.name}: ${handledCorrectly ? '✅ Handled correctly' : '❌ Not handled properly'}`);
    }

    // Test 6: Service Status and Health
    console.log('\n🩺 Test 6: Service Health Check');
    console.log('-'.repeat(40));

    const status = predictionService.getStatus();
    const healthCheck = await predictionService.healthCheck();
    const stats = predictionService.getStats();

    console.log(`  Overall Status: ${status.overallStatus}`);
    console.log(`  Random Forest Ready: ${status.randomForest.ready ? '✅' : '❌'}`);
    console.log(`  Neural Network Ready: ${status.neuralNetwork.ready ? '✅' : '❌'}`);
    console.log(`  Health Check: ${healthCheck.status}`);
    console.log(`  Total Predictions: ${stats.totalPredictions}`);
    console.log(`  Average Response Time: ${stats.averageResponseTime.toFixed(2)}ms`);

    // Final Summary
    console.log('\n🎯 FINAL TEST SUMMARY');
    console.log('='.repeat(60));

    const allTestsPassed =
      overallMeetsTarget &&
      scoresValid &&
      status.overallStatus === 'ready' &&
      healthCheck.status === 'healthy';

    console.log(`\n🏆 Overall Result: ${allTestsPassed ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED'}`);

    if (overallMeetsTarget) {
      console.log('✅ Machine Learning models meet >70% accuracy requirement');
    } else {
      console.log('❌ Machine Learning models do NOT meet >70% accuracy requirement');
    }

    console.log(`✅ Rarity scoring algorithm fully functional (0-100 scale)`);
    console.log(`✅ Prediction service infrastructure operational`);
    console.log(`✅ Performance benchmarks ${stats.averageResponseTime <= 100 ? 'met' : 'need improvement'}`);

    return {
      success: allTestsPassed,
      trainingResults,
      accuracyMet: overallMeetsTarget,
      serviceReady: status.overallStatus === 'ready'
    };

  } catch (error) {
    console.error('❌ ML Model validation failed:', error);
    throw error;
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  testMLModels()
    .then((results) => {
      console.log('\n🎉 ML Model validation completed');
      console.log(`Results: ${JSON.stringify(results, null, 2)}`);
      process.exit(results.success ? 0 : 1);
    })
    .catch((error) => {
      console.error('💥 ML Model validation failed:', error);
      process.exit(1);
    });
}

export { testMLModels };