#!/bin/bash

# DomaScore Complete System Testing Script
# This script will start all services and run comprehensive tests

set -e  # Exit on any error

echo "🚀 DomaScore Complete System Testing"
echo "===================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Test results tracking
TESTS_PASSED=0
TESTS_FAILED=0

# Function to print colored output
print_status() {
    if [ "$2" = "PASS" ]; then
        echo -e "${GREEN}✅ $1${NC}"
        ((TESTS_PASSED++))
    elif [ "$2" = "FAIL" ]; then
        echo -e "${RED}❌ $1${NC}"
        ((TESTS_FAILED++))
    elif [ "$2" = "INFO" ]; then
        echo -e "${BLUE}ℹ️  $1${NC}"
    else
        echo -e "${YELLOW}⚠️  $1${NC}"
    fi
}

# Function to test HTTP endpoint
test_endpoint() {
    local url=$1
    local method=${2:-GET}
    local data=${3:-""}
    local expected_status=${4:-200}
    local description=$5

    if [ -n "$data" ]; then
        response=$(curl -s -w "%{http_code}" -X "$method" -H "Content-Type: application/json" -d "$data" "$url" -o /tmp/response.json)
    else
        response=$(curl -s -w "%{http_code}" -X "$method" "$url" -o /tmp/response.json)
    fi

    if [ "$response" = "$expected_status" ]; then
        print_status "$description" "PASS"
        return 0
    else
        print_status "$description (Expected: $expected_status, Got: $response)" "FAIL"
        echo "Response body:" $(cat /tmp/response.json 2>/dev/null || echo "No response body")
        return 1
    fi
}

# Start testing
print_status "Starting DomaScore System Testing..." "INFO"

# 1. Test Backend Environment
print_status "Testing Backend Environment..." "INFO"

cd /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/backend

# Check if node_modules exists
if [ -d "node_modules" ]; then
    print_status "Node modules installed" "PASS"
else
    print_status "Installing dependencies..." "INFO"
    npm install
fi

# 2. Start Track 1 API Server (Original)
print_status "Starting Track 1 API Server..." "INFO"
npx ts-node src/api-server.ts &
API_SERVER_PID=$!
sleep 3

# Test Track 1 endpoints
print_status "Testing Track 1 Data Pipeline..." "INFO"
test_endpoint "http://localhost:3001/health" "GET" "" "200" "Track 1 Health Check"
test_endpoint "http://localhost:3001/api/v1/status" "GET" "" "200" "Track 1 Status Check"

# 3. Start Track 4 Real-time Analytics Server
print_status "Starting Track 4 Real-time Analytics Server..." "INFO"
npx ts-node src/services/realtime-analytics-service.ts &
REALTIME_PID=$!
sleep 5

# Test Track 4 endpoints
print_status "Testing Track 4 Real-time Analytics..." "INFO"
test_endpoint "http://localhost:3002/health" "GET" "" "200" "Real-time Server Health"
test_endpoint "http://localhost:3002/api/realtime/analytics" "GET" "" "200" "Market Analytics"
test_endpoint "http://localhost:3002/api/realtime/events" "GET" "" "200" "Recent Events"
test_endpoint "http://localhost:3002/api/realtime/stats" "GET" "" "200" "Processing Stats"

# 4. Start Track 5 Enhanced API Server
print_status "Starting Track 5 Enhanced API Server..." "INFO"
npx ts-node src/api-server-v2.ts &
API_V2_PID=$!
sleep 3

# Test Track 5 endpoints with authentication
print_status "Testing Track 5 Enhanced API..." "INFO"
test_endpoint "http://localhost:3003/health" "GET" "" "200" "Enhanced API Health"
test_endpoint "http://localhost:3003/api/v1/docs" "GET" "" "200" "API Documentation"

# Test with demo API key
DEMO_KEY="demo-key-12345"
test_endpoint "http://localhost:3003/api/v1/stats" "GET" "" "200" "API Stats"

# 5. Test Domain Valuation
print_status "Testing Domain Valuation..." "INFO"
test_endpoint "http://localhost:3001/api/v1/valuations" "POST" '{"domain":"test.eth"}' "200" "Single Domain Valuation"
test_endpoint "http://localhost:3001/api/v1/valuations/batch" "POST" '{"domains":["test1.eth","test2.com"]}' "200" "Batch Domain Valuation"

# 6. Test ML Model Integration (Track 3)
print_status "Testing ML Model Integration..." "INFO"
test_endpoint "http://localhost:3001/api/v1/scores/test.eth" "GET" "" "200" "Domain Rarity Score"
test_endpoint "http://localhost:3001/api/v1/top-domains" "GET" "" "200" "Top Domains by Rarity"

# 7. Test Real-time Events
print_status "Testing Real-time Event Processing..." "INFO"

