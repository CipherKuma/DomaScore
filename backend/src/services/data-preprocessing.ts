import { DataCollector } from './data-collector';
import { FeatureExtractionService } from './feature-extraction';
import { DomaSubgraphClient } from './doma-subgraph-client';
import { pool } from '../utils/db-setup';

export interface PreprocessingResult {
  totalDomains: number;
  featuresExtracted: number;
  salesDataCollected: number;
  errors: number;
  duration: number;
}

export interface MLDataset {
  domains: Array<{
    domain_name: string;
    length: number;
    character_count: number;
    digit_count: number;
    tld: string;
    tld_category: string;
    is_palindrome: boolean;
    has_repeating_chars: boolean;
    has_sequence: boolean;
    keyword_relevance_score: number;
    phonetic_quality_score: number;
    pattern_score: number;
    premium_score: number;
    overall_rarity_score: number;
    sale_price?: number;
    last_sale_date?: Date;
  }>;
  metadata: {
    totalRecords: number;
    featuresCount: number;
    salesCount: number;
    dateRange: {
      earliest?: Date;
      latest?: Date;
    };
    priceRange: {
      min?: number;
      max?: number;
      average?: number;
    };
  };
}

export class DataPreprocessingPipeline {
  private dataCollector: DataCollector;
  private featureExtractor: FeatureExtractionService;
  private subgraphClient: DomaSubgraphClient;

  constructor() {
    this.dataCollector = new DataCollector();
    this.featureExtractor = new FeatureExtractionService();
    this.subgraphClient = new DomaSubgraphClient();
  }

  /**
   * Run the complete data preprocessing pipeline
   */
  async runPipeline(
    maxDomains: number = 1000,
    batchSize: number = 100
  ): Promise<PreprocessingResult> {
    const startTime = Date.now();
    console.log(`Starting data preprocessing pipeline for ${maxDomains} domains...`);

    let totalDomains = 0;
    let featuresExtracted = 0;
    let salesDataCollected = 0;
    let errors = 0;

    try {
      // Step 1: Collect domain sales data
      console.log('Step 1: Collecting domain sales data...');
      const maxBatches = Math.ceil(maxDomains / batchSize);
      const salesResult = await this.dataCollector.collectDomainSalesData(batchSize, maxBatches);
      salesDataCollected = salesResult.processed;
      errors += salesResult.errors;

      // Step 2: Get all unique domain names from various sources
      console.log('Step 2: Collecting domain names...');
      const domainNames = await this.collectAllDomainNames(maxDomains);
      totalDomains = domainNames.length;

      // Step 3: Extract features for all domains
      console.log('Step 3: Extracting features...');
      const featureResult = await this.featureExtractor.processDomainsFeatures(domainNames);
      featuresExtracted = featureResult.processed;
      errors += featureResult.errors;

      // Step 4: Validate and clean data
      console.log('Step 4: Validating and cleaning data...');
      await this.validateAndCleanData();

      const duration = Date.now() - startTime;

      const result: PreprocessingResult = {
        totalDomains,
        featuresExtracted,
        salesDataCollected,
        errors,
        duration,
      };

      console.log('Data preprocessing pipeline completed:', result);
      return result;

    } catch (error) {
      console.error('Error in preprocessing pipeline:', error);
      throw error;
    }
  }

