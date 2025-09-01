# DomaScore Execution Prompts for Fresh Claude Code Sessions

## 🎯 Universal Session Context (Copy this to ALL sessions)

```
CONTEXT FOR FRESH CLAUDE CODE SESSION:

You are working on DomaScore - AI-powered domain valuation platform integrating with Doma Protocol.

PROJECT LOCATION: /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/

PROJECT STRUCTURE:
- Frontend: /frontend/ (Next.js with existing components)
- Contracts: /contracts/ (Smart contract templates)
- Docs: /doma-docs/ (Doma Protocol documentation)
- Development files: PRD.md, TASKS.md, DEVELOPMENT_PROMPTS.md, DEVELOPMENT_PLAN.md

CRITICAL REQUIREMENTS:
1. NO MOCKING - Everything must be real implementation
2. BUILD AND TEST - Use Playwright MCP for testing each feature
3. UPDATE PROGRESS - Must update PROGRESS_REPORT.md at session end
4. READ EXISTING - Always read PROGRESS_REPORT.md first to check current status

DOMA INTEGRATION POINTS:
- Subgraph API: https://api-testnet.doma.xyz/graphql
- Poll API: https://api-testnet.doma.xyz/v1/poll
- Authentication: API key required in headers (Api-Key: YOUR_KEY)
- Context7 MCP: Use library ID /websites/doma_xyz for additional docs

BEFORE STARTING:
1. Read PROGRESS_REPORT.md to understand current status
2. Read DEVELOPMENT_PLAN.md for your track details
3. Check environment setup and dependencies
4. Verify Doma API connectivity

AT SESSION END:
1. Update PROGRESS_REPORT.md with your results
2. Run all Playwright tests and report results
3. Document any blockers or issues
4. Specify what the next session needs
```

---

## 🗂️ Track 1: Data Pipeline & Infrastructure

**Copy this entire prompt to start Track 1:**

```
CONTEXT FOR FRESH CLAUDE CODE SESSION:

You are working on DomaScore - AI-powered domain valuation platform integrating with Doma Protocol.

PROJECT LOCATION: /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/

PROJECT STRUCTURE:
- Frontend: /frontend/ (Next.js with existing components)
- Contracts: /contracts/ (Smart contract templates)
- Docs: /doma-docs/ (Doma Protocol documentation)
- Development files: PRD.md, TASKS.md, DEVELOPMENT_PROMPTS.md, DEVELOPMENT_PLAN.md

CRITICAL REQUIREMENTS:
1. NO MOCKING - Everything must be real implementation
2. BUILD AND TEST - Use Playwright MCP for testing each feature
3. UPDATE PROGRESS - Must update PROGRESS_REPORT.md at session end
4. READ EXISTING - Always read PROGRESS_REPORT.md first to check current status

DOMA INTEGRATION POINTS:
- Subgraph API: https://api-testnet.doma.xyz/graphql
- Poll API: https://api-testnet.doma.xyz/v1/poll
- Authentication: API key required in headers (Api-Key: YOUR_KEY)
- Context7 MCP: Use library ID /websites/doma_xyz for additional docs

BEFORE STARTING:
1. Read PROGRESS_REPORT.md to understand current status
2. Read DEVELOPMENT_PLAN.md for your track details
3. Check environment setup and dependencies
4. Verify Doma API connectivity

=== YOUR TRACK: DATA PIPELINE & INFRASTRUCTURE ===

MISSION: Build data collection and processing pipeline for DomaScore ML models

SPECIFIC DELIVERABLES:
1. DomaSubgraphClient service
   - GraphQL client for https://api-testnet.doma.xyz/graphql
   - Query TokenPurchasedActivity events with pagination
   - Implement caching with 5-minute TTL
   - Error handling and retry logic
   - TypeScript interfaces for all responses

2. Data preprocessing pipeline
   - Historical sales data processing
   - Domain metadata extraction
   - Data validation and cleaning
   - Storage in PostgreSQL/MongoDB with proper schema

3. Feature extraction service
   - Domain length and character analysis
   - Pattern detection (palindromes, sequences, repeating)
   - TLD classification and premium scoring
   - Keyword relevance analysis
   - Phonetic quality scoring

4. Database setup
   - Create schema for domain_sales, domain_features
   - Set up indexes for performance
   - Implement data aggregation functions
   - Create sample dataset for ML training

TESTING REQUIREMENTS:
- Playwright tests for GraphQL client connectivity
- Data validation and accuracy tests
- Feature extraction correctness tests
- Performance benchmarks (>1000 domains/minute)
- Database query optimization tests

COMPLETION CRITERIA:
✅ GraphQL client fetching real Doma data
✅ Feature extraction working on 100+ domains
✅ Database schema created and populated
✅ All Playwright tests passing (>95% coverage)
✅ Sample ML dataset ready for Track 3
✅ PROGRESS_REPORT.md updated with handoff details

INTEGRATION HANDOFF:
- Provide Track 3 with: sample dataset, data access patterns, feature documentation
- Export interfaces for ML model training
- Document API for real-time data access

DEPENDENCIES: None (Track 1 starts first)

ENVIRONMENT SETUP:
```bash
# Check these exist:
DOMA_API_KEY=your_doma_api_key
DATABASE_URL=postgresql://user:pass@localhost:5432/domascope

