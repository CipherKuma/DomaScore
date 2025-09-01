import { Pool } from 'pg';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const pool = new Pool({
  user: process.env.DB_USER || 'gabrielantonyxaviour',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'domascope',
  password: process.env.DB_PASSWORD || '',
  port: parseInt(process.env.DB_PORT || '5432'),
});

export { pool };

export async function setupDatabase(): Promise<void> {
  const client = await pool.connect();

  try {
    console.log('Setting up database schema...');

    // Create domain_sales table
    await client.query(`
      CREATE TABLE IF NOT EXISTS domain_sales (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        domain_name VARCHAR(255) NOT NULL,
        sale_price DECIMAL(20, 6) NOT NULL,
        currency VARCHAR(10) NOT NULL DEFAULT 'ETH',
        sale_date TIMESTAMP WITH TIME ZONE NOT NULL,
        tx_hash VARCHAR(66) NOT NULL UNIQUE,
        block_number BIGINT NOT NULL,
        seller_address VARCHAR(42) NOT NULL,
        buyer_address VARCHAR(42) NOT NULL,
        registrar_iana_id INTEGER NOT NULL,
        ownership_token_chain_id VARCHAR(50) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create domain_features table
    await client.query(`
      CREATE TABLE IF NOT EXISTS domain_features (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        domain_name VARCHAR(255) NOT NULL UNIQUE,
        length INTEGER NOT NULL,
        character_count INTEGER NOT NULL,
        digit_count INTEGER NOT NULL,
        hyphen_count INTEGER NOT NULL,
        vowel_count INTEGER NOT NULL,
        consonant_count INTEGER NOT NULL,
        tld VARCHAR(50) NOT NULL,
        tld_category VARCHAR(50) NOT NULL,
        is_palindrome BOOLEAN NOT NULL DEFAULT false,
        has_repeating_chars BOOLEAN NOT NULL DEFAULT false,
        has_sequence BOOLEAN NOT NULL DEFAULT false,
        keyword_relevance_score DECIMAL(5, 2) NOT NULL DEFAULT 0,
        phonetic_quality_score DECIMAL(5, 2) NOT NULL DEFAULT 0,
        pattern_score DECIMAL(5, 2) NOT NULL DEFAULT 0,
        premium_score DECIMAL(5, 2) NOT NULL DEFAULT 0,
        overall_rarity_score DECIMAL(5, 2) NOT NULL DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create domain_events table for raw event storage
    await client.query(`
      CREATE TABLE IF NOT EXISTS domain_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id VARCHAR(255) NOT NULL UNIQUE,
        name VARCHAR(255) NOT NULL,
        type VARCHAR(100) NOT NULL,
        unique_id VARCHAR(255) NOT NULL,
        relay_id VARCHAR(255),
        event_data JSONB NOT NULL,
        processed BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create indexes for better performance
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_domain_sales_domain_name ON domain_sales(domain_name);
      CREATE INDEX IF NOT EXISTS idx_domain_sales_sale_date ON domain_sales(sale_date);
      CREATE INDEX IF NOT EXISTS idx_domain_sales_price ON domain_sales(sale_price);
      CREATE INDEX IF NOT EXISTS idx_domain_features_domain_name ON domain_features(domain_name);
      CREATE INDEX IF NOT EXISTS idx_domain_features_tld ON domain_features(tld);
      CREATE INDEX IF NOT EXISTS idx_domain_features_rarity_score ON domain_features(overall_rarity_score);
      CREATE INDEX IF NOT EXISTS idx_domain_events_type ON domain_events(type);
      CREATE INDEX IF NOT EXISTS idx_domain_events_processed ON domain_events(processed);
      CREATE INDEX IF NOT EXISTS idx_domain_events_created_at ON domain_events(created_at);
    `);

    // Create trigger for updated_at
    await client.query(`
      CREATE OR REPLACE FUNCTION update_updated_at_column()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ language 'plpgsql';
    `);

    await client.query(`
      DROP TRIGGER IF EXISTS update_domain_sales_updated_at ON domain_sales;
      CREATE TRIGGER update_domain_sales_updated_at
        BEFORE UPDATE ON domain_sales
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();
    `);

    await client.query(`
      DROP TRIGGER IF EXISTS update_domain_features_updated_at ON domain_features;
      CREATE TRIGGER update_domain_features_updated_at
        BEFORE UPDATE ON domain_features
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();
    `);

    console.log('Database schema setup completed successfully!');

  } catch (error) {
    console.error('Error setting up database:', error);
    throw error;
  } finally {
    client.release();
  }
}

// Aggregation functions for ML dataset preparation
export async function getAggregatedDomainData() {
  const client = await pool.connect();

  try {
    const result = await client.query(`
      SELECT
        ds.domain_name,
        ds.sale_price,
        ds.sale_date,
        df.length,
        df.character_count,
        df.digit_count,
        df.tld,
        df.is_palindrome,
        df.has_repeating_chars,
        df.has_sequence,
        df.keyword_relevance_score,
        df.phonetic_quality_score,
        df.pattern_score,
        df.premium_score,
        df.overall_rarity_score
      FROM domain_sales ds
      LEFT JOIN domain_features df ON ds.domain_name = df.domain_name
      ORDER BY ds.sale_date DESC
    `);

    return result.rows;
  } finally {
    client.release();
  }
}

// Run setup if called directly
if (require.main === module) {
  setupDatabase()
    .then(() => {
      console.log('Database setup completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Database setup failed:', error);
      process.exit(1);
    });
}