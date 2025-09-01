import dotenv from 'dotenv';
import path from 'path';

// Load environment variables for testing
dotenv.config({ path: path.join(__dirname, '../../../.env') });

// Set test timeout
jest.setTimeout(30000);

// Global test setup
beforeAll(async () => {
  console.log('Setting up tests...');

  // Verify required environment variables
  if (!process.env.DOMA_API_KEY) {
    throw new Error('DOMA_API_KEY environment variable is required for tests');
  }
});

afterAll(async () => {
  console.log('Cleaning up tests...');
});