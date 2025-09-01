# DomaScore Development Prompts

This file contains specific prompts you can use with Claude or other AI assistants to implement each component of DomaScore efficiently.

## Phase 1: Data Pipeline & ML Foundation

### Prompt 1.1: GraphQL Client for Doma Subgraph
```
Create a TypeScript service class called DomaSubgraphClient that:
1. Connects to the Doma testnet GraphQL endpoint at https://api-testnet.doma.xyz/graphql
2. Implements methods to fetch:
   - Historical domain sales using tokenActivities query filtered by PURCHASED type
   - Domain metadata using the name query
   - Current listings using the listings query
   - Active offers using the offers query
3. Include proper error handling, retry logic, and TypeScript interfaces for all response types
4. Add pagination support for large result sets
5. Include a method to fetch all TokenPurchasedActivity events within a date range

Use the graphql-request library and implement caching with a 5-minute TTL.
```

### Prompt 1.2: Feature Extraction Service
```
Create a DomainFeatureExtractor class in TypeScript that analyzes domain names and extracts ML features:

Required features to extract:
1. Length features: total length, SLD length, numeric count, alpha count
2. Pattern features: isPalindrome, hasRepeatingPattern, isSequential, hasDoubleLetters
3. Character composition: hasNumbers, hasHyphens, isAllNumbers, isAllLetters
4. Phonetic quality: pronounceability score (0-1), syllable count
5. Keyword analysis: extract meaningful words, check against trending keywords list
6. TLD analysis: tier classification (premium/standard/new), popularity score

Include methods:
- extractFeatures(domain: string): DomainFeatures
- calculatePatternScore(domain: string): number
- analyzePhonetics(domain: string): PhoneticAnalysis
- detectKeywords(domain: string, trendingKeywords: string[]): KeywordMatch[]

Add comprehensive unit tests for edge cases.
```

### Prompt 1.3: ML Model Implementation
```
Implement a DomainValuationModel class using TensorFlow.js or scikit-learn (via Python subprocess) that:

1. Supports both Random Forest and Neural Network models
2. Includes feature preprocessing pipeline:
   - Normalize numeric features
   - One-hot encode TLDs
   - Create embeddings for domain text
3. Implements training method with:
   - Temporal train/test split (80/20)
   - Cross-validation with 5 folds
   - Hyperparameter tuning
4. Provides prediction method returning:
   - Point estimate price
   - 95% confidence interval
   - Feature importance scores
5. Includes model persistence (save/load)
6. Tracks model version and training metadata

The model should handle domains like:
- Premium: a.com, ai.tech, crypto.finance  
- Standard: mycompany.com, bestdeals.shop
- Long-tail: my-awesome-website-2024.xyz

Target metrics: MAE < 20% of actual price, R² > 0.7
```

### Prompt 1.4: Rarity Scoring Algorithm
```
Create a DomainRarityScorer class that calculates a 0-100 rarity score with detailed breakdowns:

Scoring components (with weights):
1. Length rarity (25%): Exponential decay from length 1-3 (rarest)
2. Pattern rarity (20%): Palindromes, sequences, repeating patterns
3. Character composition (15%): All letters, meaningful words, no hyphens
4. TLD premium (15%): Based on TLD tier and market data
5. Keyword relevance (15%): Match with trending topics
6. Phonetic quality (10%): Easy pronunciation, memorable

Methods needed:
- calculateRarityScore(domain: string, marketData: MarketContext): RarityScore
- getDetailedBreakdown(domain: string): RarityBreakdown
- compareRarity(domain1: string, domain2: string): ComparisonResult
- suggestSimilarRareDomains(domain: string, count: number): string[]

Return format should include total score, component scores, percentile rank, and similar domains.
```

## Phase 2: Real-Time Dashboard & Analytics