  /**
   * Collect all unique domain names from various sources
   */
  private async collectAllDomainNames(maxDomains: number): Promise<string[]> {
    const domainNames = new Set<string>();

    try {
      // Get domains from GraphQL API
      console.log('Fetching domains from GraphQL API...');
      let skip = 0;
      const take = 100;

      while (domainNames.size < maxDomains) {
        const response = await this.subgraphClient.getNames(take, skip);

        if (response.items.length === 0) {
          break;
        }

        for (const item of response.items) {
          domainNames.add(item.name);
          if (domainNames.size >= maxDomains) {
            break;
          }
        }

        skip += take;

        if (!response.hasMore) {
          break;
        }
      }

      // Get domains from stored events
      console.log('Fetching domains from stored events...');
      const client = await pool.connect();

      try {
        const result = await client.query(
          'SELECT DISTINCT name FROM domain_events WHERE name IS NOT NULL LIMIT $1',
          [maxDomains]
        );

        for (const row of result.rows) {
          domainNames.add(row.name);
        }
      } finally {
        client.release();
      }

      console.log(`Collected ${domainNames.size} unique domain names`);
      return Array.from(domainNames);

    } catch (error) {
      console.error('Error collecting domain names:', error);
      throw error;
    }
  }

  /**
   * Validate and clean the collected data
   */
  private async validateAndCleanData(): Promise<void> {
    const client = await pool.connect();

    try {
      // Remove domains with invalid names
      await client.query(`
        DELETE FROM domain_features
        WHERE domain_name IS NULL
           OR domain_name = ''
           OR LENGTH(domain_name) < 2
           OR LENGTH(domain_name) > 255
      `);

      // Fix any negative scores
      await client.query(`
        UPDATE domain_features
        SET keyword_relevance_score = GREATEST(0, keyword_relevance_score),
            phonetic_quality_score = GREATEST(0, phonetic_quality_score),
            pattern_score = GREATEST(0, pattern_score),
            premium_score = GREATEST(0, premium_score),
            overall_rarity_score = GREATEST(0, overall_rarity_score)
      `);

      // Recalculate overall rarity scores for consistency
      await client.query(`
        UPDATE domain_features
        SET overall_rarity_score = (
          keyword_relevance_score * 0.2 +
          phonetic_quality_score * 0.15 +
          pattern_score * 0.25 +
          premium_score * 0.4
        )
      `);

      console.log('Data validation and cleaning completed');

    } finally {
      client.release();
    }
  }

  /**
   * Generate ML-ready dataset
   */
  async generateMLDataset(limit?: number): Promise<MLDataset> {
    const client = await pool.connect();

    try {
      let query = `
        SELECT
          df.*,
          ds.sale_price,
          ds.sale_date as last_sale_date
        FROM domain_features df
        LEFT JOIN LATERAL (
          SELECT sale_price, sale_date
          FROM domain_sales ds2
          WHERE ds2.domain_name = df.domain_name
          ORDER BY ds2.sale_date DESC
          LIMIT 1
        ) ds ON true
        ORDER BY df.overall_rarity_score DESC
      `;

      const params: any[] = [];
      if (limit) {
        query += ' LIMIT $1';
        params.push(limit);
      }

      const result = await client.query(query, params);

      // Calculate metadata
      const salesData = result.rows.filter(row => row.sale_price !== null);
      const prices = salesData.map(row => parseFloat(row.sale_price));
      const dates = salesData.map(row => new Date(row.last_sale_date)).filter(date => !isNaN(date.getTime()));

      const metadata = {
        totalRecords: result.rows.length,
        featuresCount: result.rows.length,
        salesCount: salesData.length,
        dateRange: {
          earliest: dates.length > 0 ? new Date(Math.min(...dates.map(d => d.getTime()))) : undefined,
          latest: dates.length > 0 ? new Date(Math.max(...dates.map(d => d.getTime()))) : undefined,
        },
        priceRange: prices.length > 0 ? {
          min: Math.min(...prices),
          max: Math.max(...prices),
          average: prices.reduce((a, b) => a + b, 0) / prices.length,
        } : {},
      };

      return {
        domains: result.rows.map(row => ({
          domain_name: row.domain_name,
          length: row.length,
          character_count: row.character_count,
          digit_count: row.digit_count,
          tld: row.tld,
          tld_category: row.tld_category,
          is_palindrome: row.is_palindrome,
          has_repeating_chars: row.has_repeating_chars,
          has_sequence: row.has_sequence,
          keyword_relevance_score: parseFloat(row.keyword_relevance_score),
          phonetic_quality_score: parseFloat(row.phonetic_quality_score),
          pattern_score: parseFloat(row.pattern_score),
          premium_score: parseFloat(row.premium_score),
          overall_rarity_score: parseFloat(row.overall_rarity_score),
          sale_price: row.sale_price ? parseFloat(row.sale_price) : undefined,
          last_sale_date: row.last_sale_date ? new Date(row.last_sale_date) : undefined,
        })),
        metadata,
      };

    } finally {
      client.release();
    }
  }