# Test Doma connection:
curl -X POST https://api-testnet.doma.xyz/graphql \
  -H "Content-Type: application/json" \
  -d '{"query":"{ names(take: 1) { items { name } } }"}'
```

START NOW: Read PROGRESS_REPORT.md first, then begin implementation.
```

---

## 🖥️ Track 2: Frontend Core & UI

**Copy this entire prompt to start Track 2:**

```
CONTEXT FOR FRESH CLAUDE CODE SESSION:

You are working on DomaScore - AI-powered domain valuation platform integrating with Doma Protocol.

PROJECT LOCATION: /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/

PROJECT STRUCTURE:
- Frontend: /frontend/ (Next.js with existing components)
- Contracts: /contracts/ (Smart contract templates)
- Docs: /doma-docs/ (Doma Protocol documentation)
- Development files: PRD.md, TASKS.md, DEVELOPMENT_PROMPTS.md, DEVELOPMENT_PLAN.md

CRITICAL REQUIREMENTS:
1. NO MOCKING - Everything must be real implementation
2. BUILD AND TEST - Use Playwright MCP for testing each feature
3. UPDATE PROGRESS - Must update PROGRESS_REPORT.md at session end
4. READ EXISTING - Always read PROGRESS_REPORT.md first to check current status

DOMA INTEGRATION POINTS:
- Subgraph API: https://api-testnet.doma.xyz/graphql
- Poll API: https://api-testnet.doma.xyz/v1/poll
- Authentication: API key required in headers (Api-Key: YOUR_KEY)
- Context7 MCP: Use library ID /websites/doma_xyz for additional docs

BEFORE STARTING:
1. Read PROGRESS_REPORT.md to understand current status
2. Read DEVELOPMENT_PLAN.md for your track details
3. Check environment setup and dependencies
4. Verify Doma API connectivity

=== YOUR TRACK: FRONTEND CORE & UI ===

MISSION: Build main user interface and dashboard for DomaScore platform

SPECIFIC DELIVERABLES:
1. Dashboard layout using existing template
   - Navigation with wallet connection (wagmi integration)
   - Responsive grid layout for analytics widgets
   - Real-time data providers setup
   - Theme consistency with existing components

2. Domain valuation interface
   - Search input with autocomplete suggestions
   - Instant valuation display with confidence ranges
   - Interactive score breakdown visualizations
   - Comparable sales table with sorting/filtering
   - Export valuation report functionality

3. Portfolio analysis tools
   - CSV upload for bulk domain analysis
   - Portfolio summary statistics dashboard
   - Individual domain cards with quick actions
   - Risk assessment visualization
   - Performance tracking over time

4. Real-time components integration
   - WebSocket connections for live updates
   - Chart.js/Recharts for market visualizations
   - Loading states and error boundaries
   - Offline state management

TESTING REQUIREMENTS:
- Playwright E2E tests for all user flows
- Component accessibility testing (WCAG compliance)
- Mobile responsiveness across devices
- Performance metrics (Core Web Vitals)
- Cross-browser compatibility tests

COMPLETION CRITERIA:
✅ Complete dashboard with working navigation
✅ Functional domain valuation interface
✅ Portfolio analysis tools operational
✅ Real-time updates working smoothly
✅ All Playwright tests passing (>95% coverage)
✅ Mobile-responsive and accessible
✅ PROGRESS_REPORT.md updated

INTEGRATION DEPENDENCIES:
- API endpoints from Track 5 (can mock temporarily)
- ML predictions interface from Track 3
- Real-time data from Track 4 (WebSocket)

MOCK STRATEGY (temporary until Track 5 ready):
- Use static JSON responses for API calls
- Implement actual API integration as Track 5 becomes available
- Document all mock interfaces for easy replacement

ENVIRONMENT SETUP:
```bash
cd /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/frontend
npm install
npm run dev  # Verify frontend starts
```

START NOW: Read PROGRESS_REPORT.md first, then begin implementation.
```

