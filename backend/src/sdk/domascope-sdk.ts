/**
 * DomaScore TypeScript SDK
 *
 * Official TypeScript/JavaScript SDK for the DomaScore API
 * Provides type-safe access to domain valuation and analytics services
 */

// Types and interfaces
export interface DomainFeatures {
  domain: string;
  length: number;
  overall_rarity_score: number;
  length_score: number;
  pattern_score: number;
  keyword_score: number;
  tld_score: number;
  phonetic_score: number;
  premium_score: number;
}

export interface ValuationPrediction {
  value: number;
  confidence: 'low' | 'medium' | 'high' | 'very_high';
  confidenceScore: number;
  estimatedValue: {
    min: number;
    max: number;
    predicted: number;
    currency: 'ETH' | 'USD';
  };
  factors: {
    rarity: number;
    length: number;
    tld: number;
    keywords: number;
    market: number;
  };
  metadata: {
    modelVersion: string;
    timestamp: string;
    processingTime: number;
    featuresUsed: string[];
  };
}

export interface RarityPrediction {
  value: number;
  confidence: 'low' | 'medium' | 'high' | 'very_high';
  rarityScore: number;
  category: 'common' | 'uncommon' | 'rare' | 'very_rare' | 'legendary';
  breakdown: {
    length: number;
    pattern: number;
    keywords: number;
    tld: number;
    phonetic: number;
  };
}

export interface TrendPrediction {
  trend: 'bullish' | 'bearish' | 'neutral';
  priceDirection: 'up' | 'down' | 'stable';
  marketSentiment: number;
  volatility: number;
}

export interface ValuationRequest {
  domain: string;
  options?: {
    includeFeatures?: boolean;
    includeComparables?: boolean;
    confidenceLevel?: number;
  };
}

export interface BatchValuationRequest {
  domains: string[];
  options?: {
    includeFeatures?: boolean;
    includeComparables?: boolean;
    confidenceLevel?: number;
    failFast?: boolean;
  };
}

export interface AlertRequest {
  domain: string;
  alertType: 'price_increase' | 'price_decrease' | 'availability';
  threshold: {
    value: number;
    currency?: 'ETH' | 'USD';
    percentage?: number;
  };
  notification: {
    email?: string;
    webhook?: string;
  };
  expiresAt?: string;
}

export interface ApiResponse<T> {
  data: T;
  timestamp: string;
  requestId?: string;
}

export interface ApiError {
  error: string;
  message: string;
  code: string;
  statusCode: number;
  timestamp: string;
  requestId?: string;
  details?: any;
}

// SDK Configuration
export interface DomaScoreConfig {
  apiKey: string;
  baseUrl?: string;
  timeout?: number;
  retries?: number;
  retryDelay?: number;
}

// HTTP Client class
class HttpClient {
  private config: Required<DomaScoreConfig>;

  constructor(config: DomaScoreConfig) {
    this.config = {
      baseUrl: 'http://localhost:3001',
      timeout: 30000,
      retries: 3,
      retryDelay: 1000,
      ...config,
    };
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    endpoint: string,
    data?: any,
    params?: Record<string, any>
  ): Promise<T> {
    const url = new URL(endpoint, this.config.baseUrl);

    // Add query parameters
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, String(value));
        }
      });
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Api-Key': this.config.apiKey,
      'User-Agent': 'DomaScore-SDK/1.0.0',
    };

    let attempt = 0;
    while (attempt <= this.config.retries) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

        const response = await fetch(url.toString(), {
          method,
          headers,
          body: data ? JSON.stringify(data) : undefined,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({
            error: 'Unknown error',
            message: `HTTP ${response.status}`,
            code: 'HTTP_ERROR',
            statusCode: response.status,
            timestamp: new Date().toISOString(),
          }));

          throw new DomaScoreError(
            errorData.message || `HTTP ${response.status}`,
            errorData.statusCode || response.status,
            errorData.code || 'HTTP_ERROR',
            errorData
          );
        }

        return await response.json();
      } catch (error) {
        attempt++;

        if (attempt > this.config.retries) {
          if (error instanceof DomaScoreError) {
            throw error;
          }

          throw new DomaScoreError(
            error instanceof Error ? error.message : 'Network error',
            0,
            'NETWORK_ERROR'
          );
        }

        // Wait before retrying
        await new Promise(resolve => setTimeout(resolve, this.config.retryDelay * attempt));
      }
    }

    throw new DomaScoreError('Max retries exceeded', 0, 'MAX_RETRIES_EXCEEDED');
  }

  async get<T>(endpoint: string, params?: Record<string, any>): Promise<T> {
    return this.request<T>('GET', endpoint, undefined, params);
  }

  async post<T>(endpoint: string, data?: any, params?: Record<string, any>): Promise<T> {
    return this.request<T>('POST', endpoint, data, params);
  }

  async put<T>(endpoint: string, data?: any, params?: Record<string, any>): Promise<T> {
    return this.request<T>('PUT', endpoint, data, params);
  }

  async delete<T>(endpoint: string, params?: Record<string, any>): Promise<T> {
    return this.request<T>('DELETE', endpoint, undefined, params);
  }
}

// Custom error class
export class DomaScoreError extends Error {
  public statusCode: number;
  public code: string;
  public details?: any;

