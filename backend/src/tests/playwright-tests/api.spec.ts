import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:3001';

test.describe('DomaScore API Tests', () => {
  test('health check endpoint', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/health`);

    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body).toHaveProperty('status', 'healthy');
    expect(body).toHaveProperty('timestamp');
    expect(body).toHaveProperty('version');
  });

  test('API status endpoint', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/v1/status`);

    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body).toHaveProperty('connections');
    expect(body).toHaveProperty('stats');
    expect(body).toHaveProperty('timestamp');

    expect(body.connections).toHaveProperty('subgraph');
    expect(body.connections).toHaveProperty('poll');
    expect(typeof body.connections.subgraph).toBe('boolean');
    expect(typeof body.connections.poll).toBe('boolean');
  });

  test('single domain valuation', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/api/v1/valuations`, {
      data: {
        domain: 'test.com'
      }
    });

    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body).toHaveProperty('domain', 'test.com');
    expect(body).toHaveProperty('features');
    expect(body).toHaveProperty('valuation');
    expect(body).toHaveProperty('timestamp');

    // Check features structure
    expect(body.features).toHaveProperty('domain_name');
    expect(body.features).toHaveProperty('length');
    expect(body.features).toHaveProperty('overall_rarity_score');
    expect(body.features).toHaveProperty('premium_score');

    // Check valuation structure
    expect(body.valuation).toHaveProperty('rarity_score');
    expect(body.valuation).toHaveProperty('premium_score');
    expect(body.valuation).toHaveProperty('estimated_value_range');

    // Check value range
    expect(body.valuation.estimated_value_range).toHaveProperty('min');
    expect(body.valuation.estimated_value_range).toHaveProperty('max');
    expect(body.valuation.estimated_value_range).toHaveProperty('currency', 'ETH');
  });

  test('domain valuation validation', async ({ request }) => {
    // Test missing domain
    const response = await request.post(`${BASE_URL}/api/v1/valuations`, {
      data: {}
    });

    expect(response.status()).toBe(400);

    const body = await response.json();
    expect(body).toHaveProperty('error', 'Domain name is required');
  });

  test('batch domain valuation', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/api/v1/valuations/batch`, {
      data: {
        domains: ['test.com', 'example.io', 'crypto.ai']
      }
    });

    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body).toHaveProperty('results');
    expect(body).toHaveProperty('total', 3);
    expect(body).toHaveProperty('successful');
    expect(body).toHaveProperty('timestamp');

    expect(Array.isArray(body.results)).toBe(true);
    expect(body.results).toHaveLength(3);

    // Check first result
    const firstResult = body.results[0];
    expect(firstResult).toHaveProperty('domain');
    expect(firstResult).toHaveProperty('features');
    expect(firstResult).toHaveProperty('valuation');
  });

  test('batch valuation validation', async ({ request }) => {
    // Test missing domains array
    const response1 = await request.post(`${BASE_URL}/api/v1/valuations/batch`, {
      data: {}
    });

    expect(response1.status()).toBe(400);

    // Test too many domains (>100)
    const largeDomainList = Array.from({ length: 101 }, (_, i) => `domain${i}.com`);
    const response2 = await request.post(`${BASE_URL}/api/v1/valuations/batch`, {
      data: {
        domains: largeDomainList
      }
    });

    expect(response2.status()).toBe(400);

    const body = await response2.json();
    expect(body).toHaveProperty('error', 'Maximum 100 domains per batch');
  });

  test('get domain features', async ({ request }) => {
    // First create a domain with features
    await request.post(`${BASE_URL}/api/v1/valuations`, {
      data: { domain: 'testfeatures.com' }
    });

    // Then get the features
    const response = await request.get(`${BASE_URL}/api/v1/scores/testfeatures.com`);

    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body).toHaveProperty('domain', 'testfeatures.com');
    expect(body).toHaveProperty('features');
    expect(body).toHaveProperty('timestamp');

    expect(body.features).toHaveProperty('domain_name');
    expect(body.features).toHaveProperty('length');
    expect(body.features).toHaveProperty('overall_rarity_score');
  });

  test('get domain features - not found', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/v1/scores/nonexistent-domain-12345.com`);

    expect(response.status()).toBe(404);

    const body = await response.json();
    expect(body).toHaveProperty('error', 'Domain not found');
  });

  test('get top domains', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/v1/top-domains?limit=5`);

    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body).toHaveProperty('domains');
    expect(body).toHaveProperty('total');
    expect(body).toHaveProperty('timestamp');

    expect(Array.isArray(body.domains)).toBe(true);
    expect(body.domains.length).toBeLessThanOrEqual(5);

    // Check domain structure if any domains exist
    if (body.domains.length > 0) {
      const firstDomain = body.domains[0];
      expect(firstDomain).toHaveProperty('domain_name');
      expect(firstDomain).toHaveProperty('overall_rarity_score');

      // Check that domains are sorted by rarity score (descending)
      for (let i = 1; i < body.domains.length; i++) {
        expect(parseFloat(body.domains[i - 1].overall_rarity_score))
          .toBeGreaterThanOrEqual(parseFloat(body.domains[i].overall_rarity_score));
      }
    }
  });

  test('generate ML dataset', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/v1/dataset?limit=10`);

    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body).toHaveProperty('dataset');
    expect(body).toHaveProperty('timestamp');

    const dataset = body.dataset;
    expect(dataset).toHaveProperty('domains');
    expect(dataset).toHaveProperty('metadata');

    expect(Array.isArray(dataset.domains)).toBe(true);
    expect(dataset.domains.length).toBeLessThanOrEqual(10);

    // Check metadata
    expect(dataset.metadata).toHaveProperty('totalRecords');
    expect(dataset.metadata).toHaveProperty('featuresCount');
    expect(dataset.metadata).toHaveProperty('salesCount');

    // Check domain structure if any domains exist
    if (dataset.domains.length > 0) {
      const firstDomain = dataset.domains[0];
      expect(firstDomain).toHaveProperty('domain_name');
      expect(firstDomain).toHaveProperty('length');
      expect(firstDomain).toHaveProperty('overall_rarity_score');
      expect(firstDomain).toHaveProperty('tld');
    }
  });

  test('get collection statistics', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/v1/stats`);

    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body).toHaveProperty('stats');
    expect(body).toHaveProperty('timestamp');

    const stats = body.stats;
    expect(stats).toHaveProperty('totalDomains');
    expect(stats).toHaveProperty('domainsWithFeatures');
    expect(stats).toHaveProperty('domainsWithSales');
    expect(stats).toHaveProperty('averageRarityScore');
    expect(stats).toHaveProperty('topTlds');

    expect(typeof stats.totalDomains).toBe('number');
    expect(typeof stats.domainsWithFeatures).toBe('number');
    expect(typeof stats.domainsWithSales).toBe('number');
    expect(Array.isArray(stats.topTlds)).toBe(true);
  });

  test('start data collection', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/api/v1/collect`, {
      data: {
        maxDomains: 10,
        batchSize: 5
      }
    });

    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body).toHaveProperty('message', 'Data collection started');
    expect(body).toHaveProperty('maxDomains', 10);
    expect(body).toHaveProperty('batchSize', 5);
    expect(body).toHaveProperty('timestamp');
  });

  test('404 handler', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/v1/nonexistent-endpoint`);

    expect(response.status()).toBe(404);

    const body = await response.json();
    expect(body).toHaveProperty('error', 'Endpoint not found');
    expect(body).toHaveProperty('path', '/api/v1/nonexistent-endpoint');
    expect(body).toHaveProperty('method', 'GET');
  });

  test('performance test - multiple concurrent valuations', async ({ request }) => {
    const domains = ['perf1.com', 'perf2.io', 'perf3.ai', 'perf4.net', 'perf5.org'];

    const startTime = Date.now();

    // Make concurrent requests
    const promises = domains.map(domain =>
      request.post(`${BASE_URL}/api/v1/valuations`, {
        data: { domain }
      })
    );

    const responses = await Promise.all(promises);
    const endTime = Date.now();

    // Check all responses are successful
    for (const response of responses) {
      expect(response.status()).toBe(200);
    }

    // Check performance (should complete within reasonable time)
    const duration = endTime - startTime;
    expect(duration).toBeLessThan(10000); // 10 seconds max

    console.log(`Performance test: ${domains.length} concurrent valuations completed in ${duration}ms`);
  });
});