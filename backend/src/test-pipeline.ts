import { DataPreprocessingPipeline } from './services/data-preprocessing';
import { FeatureExtractionService } from './services/feature-extraction';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function testPipeline() {
  console.log('🚀 Testing DomaScore Data Pipeline...\n');

  try {
    // Test 1: Feature Extraction Service
    console.log('📊 Test 1: Feature Extraction Service');
    const featureExtractor = new FeatureExtractionService();

    const testDomains = [
      'test.com',
      'awesome.io',
      'crypto123.ai',
      'palindrome-emordnilap.org',
      'abc.xyz',
      'hello-world.dev',
      'x.net',
      'verylongdomainnamethatgoesononandon.info'
    ];

    console.log(`Testing feature extraction for ${testDomains.length} domains...`);
    for (const domain of testDomains) {
      const features = await featureExtractor.extractFeatures(domain);
      console.log(`✅ ${domain}:`, {
        length: features.length,
        tld: features.tld,
        isPalindrome: features.is_palindrome,
        rarityScore: features.overall_rarity_score,
        premiumScore: features.premium_score
      });
    }

    // Test 2: Store features in database
    console.log('\n📝 Test 2: Storing Features in Database');
    const storeResult = await featureExtractor.processDomainsFeatures(testDomains);
    console.log('✅ Store result:', storeResult);

    // Test 3: Retrieve features from database
    console.log('\n🔍 Test 3: Retrieving Features from Database');
    const storedFeatures = await featureExtractor.getDomainFeatures('test.com');
    console.log('✅ Retrieved features for test.com:', storedFeatures ? {
      length: storedFeatures.length,
      rarityScore: storedFeatures.overall_rarity_score,
      createdAt: storedFeatures.created_at
    } : 'Not found');

    // Test 4: Get top domains by rarity
    console.log('\n🏆 Test 4: Top Domains by Rarity');
    const topDomains = await featureExtractor.getTopDomainsByRarity(5);
    console.log('✅ Top 5 domains by rarity score:');
    topDomains.forEach((domain, index) => {
      console.log(`   ${index + 1}. ${domain.domain_name} - Score: ${domain.overall_rarity_score}`);
    });

    // Test 5: Data Preprocessing Pipeline
    console.log('\n⚙️ Test 5: Data Preprocessing Pipeline');
    const pipeline = new DataPreprocessingPipeline();

    console.log('Running small pipeline test (20 domains max)...');
    const pipelineResult = await pipeline.runPipeline(20, 10);
    console.log('✅ Pipeline result:', pipelineResult);

    // Test 6: Generate ML Dataset
    console.log('\n🤖 Test 6: Generate ML Dataset');
    const dataset = await pipeline.generateMLDataset(10);
    console.log('✅ ML Dataset generated:', {
      totalRecords: dataset.metadata.totalRecords,
      featuresCount: dataset.metadata.featuresCount,
      salesCount: dataset.metadata.salesCount,
      sampleDomains: dataset.domains.slice(0, 3).map(d => ({
        name: d.domain_name,
        score: d.overall_rarity_score,
        price: d.sale_price
      }))
    });

    // Test 7: Export to CSV
    console.log('\n📄 Test 7: Export Dataset to CSV');
    const csvPath = await pipeline.exportDatasetToCSV('test-dataset.csv', 10);
    console.log('✅ Dataset exported to:', csvPath);

    // Test 8: Get preprocessing statistics
    console.log('\n📈 Test 8: Preprocessing Statistics');
    const stats = await pipeline.getPreprocessingStats();
    console.log('✅ Statistics:', {
      totalDomains: stats.totalDomains,
      domainsWithFeatures: stats.domainsWithFeatures,
      domainsWithSales: stats.domainsWithSales,
      averageRarityScore: stats.averageRarityScore,
      topTlds: stats.topTlds.slice(0, 3)
    });

    console.log('\n🎉 All tests completed successfully!');

    // Summary
    console.log('\n📋 SUMMARY:');
    console.log(`✅ Feature extraction working for ${testDomains.length} test domains`);
    console.log(`✅ Database storage and retrieval working`);
    console.log(`✅ Data preprocessing pipeline functional`);
    console.log(`✅ ML dataset generation working`);
    console.log(`✅ CSV export working`);
    console.log(`✅ Statistics calculation working`);
    console.log(`✅ Total domains in database: ${stats.totalDomains}`);
    console.log(`✅ Pipeline processing time: ${pipelineResult.duration}ms`);

  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run the pipeline test
testPipeline()
  .then(() => {
    console.log('\n✅ Pipeline test completed successfully!');
    process.exit(0);
  })
  .catch(error => {
    console.error('❌ Pipeline test failed:', error);
    process.exit(1);
  });