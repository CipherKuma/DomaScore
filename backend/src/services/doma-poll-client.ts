import NodeCache from 'node-cache';
import dotenv from 'dotenv';
import path from 'path';
import { TokenPurchasedEvent } from '../types/domain';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

interface PollEvent {
  id: number;
  name: string;
  type: string;
  uniqueId: string;
  relayId: string | null;
  eventData: any;
}

interface PollResponse {
  events: PollEvent[];
  lastId: number;
  hasMoreEvents: boolean;
}

export class DomaPollClient {
  private apiKey: string;
  private baseUrl: string = 'https://api-testnet.doma.xyz/v1/poll';
  private cache: NodeCache;

  constructor() {
    this.apiKey = process.env.DOMA_API_KEY || '';
    if (!this.apiKey) {
      throw new Error('DOMA_API_KEY environment variable is required');
    }

    // Cache with 1-minute TTL for real-time data
    this.cache = new NodeCache({ stdTTL: 60 });
  }

  /**
   * Poll for new events from the Doma API
   */
  async pollEvents(
    limit: number = 100,
    lastEventId?: number,
    eventTypes?: string[]
  ): Promise<PollResponse> {
    const cacheKey = `poll_${limit}_${lastEventId}_${eventTypes?.join(',')}`;
    const cached = this.cache.get<PollResponse>(cacheKey);

    if (cached) {
      console.log(`Cache hit for poll events: ${cacheKey}`);
      return cached;
    }

    try {
      const url = new URL(this.baseUrl);
      url.searchParams.append('limit', limit.toString());

      if (lastEventId) {
        url.searchParams.append('lastId', lastEventId.toString());
      }

      if (eventTypes && eventTypes.length > 0) {
        eventTypes.forEach(type => url.searchParams.append('type', type));
      }

      console.log('Polling events from:', url.toString());

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          'Api-Key': this.apiKey,
          'Accept': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Poll API request failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json() as PollResponse;

      // Cache the response
      this.cache.set(cacheKey, data);

      console.log(`Fetched ${data.events.length} events from Poll API`);
      return data;

    } catch (error) {
      console.error('Error polling events:', error);
      throw new Error(`Failed to poll events: ${error}`);
    }
  }

  /**
   * Get TokenPurchasedActivity events specifically
   */
  async getTokenPurchasedEvents(limit: number = 100, lastEventId?: number): Promise<TokenPurchasedEvent[]> {
    try {
      const response = await this.pollEvents(limit, lastEventId, ['TOKEN_PURCHASED', 'NAME_TOKENIZATION_REQUESTED']);

      // Transform the events to our TokenPurchasedEvent format
      const tokenEvents: TokenPurchasedEvent[] = response.events
        .filter(event => event.type === 'TOKEN_PURCHASED' || event.type === 'NAME_TOKENIZATION_REQUESTED')
        .map(event => ({
          id: event.id.toString(),
          name: event.name,
          type: event.type,
          uniqueId: event.uniqueId,
          relayId: event.relayId,
          eventData: {
            type: event.eventData.type,
            txHash: event.eventData.txHash,
            logIndex: event.eventData.logIndex,
            finalized: event.eventData.finalized,
            networkId: event.eventData.networkId,
            blockNumber: event.eventData.blockNumber,
            registrarIanaId: event.eventData.registrarIanaId,
            domaRecordAddress: event.eventData.domaRecordAddress,
            ownershipTokenChainId: event.eventData.ownershipTokenChainId,
            ownershipTokenOwnerAddress: event.eventData.ownershipTokenOwnerAddress,
            name: event.eventData.name,
            price: event.eventData.price,
            currency: event.eventData.currency,
          },
        }));

      return tokenEvents;
    } catch (error) {
      console.error('Error fetching token purchased events:', error);
      throw error;
    }
  }

  /**
   * Start continuous polling for events
   */
  async startPolling(
    onEvent: (events: PollEvent[]) => Promise<void>,
    intervalMs: number = 5000,
    eventTypes?: string[]
  ): Promise<void> {
    let lastEventId: number = 0;
    let isPolling = true;

    console.log(`Starting continuous polling every ${intervalMs}ms...`);

    while (isPolling) {
      try {
        const response = await this.pollEvents(100, lastEventId, eventTypes);

        if (response.events.length > 0) {
          await onEvent(response.events);
          lastEventId = response.lastId;
        }

        // Acknowledge the events by updating our lastEventId
        console.log(`Processed ${response.events.length} events, lastId: ${lastEventId}`);

        // Wait before next poll
        await new Promise(resolve => setTimeout(resolve, intervalMs));

      } catch (error) {
        console.error('Error during polling:', error);
        // Continue polling even if there's an error
        await new Promise(resolve => setTimeout(resolve, intervalMs * 2)); // Wait longer on error
      }
    }
  }

  /**
   * Test connection to the Poll API
   */
  async testConnection(): Promise<boolean> {
    try {
      const result = await this.pollEvents(1);
      console.log('Poll API connection test successful:', result);
      return true;
    } catch (error) {
      console.error('Poll API connection test failed:', error);
      return false;
    }
  }

  /**
   * Get specific domain events
   */
  async getDomainEvents(domainName: string, limit: number = 50): Promise<PollEvent[]> {
    try {
      const response = await this.pollEvents(limit);

      // Filter events for the specific domain
      return response.events.filter(event =>
        event.name === domainName ||
        event.eventData?.name === domainName
      );
    } catch (error) {
      console.error(`Error fetching events for domain ${domainName}:`, error);
      throw error;
    }
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.flushAll();
    console.log('Poll client cache cleared');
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
}