### Prompt 2.1: Poll API Integration
```
Create a PollAPIService class that integrates with Doma's Poll API for real-time events:

Requirements:
1. Implement polling mechanism with acknowledgment pattern
2. Filter for these event types:
   - NAME_TOKEN_PURCHASED
   - NAME_TOKEN_LISTED  
   - NAME_TOKEN_OFFER_RECEIVED
   - NAME_TOKENIZED
3. Set up WebSocket server using Socket.io to broadcast events
4. Include event processing pipeline:
   - Validate and transform events
   - Update local cache/database
   - Calculate real-time metrics
   - Broadcast to subscribed clients
5. Implement error handling and automatic reconnection
6. Track polling position for resilience
7. Add event replay capability for missed events

Include these methods:
- startPolling(): void
- stopPolling(): void  
- subscribeToEvents(eventTypes: string[], callback: Function): Subscription
- replayEvents(fromEventId: number): AsyncIterator<Event>
```

### Prompt 2.2: Next.js Dashboard Setup
```
Using the existing frontend template, create a DomaScore dashboard with these pages:

1. /dashboard - Main analytics overview
   - Market overview cards (volume, sales, trends)
   - Real-time activity feed
   - Top domains by value
   - Market sentiment gauge

2. /valuation - Domain valuation tool
   - Search bar with autocomplete
   - Instant valuation display
   - Score breakdown visualization
   - Comparable sales table
   - Price history chart

3. /trends - Market trends explorer
   - Trending keywords cloud
   - TLD performance comparison
   - Emerging patterns detection
   - Historical trend charts

4. /portfolio - Portfolio analyzer
   - Bulk domain upload (CSV)
   - Portfolio summary stats
   - Individual domain cards
   - Export valuation report

Use existing components from the template and integrate wagmi hooks for wallet connection. Include responsive design and loading states.
```

### Prompt 2.3: Real-time Chart Components
```
Create React components for real-time market analytics using Chart.js:

1. TradingVolumeChart component:
   - Real-time line chart updating every second
   - Time ranges: 24h, 7d, 30d
   - Show volume in domain count and USD value
   - Smooth animations for new data points

2. PriceHeatmap component:
   - Grid heatmap showing price movements by TLD
   - Color intensity based on % change
   - Click to drill down into specific TLD

3. MarketActivityFeed component:
   - Scrolling feed of recent transactions
   - Show domain, price, buyer/seller (truncated)
   - Highlight high-value sales
   - Auto-update from WebSocket

4. TrendMomentumGauge component:
   - Circular gauge showing market momentum
   - -100 (bearish) to +100 (bullish)
   - Update based on volume and price trends

Include proper TypeScript types, error boundaries, and loading states.
```

## Phase 3: Advanced Analytics

### Prompt 3.1: Trend Detection Implementation
```
Create a TrendDetectionService class that identifies emerging domain trends:

Core functionality:
1. Time series analysis using ARIMA or Prophet
2. Keyword trend detection:
   - Track keyword frequency in new registrations
   - Calculate momentum (acceleration of growth)
   - Identify breakout keywords
3. TLD performance tracking:
   - Sales volume trends by TLD
   - Average price movements
   - New TLD adoption rates
4. Seasonal pattern recognition:
   - Holiday-related domains
   - Seasonal business patterns
   - Event-driven spikes
5. Anomaly detection for unusual activity

Methods to implement:
- detectEmergingKeywords(timeRange: DateRange): TrendingKeyword[]
- analyzeTLDPerformance(tld: string): TLDAnalysis
- predictNextTrends(horizon: number): TrendPrediction[]
- detectAnomalies(threshold: number): Anomaly[]
- generateTrendReport(): TrendReport

Include confidence scores and supporting data for each trend.
```

### Prompt 3.2: Alert System
```
Implement an AlertService with these capabilities:

Alert types:
1. Price alerts: Notify when domain reaches target valuation
2. New listing alerts: Match domains by keywords/patterns
3. Trend alerts: Emerging keywords or TLD movements
4. Undervalued alerts: Domains priced below ML prediction
5. Portfolio alerts: Aggregate portfolio value changes

Features:
- Rule builder with conditions (AND/OR logic)
- Multiple delivery channels (email, webhook, in-app)
- Alert history and analytics
- Snooze and mute functionality
- Bulk alert management

Database schema for alerts:
- userId, alertType, conditions (JSON), enabled, deliveryMethods
- alertHistory: alertId, triggeredAt, domainName, notificationsSent

Include REST endpoints for CRUD operations and a background worker for checking alert conditions.
```

## Phase 4: API Development

