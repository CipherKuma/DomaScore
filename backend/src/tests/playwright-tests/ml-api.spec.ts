import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:3001';

test.describe('ML API Endpoints', () => {
  test.beforeAll(async () => {
    // Wait for API to be ready
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  test('Health check endpoint returns healthy status', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/health`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data.status).toBe('healthy');
    expect(data.timestamp).toBeDefined();
  });

  test('API status endpoint shows system status', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/v1/status`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data.connections).toBeDefined();
    expect(data.stats).toBeDefined();
    expect(data.timestamp).toBeDefined();
  });

  test('Dataset endpoint returns ML training data', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/v1/dataset`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data.dataset).toBeDefined();
    expect(data.dataset.domains).toBeDefined();
    expect(Array.isArray(data.dataset.domains)).toBe(true);
    expect(data.dataset.domains.length).toBeGreaterThan(0);

    // Validate domain structure
    const firstDomain = data.dataset.domains[0];
    expect(firstDomain.domain_name).toBeDefined();
    expect(firstDomain.length).toBeDefined();
    expect(firstDomain.overall_rarity_score).toBeDefined();
    expect(typeof firstDomain.overall_rarity_score).toBe('number');
  });

  test('Single domain valuation returns ML predictions', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/api/v1/valuations`, {
      data: {
        domain: 'test.com'
      }
    });

    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data.domain).toBe('test.com');
    expect(data.features).toBeDefined();
    expect(data.valuation).toBeDefined();
    expect(data.valuation.rarity_score).toBeDefined();
    expect(data.valuation.estimated_value_range).toBeDefined();
    expect(data.valuation.estimated_value_range.min).toBeDefined();
    expect(data.valuation.estimated_value_range.max).toBeDefined();
    expect(data.valuation.estimated_value_range.currency).toBe('ETH');
  });

  test('Batch domain valuation processes multiple domains', async ({ request }) => {
    const domains = ['test1.com', 'test2.io', 'test3.xyz'];

    const response = await request.post(`${BASE_URL}/api/v1/valuations/batch`, {
      data: {
        domains: domains
      }
    });

    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data.results).toBeDefined();
    expect(Array.isArray(data.results)).toBe(true);
    expect(data.total).toBe(domains.length);
    expect(data.successful).toBeGreaterThan(0);

    // Validate each result
    data.results.forEach((result: any) => {
      expect(result.domain).toBeDefined();
      expect(result.features).toBeDefined();
      expect(result.valuation).toBeDefined();
    });
  });

  test('Domain features endpoint returns rarity analysis', async ({ request }) => {
    // First create a domain valuation to ensure features exist
    await request.post(`${BASE_URL}/api/v1/valuations`, {
      data: { domain: 'features-test.com' }
    });

    const response = await request.get(`${BASE_URL}/api/v1/scores/features-test.com`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data.domain).toBe('features-test.com');
    expect(data.features).toBeDefined();
    expect(data.features.length).toBeDefined();
    expect(data.features.overall_rarity_score).toBeDefined();
  });

  test('Top domains endpoint returns ranked domains', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/v1/top-domains?limit=5`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data.domains).toBeDefined();
    expect(Array.isArray(data.domains)).toBe(true);
    expect(data.domains.length).toBeLessThanOrEqual(5);

    // Validate domains are sorted by rarity score (descending)
    if (data.domains.length > 1) {
      for (let i = 0; i < data.domains.length - 1; i++) {
        expect(parseFloat(data.domains[i].overall_rarity_score)).toBeGreaterThanOrEqual(
          parseFloat(data.domains[i + 1].overall_rarity_score)
        );
      }
    }
  });

  test('Collection stats endpoint returns processing statistics', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/v1/stats`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data.stats).toBeDefined();
    expect(data.timestamp).toBeDefined();
  });

  test('API handles invalid domain gracefully', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/api/v1/valuations`, {
      data: {
        domain: ''
      }
    });

    expect(response.status()).toBe(400);

    const data = await response.json();
    expect(data.error).toBeDefined();
  });

  test('API handles missing domain parameter', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/api/v1/valuations`, {
      data: {}
    });

    expect(response.status()).toBe(400);

    const data = await response.json();
    expect(data.error).toBe('Domain name is required');
  });

  test('Batch API validates domain array', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/api/v1/valuations/batch`, {
      data: {
        domains: 'not-an-array'
      }
    });

    expect(response.status()).toBe(400);

    const data = await response.json();
    expect(data.error).toBe('Domains array is required');
  });

  test('Batch API enforces domain limit', async ({ request }) => {
    const tooManyDomains = Array.from({ length: 101 }, (_, i) => `test${i}.com`);

    const response = await request.post(`${BASE_URL}/api/v1/valuations/batch`, {
      data: {
        domains: tooManyDomains
      }
    });

    expect(response.status()).toBe(400);

    const data = await response.json();
    expect(data.error).toBe('Maximum 100 domains per batch');
  });

  test('ML valuation performance benchmark', async ({ request }) => {
    const startTime = Date.now();

    const response = await request.post(`${BASE_URL}/api/v1/valuations`, {
      data: {
        domain: 'performance.test'
      }
    });

    const endTime = Date.now();
    const responseTime = endTime - startTime;

    expect(response.status()).toBe(200);
    expect(responseTime).toBeLessThan(2000); // Should complete within 2 seconds

    console.log(`ML Valuation Response Time: ${responseTime}ms`);
  });

  test('Rarity score validation across different domain types', async ({ request }) => {
    const testCases = [
      { domain: 'x.com', expectedCategory: 'high' }, // Single character, premium TLD
      { domain: 'abc.xyz', expectedCategory: 'medium' }, // Short domain, generic TLD
      { domain: 'verylongdomainname.info', expectedCategory: 'low' } // Long domain, generic TLD
    ];

    const results = [];

    for (const testCase of testCases) {
      const response = await request.post(`${BASE_URL}/api/v1/valuations`, {
        data: { domain: testCase.domain }
      });

      expect(response.status()).toBe(200);

      const data = await response.json();
      results.push({
        domain: testCase.domain,
        rarityScore: data.valuation.rarity_score,
        expectedCategory: testCase.expectedCategory
      });
    }

    // Validate that shorter domains generally score higher
    expect(results[0].rarityScore).toBeGreaterThan(results[2].rarityScore);

    console.log('Rarity Score Validation:', results);
  });

  test('ML prediction consistency test', async ({ request }) => {
    const domain = 'consistency.test';
    const predictions = [];

    // Make multiple predictions for the same domain
    for (let i = 0; i < 3; i++) {
      const response = await request.post(`${BASE_URL}/api/v1/valuations`, {
        data: { domain }
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      predictions.push(data.valuation.rarity_score);
    }

    // All predictions should be identical (consistent)
    const firstPrediction = predictions[0];
    predictions.forEach(prediction => {
      expect(prediction).toBe(firstPrediction);
    });

    console.log(`Consistency Test - All predictions: ${predictions.join(', ')}`);
  });

  test('Concurrent request handling', async ({ request }) => {
    const domains = ['concurrent1.com', 'concurrent2.com', 'concurrent3.com', 'concurrent4.com', 'concurrent5.com'];

    const startTime = Date.now();

    // Make concurrent requests
    const promises = domains.map(domain =>
      request.post(`${BASE_URL}/api/v1/valuations`, {
        data: { domain }
      })
    );

    const responses = await Promise.all(promises);
    const endTime = Date.now();

    // All requests should succeed
    responses.forEach(response => {
      expect(response.status()).toBe(200);
    });

    const totalTime = endTime - startTime;
    console.log(`Concurrent requests (${domains.length}) completed in: ${totalTime}ms`);

    // Concurrent requests should not take significantly longer than sequential
    expect(totalTime).toBeLessThan(10000); // 10 seconds max
  });
});