import { GraphQLClient } from 'graphql-request';
import NodeCache from 'node-cache';
import dotenv from 'dotenv';
import path from 'path';
import { TokenPurchasedEvent, GraphQLResponse, PaginatedResponse } from '../types/domain';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

export class DomaSubgraphClient {
  private client: GraphQLClient;
  private cache: NodeCache;
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.DOMA_API_KEY || '';
    if (!this.apiKey) {
      throw new Error('DOMA_API_KEY environment variable is required');
    }

    this.client = new GraphQLClient('https://api-testnet.doma.xyz/graphql', {
      headers: {
        'Api-Key': this.apiKey,
        'Content-Type': 'application/json',
      },
    });

    // Cache with 5-minute TTL as specified
    this.cache = new NodeCache({ stdTTL: 300 }); // 300 seconds = 5 minutes
  }

  /**
   * Get names with pagination support
   */
  async getNames(take: number = 10, skip: number = 0): Promise<PaginatedResponse<{ name: string }>> {
    const cacheKey = `names_${take}_${skip}`;
    const cached = this.cache.get<PaginatedResponse<{ name: string }>>(cacheKey);

    if (cached) {
      console.log(`Cache hit for ${cacheKey}`);
      return cached;
    }

    const query = `
      query GetNames($take: Int!, $skip: Int!) {
        names(take: $take, skip: $skip) {
          items {
            name
          }
          totalCount
        }
      }
    `;

    try {
      const variables = { take, skip };
      const response = await this.client.request<{
        names: {
          items: { name: string }[];
          totalCount: number;
        };
      }>(query, variables);

      const result: PaginatedResponse<{ name: string }> = {
        items: response.names.items,
        totalCount: response.names.totalCount,
        hasMore: skip + take < response.names.totalCount,
        nextCursor: skip + take < response.names.totalCount ? (skip + take).toString() : undefined,
      };

      this.cache.set(cacheKey, result);
      console.log(`Fetched ${result.items.length} names from GraphQL API`);

      return result;
    } catch (error) {
      console.error('Error fetching names:', error);
      throw new Error(`Failed to fetch names: ${error}`);
    }
  }

  /**
   * Get TokenPurchasedActivity events with detailed information
   * This is a placeholder since we need to discover the exact schema
   */
  async getTokenPurchasedEvents(
    take: number = 10,
    skip: number = 0,
    fromBlock?: number,
    toBlock?: number
  ): Promise<PaginatedResponse<TokenPurchasedEvent>> {
    const cacheKey = `token_purchased_${take}_${skip}_${fromBlock}_${toBlock}`;
    const cached = this.cache.get<PaginatedResponse<TokenPurchasedEvent>>(cacheKey);

    if (cached) {
      console.log(`Cache hit for ${cacheKey}`);
      return cached;
    }

    // First, let's try to introspect the schema to find the correct query
    const introspectionQuery = `
      query IntrospectionQuery {
        __schema {
          queryType {
            fields {
              name
              description
              type {
                name
                kind
              }
            }
          }
        }
      }
    `;

    try {
      console.log('Performing schema introspection...');
      const introspectionResult = await this.client.request(introspectionQuery);
      console.log('Available fields:', JSON.stringify(introspectionResult, null, 2));

      // For now, return empty result until we can determine the correct schema
      const result: PaginatedResponse<TokenPurchasedEvent> = {
        items: [],
        totalCount: 0,
        hasMore: false,
      };

      this.cache.set(cacheKey, result);
      return result;
    } catch (error) {
      console.error('Error during schema introspection:', error);
      throw new Error(`Failed to introspect schema: ${error}`);
    }
  }

  /**
   * Get domain sales data by querying events and processing them
   */
  async getDomainSalesData(take: number = 10, skip: number = 0) {
    const cacheKey = `domain_sales_${take}_${skip}`;
    const cached = this.cache.get(cacheKey);

    if (cached) {
      return cached;
    }

    try {
      // Try to get domain data - we'll start with what we know works
      const names = await this.getNames(take, skip);

      // For now, return the names we can fetch
      // In a real implementation, we'd correlate this with sales events
      const result = {
        domains: names.items.map(item => ({
          name: item.name,
          // Placeholder data until we can get real sales events
          lastSalePrice: null,
          lastSaleDate: null,
        })),
        totalCount: names.totalCount,
        hasMore: names.hasMore,
      };

      this.cache.set(cacheKey, result);
      return result;
    } catch (error) {
      console.error('Error fetching domain sales data:', error);
      throw error;
    }
  }

  /**
   * Clear cache manually if needed
   */
  clearCache(): void {
    this.cache.flushAll();
    console.log('Cache cleared');
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { keys: number; hits: number; misses: number } {
    const stats = this.cache.getStats();
    return {
      keys: this.cache.keys().length,
      hits: stats.hits,
      misses: stats.misses,
    };
  }

  /**
   * Test connection to the GraphQL API
   */
  async testConnection(): Promise<boolean> {
    try {
      const result = await this.getNames(1, 0);
      console.log('GraphQL connection test successful:', result);
      return true;
    } catch (error) {
      console.error('GraphQL connection test failed:', error);
      return false;
    }
  }

  /**
   * Retry mechanism for failed requests
   */
  private async retryRequest<T>(
    requestFn: () => Promise<T>,
    maxRetries: number = 3,
    delay: number = 1000
  ): Promise<T> {
    let lastError: Error;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await requestFn();
      } catch (error) {
        lastError = error as Error;
        console.warn(`Request attempt ${attempt} failed:`, error);

        if (attempt < maxRetries) {
          console.log(`Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
          delay *= 2; // Exponential backoff
        }
      }
    }

    throw new Error(`Request failed after ${maxRetries} attempts: ${lastError!.message}`);
  }
}