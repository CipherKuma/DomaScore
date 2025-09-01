import { DataCollector } from './services/data-collector';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function testConnections() {
  console.log('Testing Doma API connections...');
  console.log('API Key present:', !!process.env.DOMA_API_KEY);

  try {
    const dataCollector = new DataCollector();

    const results = await dataCollector.testConnections();
    console.log('Connection test results:', results);

    if (results.subgraph && results.poll) {
      console.log('✅ All connections successful!');

      // Test a small data collection
      console.log('\nTesting data collection...');
      const collectionResult = await dataCollector.collectDomainSalesData(5, 1);
      console.log('Collection result:', collectionResult);

      // Test pagination
      console.log('\nTesting pagination...');
      const historicalData = await dataCollector.getHistoricalDomainData(1, 5);
      console.log('Historical data:', {
        totalCount: historicalData.totalCount,
        currentPage: historicalData.currentPage,
        totalPages: historicalData.totalPages,
        domainsCount: historicalData.domains.length,
      });

      // Get stats
      const stats = await dataCollector.getCollectionStats();
      console.log('\nCollection stats:', stats);

    } else {
      console.log('❌ Some connections failed');
    }

  } catch (error) {
    console.error('Error during testing:', error);
  }
}

// Run the test
testConnections()
  .then(() => {
    console.log('\nTest completed');
    process.exit(0);
  })
  .catch(error => {
    console.error('Test failed:', error);
    process.exit(1);
  });