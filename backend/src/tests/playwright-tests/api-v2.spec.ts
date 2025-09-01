import { test, expect } from '@playwright/test';
import app from '../../api-server-v2';
import { Server } from 'http';
import { AddressInfo } from 'net';

const VALID_API_KEY = 'doma_test_key_1234567890abcdef';
const INVALID_API_KEY = 'invalid_key_12345';

let server: Server;
let BASE_URL: string;

test.beforeAll(async () => {
  // Find an available port dynamically
  const findAvailablePort = (): Promise<number> => {
    return new Promise((resolve, reject) => {
      const tempServer = app.listen(0, () => {
        const port = (tempServer.address() as AddressInfo)?.port;
        tempServer.close(() => {
          if (port) {
            resolve(port);
          } else {
            reject(new Error('Could not determine port'));
          }
        });
      });

      tempServer.on('error', reject);
    });
  };

  try {
    const port = await findAvailablePort();
    BASE_URL = `http://localhost:${port}`;

    // Start the API server on the available port
    server = app.listen(port);

    // Wait for server to be ready
    await new Promise<void>((resolve, reject) => {
      server.on('listening', () => {
        console.log(`Test server started on port ${port}`);
        resolve();
      });
      server.on('error', reject);

      // Timeout after 5 seconds
      setTimeout(() => reject(new Error('Server startup timeout')), 5000);
    });
  } catch (error) {
    console.error('Failed to start test server:', error);
    throw error;
  }
});

test.afterAll(async () => {
  if (server) {
    await new Promise<void>((resolve) => {
      server.close(() => {
        console.log('Test server closed');
        resolve();
      });
    });
  }
});