### Prompt 4.1: RESTful API Implementation
```
Create an Express.js API with these specifications:

API Structure:
- Base path: /api/v1
- Authentication: API key in header (X-API-Key)
- Rate limiting: 100 requests per minute per key
- Response format: { success: boolean, data?: any, error?: ErrorDetail }

Implement these endpoints:

1. POST /valuations
   - Body: { domain: string, includeComparables?: boolean }
   - Response: { valuation: number, confidence: ConfidenceInterval, comparables?: Sale[] }

2. POST /valuations/batch
   - Body: { domains: string[] } (max 100)
   - Response: { valuations: ValuationResult[] }

3. GET /scores/:domain
   - Response: { domain: string, rarityScore: number, breakdown: ScoreBreakdown }

4. GET /trends
   - Query: { timeRange?: string, limit?: number }
   - Response: { trends: Trend[], generatedAt: Date }

5. GET /analytics/market
   - Query: { metrics: string[], timeRange: string }
   - Response: { metrics: MarketMetrics }

Include middleware for:
- Request validation using Joi or Zod
- Error handling with proper status codes
- Request logging with correlation IDs
- API documentation using Swagger
```

### Prompt 4.2: TypeScript SDK
```
Create a TypeScript SDK for the DomaScore API:

Requirements:
1. Full TypeScript support with generated types
2. Automatic retry with exponential backoff
3. Request/response interceptors
4. Built-in caching layer
5. Streaming support for real-time data
6. Error handling with custom error classes

Example usage:
\`\`\`typescript
import { DomaScoreClient } from '@domascope/sdk';

const client = new DomaScoreClient({
  apiKey: 'your-api-key',
  baseURL: 'https://api.domascope.com'
});

// Single valuation
const result = await client.valuations.get('example.com');

// Batch valuation
const results = await client.valuations.getBatch(['ai.com', 'crypto.finance']);

// Subscribe to trends
const unsubscribe = client.trends.subscribe((trend) => {
  console.log('New trend:', trend);
});

// Set up alerts
await client.alerts.create({
  type: 'price',
  domain: 'example.com',
  threshold: 10000,
  webhook: 'https://my-webhook.com'
});
\`\`\`

Include comprehensive tests and documentation.
```

## Database Queries

### Prompt DB.1: PostgreSQL Schema
```
Create a PostgreSQL schema for DomaScore with these requirements:

Tables needed:
1. domain_sales - Historical sales data from blockchain
2. domain_features - Calculated features for ML
3. valuations - Valuation predictions with confidence
4. market_trends - Detected trends and patterns
5. user_alerts - User-configured alerts
6. api_keys - API authentication

Include:
- Proper indexes for performance (domain names, timestamps)
- Partitioning for time-series data
- Materialized views for analytics
- Triggers for updated_at timestamps
- Foreign key constraints
- JSON columns for flexible data

Also create these functions:
- calculate_domain_stats(domain TEXT) - Returns sales statistics
- get_comparable_sales(domain TEXT, limit INT) - Finds similar sales
- update_trend_scores() - Recalculates trend metrics

Optimize for both write-heavy (event ingestion) and read-heavy (API queries) workloads.
```

## Testing Strategies

### Prompt Test.1: Comprehensive Test Suite
```
Create a comprehensive test suite for DomaScore covering:

1. Unit tests:
   - Feature extraction edge cases (unicode, long domains, special chars)
   - Scoring algorithm with known inputs/outputs
   - API endpoint validation
   - Model prediction stability

2. Integration tests:
   - GraphQL client with mocked responses
   - Poll API event processing
   - End-to-end valuation flow
   - WebSocket connection handling

3. Load tests:
   - API endpoint stress testing (1000+ RPS)
   - ML model inference performance
   - WebSocket scalability (1000+ connections)
   - Database query optimization

4. Data validation tests:
   - Historical data consistency
   - Feature extraction accuracy
   - Model prediction boundaries
   - Score calculation verification

Use Jest for unit tests, Supertest for API tests, and k6 for load testing. Include GitHub Actions workflow for CI/CD.
```

These prompts provide specific, actionable instructions for implementing each component of DomaScore. Use them with AI assistants or as detailed specifications for developers.