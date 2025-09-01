import { DomaSubgraphClient } from './doma-subgraph-client';
import { DomaPollClient } from './doma-poll-client';
import { pool } from '../utils/db-setup';
import { TokenPurchasedEvent, DomainSale } from '../types/domain';

export class DataCollector {
  private subgraphClient: DomaSubgraphClient;
  private pollClient: DomaPollClient;

  constructor() {
    this.subgraphClient = new DomaSubgraphClient();
    this.pollClient = new DomaPollClient();
  }

  /**
   * Collect domain sales data with pagination support
   */
  async collectDomainSalesData(
    batchSize: number = 100,
    maxBatches: number = 10
  ): Promise<{ processed: number; errors: number }> {
    let processed = 0;
    let errors = 0;
    let skip = 0;

    console.log(`Starting domain sales data collection: ${batchSize} per batch, max ${maxBatches} batches`);

    for (let batch = 0; batch < maxBatches; batch++) {
      try {
        console.log(`Processing batch ${batch + 1}/${maxBatches}, skip: ${skip}`);

        // Get events from Poll API
        const events = await this.pollClient.getTokenPurchasedEvents(batchSize, skip);

        if (events.length === 0) {
          console.log('No more events to process');
          break;
        }

        // Process each event
        for (const event of events) {
          try {
            await this.processTokenEvent(event);
            processed++;
          } catch (error) {
            console.error(`Error processing event ${event.id}:`, error);
            errors++;
          }
        }

        skip += batchSize;
        console.log(`Batch ${batch + 1} completed: ${events.length} events processed`);

        // Small delay to avoid overwhelming the API
        await new Promise(resolve => setTimeout(resolve, 100));

      } catch (error) {
        console.error(`Error in batch ${batch + 1}:`, error);
        errors++;
      }
    }

    console.log(`Data collection completed: ${processed} processed, ${errors} errors`);
    return { processed, errors };
  }

  /**
   * Process a single token event and store in database
   */
  private async processTokenEvent(event: TokenPurchasedEvent): Promise<void> {
    const client = await pool.connect();

    try {
      // First, store the raw event
      await client.query(
        `INSERT INTO domain_events (event_id, name, type, unique_id, relay_id, event_data, processed)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (event_id) DO NOTHING`,
        [
          event.id,
          event.name,
          event.type,
          event.uniqueId,
          event.relayId,
          JSON.stringify(event.eventData),
          false
        ]
      );

      // If this is a tokenization event with sale information, create a domain sale record
      if (event.eventData.price && event.eventData.price > 0) {
        const domainSale: Partial<DomainSale> = {
          domain_name: event.name,
          sale_price: event.eventData.price,
          currency: event.eventData.currency || 'ETH',
          sale_date: new Date(), // We'd need to get the actual block timestamp
          tx_hash: event.eventData.txHash,
          block_number: parseInt(event.eventData.blockNumber),
          seller_address: '0x0000000000000000000000000000000000000000', // Would need to get from event
          buyer_address: event.eventData.ownershipTokenOwnerAddress,
          registrar_iana_id: event.eventData.registrarIanaId,
          ownership_token_chain_id: event.eventData.ownershipTokenChainId,
        };

        await client.query(
          `INSERT INTO domain_sales (
            domain_name, sale_price, currency, sale_date, tx_hash, block_number,
            seller_address, buyer_address, registrar_iana_id, ownership_token_chain_id
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (tx_hash) DO NOTHING`,
          [
            domainSale.domain_name,
            domainSale.sale_price,
            domainSale.currency,
            domainSale.sale_date,
            domainSale.tx_hash,
            domainSale.block_number,
            domainSale.seller_address,
            domainSale.buyer_address,
            domainSale.registrar_iana_id,
            domainSale.ownership_token_chain_id,
          ]
        );

        console.log(`Created domain sale record for ${event.name}`);
      }

      // Mark event as processed
      await client.query(
        'UPDATE domain_events SET processed = true WHERE event_id = $1',
        [event.id]
      );

    } finally {
      client.release();
    }
  }

  /**
   * Get historical data with pagination
   */
  async getHistoricalDomainData(
    page: number = 1,
    pageSize: number = 100
  ): Promise<{
    domains: any[];
    totalCount: number;
    currentPage: number;
    totalPages: number;
    hasNext: boolean;
    hasPrevious: boolean;
  }> {
    const client = await pool.connect();

    try {
      const offset = (page - 1) * pageSize;

      // Get total count
      const countResult = await client.query('SELECT COUNT(*) FROM domain_sales');
      const totalCount = parseInt(countResult.rows[0].count);

      // Get paginated data
      const dataResult = await client.query(
        `SELECT ds.*, df.length, df.tld, df.overall_rarity_score
         FROM domain_sales ds
         LEFT JOIN domain_features df ON ds.domain_name = df.domain_name
         ORDER BY ds.sale_date DESC
         LIMIT $1 OFFSET $2`,
        [pageSize, offset]
      );

      const totalPages = Math.ceil(totalCount / pageSize);

      return {
        domains: dataResult.rows,
        totalCount,
        currentPage: page,
        totalPages,
        hasNext: page < totalPages,
        hasPrevious: page > 1,
      };

    } finally {
      client.release();
    }
  }

  /**
   * Test both clients connectivity
   */
  async testConnections(): Promise<{ subgraph: boolean; poll: boolean }> {
    console.log('Testing client connections...');

    const [subgraphTest, pollTest] = await Promise.allSettled([
      this.subgraphClient.testConnection(),
      this.pollClient.testConnection(),
    ]);

    const results = {
      subgraph: subgraphTest.status === 'fulfilled' && subgraphTest.value,
      poll: pollTest.status === 'fulfilled' && pollTest.value,
    };

    console.log('Connection test results:', results);
    return results;
  }

  /**
   * Get statistics about collected data
   */
  async getCollectionStats(): Promise<{
    totalEvents: number;
    processedEvents: number;
    totalSales: number;
    totalDomains: number;
    cacheStats: {
      subgraph: any;
      poll: any;
    };
  }> {
    const client = await pool.connect();

    try {
      const [eventsResult, salesResult, domainsResult] = await Promise.all([
        client.query('SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE processed = true) as processed FROM domain_events'),
        client.query('SELECT COUNT(*) as total FROM domain_sales'),
        client.query('SELECT COUNT(DISTINCT domain_name) as total FROM domain_features'),
      ]);

      return {
        totalEvents: parseInt(eventsResult.rows[0].total),
        processedEvents: parseInt(eventsResult.rows[0].processed),
        totalSales: parseInt(salesResult.rows[0].total),
        totalDomains: parseInt(domainsResult.rows[0].total),
        cacheStats: {
          subgraph: this.subgraphClient.getCacheStats(),
          poll: this.pollClient.getCacheStats(),
        },
      };

    } finally {
      client.release();
    }
  }

  /**
   * Clear all caches
   */
  clearAllCaches(): void {
    this.subgraphClient.clearCache();
    this.pollClient.clearCache();
    console.log('All caches cleared');
  }
}