test.describe('DomaScore API v2', () => {
  test.describe('Health and Status', () => {
    test('should return health status without authentication', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/health`);

      expect(response.status()).toBe(200);

      const data = await response.json();
      expect(data).toHaveProperty('status', 'healthy');
      expect(data).toHaveProperty('timestamp');
      expect(data).toHaveProperty('version', '2.0.0');
      expect(data).toHaveProperty('services');
    });

    test('should return comprehensive status with authentication', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/status`, {
        headers: {
          'Api-Key': VALID_API_KEY,
        },
      });

      expect(response.status()).toBe(200);

      const data = await response.json();
      expect(data).toHaveProperty('connections');
      expect(data).toHaveProperty('stats');
      expect(data).toHaveProperty('cache');
      expect(data).toHaveProperty('mlModels');
      expect(data).toHaveProperty('apiKeys');
      expect(data).toHaveProperty('timestamp');
    });

    test('should reject status request without API key', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/status`);

      expect(response.status()).toBe(401);

      const data = await response.json();
      expect(data).toHaveProperty('error');
      expect(data).toHaveProperty('code', 'MISSING_API_KEY');
    });
  });

  test.describe('Authentication', () => {
    test('should accept valid API key in Api-Key header', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/status`, {
        headers: {
          'Api-Key': VALID_API_KEY,
        },
      });

      expect(response.status()).toBe(200);

      // Check response headers
      expect(response.headers()['x-client-id']).toBeTruthy();
      expect(response.headers()['x-client-name']).toBeTruthy();
    });

    test('should accept valid API key in Authorization header', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/status`, {
        headers: {
          'Authorization': `Bearer ${VALID_API_KEY}`,
        },
      });

      expect(response.status()).toBe(200);
    });

    test('should reject invalid API key', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/status`, {
        headers: {
          'Api-Key': INVALID_API_KEY,
        },
      });

      expect(response.status()).toBe(401);

      const data = await response.json();
      expect(data).toHaveProperty('code', 'INVALID_API_KEY');
    });
  });

  test.describe('Rate Limiting', () => {
    test('should include rate limit headers', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/status`, {
        headers: {
          'Api-Key': VALID_API_KEY,
        },
      });

      expect(response.status()).toBe(200);

      // Check rate limit headers
      expect(response.headers()['x-ratelimit-limit']).toBeTruthy();
      expect(response.headers()['x-ratelimit-remaining']).toBeTruthy();
      expect(response.headers()['x-ratelimit-reset']).toBeTruthy();
      expect(response.headers()['x-ratelimit-used']).toBeTruthy();
    });

    test('should respect rate limits (note: this is a slow test)', async ({ request }) => {
      // Make multiple rapid requests to trigger rate limiting
      const promises = Array(50).fill(0).map(() =>
        request.get(`${BASE_URL}/api/v1/status`, {
          headers: {
            'Api-Key': VALID_API_KEY,
          },
        })
      );

      const responses = await Promise.all(promises);

      // At least some requests should succeed
      const successfulRequests = responses.filter(r => r.status() === 200);
      expect(successfulRequests.length).toBeGreaterThan(0);

      // Check if any request was rate limited
      const rateLimitedRequests = responses.filter(r => r.status() === 429);
      if (rateLimitedRequests.length > 0) {
        const rateLimitedResponse = rateLimitedRequests[0];
        const data = await rateLimitedResponse.json();
        expect(data).toHaveProperty('code', 'RATE_LIMIT_EXCEEDED');
        expect(rateLimitedResponse.headers()['retry-after']).toBeTruthy();
      }
    });
  });

  test.describe('Domain Valuations', () => {
    test('should get single domain valuation', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/v1/valuations`, {
        headers: {
          'Api-Key': VALID_API_KEY,
          'Content-Type': 'application/json',
        },
        data: {
          domain: 'test.eth',
          options: {
            includeFeatures: true,
            includeComparables: false,
          },
        },
      });

      expect(response.status()).toBe(200);

      const data = await response.json();
      expect(data).toHaveProperty('domain', 'test.eth');
      expect(data).toHaveProperty('valuation');
      expect(data).toHaveProperty('timestamp');

      // Check valuation structure
      const valuation = data.valuation;
      expect(valuation).toHaveProperty('value');
      expect(valuation).toHaveProperty('confidence');
      expect(valuation).toHaveProperty('estimatedValue');
      expect(valuation).toHaveProperty('factors');
      expect(valuation).toHaveProperty('metadata');

      // Check estimated value structure
      expect(valuation.estimatedValue).toHaveProperty('min');
      expect(valuation.estimatedValue).toHaveProperty('max');
      expect(valuation.estimatedValue).toHaveProperty('predicted');
      expect(valuation.estimatedValue).toHaveProperty('currency');
    });

    test('should validate domain format', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/v1/valuations`, {
        headers: {
          'Api-Key': VALID_API_KEY,
          'Content-Type': 'application/json',
        },
        data: {
          domain: 'invalid..domain',
        },
      });

      expect(response.status()).toBe(400);

      const data = await response.json();
      expect(data).toHaveProperty('code', 'VALIDATION_ERROR');
    });

    test('should require domain field', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/v1/valuations`, {
        headers: {
          'Api-Key': VALID_API_KEY,
          'Content-Type': 'application/json',
        },
        data: {
          options: {
            includeFeatures: true,
          },
        },
      });

      expect(response.status()).toBe(400);

      const data = await response.json();
      expect(data).toHaveProperty('code', 'VALIDATION_ERROR');
    });
  });

  test.describe('Batch Valuations', () => {
    test('should get batch domain valuations', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/v1/valuations/batch`, {
        headers: {
          'Api-Key': VALID_API_KEY,
          'Content-Type': 'application/json',
        },
        data: {
          domains: ['test1.eth', 'test2.eth', 'test3.eth'],
          options: {
            includeFeatures: true,
          },
        },
      });

      expect(response.status()).toBe(200);

      const data = await response.json();
      expect(data).toHaveProperty('results');
      expect(data).toHaveProperty('summary');

      expect(Array.isArray(data.results)).toBe(true);
      expect(data.results.length).toBe(3);

      // Check summary structure
      expect(data.summary).toHaveProperty('total', 3);
      expect(data.summary).toHaveProperty('successful');
      expect(data.summary).toHaveProperty('failed');
      expect(data.summary).toHaveProperty('processingTime');
    });

    test('should enforce maximum batch size', async ({ request }) => {
      const largeDomainList = Array(101).fill(0).map((_, i) => `domain${i}.eth`);

      const response = await request.post(`${BASE_URL}/api/v1/valuations/batch`, {
        headers: {
          'Api-Key': VALID_API_KEY,
          'Content-Type': 'application/json',
        },
        data: {
          domains: largeDomainList,
        },
      });

      expect(response.status()).toBe(400);

      const data = await response.json();
      expect(data).toHaveProperty('code', 'VALIDATION_ERROR');
    });
  });

  test.describe('Domain Scores', () => {
    test('should get domain rarity scores', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/scores/test.eth`, {
        headers: {
          'Api-Key': VALID_API_KEY,
        },
      });

      expect(response.status()).toBe(200);

      const data = await response.json();
      expect(data).toHaveProperty('domain', 'test.eth');
      expect(data).toHaveProperty('scores');
      expect(data).toHaveProperty('timestamp');

      // Check scores structure
      const scores = data.scores;
      expect(scores).toHaveProperty('value');
      expect(scores).toHaveProperty('confidence');
      expect(scores).toHaveProperty('rarityScore');
      expect(scores).toHaveProperty('category');
      expect(scores).toHaveProperty('breakdown');
    });

    test('should handle query parameters', async ({ request }) => {
      const response = await request.get(
        `${BASE_URL}/api/v1/scores/test.eth?includeBreakdown=true&includeHistory=false`,
        {
          headers: {
            'Api-Key': VALID_API_KEY,
          },
        }
      );

      expect(response.status()).toBe(200);
    });
  });

  test.describe('Market Trends', () => {
    test('should get market trends', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/trends`, {
        headers: {
          'Api-Key': VALID_API_KEY,
        },
      });

      expect(response.status()).toBe(200);

      const data = await response.json();
      expect(data).toHaveProperty('timeframe');
      expect(data).toHaveProperty('category');
      expect(data).toHaveProperty('trends');
      expect(data).toHaveProperty('summary');
      expect(data).toHaveProperty('timestamp');

      // Check trends structure
      expect(Array.isArray(data.trends)).toBe(true);

      // Check summary structure
      expect(data.summary).toHaveProperty('bullish');
      expect(data.summary).toHaveProperty('bearish');
      expect(data.summary).toHaveProperty('neutral');
    });

    test('should validate timeframe parameter', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/trends?timeframe=invalid`, {
        headers: {
          'Api-Key': VALID_API_KEY,
        },
      });

      expect(response.status()).toBe(400);

      const data = await response.json();
      expect(data).toHaveProperty('code', 'VALIDATION_ERROR');
    });
  });

  test.describe('Market Analytics', () => {
    test('should get market analytics', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/analytics/market`, {
        headers: {
          'Api-Key': VALID_API_KEY,
        },
      });

      expect(response.status()).toBe(200);

      const data = await response.json();
      expect(data).toHaveProperty('timeframe');
      expect(data).toHaveProperty('metrics');
      expect(data).toHaveProperty('breakdown');
      expect(data).toHaveProperty('timestamp');
    });

    test('should handle metrics parameter', async ({ request }) => {
      const response = await request.get(
        `${BASE_URL}/api/v1/analytics/market?metrics=volume,averagePrice`,
        {
          headers: {
            'Api-Key': VALID_API_KEY,
          },
        }
      );

      expect(response.status()).toBe(200);
    });
  });

  test.describe('Price Alerts', () => {
    test('should create price alert with write permission', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/v1/alerts`, {
        headers: {
          'Api-Key': VALID_API_KEY,
          'Content-Type': 'application/json',
        },
        data: {
          domain: 'premium.eth',
          alertType: 'price_increase',
          threshold: {
            value: 5,
            currency: 'ETH',
          },
          notification: {
            email: 'test@example.com',
          },
        },
      });

      expect(response.status()).toBe(201);

      const data = await response.json();
      expect(data).toHaveProperty('alert');
      expect(data).toHaveProperty('message');
      expect(data).toHaveProperty('timestamp');

      // Check alert structure
      expect(data.alert).toHaveProperty('id');
      expect(data.alert).toHaveProperty('domain', 'premium.eth');
      expect(data.alert).toHaveProperty('alertType', 'price_increase');
      expect(data.alert).toHaveProperty('status', 'active');
    });

    test('should validate alert request', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/v1/alerts`, {
        headers: {
          'Api-Key': VALID_API_KEY,
          'Content-Type': 'application/json',
        },
        data: {
          domain: 'test.eth',
          // Missing required fields
        },
      });

      expect(response.status()).toBe(400);

      const data = await response.json();
      expect(data).toHaveProperty('code', 'VALIDATION_ERROR');
    });
  });

  test.describe('Top Domains', () => {
    test('should get top domains', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/top-domains`, {
        headers: {
          'Api-Key': VALID_API_KEY,
        },
      });

      expect(response.status()).toBe(200);

      const data = await response.json();
      expect(data).toHaveProperty('domains');
      expect(data).toHaveProperty('pagination');
      expect(data).toHaveProperty('timestamp');

      expect(Array.isArray(data.domains)).toBe(true);

      // Check pagination structure
      expect(data.pagination).toHaveProperty('limit');
      expect(data.pagination).toHaveProperty('offset');
      expect(data.pagination).toHaveProperty('total');
    });

    test('should handle pagination parameters', async ({ request }) => {
      const response = await request.get(
        `${BASE_URL}/api/v1/top-domains?limit=5&offset=10`,
        {
          headers: {
            'Api-Key': VALID_API_KEY,
          },
        }
      );

      expect(response.status()).toBe(200);

      const data = await response.json();
      expect(data.pagination.limit).toBe(5);
      expect(data.pagination.offset).toBe(10);
    });
  });

  test.describe('Statistics', () => {
    test('should get API statistics', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/stats`, {
        headers: {
          'Api-Key': VALID_API_KEY,
        },
      });

      expect(response.status()).toBe(200);

      const data = await response.json();
      expect(data).toHaveProperty('processing');
      expect(data).toHaveProperty('cache');
      expect(data).toHaveProperty('api');
      expect(data).toHaveProperty('timestamp');
    });
  });

  test.describe('Error Handling', () => {
    test('should handle 404 errors with proper format', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/nonexistent`, {
        headers: {
          'Api-Key': VALID_API_KEY,
        },
      });

      expect(response.status()).toBe(404);

      const data = await response.json();
      expect(data).toHaveProperty('error');
      expect(data).toHaveProperty('message');
      expect(data).toHaveProperty('code', 'NOT_FOUND');
      expect(data).toHaveProperty('statusCode', 404);
      expect(data).toHaveProperty('timestamp');
      expect(data).toHaveProperty('requestId');
    });

    test('should include request ID in all responses', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/status`, {
        headers: {
          'Api-Key': VALID_API_KEY,
        },
      });

      expect(response.headers()['x-request-id']).toBeTruthy();
    });

    test('should handle malformed JSON', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/v1/valuations`, {
        headers: {
          'Api-Key': VALID_API_KEY,
          'Content-Type': 'application/json',
        },
        data: 'invalid json',
      });

      expect(response.status()).toBe(400);
    });
  });

  test.describe('Performance', () => {
    test('should respond within acceptable time limits', async ({ request }) => {
      const startTime = Date.now();

      const response = await request.get(`${BASE_URL}/api/v1/status`, {
        headers: {
          'Api-Key': VALID_API_KEY,
        },
      });

      const endTime = Date.now();
      const responseTime = endTime - startTime;

      expect(response.status()).toBe(200);
      expect(responseTime).toBeLessThan(1000); // Should respond within 1 second
    });

    test('should handle concurrent requests', async ({ request }) => {
      const concurrentRequests = 10;
      const promises = Array(concurrentRequests).fill(0).map(() =>
        request.get(`${BASE_URL}/api/v1/status`, {
          headers: {
            'Api-Key': VALID_API_KEY,
          },
        })
      );

      const responses = await Promise.all(promises);

      // All requests should succeed (or be rate limited)
      responses.forEach(response => {
        expect([200, 429]).toContain(response.status());
      });
    });
  });

  test.describe('API Documentation', () => {
    test('should serve Swagger documentation', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/v1/docs/`);

      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('text/html');
    });
  });

  test.describe('Caching', () => {
    test('should cache responses', async ({ request }) => {
      // First request
      const response1 = await request.post(`${BASE_URL}/api/v1/valuations`, {
        headers: {
          'Api-Key': VALID_API_KEY,
          'Content-Type': 'application/json',
        },
        data: {
          domain: 'cached-test.eth',
        },
      });

      expect(response1.status()).toBe(200);
      const data1 = await response1.json();

      // Second request (should be faster due to caching)
      const startTime = Date.now();
      const response2 = await request.post(`${BASE_URL}/api/v1/valuations`, {
        headers: {
          'Api-Key': VALID_API_KEY,
          'Content-Type': 'application/json',
        },
        data: {
          domain: 'cached-test.eth',
        },
      });
      const endTime = Date.now();

      expect(response2.status()).toBe(200);
      const data2 = await response2.json();

      // Results should be consistent
      expect(data1.domain).toBe(data2.domain);

      // Second request should be faster (cached)
      const responseTime = endTime - startTime;
      expect(responseTime).toBeLessThan(100); // Should be very fast due to cache
    });
  });
});