---

## 🤖 Track 3: ML Models & Scoring

**Copy this entire prompt to start Track 3:**

```
CONTEXT FOR FRESH CLAUDE CODE SESSION:

You are working on DomaScore - AI-powered domain valuation platform integrating with Doma Protocol.

PROJECT LOCATION: /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/

PROJECT STRUCTURE:
- Frontend: /frontend/ (Next.js with existing components)
- Contracts: /contracts/ (Smart contract templates)
- Docs: /doma-docs/ (Doma Protocol documentation)
- Development files: PRD.md, TASKS.md, DEVELOPMENT_PROMPTS.md, DEVELOPMENT_PLAN.md

CRITICAL REQUIREMENTS:
1. NO MOCKING - Everything must be real implementation
2. BUILD AND TEST - Use Playwright MCP for testing each feature
3. UPDATE PROGRESS - Must update PROGRESS_REPORT.md at session end
4. READ EXISTING - Always read PROGRESS_REPORT.md first to check current status

DOMA INTEGRATION POINTS:
- Subgraph API: https://api-testnet.doma.xyz/graphql
- Poll API: https://api-testnet.doma.xyz/v1/poll
- Authentication: API key required in headers (Api-Key: YOUR_KEY)
- Context7 MCP: Use library ID /websites/doma_xyz for additional docs

BEFORE STARTING:
1. Read PROGRESS_REPORT.md to understand current status
2. Read DEVELOPMENT_PLAN.md for your track details
3. Check environment setup and dependencies
4. Verify Doma API connectivity

=== YOUR TRACK: ML MODELS & SCORING ===

MISSION: Develop AI valuation models and rarity scoring algorithms using real Doma data

SPECIFIC DELIVERABLES:
1. Domain valuation ML models
   - Random Forest baseline model (>70% accuracy target)
   - Neural network for complex pattern recognition
   - Feature engineering pipeline using Track 1 data
   - Cross-validation with temporal splits
   - Confidence interval predictions (95% CI)

2. Rarity scoring algorithm (0-100 scale)
   - Character pattern analysis (palindromes, sequences)
   - Keyword relevance scoring with NLP
   - TLD premium tier classification
   - Length-based rarity calculations
   - Composite score with detailed breakdowns

3. Model training and validation pipeline
   - Automated retraining with new data
   - Model versioning and persistence
   - Performance monitoring and A/B testing
   - Hyperparameter optimization
   - Model interpretability features

4. Prediction service infrastructure
   - Real-time inference API
   - Batch processing capabilities
   - Model serving with caching
   - Performance optimization
   - Error handling and fallbacks

TESTING REQUIREMENTS:
- Model accuracy tests (>70% requirement)
- Prediction stability and consistency tests
- Edge case validation (unicode domains, long names)
- Performance benchmarks (<100ms inference)
- Playwright integration tests with real predictions

COMPLETION CRITERIA:
✅ ML models achieving >70% accuracy on real data
✅ Rarity scoring algorithm fully functional
✅ Training pipeline operational with versioning
✅ Prediction service ready for API integration
✅ All tests passing with real domain examples
✅ Model performance documentation
✅ PROGRESS_REPORT.md updated

INTEGRATION DEPENDENCIES:
- REQUIRES: Data pipeline from Track 1 (sample dataset)
- PROVIDES TO: Track 5 (model endpoints), Track 2 (prediction interface)

REAL DATA REQUIREMENTS:
- Must use actual Doma historical sales data
- Train on real domain names and sale prices
- Validate against recent transactions
- No synthetic or mock training data allowed

ENVIRONMENT SETUP:
```bash
# Python/Node.js ML environment
pip install tensorflow scikit-learn pandas numpy
# OR
npm install @tensorflow/tfjs ml-regression