  constructor(message: string, statusCode: number = 0, code: string = 'UNKNOWN', details?: any) {
    super(message);
    this.name = 'DomaScoreError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

// Main SDK class
export class DomaScoreSDK {
  private client: HttpClient;

  constructor(config: DomaScoreConfig) {
    if (!config.apiKey) {
      throw new DomaScoreError('API key is required', 0, 'MISSING_API_KEY');
    }

    this.client = new HttpClient(config);
  }

  /**
   * Get health status of the API
   */
  async getHealth(): Promise<{ status: string; timestamp: string; version: string }> {
    return this.client.get('/health');
  }

  /**
   * Get comprehensive API status
   */
  async getStatus(): Promise<any> {
    return this.client.get('/api/v1/status');
  }

  /**
   * Get valuation for a single domain
   */
  async getValuation(request: ValuationRequest): Promise<{
    domain: string;
    features?: DomainFeatures;
    valuation: ValuationPrediction;
    timestamp: string;
  }> {
    return this.client.post('/api/v1/valuations', request);
  }

  /**
   * Get valuations for multiple domains
   */
  async getBatchValuations(request: BatchValuationRequest): Promise<{
    results: Array<{
      domain: string;
      valuation?: ValuationPrediction;
      error?: string;
    }>;
    summary: {
      total: number;
      successful: number;
      failed: number;
      processingTime: number;
      timestamp: string;
    };
  }> {
    return this.client.post('/api/v1/valuations/batch', request);
  }

  /**
   * Get rarity scores for a domain
   */
  async getScores(
    domain: string,
    options?: { includeBreakdown?: boolean; includeHistory?: boolean }
  ): Promise<{
    domain: string;
    scores: RarityPrediction;
    features?: DomainFeatures;
    timestamp: string;
  }> {
    return this.client.get(`/api/v1/scores/${encodeURIComponent(domain)}`, options);
  }

  /**
   * Get market trends
   */
  async getTrends(options?: {
    timeframe?: '1h' | '24h' | '7d' | '30d' | '90d';
    category?: 'all' | 'premium' | 'common' | 'short' | 'long';
    limit?: number;
    includePredictions?: boolean;
  }): Promise<{
    timeframe: string;
    category: string;
    trends: Array<{
      domain: string;
      trend: TrendPrediction;
      currentScore: number;
    }>;
    summary: {
      bullish: number;
      bearish: number;
      neutral: number;
    };
    timestamp: string;
  }> {
    return this.client.get('/api/v1/trends', options);
  }

  /**
   * Get market analytics
   */
  async getMarketAnalytics(options?: {
    timeframe?: '1h' | '24h' | '7d' | '30d' | '90d';
    metrics?: string[];
    groupBy?: 'hour' | 'day' | 'week';
  }): Promise<{
    timeframe: string;
    metrics: any;
    breakdown: any;
    timestamp: string;
  }> {
    return this.client.get('/api/v1/analytics/market', options);
  }

  /**
   * Create a price alert
   */
  async createAlert(request: AlertRequest): Promise<{
    alert: {
      id: string;
      clientId: string;
      domain: string;
      alertType: string;
      threshold: any;
      notification: any;
      status: string;
      createdAt: string;
      expiresAt: string;
    };
    message: string;
    timestamp: string;
  }> {
    return this.client.post('/api/v1/alerts', request);
  }

  /**
   * Get top domains by rarity
   */
  async getTopDomains(options?: {
    limit?: number;
    offset?: number;
    sortBy?: 'rarity' | 'premium' | 'length' | 'created';
    order?: 'asc' | 'desc';
    tld?: string;
    minLength?: number;
    maxLength?: number;
  }): Promise<{
    domains: DomainFeatures[];
    pagination: {
      limit: number;
      offset: number;
      total: number;
    };
    timestamp: string;
  }> {
    return this.client.get('/api/v1/top-domains', options);
  }

  /**
   * Get statistics
   */
  async getStatistics(options?: {
    timeframe?: '1h' | '24h' | '7d' | '30d' | 'all';
    breakdown?: boolean;
  }): Promise<any> {
    return this.client.get('/api/v1/stats', options);
  }

  /**
   * Helper method to validate domain name format
   */
  static validateDomain(domain: string): { valid: boolean; error?: string } {
    const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

    if (!domain || typeof domain !== 'string') {
      return { valid: false, error: 'Domain must be a non-empty string' };
    }

    if (domain.length < 1 || domain.length > 253) {
      return { valid: false, error: 'Domain length must be between 1 and 253 characters' };
    }

    if (!domainRegex.test(domain)) {
      return { valid: false, error: 'Invalid domain format' };
    }

    return { valid: true };
  }
}

// Convenience factory function
export function createDomaScoreClient(config: DomaScoreConfig): DomaScoreSDK {
  return new DomaScoreSDK(config);
}

// Export default for CommonJS compatibility
export default DomaScoreSDK;

// Example usage (for documentation)
/*
// Initialize the SDK
const domaScore = new DomaScoreSDK({
  apiKey: 'your-api-key',
  baseUrl: 'https://api.domascope.com' // optional, defaults to localhost
});

// Get a domain valuation
try {
  const valuation = await domaScore.getValuation({
    domain: 'example.eth',
    options: {
      includeFeatures: true,
      includeComparables: true
    }
  });

  console.log('Estimated value:', valuation.valuation.estimatedValue);
  console.log('Rarity score:', valuation.features?.overall_rarity_score);
} catch (error) {
  if (error instanceof DomaScoreError) {
    console.error('API Error:', error.message, error.code);
  }
}

// Get batch valuations
const batchResult = await domaScore.getBatchValuations({
  domains: ['domain1.eth', 'domain2.eth', 'domain3.eth'],
  options: {
    includeFeatures: true
  }
});

// Get market trends
const trends = await domaScore.getTrends({
  timeframe: '24h',
  category: 'premium',
  limit: 20
});

// Create a price alert
const alert = await domaScore.createAlert({
  domain: 'premium.eth',
  alertType: 'price_increase',
  threshold: {
    value: 10,
    currency: 'ETH'
  },
  notification: {
    email: 'user@example.com'
  }
});
*/