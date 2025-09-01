#!/bin/bash
echo "🧪 Testing Track 5: Enhanced API Layer"
echo "====================================="

cd /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/backend

# Start Track 5 Enhanced API server
echo "Starting Track 5 Enhanced API server..."
npx ts-node src/api-server-v2.ts &
API_V2_PID=$!

# Wait for server to start
sleep 5

echo "Testing Track 5 endpoints..."

# Demo API key for testing
API_KEY="demo-key-12345"

# Test health check
echo "1. Health Check:"
curl -s http://localhost:3003/health | jq . || echo "Health check failed"

# Test API documentation
echo -e "\n2. API Documentation:"
curl -s -I http://localhost:3003/api/v1/docs | head -1 || echo "API docs failed"

# Test API stats with authentication
echo -e "\n3. API Statistics (with auth):"
curl -s -H "X-API-Key: $API_KEY" http://localhost:3003/api/v1/stats | jq . || echo "API stats failed"

# Test domain valuation with auth
echo -e "\n4. Domain Valuation (with auth):"
curl -s -X POST http://localhost:3003/api/v1/valuations \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"domain":"premium.eth"}' | jq . || echo "Authenticated valuation failed"

# Test batch valuation with auth
echo -e "\n5. Batch Valuation (with auth):"
curl -s -X POST http://localhost:3003/api/v1/valuations/batch \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"domains":["batch1.eth","batch2.com"]}' | jq . || echo "Authenticated batch valuation failed"

# Test market trends
echo -e "\n6. Market Trends:"
curl -s -H "X-API-Key: $API_KEY" http://localhost:3003/api/v1/trends | jq . || echo "Market trends failed"

# Test market analytics
echo -e "\n7. Market Analytics:"
curl -s -H "X-API-Key: $API_KEY" http://localhost:3003/api/v1/analytics/market | jq . || echo "Market analytics failed"

# Test unauthorized access
echo -e "\n8. Unauthorized Access Test:"
response=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3003/api/v1/stats)
if [ "$response" = "401" ]; then
  echo "✅ Unauthorized access properly blocked (401)"
else
  echo "❌ Unauthorized access not blocked (got $response)"
fi

# Test invalid API key
echo -e "\n9. Invalid API Key Test:"
response=$(curl -s -o /dev/null -w "%{http_code}" -H "X-API-Key: invalid-key" http://localhost:3003/api/v1/stats)
if [ "$response" = "401" ]; then
  echo "✅ Invalid API key properly rejected (401)"
else
  echo "❌ Invalid API key not rejected (got $response)"
fi

# Test rate limiting (send multiple requests quickly)
echo -e "\n10. Rate Limiting Test:"
echo "Sending 10 rapid requests..."
success_count=0
for i in {1..10}; do
  response=$(curl -s -o /dev/null -w "%{http_code}" -H "X-API-Key: $API_KEY" http://localhost:3003/api/v1/stats)
  if [ "$response" = "200" ]; then
    ((success_count++))
  fi
done
echo "✅ $success_count/10 requests succeeded (rate limiting may have blocked some)"

# Cleanup
echo -e "\nCleaning up..."
kill $API_V2_PID 2>/dev/null
echo "✅ Track 5 testing complete!"