# Verify data access from Track 1
# Check database connection and sample data availability
```

START NOW: Read PROGRESS_REPORT.md first, check Track 1 status, then begin implementation.
```

---

## 📊 Track 4: Real-time Analytics & Events

**Copy this entire prompt to start Track 4:**

```
CONTEXT FOR FRESH CLAUDE CODE SESSION:

You are working on DomaScore - AI-powered domain valuation platform integrating with Doma Protocol.

PROJECT LOCATION: /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/

PROJECT STRUCTURE:
- Frontend: /frontend/ (Next.js with existing components)
- Contracts: /contracts/ (Smart contract templates)
- Docs: /doma-docs/ (Doma Protocol documentation)
- Development files: PRD.md, TASKS.md, DEVELOPMENT_PROMPTS.md, DEVELOPMENT_PLAN.md

CRITICAL REQUIREMENTS:
1. NO MOCKING - Everything must be real implementation
2. BUILD AND TEST - Use Playwright MCP for testing each feature
3. UPDATE PROGRESS - Must update PROGRESS_REPORT.md at session end
4. READ EXISTING - Always read PROGRESS_REPORT.md first to check current status

DOMA INTEGRATION POINTS:
- Subgraph API: https://api-testnet.doma.xyz/graphql
- Poll API: https://api-testnet.doma.xyz/v1/poll
- Authentication: API key required in headers (Api-Key: YOUR_KEY)
- Context7 MCP: Use library ID /websites/doma_xyz for additional docs

BEFORE STARTING:
1. Read PROGRESS_REPORT.md to understand current status
2. Read DEVELOPMENT_PLAN.md for your track details
3. Check environment setup and dependencies
4. Verify Doma API connectivity

=== YOUR TRACK: REAL-TIME ANALYTICS & EVENTS ===

MISSION: Build real-time market analytics and event processing from Doma Protocol

SPECIFIC DELIVERABLES:
1. Doma Poll API integration
   - Connect to https://api-testnet.doma.xyz/v1/poll
   - Implement polling with acknowledgment pattern
   - Filter relevant events (NAME_TOKEN_PURCHASED, NAME_TOKEN_LISTED, etc.)
   - Handle reconnection and error recovery
   - Event replay capability for missed events

2. WebSocket server for real-time updates
   - Socket.io server for client connections
   - Event transformation and enrichment
   - Client subscription management
   - Rate limiting and connection scaling
   - Broadcast market events to frontend

3. Market analytics engine
   - Trading volume calculations (24h, 7d, 30d)
   - Price movement tracking by TLD
   - Market sentiment indicators
   - Flash insights for significant events
   - Performance comparisons across categories

4. Trend detection algorithms
   - Keyword trend analysis from sales data
   - TLD performance tracking
   - Seasonal pattern recognition
   - Anomaly detection for unusual activity
   - Predictive trend forecasting

TESTING REQUIREMENTS:
- Playwright tests for WebSocket connections
- Real-time update validation tests
- Event processing accuracy tests
- Load testing for multiple concurrent connections
- Analytics calculation verification

COMPLETION CRITERIA:
✅ Poll API integration working with real events
✅ WebSocket server handling multiple clients
✅ Market analytics calculating accurate metrics
✅ Trend detection identifying patterns
✅ All Playwright tests passing
✅ Performance targets met (<1s latency)
✅ PROGRESS_REPORT.md updated

INTEGRATION POINTS:
- PROVIDES TO: Track 2 (real-time data), Track 5 (analytics endpoints)
- USES: Track 1 (historical data for comparisons)

REAL EVENT REQUIREMENTS:
- Must process actual Doma Protocol events
- Calculate metrics from real sales data
- No simulated or mock event data
- Validate against live blockchain activity

ENVIRONMENT SETUP:
```bash
# Test Poll API connectivity
curl -H "Api-Key: $DOMA_API_KEY" https://api-testnet.doma.xyz/v1/poll?limit=1

