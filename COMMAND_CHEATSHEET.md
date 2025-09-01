# DomaScore Command Cheatsheet

## 🚀 Quick Development Commands

### Frontend Development (Next.js)
```bash
cd frontend
npm run dev                    # Start Next.js dev server (port 3000)
npm run build                  # Build for production
npm run start                  # Start production server
npm run lint                   # Run ESLint
npm run format                 # Format code with Prettier
```

### Backend/API Development
```bash
cd backend
npm run dev                    # Start API with hot reload
npm run dev:debug              # Start with debugging
npm run build                  # Compile TypeScript
npm run start                  # Start production API
npm run worker                 # Start background worker
npm run worker:dev             # Worker with hot reload
```

### Database Commands
```bash
# PostgreSQL
npm run db:create              # Create database
npm run db:migrate             # Run migrations
npm run db:rollback            # Rollback last migration
npm run db:seed                # Seed sample data
npm run db:reset               # Reset database

# MongoDB (if using)
npm run mongo:seed             # Seed MongoDB
npm run mongo:index            # Create indexes
```

### ML/Data Pipeline Commands
```bash
npm run data:fetch             # Fetch from Doma Subgraph
npm run data:fetch:history     # Fetch historical data (long)
npm run data:process           # Process & extract features
npm run data:export            # Export to CSV for analysis

npm run ml:train               # Train ML models
npm run ml:evaluate            # Evaluate model metrics
npm run ml:predict <domain>    # Test prediction
npm run ml:export              # Export model for prod
npm run ml:serve               # Start ML API server
```

### Testing Commands
```bash
npm test                       # Run all tests
npm run test:unit              # Unit tests only
npm run test:integration       # Integration tests
npm run test:e2e               # End-to-end tests
npm run test:coverage          # Generate coverage report
npm run test:watch             # Watch mode

# Specific test suites
npm test -- --grep "GraphQL"   # Test GraphQL only
npm test -- --grep "ML"        # Test ML components
npm test -- --grep "API"       # Test API endpoints
```

### Real-time Development
```bash
npm run poll:start             # Start Poll API listener
npm run poll:debug             # Poll with debug logs
npm run ws:server              # Start WebSocket server
npm run ws:test                # Test WebSocket connections
```

## 📊 Doma Protocol Queries

### Quick GraphQL Queries
```bash
# Get recent sales (run in GraphQL playground)
curl -X POST https://api-testnet.doma.xyz/graphql \
  -H "Content-Type: application/json" \
  -d '{"query":"{ tokenActivities(type: PURCHASED, take: 10) { items { tokenId createdAt } } }"}'

# Get domain info
curl -X POST https://api-testnet.doma.xyz/graphql \
  -H "Content-Type: application/json" \
  -d '{"query":"{ name(name: \"example.com\") { name expiresAt } }"}'

# Get listings
curl -X POST https://api-testnet.doma.xyz/graphql \
  -H "Content-Type: application/json" \
  -d '{"query":"{ listings(take: 10) { items { id price currency { symbol } } } }"}'
```

### Poll API Commands
```bash
# Poll for events
curl https://api-testnet.doma.xyz/v1/poll \
  -H "Api-Key: YOUR_API_KEY"

# Poll with filters
curl https://api-testnet.doma.xyz/v1/poll?eventTypes=NAME_TOKEN_PURCHASED \
  -H "Api-Key: YOUR_API_KEY"

# Acknowledge events
curl -X POST https://api-testnet.doma.xyz/v1/poll/ack/12345 \
  -H "Api-Key: YOUR_API_KEY"
```

## 🔧 Development Utilities

### Generate TypeScript Types
```bash
npm run generate:types         # From GraphQL schema
npm run generate:api-types     # From OpenAPI spec
```

### Code Generation
```bash
npm run scaffold:component <name>    # New React component
npm run scaffold:api <endpoint>      # New API endpoint
npm run scaffold:model <name>        # New data model
```

### Performance & Optimization
```bash
npm run analyze:bundle         # Analyze bundle size
npm run lighthouse             # Run Lighthouse audit
npm run profile:api            # Profile API performance
npm run optimize:images        # Optimize image assets
```

## 🚢 Deployment Commands

### Build & Deploy
```bash
# Frontend
npm run build:frontend         # Build Next.js
npm run export:frontend        # Static export
npm run deploy:vercel          # Deploy to Vercel

# Backend
npm run build:api              # Build API
npm run build:worker           # Build workers
npm run deploy:api             # Deploy API
npm run deploy:all             # Deploy everything
```

### Docker Commands
```bash
docker-compose up -d           # Start all services
docker-compose up frontend     # Start frontend only
docker-compose logs -f api     # Follow API logs
docker-compose down            # Stop all services

# Individual services
docker build -t domascope-api .
docker run -p 3001:3001 domascope-api
```

## 🔍 Debugging Commands

### Logs & Monitoring
```bash
npm run logs:api               # API logs
npm run logs:worker            # Worker logs
npm run logs:all               # All logs
npm run logs:errors            # Error logs only
```

### Debug Specific Features
```bash
# Debug ML predictions
npm run debug:ml -- --domain "example.com"

# Debug GraphQL queries
npm run debug:graphql -- --query "names"

# Debug Poll API
npm run debug:poll -- --event-type "PURCHASED"

# Debug scoring
npm run debug:score -- --domain "ai.tech"
```

## 🧪 Quick Tests

### Test Individual Components
```bash
# Test domain valuation
curl -X POST http://localhost:3001/api/v1/valuations \
  -H "Content-Type: application/json" \
  -H "X-API-Key: test-key" \
  -d '{"domain": "example.com"}'

# Test bulk valuation
curl -X POST http://localhost:3001/api/v1/valuations/batch \
  -H "Content-Type: application/json" \
  -H "X-API-Key: test-key" \
  -d '{"domains": ["ai.com", "crypto.finance"]}'

# Test WebSocket
wscat -c ws://localhost:3001
> {"type": "subscribe", "events": ["PURCHASED"]}
```

## 📝 Git Commands for Hackathon

```bash
# Quick commits
git add . && git commit -m "feat: add domain valuation"
git add . && git commit -m "fix: GraphQL query error"
git add . && git commit -m "perf: optimize ML inference"

# Feature branches
git checkout -b feature/ml-model
git checkout -b feature/real-time-dashboard
git checkout -b fix/api-rate-limit

# Quick push
git push origin $(git branch --show-current)

# Stash work
git stash save "WIP: trend detection"
git stash pop
```

## ⚡ Performance Tips

```bash
# Check what's slow
npm run perf:api               # API performance report
npm run perf:ml                # ML inference times
npm run perf:db                # Database query analysis

# Optimize
npm run optimize:db            # Run DB optimizations
npm run optimize:cache         # Clear & rebuild cache
npm run optimize:models        # Compress ML models
```

## 🆘 Emergency Fixes

```bash
# If frontend won't start
rm -rf frontend/node_modules frontend/.next
cd frontend && npm install && npm run dev

# If API is down
pm2 restart api
# or
npm run api:restart

# If database is locked
npm run db:unlock

# If ML model is corrupted
npm run ml:restore-backup

# Clear all caches
npm run cache:clear
redis-cli FLUSHALL
```

## 📊 Demo Mode

```bash
# Start in demo mode (uses sample data)
npm run demo

# Populate demo data
npm run demo:seed

# Start with specific features
npm run demo -- --features "valuation,trends"

# Record demo
npm run demo:record
```

Keep this cheatsheet handy during development for quick command reference!