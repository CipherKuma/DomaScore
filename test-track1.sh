#!/bin/bash
echo "🧪 Testing Track 1: Data Pipeline"
echo "================================"

cd /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/backend

# Start Track 1 API server in background
echo "Starting Track 1 API server..."
npx ts-node src/api-server.ts &
SERVER_PID=$!

# Wait for server to start
sleep 5

echo "Testing Track 1 endpoints..."

# Test health check
echo "1. Health Check:"
curl -s http://localhost:3001/health | jq . || echo "Health check failed"

# Test system status
echo -e "\n2. System Status:"
curl -s http://localhost:3001/api/v1/status | jq . || echo "Status check failed"

# Test single domain valuation
echo -e "\n3. Single Domain Valuation:"
curl -s -X POST http://localhost:3001/api/v1/valuations \
  -H "Content-Type: application/json" \
  -d '{"domain":"test.eth"}' | jq . || echo "Single valuation failed"

# Test batch valuation
echo -e "\n4. Batch Domain Valuation:"
curl -s -X POST http://localhost:3001/api/v1/valuations/batch \
  -H "Content-Type: application/json" \
  -d '{"domains":["test1.eth","test2.com"]}' | jq . || echo "Batch valuation failed"

# Test domain features
echo -e "\n5. Domain Features:"
curl -s http://localhost:3001/api/v1/scores/test.eth | jq . || echo "Domain features failed"

# Test top domains
echo -e "\n6. Top Domains:"
curl -s http://localhost:3001/api/v1/top-domains?limit=5 | jq . || echo "Top domains failed"

# Test ML dataset
echo -e "\n7. ML Dataset:"
curl -s http://localhost:3001/api/v1/dataset?limit=10 | jq . || echo "Dataset generation failed"

# Cleanup
echo -e "\nCleaning up..."
kill $SERVER_PID 2>/dev/null
echo "✅ Track 1 testing complete!"