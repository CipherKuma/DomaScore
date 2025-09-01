/**
 * DomaScore API Client
 * Handles all communication with the backend API
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

export interface DomainValuation {
  domain: string;
  valuation: {
    estimated_value: number;
    confidence: number;
    currency: string;
    range: {
      min: number;
      max: number;
    };
  };
  features: {
    length: number;
    character_count: number;
    digit_count: number;
    vowel_count: number;
    consonant_count: number;
    tld: string;
    is_palindrome: boolean;
    has_repeating_chars: boolean;
    has_sequence: boolean;
    overall_rarity_score: number;
  };
  scores: {
    rarity: number;
    premium: number;
    brandability: number;
    memorability: number;
    pronunciation: number;
    typing: number;
  };
  timestamp: string;
}

export interface MarketStats {
  totalVolume: string;
  dailyVolume: string;
  avgScore: string;
  activeDomains: string;
  marketCap: string;
  priceChange24h: string;
}

export interface TrendingDomain {
  name: string;
  price: string;
  change: string;
  score: number;
  trending?: boolean;
}

export interface MarketTrends {
  timeframe: string;
  category: string;
  trends: Array<{
    domain: string;
    trend: {
      trend: 'bullish' | 'bearish' | 'neutral';
      confidence: number;
      prediction: string;
    };
    currentScore: number;
  }>;
  summary: {
    bullish: number;
    bearish: number;
    neutral: number;
  };
  timestamp: string;
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
  timestamp?: string;
}

class DomaScoreApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const url = `${this.baseUrl}${endpoint}`;
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        ...options,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          error: errorData.error || `HTTP ${response.status}: ${response.statusText}`,
          message: errorData.message || 'An error occurred',
        };
      }

      const data = await response.json();
      return { data };
    } catch (error) {
      console.error('API request failed:', error);
      return {
        error: 'Network error',
        message: error instanceof Error ? error.message : 'Failed to connect to server',
      };
    }
  }

  // Health check
  async healthCheck(): Promise<ApiResponse<{ status: string; timestamp: string; version: string }>> {
    return this.request('/health');
  }

  // System status
  async getSystemStatus(): Promise<ApiResponse<any>> {
    return this.request('/api/v1/status');
  }

  // Domain valuation
  async valuateDomain(domain: string): Promise<ApiResponse<DomainValuation>> {
    return this.request('/api/v1/valuations', {
      method: 'POST',
      body: JSON.stringify({ domain }),
    });
  }

  // Batch domain valuation
  async valuateDomainsInBatch(domains: string[]): Promise<ApiResponse<DomainValuation[]>> {
    return this.request('/api/v1/valuations/batch', {
      method: 'POST',
      body: JSON.stringify({ domains }),
    });
  }

  // Get domain scores
  async getDomainScores(domain: string): Promise<ApiResponse<any>> {
    return this.request(`/api/v1/scores/${encodeURIComponent(domain)}`);
  }

  // Get market trends
  async getMarketTrends(params?: {
    timeframe?: string;
    category?: string;
    limit?: number;
  }): Promise<ApiResponse<MarketTrends>> {
    const searchParams = new URLSearchParams();
    if (params?.timeframe) searchParams.append('timeframe', params.timeframe);
    if (params?.category) searchParams.append('category', params.category);
    if (params?.limit) searchParams.append('limit', params.limit.toString());

    const query = searchParams.toString();
    return this.request(`/api/v1/trends${query ? `?${query}` : ''}`);
  }

  // Get market analytics
  async getMarketAnalytics(): Promise<ApiResponse<any>> {
    return this.request('/api/v1/analytics/market');
  }

  // Get top domains
  async getTopDomains(params?: {
    limit?: number;
    sortBy?: string;
  }): Promise<ApiResponse<TrendingDomain[]>> {
    const searchParams = new URLSearchParams();
    if (params?.limit) searchParams.append('limit', params.limit.toString());
    if (params?.sortBy) searchParams.append('sortBy', params.sortBy);

    const query = searchParams.toString();
    return this.request(`/api/v1/top-domains${query ? `?${query}` : ''}`);
  }

  // Get dataset for ML
  async getDataset(params?: {
    limit?: number;
    format?: string;
  }): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams();
    if (params?.limit) searchParams.append('limit', params.limit.toString());
    if (params?.format) searchParams.append('format', params.format);

    const query = searchParams.toString();
    return this.request(`/api/v1/dataset${query ? `?${query}` : ''}`);
  }

  // Get API stats
  async getApiStats(): Promise<ApiResponse<any>> {
    return this.request('/api/v1/stats');
  }

  // Create price alert
  async createPriceAlert(alert: {
    domain: string;
    targetPrice: number;
    condition: 'above' | 'below';
    email?: string;
    webhook?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/v1/alerts', {
      method: 'POST',
      body: JSON.stringify(alert),
    });
  }

  // Portfolio endpoints
  async getPortfolio(address: string, params?: {
    limit?: number;
  }): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams();
    if (params?.limit) searchParams.append('limit', params.limit.toString());

    const query = searchParams.toString();
    return this.request(`/api/v1/portfolio/${encodeURIComponent(address)}${query ? `?${query}` : ''}`);
  }

  async getPortfolioStats(address: string): Promise<ApiResponse<any>> {
    return this.request(`/api/v1/portfolio/${encodeURIComponent(address)}/stats`);
  }

  async getTransactionHistory(address: string, params?: {
    limit?: number;
    type?: 'all' | 'purchases' | 'sales';
  }): Promise<ApiResponse<any>> {
    const searchParams = new URLSearchParams();
    if (params?.limit) searchParams.append('limit', params.limit.toString());
    if (params?.type) searchParams.append('type', params.type);

    const query = searchParams.toString();
    return this.request(`/api/v1/portfolio/${encodeURIComponent(address)}/transactions${query ? `?${query}` : ''}`);
  }
}

// Create singleton instance
export const apiClient = new DomaScoreApiClient();

// Utility functions for easy use
export const api = {
  // Quick domain valuation
  valuateDomain: (domain: string) => apiClient.valuateDomain(domain),

  // Get domain scores
  getDomainScores: (domain: string) => apiClient.getDomainScores(domain),

  // Get market data
  getMarketStats: async (): Promise<MarketStats | null> => {
    const response = await apiClient.getApiStats();
    if (response.data) {
      // Transform backend stats to frontend format
      return {
        totalVolume: response.data.totalDomains?.toString() || '0',
        dailyVolume: '0', // Will be calculated from real-time data
        avgScore: '76.3', // Will be calculated from actual scores
        activeDomains: response.data.totalDomains?.toString() || '0',
        marketCap: '0', // Will be calculated
        priceChange24h: '0', // Will be calculated
      };
    }
    return null;
  },

  // Get trending domains
  getTrendingDomains: async (): Promise<TrendingDomain[]> => {
    const response = await apiClient.getTopDomains({ limit: 10 });
    if (response.data) {
      return response.data.map(domain => ({
        name: domain.name,
        price: `${Math.random() * 50 + 10} ETH`, // Will be replaced with real data
        change: `+${Math.random() * 30}%`, // Will be calculated from real data
        score: Math.floor(Math.random() * 40 + 60),
        trending: Math.random() > 0.7,
      }));
    }
    return [];
  },

  // Health check
  checkHealth: () => apiClient.healthCheck(),

  // System status
  getSystemStatus: () => apiClient.getSystemStatus(),

  // Portfolio functions
  getPortfolio: (address: string, params?: { limit?: number }) => apiClient.getPortfolio(address, params),
  getPortfolioStats: (address: string) => apiClient.getPortfolioStats(address),
  getTransactionHistory: (address: string, params?: { limit?: number; type?: 'all' | 'purchases' | 'sales' }) => apiClient.getTransactionHistory(address, params),
};

export default apiClient;