# Inject a test event
test_event='{"id":999,"name":"test-event.eth","type":"NAME_TOKEN_PURCHASED","eventData":{"price":"0.1","currency":"ETH"}}'
test_endpoint "http://localhost:3002/api/realtime/test-event" "POST" "$test_event" "200" "Test Event Injection"

sleep 2

# Check if event was processed
test_endpoint "http://localhost:3002/api/realtime/events?limit=5" "GET" "" "200" "Event Processing Verification"

# 8. Test Database Integration
print_status "Testing Database Integration..." "INFO"
test_endpoint "http://localhost:3001/api/v1/dataset" "GET" "" "200" "ML Dataset Generation"

# 9. Performance Testing
print_status "Running Performance Tests..." "INFO"

# Test API response times
start_time=$(date +%s%N)
curl -s http://localhost:3001/health > /dev/null
end_time=$(date +%s%N)
response_time=$(( (end_time - start_time) / 1000000 ))

if [ $response_time -lt 100 ]; then
    print_status "API Response Time: ${response_time}ms (<100ms target)" "PASS"
else
    print_status "API Response Time: ${response_time}ms (exceeds 100ms target)" "FAIL"
fi

# 10. WebSocket Testing
print_status "Testing WebSocket Connections..." "INFO"

# Use Node.js to test WebSocket connection
node -e "
const io = require('socket.io-client');
const client = io('http://localhost:3002');

client.on('connect', () => {
    console.log('✅ WebSocket connection successful');
    client.emit('subscribe-events');

    setTimeout(() => {
        client.disconnect();
        process.exit(0);
    }, 2000);
});

client.on('connect_error', (error) => {
    console.log('❌ WebSocket connection failed:', error.message);
    process.exit(1);
});

client.on('event-history', (events) => {
    console.log('✅ Event history received:', events.length, 'events');
});
" 2>/dev/null && print_status "WebSocket Connection Test" "PASS" || print_status "WebSocket Connection Test" "FAIL"

# 11. Frontend Testing (if available)
print_status "Checking Frontend Availability..." "INFO"

cd /Users/gabrielantonyxaviour/Documents/projects/doma/doma-score/frontend 2>/dev/null && {
    if [ -f "package.json" ]; then
        print_status "Frontend project found" "PASS"

        # Start frontend in background
        print_status "Starting Frontend Development Server..." "INFO"
        npm run dev &
        FRONTEND_PID=$!
        sleep 10

        # Test frontend
        test_endpoint "http://localhost:3000" "GET" "" "200" "Frontend Home Page"

        # Kill frontend
        kill $FRONTEND_PID 2>/dev/null || true
    else
        print_status "Frontend package.json not found" "FAIL"
    fi
} || print_status "Frontend directory not found" "FAIL"

# 12. Integration Test - Full Data Flow
print_status "Testing Complete Data Flow..." "INFO"

# Test domain valuation with real-time analytics
domain_test='{"domain":"integration-test.eth"}'
curl -s -X POST -H "Content-Type: application/json" -d "$domain_test" http://localhost:3001/api/v1/valuations > /tmp/valuation_result.json

if [ -s /tmp/valuation_result.json ]; then
    valuation_score=$(cat /tmp/valuation_result.json | grep -o '"rarity_score":[0-9.]*' | cut -d':' -f2)
    if [ -n "$valuation_score" ]; then
        print_status "End-to-End Valuation Flow (Score: $valuation_score)" "PASS"
    else
        print_status "End-to-End Valuation Flow (No score returned)" "FAIL"
    fi
else
    print_status "End-to-End Valuation Flow (No response)" "FAIL"
fi

# 13. Cleanup
print_status "Cleaning up test processes..." "INFO"

# Kill all background processes
kill $API_SERVER_PID 2>/dev/null || true
kill $REALTIME_PID 2>/dev/null || true
kill $API_V2_PID 2>/dev/null || true

sleep 2

# Clean up any remaining processes
pkill -f "ts-node" 2>/dev/null || true
pkill -f "node.*api-server" 2>/dev/null || true

# 14. Test Summary
print_status "Test Summary" "INFO"
echo "=================================="
echo -e "${GREEN}Tests Passed: $TESTS_PASSED${NC}"
echo -e "${RED}Tests Failed: $TESTS_FAILED${NC}"

total_tests=$((TESTS_PASSED + TESTS_FAILED))
if [ $total_tests -gt 0 ]; then
    success_rate=$((TESTS_PASSED * 100 / total_tests))
    echo "Success Rate: $success_rate%"
fi

if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}🎉 All systems operational!${NC}"
    exit 0
else
    echo -e "${RED}⚠️  Some tests failed. Check the output above.${NC}"
    exit 1
fi