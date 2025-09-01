#!/bin/bash
echo "🧪 Testing Track 4: Real-time Analytics"
echo "======================================"

cd /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/backend

# Start Track 4 Real-time Analytics server
echo "Starting Track 4 Real-time Analytics server..."
npx ts-node src/services/realtime-analytics-service.ts &
REALTIME_PID=$!

# Wait for server to start
sleep 8

echo "Testing Track 4 endpoints..."

# Test health check
echo "1. Health Check:"
curl -s http://localhost:3002/health | jq . || echo "Health check failed"

# Test market analytics
echo -e "\n2. Market Analytics:"
curl -s http://localhost:3002/api/realtime/analytics | jq . || echo "Market analytics failed"

# Test recent events
echo -e "\n3. Recent Events:"
curl -s http://localhost:3002/api/realtime/events?limit=5 | jq . || echo "Recent events failed"

# Test processing stats
echo -e "\n4. Processing Statistics:"
curl -s http://localhost:3002/api/realtime/stats | jq . || echo "Processing stats failed"

# Test event injection
echo -e "\n5. Test Event Injection:"
curl -s -X POST http://localhost:3002/api/realtime/test-event \
  -H "Content-Type: application/json" \
  -d '{"name":"test-realtime.eth","type":"NAME_TOKEN_PURCHASED","price":"0.5","eventData":{"currency":"ETH"}}' | jq . || echo "Event injection failed"

# Wait a moment for event processing
sleep 2

# Check if event was processed
echo -e "\n6. Verify Event Processing:"
curl -s http://localhost:3002/api/realtime/events?limit=3 | jq . || echo "Event verification failed"

# Test filtered events
echo -e "\n7. Filtered Events:"
curl -s "http://localhost:3002/api/realtime/events/filter?tld=eth&limit=5" | jq . || echo "Event filtering failed"

# Test WebSocket connection (basic check)
echo -e "\n8. WebSocket Connection Test:"
timeout 5s node -e "
const io = require('socket.io-client');
const client = io('http://localhost:3002', { timeout: 3000 });
client.on('connect', () => {
  console.log('✅ WebSocket connection successful');
  client.disconnect();
  process.exit(0);
});
client.on('connect_error', () => {
  console.log('❌ WebSocket connection failed');
  process.exit(1);
});
" 2>/dev/null && echo "WebSocket test passed" || echo "WebSocket test failed (this is normal if socket.io-client not installed)"

# Cleanup
echo -e "\nCleaning up..."
kill $REALTIME_PID 2>/dev/null
echo "✅ Track 4 testing complete!"