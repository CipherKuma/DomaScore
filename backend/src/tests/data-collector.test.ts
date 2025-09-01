import { DataCollector } from '../services/data-collector';
import { DomaSubgraphClient } from '../services/doma-subgraph-client';
import { DomaPollClient } from '../services/doma-poll-client';

describe('Data Collection Services', () => {
  let dataCollector: DataCollector;
  let subgraphClient: DomaSubgraphClient;
  let pollClient: DomaPollClient;

  beforeAll(() => {
    dataCollector = new DataCollector();
    subgraphClient = new DomaSubgraphClient();
    pollClient = new DomaPollClient();
  });

  describe('DomaSubgraphClient', () => {
    test('should connect to GraphQL API', async () => {
      const result = await subgraphClient.testConnection();
      expect(result).toBe(true);
    }, 10000);

    test('should fetch names with pagination', async () => {
      const result = await subgraphClient.getNames(5, 0);
      expect(result).toHaveProperty('items');
      expect(result).toHaveProperty('totalCount');
      expect(result).toHaveProperty('hasMore');
      expect(result.items).toBeInstanceOf(Array);
      expect(result.items.length).toBeLessThanOrEqual(5);
    }, 10000);

    test('should cache results', async () => {
      // First call
      await subgraphClient.getNames(2, 0);

      // Second call should hit cache
      const result = await subgraphClient.getNames(2, 0);
      expect(result).toBeDefined();

      const stats = subgraphClient.getCacheStats();
      expect(stats.keys).toBeGreaterThan(0);
    }, 10000);
  });

  describe('DomaPollClient', () => {
    test('should connect to Poll API', async () => {
      const result = await pollClient.testConnection();
      expect(result).toBe(true);
    }, 10000);

    test('should fetch events', async () => {
      const result = await pollClient.pollEvents(5);
      expect(result).toHaveProperty('events');
      expect(result).toHaveProperty('lastId');
      expect(result).toHaveProperty('hasMoreEvents');
      expect(result.events).toBeInstanceOf(Array);
    }, 10000);

    test('should get token purchased events', async () => {
      const events = await pollClient.getTokenPurchasedEvents(5);
      expect(events).toBeInstanceOf(Array);
      // Events might be empty, that's ok
    }, 10000);
  });

  describe('DataCollector', () => {
    test('should test all connections', async () => {
      const results = await dataCollector.testConnections();
      expect(results).toHaveProperty('subgraph');
      expect(results).toHaveProperty('poll');
      expect(results.subgraph).toBe(true);
      expect(results.poll).toBe(true);
    }, 15000);

    test('should get collection stats', async () => {
      const stats = await dataCollector.getCollectionStats();
      expect(stats).toHaveProperty('totalEvents');
      expect(stats).toHaveProperty('processedEvents');
      expect(stats).toHaveProperty('totalSales');
      expect(stats).toHaveProperty('totalDomains');
      expect(stats).toHaveProperty('cacheStats');
      expect(typeof stats.totalEvents).toBe('number');
    }, 10000);

    test('should collect domain sales data', async () => {
      const result = await dataCollector.collectDomainSalesData(5, 1);
      expect(result).toHaveProperty('processed');
      expect(result).toHaveProperty('errors');
      expect(typeof result.processed).toBe('number');
      expect(typeof result.errors).toBe('number');
    }, 15000);

    test('should get historical data with pagination', async () => {
      const result = await dataCollector.getHistoricalDomainData(1, 10);
      expect(result).toHaveProperty('domains');
      expect(result).toHaveProperty('totalCount');
      expect(result).toHaveProperty('currentPage');
      expect(result).toHaveProperty('totalPages');
      expect(result).toHaveProperty('hasNext');
      expect(result).toHaveProperty('hasPrevious');
      expect(result.domains).toBeInstanceOf(Array);
      expect(result.currentPage).toBe(1);
    }, 10000);
  });

  afterAll(() => {
    // Clean up if needed
    dataCollector.clearAllCaches();
  });
});