# WebSocket server dependencies
npm install socket.io express ws

# Verify event types and structure
```

START NOW: Read PROGRESS_REPORT.md first, test Poll API access, then begin implementation.
```

---

## 🔌 Track 5: API Layer & Integration

**Copy this entire prompt to start Track 5:**

```
CONTEXT FOR FRESH CLAUDE CODE SESSION:

You are working on DomaScore - AI-powered domain valuation platform integrating with Doma Protocol.

PROJECT LOCATION: /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/

PROJECT STRUCTURE:
- Frontend: /frontend/ (Next.js with existing components)
- Contracts: /contracts/ (Smart contract templates)
- Docs: /doma-docs/ (Doma Protocol documentation)
- Development files: PRD.md, TASKS.md, DEVELOPMENT_PROMPTS.md, DEVELOPMENT_PLAN.md

CRITICAL REQUIREMENTS:
1. NO MOCKING - Everything must be real implementation
2. BUILD AND TEST - Use Playwright MCP for testing each feature
3. UPDATE PROGRESS - Must update PROGRESS_REPORT.md at session end
4. READ EXISTING - Always read PROGRESS_REPORT.md first to check current status

DOMA INTEGRATION POINTS:
- Subgraph API: https://api-testnet.doma.xyz/graphql
- Poll API: https://api-testnet.doma.xyz/v1/poll
- Authentication: API key required in headers (Api-Key: YOUR_KEY)
- Context7 MCP: Use library ID /websites/doma_xyz for additional docs

BEFORE STARTING:
1. Read PROGRESS_REPORT.md to understand current status
2. Read DEVELOPMENT_PLAN.md for your track details
3. Check environment setup and dependencies
4. Verify Doma API connectivity

=== YOUR TRACK: API LAYER & INTEGRATION ===

MISSION: Build RESTful API layer connecting all DomaScore components

SPECIFIC DELIVERABLES:
1. Express.js API server with authentication
   - RESTful endpoint architecture (/api/v1/)
   - API key authentication middleware
   - Rate limiting (100 req/min per key)
   - Request validation with Joi/Zod
   - Comprehensive error handling

2. Core API endpoints implementation
   - POST /api/v1/valuations (single domain)
   - POST /api/v1/valuations/batch (up to 100 domains)
   - GET /api/v1/scores/:domain (rarity scores)
   - GET /api/v1/trends (market trends)
   - GET /api/v1/analytics/market (market stats)
   - POST /api/v1/alerts (create price alerts)

3. Integration layer services
   - ML model service connector (Track 3)
   - Data pipeline integration (Track 1)
   - Real-time analytics access (Track 4)
   - Caching layer with Redis
   - Database connection pooling

4. API documentation and SDK
   - OpenAPI/Swagger specification
   - TypeScript SDK generation
   - Code examples and tutorials
   - Integration guides for developers
   - Postman collection export

TESTING REQUIREMENTS:
- Playwright API endpoint testing
- Authentication and authorization tests
- Rate limiting validation
- Performance benchmarks (<200ms response)
- Error handling verification
- SDK functionality tests

COMPLETION CRITERIA:
✅ RESTful API fully operational
✅ All endpoints tested and documented
✅ Integration with Tracks 1, 3, 4 working
✅ Performance requirements met
✅ SDK generated and functional
✅ All Playwright tests passing
✅ PROGRESS_REPORT.md updated

INTEGRATION DEPENDENCIES:
- REQUIRES: ML models (Track 3), Data pipeline (Track 1), Analytics (Track 4)
- PROVIDES TO: Track 2 (API for frontend), External developers

REAL API REQUIREMENTS:
- Must serve actual ML predictions
- Return real domain valuations
- Process actual market data
- No mocked or simulated responses

ENVIRONMENT SETUP:
```bash
# API server dependencies
npm install express joi helmet cors rate-limiter-flexible redis