  /**
   * Export dataset to CSV format
   */
  async exportDatasetToCSV(filename: string, limit?: number): Promise<string> {
    const dataset = await this.generateMLDataset(limit);

    const headers = [
      'domain_name', 'length', 'character_count', 'digit_count', 'tld', 'tld_category',
      'is_palindrome', 'has_repeating_chars', 'has_sequence', 'keyword_relevance_score',
      'phonetic_quality_score', 'pattern_score', 'premium_score', 'overall_rarity_score',
      'sale_price', 'last_sale_date'
    ].join(',');

    const rows = dataset.domains.map(domain => [
      domain.domain_name,
      domain.length,
      domain.character_count,
      domain.digit_count,
      domain.tld,
      domain.tld_category,
      domain.is_palindrome,
      domain.has_repeating_chars,
      domain.has_sequence,
      domain.keyword_relevance_score,
      domain.phonetic_quality_score,
      domain.pattern_score,
      domain.premium_score,
      domain.overall_rarity_score,
      domain.sale_price || '',
      domain.last_sale_date ? domain.last_sale_date.toISOString() : ''
    ].join(','));

    const csv = [headers, ...rows].join('\n');

    // Write to file
    const fs = require('fs');
    const path = require('path');
    const filepath = path.join(__dirname, '../../exports', filename);

    // Create exports directory if it doesn't exist
    const dir = path.dirname(filepath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(filepath, csv);
    console.log(`Dataset exported to ${filepath}`);

    return filepath;
  }

  /**
   * Get preprocessing statistics
   */
  async getPreprocessingStats(): Promise<{
    totalDomains: number;
    domainsWithFeatures: number;
    domainsWithSales: number;
    averageRarityScore: number;
    topTlds: Array<{ tld: string; count: number }>;
    priceDistribution: Array<{ range: string; count: number }>;
  }> {
    const client = await pool.connect();

    try {
      const [
        domainsResult,
        featuresResult,
        salesResult,
        avgScoreResult,
        tldResult,
        priceResult
      ] = await Promise.all([
        client.query('SELECT COUNT(DISTINCT domain_name) as count FROM (SELECT domain_name FROM domain_features UNION SELECT domain_name FROM domain_sales) as all_domains'),
        client.query('SELECT COUNT(*) as count FROM domain_features'),
        client.query('SELECT COUNT(DISTINCT domain_name) as count FROM domain_sales'),
        client.query('SELECT AVG(overall_rarity_score) as avg_score FROM domain_features'),
        client.query('SELECT tld, COUNT(*) as count FROM domain_features GROUP BY tld ORDER BY count DESC LIMIT 10'),
        client.query(`
          SELECT 'All' as range, COUNT(*) as count FROM domain_sales
        `)
      ]);

      return {
        totalDomains: parseInt(domainsResult.rows[0].count),
        domainsWithFeatures: parseInt(featuresResult.rows[0].count),
        domainsWithSales: parseInt(salesResult.rows[0].count),
        averageRarityScore: parseFloat(avgScoreResult.rows[0].avg_score || '0'),
        topTlds: tldResult.rows.map(row => ({ tld: row.tld, count: parseInt(row.count) })),
        priceDistribution: priceResult.rows.map(row => ({ range: row.range, count: parseInt(row.count) })),
      };

    } finally {
      client.release();
    }
  }
}