# Test dependent services availability
# Check ML model endpoints, database access, analytics service
```

START NOW: Read PROGRESS_REPORT.md first, verify dependencies from other tracks, then begin implementation.
```

---

## 🧪 Track 6: Testing & Quality Assurance

**Copy this entire prompt to start Track 6:**

```
CONTEXT FOR FRESH CLAUDE CODE SESSION:

You are working on DomaScore - AI-powered domain valuation platform integrating with Doma Protocol.

PROJECT LOCATION: /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/

PROJECT STRUCTURE:
- Frontend: /frontend/ (Next.js with existing components)
- Contracts: /contracts/ (Smart contract templates)
- Docs: /doma-docs/ (Doma Protocol documentation)
- Development files: PRD.md, TASKS.md, DEVELOPMENT_PROMPTS.md, DEVELOPMENT_PLAN.md

CRITICAL REQUIREMENTS:
1. NO MOCKING - Everything must be real implementation
2. BUILD AND TEST - Use Playwright MCP for testing each feature
3. UPDATE PROGRESS - Must update PROGRESS_REPORT.md at session end
4. READ EXISTING - Always read PROGRESS_REPORT.md first to check current status

DOMA INTEGRATION POINTS:
- Subgraph API: https://api-testnet.doma.xyz/graphql
- Poll API: https://api-testnet.doma.xyz/v1/poll
- Authentication: API key required in headers (Api-Key: YOUR_KEY)
- Context7 MCP: Use library ID /websites/doma_xyz for additional docs

BEFORE STARTING:
1. Read PROGRESS_REPORT.md to understand current status
2. Read DEVELOPMENT_PLAN.md for your track details
3. Check environment setup and dependencies
4. Verify Doma API connectivity

=== YOUR TRACK: TESTING & QUALITY ASSURANCE ===

MISSION: Comprehensive testing and validation of entire DomaScore system

SPECIFIC DELIVERABLES:
1. Complete Playwright test suite
   - E2E user flows (valuation, portfolio, dashboard)
   - API endpoint testing across all services
   - Real-time features validation
   - Cross-browser compatibility tests
   - Mobile responsiveness testing

2. System integration validation
   - Data flow testing (Doma → Pipeline → ML → API → Frontend)
   - Real-time updates end-to-end testing
   - Error handling across all layers
   - Performance under realistic load
   - Security vulnerability assessment

3. Quality assurance processes
   - Code quality and standards validation
   - Security best practices verification
   - Performance optimization validation
   - User experience testing
   - Accessibility compliance (WCAG 2.1)

4. Deployment readiness verification
   - Environment configuration testing
   - CI/CD pipeline validation
   - Monitoring and alerting setup
   - Documentation completeness check
   - Production deployment dry-run

TESTING REQUIREMENTS:
- 95%+ test coverage across all components
- All critical user paths tested with Playwright
- Load testing with 100+ concurrent users
- Security testing for common vulnerabilities
- Performance benchmarks met for all services

COMPLETION CRITERIA:
✅ Complete system integration verified
✅ All Playwright tests passing (95%+ coverage)
✅ Performance benchmarks achieved
✅ Security validation complete
✅ Production deployment ready
✅ Documentation validated
✅ PROGRESS_REPORT.md updated with final status

INTEGRATION DEPENDENCIES:
- REQUIRES: All tracks (1-5) to be substantially complete
- VALIDATES: Entire system integration and functionality

REAL TESTING REQUIREMENTS:
- Test with actual Doma data and APIs
- Validate real ML predictions
- Test actual WebSocket connections
- No mocked or simulated testing environments

SUCCESS METRICS:
- ML model accuracy >70% on test data
- API response times <200ms average
- Real-time updates <1s latency
- 100+ concurrent users supported
- Zero critical security vulnerabilities

ENVIRONMENT SETUP:
```bash
# Install testing dependencies
npm install @playwright/test jest supertest k6

# Verify all services are running
# Check database connectivity, API endpoints, frontend availability
```

START NOW: Read PROGRESS_REPORT.md first, assess all track completion status, then begin comprehensive testing.
```

---

## 📋 Progress Tracking Template

**Every session MUST update PROGRESS_REPORT.md with this format:**

```markdown
# DomaScore Development Progress

Last Updated: [TIMESTAMP]

## Session Reports

### [TIMESTAMP] Track X: [Session Name]
- **Status**: [COMPLETED/IN_PROGRESS/BLOCKED/FAILED]
- **Claude Session ID**: [Generate unique ID]
- **Duration**: [X hours]
- **Deliverables Completed**:
  - ✅ [Completed item with details]
  - ✅ [Completed item with details]
  - ⚠️ [Partial completion with issues]
  - ❌ [Failed item with reason]
- **Integration Points Ready**:
  - [List what's ready for other tracks]
- **Blockers/Issues**:
  - [Any blocking issues requiring attention]
- **Next Session Requirements**:
  - [What the next session in this track needs]
- **Testing Results**:
  - Playwright Tests: X/Y passing
  - Performance: [metrics]
  - Coverage: X%
- **Files Modified/Created**:
  - [List files with line counts]
- **API Endpoints Ready**:
  - [List functional endpoints]

## Overall Project Status
- **Tracks Completed**: X/6
- **Critical Path Status**: [ON_TRACK/DELAYED/BLOCKED]
- **Integration Health**: [GOOD/ISSUES/CRITICAL]
- **Ready for Demo**: [YES/NO/PARTIAL]

## Next Priority Actions
1. [Immediate next step]
2. [Following priority]
3. [Third priority]

## Deployment Readiness
- [ ] Environment setup complete
- [ ] All services functional
- [ ] Tests passing
- [ ] Documentation updated
- [ ] Demo scenarios prepared
```

## 🚨 Emergency Protocols

### If Track is Blocked:
1. Document blocker in PROGRESS_REPORT.md
2. Identify alternative approaches
3. Request human intervention if needed
4. Switch to different track if possible

### If Integration Fails:
1. Validate each component independently
2. Check API connectivity and authentication
3. Verify data formats and interfaces
4. Test with minimal viable integration

### If Tests Fail:
1. Isolate failing components
2. Validate with real Doma data
3. Check environment configuration
4. Implement fallback mechanisms

## 🎯 Quick Start Commands

```bash
# Start any track
cp EXECUTION_PROMPTS.md track_prompt.txt
# Edit to include specific track prompt
# Paste into fresh Claude Code session

# Check progress
cat PROGRESS_REPORT.md

# Verify environment
npm run verify-env  # if script exists
```

This comprehensive prompt system ensures each Claude Code session has everything needed to succeed independently while maintaining coordination across the entire project.