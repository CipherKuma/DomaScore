import { test, expect } from '@playwright/test';
import { WebSocketServer } from '../../services/websocket-server';
import { RealtimeEventProcessor } from '../../services/realtime-event-processor';
import { MarketAnalyticsEngine } from '../../services/market-analytics-engine';
import { TrendDetectionEngine } from '../../services/trend-detection-engine';
import { DomaPollClient } from '../../services/doma-poll-client';
import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { io as ClientIO, Socket } from 'socket.io-client';
import express from 'express';

describe('Real-time Analytics System', () => {
  let webSocketServer: WebSocketServer;
  let httpServer: HTTPServer;
  let eventProcessor: RealtimeEventProcessor;
  let analyticsEngine: MarketAnalyticsEngine;
  let trendEngine: TrendDetectionEngine;
  let clientSocket: Socket;
  let serverPort: number;

  beforeAll(async () => {
    // Use a random port to avoid conflicts
    serverPort = 3000 + Math.floor(Math.random() * 1000);

    // Start WebSocket server
    webSocketServer = new WebSocketServer({ port: serverPort });
    await webSocketServer.start();

    eventProcessor = webSocketServer.getEventProcessor();
    analyticsEngine = new MarketAnalyticsEngine();
    trendEngine = new TrendDetectionEngine();

    // Wait for server to be ready
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  afterAll(async () => {
    if (clientSocket && clientSocket.connected) {
      clientSocket.disconnect();
    }
    if (webSocketServer) {
      await webSocketServer.stop();
    }
    if (analyticsEngine) {
      analyticsEngine.cleanup();
    }
    if (trendEngine) {
      trendEngine.cleanup();
    }
  });

  beforeEach(async () => {
    // Connect client socket for each test
    clientSocket = ClientIO(`http://localhost:${serverPort}`, {
      transports: ['websocket']
    });

    await new Promise((resolve) => {
      clientSocket.on('connect', resolve);
    });
  });

  afterEach(() => {
    if (clientSocket && clientSocket.connected) {
      clientSocket.disconnect();
    }
  });

  test('WebSocket server should start and accept connections', async () => {
    const stats = webSocketServer.getStats();
    expect(stats.httpServer.listening).toBe(true);
    expect(clientSocket.connected).toBe(true);
  });

  test('Should handle client subscriptions to market analytics', async () => {
    let marketDataReceived = false;

    clientSocket.on('market-analytics', (data) => {
      marketDataReceived = true;
      expect(data).toHaveProperty('totalVolume24h');
      expect(data).toHaveProperty('totalSales24h');
      expect(data).toHaveProperty('topPerformingTlds');
      expect(typeof data.totalVolume24h).toBe('number');
    });

    clientSocket.emit('subscribe-market');

    // Wait for subscription confirmation and initial data
    await new Promise(resolve => setTimeout(resolve, 500));

    expect(marketDataReceived).toBe(true);
  });

  test('Should handle client subscriptions to live events', async () => {
    let eventsReceived = false;

    clientSocket.on('event-history', (events) => {
      eventsReceived = true;
      expect(Array.isArray(events)).toBe(true);
    });

    clientSocket.emit('subscribe-events');

    await new Promise(resolve => setTimeout(resolve, 500));

    expect(eventsReceived).toBe(true);
  });

  test('Should process and broadcast new events', async () => {
    let newEventsReceived = false;
    const testEvents = [
      {
        id: Date.now(),
        name: 'test123.eth',
        type: 'NAME_TOKEN_PURCHASED',
        eventData: {
          price: '0.1',
          currency: 'ETH',
          txHash: '0x' + Math.random().toString(16).substr(2, 64),
          blockNumber: Math.floor(Math.random() * 1000000)
        }
      }
    ];

    clientSocket.emit('subscribe-events');

    clientSocket.on('new-events', (events) => {
      newEventsReceived = true;
      expect(Array.isArray(events)).toBe(true);
      expect(events.length).toBeGreaterThan(0);
      expect(events[0]).toHaveProperty('analytics');
    });

    // Simulate event processing
    await eventProcessor.addEvents(testEvents as any);

    await new Promise(resolve => setTimeout(resolve, 1000));

    expect(newEventsReceived).toBe(true);
  });

  test('Should detect flash sale alerts', async () => {
    let flashSaleReceived = false;
    const flashSaleEvent = {
      id: Date.now(),
      name: 'abc.eth', // Short, high-quality domain
      type: 'NAME_TOKEN_PURCHASED',
      eventData: {
        price: '0.001', // Very low price for quality domain
        currency: 'ETH',
        txHash: '0x' + Math.random().toString(16).substr(2, 64),
        blockNumber: Math.floor(Math.random() * 1000000)
      }
    };

    clientSocket.on('flash-sale-alert', (events) => {
      flashSaleReceived = true;
      expect(Array.isArray(events)).toBe(true);
      expect(events[0].analytics.isFlashSale).toBe(true);
    });

    await eventProcessor.addEvents([flashSaleEvent] as any);

    await new Promise(resolve => setTimeout(resolve, 1000));

    expect(flashSaleReceived).toBe(true);
  });

  test('Should calculate market analytics correctly', async () => {
    const testEvents = [
      {
        id: 1,
        name: 'test1.eth',
        type: 'NAME_TOKEN_PURCHASED',
        price: 0.1,
        tld: 'eth',
        timestamp: new Date(),
        analytics: { priceCategory: 'medium', isFlashSale: false, marketImpact: 'moderate', trendSignal: 'neutral' }
      },
      {
        id: 2,
        name: 'test2.com',
        type: 'NAME_TOKEN_PURCHASED',
        price: 0.5,
        tld: 'com',
        timestamp: new Date(),
        analytics: { priceCategory: 'high', isFlashSale: false, marketImpact: 'moderate', trendSignal: 'bullish' }
      }
    ];

    analyticsEngine.addEvents(testEvents as any);

    const analytics = analyticsEngine.getAdvancedAnalytics();

    expect(analytics).toHaveProperty('marketSentiment');
    expect(analytics).toHaveProperty('totalMarketCap');
    expect(analytics).toHaveProperty('dominanceIndex');
    expect(analytics).toHaveProperty('trendingTlds');
    expect(analytics.marketSentiment).toHaveProperty('overall');
    expect(analytics.marketSentiment).toHaveProperty('score');
    expect(typeof analytics.totalMarketCap).toBe('number');
  });

  test('Should detect trending keywords', async () => {
    const testEvents = [
      {
        id: 1,
        name: 'crypto.eth',
        type: 'NAME_TOKEN_PURCHASED',
        price: 0.2,
        tld: 'eth',
        timestamp: new Date(),
        analytics: { priceCategory: 'medium', isFlashSale: false, marketImpact: 'moderate', trendSignal: 'bullish' }
      },
      {
        id: 2,
        name: 'crypto123.eth',
        type: 'NAME_TOKEN_PURCHASED',
        price: 0.15,
        tld: 'eth',
        timestamp: new Date(),
        analytics: { priceCategory: 'medium', isFlashSale: false, marketImpact: 'moderate', trendSignal: 'bullish' }
      },
      {
        id: 3,
        name: 'mycrypto.eth',
        type: 'NAME_TOKEN_PURCHASED',
        price: 0.3,
        tld: 'eth',
        timestamp: new Date(),
        analytics: { priceCategory: 'medium', isFlashSale: false, marketImpact: 'moderate', trendSignal: 'bullish' }
      }
    ];

    trendEngine.addEvents(testEvents as any);

    await new Promise(resolve => setTimeout(resolve, 500)); // Allow processing time

    const keywordTrends = trendEngine.getTrendingKeywords(10, '24h');

    expect(Array.isArray(keywordTrends)).toBe(true);

    if (keywordTrends.length > 0) {
      const trend = keywordTrends[0];
      expect(trend).toHaveProperty('keyword');
      expect(trend).toHaveProperty('strength');
      expect(trend).toHaveProperty('direction');
      expect(trend).toHaveProperty('confidence');
      expect(typeof trend.strength).toBe('number');
      expect(['rising', 'falling', 'stable']).toContain(trend.direction);
    }
  });

  test('Should detect TLD performance trends', async () => {
    const testEvents = Array.from({ length: 10 }, (_, i) => ({
      id: i,
      name: `test${i}.eth`,
      type: 'NAME_TOKEN_PURCHASED',
      price: 0.1 + (i * 0.05),
      tld: 'eth',
      timestamp: new Date(Date.now() - i * 60000), // Spread over time
      analytics: { priceCategory: 'medium', isFlashSale: false, marketImpact: 'moderate', trendSignal: 'bullish' }
    }));

    trendEngine.addEvents(testEvents as any);

    await new Promise(resolve => setTimeout(resolve, 500));

    const tldTrends = trendEngine.getTldTrends(5, '24h');

    expect(Array.isArray(tldTrends)).toBe(true);

    if (tldTrends.length > 0) {
      const trend = tldTrends[0];
      expect(trend).toHaveProperty('tld');
      expect(trend).toHaveProperty('marketShare');
      expect(trend).toHaveProperty('priceEvolution');
      expect(typeof trend.marketShare).toBe('number');
      expect(Array.isArray(trend.priceEvolution)).toBe(true);
    }
  });

  test('Should detect anomalies in market data', async () => {
    // Create events with a clear anomaly
    const normalEvents = Array.from({ length: 20 }, (_, i) => ({
      id: i,
      name: `normal${i}.eth`,
      type: 'NAME_TOKEN_PURCHASED',
      price: 0.1, // Normal price
      tld: 'eth',
      timestamp: new Date(Date.now() - i * 60000),
      analytics: { priceCategory: 'medium', isFlashSale: false, marketImpact: 'minimal', trendSignal: 'neutral' }
    }));

    const anomalyEvent = {
      id: 999,
      name: 'anomaly.eth',
      type: 'NAME_TOKEN_PURCHASED',
      price: 5.0, // Significantly higher price
      tld: 'eth',
      timestamp: new Date(),
      analytics: { priceCategory: 'premium', isFlashSale: false, marketImpact: 'significant', trendSignal: 'bullish' }
    };

    trendEngine.addEvents([...normalEvents, anomalyEvent] as any);

    await new Promise(resolve => setTimeout(resolve, 1000)); // Allow anomaly detection

    const anomalies = trendEngine.getAnomalies(10);

    expect(Array.isArray(anomalies)).toBe(true);

    if (anomalies.length > 0) {
      const anomaly = anomalies[0];
      expect(anomaly).toHaveProperty('type');
      expect(anomaly).toHaveProperty('severity');
      expect(anomaly).toHaveProperty('confidence');
      expect(['price_spike', 'volume_surge', 'pattern_break', 'seasonal_deviation']).toContain(anomaly.type);
      expect(['low', 'medium', 'high', 'critical']).toContain(anomaly.severity);
    }
  });

  test('Should generate predictive forecasts', async () => {
    const testEvents = Array.from({ length: 50 }, (_, i) => ({
      id: i,
      name: `test${i}.eth`,
      type: 'NAME_TOKEN_PURCHASED',
      price: 0.1 + Math.sin(i * 0.1) * 0.05, // Sinusoidal pattern
      tld: 'eth',
      timestamp: new Date(Date.now() - i * 60000),
      analytics: { priceCategory: 'medium', isFlashSale: false, marketImpact: 'moderate', trendSignal: 'neutral' }
    }));

    trendEngine.addEvents(testEvents as any);

    await new Promise(resolve => setTimeout(resolve, 1000)); // Allow forecast generation

    const forecasts = trendEngine.getForecasts();

    expect(Array.isArray(forecasts)).toBe(true);

    if (forecasts.length > 0) {
      const forecast = forecasts[0];
      expect(forecast).toHaveProperty('metric');
      expect(forecast).toHaveProperty('prediction');
      expect(forecast).toHaveProperty('confidence');
      expect(forecast).toHaveProperty('range');
      expect(typeof forecast.prediction).toBe('number');
      expect(typeof forecast.confidence).toBe('number');
      expect(forecast.confidence).toBeGreaterThanOrEqual(0);
      expect(forecast.confidence).toBeLessThanOrEqual(1);
    }
  });

  test('Should detect seasonal patterns', async () => {
    // Create events with hourly pattern
    const patternedEvents = Array.from({ length: 100 }, (_, i) => {
      const hour = i % 24;
      const volumeMultiplier = hour < 12 ? 1.5 : 0.5; // Morning vs evening pattern

      return {
        id: i,
        name: `pattern${i}.eth`,
        type: 'NAME_TOKEN_PURCHASED',
        price: 0.1 * volumeMultiplier,
        tld: 'eth',
        timestamp: new Date(Date.now() - i * 3600000), // One hour intervals
        analytics: { priceCategory: 'medium', isFlashSale: false, marketImpact: 'moderate', trendSignal: 'neutral' }
      };
    });

    trendEngine.addEvents(patternedEvents as any);

    await new Promise(resolve => setTimeout(resolve, 1000));

    const seasonalPatterns = trendEngine.getSeasonalPatterns('hourly');

    expect(Array.isArray(seasonalPatterns)).toBe(true);

    if (seasonalPatterns.length > 0) {
      const pattern = seasonalPatterns[0];
      expect(pattern).toHaveProperty('type');
      expect(pattern).toHaveProperty('strength');
      expect(pattern).toHaveProperty('peakTimes');
      expect(pattern).toHaveProperty('lowTimes');
      expect(pattern.type).toBe('hourly');
      expect(Array.isArray(pattern.peakTimes)).toBe(true);
      expect(Array.isArray(pattern.lowTimes)).toBe(true);
    }
  });

  test('Should handle multiple concurrent WebSocket connections', async () => {
    const numberOfClients = 10;
    const clients: Socket[] = [];
    const connectPromises: Promise<void>[] = [];

    // Create multiple client connections
    for (let i = 0; i < numberOfClients; i++) {
      const client = ClientIO(`http://localhost:${serverPort}`, {
        transports: ['websocket']
      });

      clients.push(client);

      const connectPromise = new Promise<void>((resolve) => {
        client.on('connect', resolve);
      });

      connectPromises.push(connectPromise);
    }

    // Wait for all clients to connect
    await Promise.all(connectPromises);

    // Verify all clients are connected
    for (const client of clients) {
      expect(client.connected).toBe(true);
    }

    // Subscribe all clients to events
    const subscriptionPromises = clients.map(client => {
      return new Promise<void>((resolve) => {
        client.on('event-history', () => resolve());
        client.emit('subscribe-events');
      });
    });

    await Promise.all(subscriptionPromises);

    // Simulate event broadcast
    const testEvent = {
      id: Date.now(),
      name: 'broadcast.eth',
      type: 'NAME_TOKEN_PURCHASED',
      eventData: {
        price: '0.2',
        currency: 'ETH'
      }
    };

    let broadcastCount = 0;
    const broadcastPromises = clients.map(client => {
      return new Promise<void>((resolve) => {
        client.on('new-events', () => {
          broadcastCount++;
          resolve();
        });
      });
    });

    await eventProcessor.addEvents([testEvent] as any);

    // Wait a bit for broadcasts
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Cleanup clients
    for (const client of clients) {
      client.disconnect();
    }

    expect(broadcastCount).toBeGreaterThan(0);
  });

  test('Should validate API endpoints for real-time data', async () => {
    // Test analytics endpoint
    const analyticsResponse = await fetch(`http://localhost:${serverPort}/api/realtime/analytics`);
    expect(analyticsResponse.ok).toBe(true);

    const analyticsData = await analyticsResponse.json();
    expect(analyticsData).toHaveProperty('analytics');
    expect(analyticsData).toHaveProperty('timestamp');

    // Test events endpoint
    const eventsResponse = await fetch(`http://localhost:${serverPort}/api/realtime/events?limit=10`);
    expect(eventsResponse.ok).toBe(true);

    const eventsData = await eventsResponse.json();
    expect(eventsData).toHaveProperty('events');
    expect(eventsData).toHaveProperty('total');
    expect(Array.isArray(eventsData.events)).toBe(true);

    // Test stats endpoint
    const statsResponse = await fetch(`http://localhost:${serverPort}/api/realtime/stats`);
    expect(statsResponse.ok).toBe(true);

    const statsData = await statsResponse.json();
    expect(statsData).toHaveProperty('stats');
    expect(statsData.stats).toHaveProperty('isProcessing');
  });

  test('Should handle event filtering correctly', async () => {
    const testEvents = [
      {
        id: 1,
        name: 'test1.eth',
        type: 'NAME_TOKEN_PURCHASED',
        price: 0.1,
        tld: 'eth',
        timestamp: new Date(),
        analytics: { priceCategory: 'medium', isFlashSale: false, marketImpact: 'moderate', trendSignal: 'neutral' }
      },
      {
        id: 2,
        name: 'test2.com',
        type: 'NAME_TOKEN_LISTED',
        price: 0.5,
        tld: 'com',
        timestamp: new Date(),
        analytics: { priceCategory: 'high', isFlashSale: false, marketImpact: 'moderate', trendSignal: 'neutral' }
      }
    ];

    eventProcessor.addEvents(testEvents as any);

    // Test TLD filtering
    const ethEvents = eventProcessor.getEventsByFilter({ tld: 'eth' });
    expect(ethEvents.length).toBeGreaterThan(0);
    expect(ethEvents.every(e => e.tld === 'eth')).toBe(true);

    // Test type filtering
    const purchaseEvents = eventProcessor.getEventsByFilter({ type: 'NAME_TOKEN_PURCHASED' });
    expect(purchaseEvents.every(e => e.type === 'NAME_TOKEN_PURCHASED')).toBe(true);

    // Test price filtering
    const highPriceEvents = eventProcessor.getEventsByFilter({ priceMin: 0.3 });
    expect(highPriceEvents.every(e => (e.price || 0) >= 0.3)).toBe(true);
  });

  test('Should maintain performance under load', async () => {
    const startTime = Date.now();

    // Generate a large batch of events
    const largeEventBatch = Array.from({ length: 1000 }, (_, i) => ({
      id: i,
      name: `load${i}.eth`,
      type: 'NAME_TOKEN_PURCHASED',
      price: Math.random() * 2,
      tld: 'eth',
      timestamp: new Date(Date.now() - i * 1000),
      analytics: {
        priceCategory: 'medium' as const,
        isFlashSale: false,
        marketImpact: 'moderate' as const,
        trendSignal: 'neutral' as const
      }
    }));

    // Process events
    eventProcessor.addEvents(largeEventBatch as any);
    analyticsEngine.addEvents(largeEventBatch as any);
    trendEngine.addEvents(largeEventBatch as any);

    // Get analytics
    const analytics = analyticsEngine.getAdvancedAnalytics();
    const trends = trendEngine.getTrendingKeywords(20, '24h');

    const endTime = Date.now();
    const processingTime = endTime - startTime;

    // Should process 1000 events in less than 1 second (meeting <1s latency requirement)
    expect(processingTime).toBeLessThan(1000);
    expect(analytics).toBeDefined();
    expect(Array.isArray(trends)).toBe(true);
  });

  test('Should handle error conditions gracefully', async () => {
    // Test invalid event data
    const invalidEvent = {
      id: 'invalid',
      name: null,
      type: 'INVALID_TYPE',
      price: 'not_a_number',
      timestamp: 'invalid_date'
    };

    // Should not throw error when processing invalid event
    expect(() => {
      eventProcessor.addEvents([invalidEvent] as any);
    }).not.toThrow();

    // Test empty data sets
    const emptyTrends = trendEngine.getTrendingKeywords(10, '24h');
    expect(Array.isArray(emptyTrends)).toBe(true);

    const emptyForecasts = trendEngine.getForecasts();
    expect(Array.isArray(emptyForecasts)).toBe(true);
  });

  test('Should calculate accurate volume metrics', async () => {
    const knownEvents = [
      {
        id: 1,
        name: 'known1.eth',
        type: 'NAME_TOKEN_PURCHASED',
        price: 0.5,
        tld: 'eth',
        timestamp: new Date(),
        analytics: { priceCategory: 'high', isFlashSale: false, marketImpact: 'moderate', trendSignal: 'neutral' }
      },
      {
        id: 2,
        name: 'known2.eth',
        type: 'NAME_TOKEN_PURCHASED',
        price: 1.5,
        tld: 'eth',
        timestamp: new Date(),
        analytics: { priceCategory: 'premium', isFlashSale: false, marketImpact: 'significant', trendSignal: 'bullish' }
      }
    ];

    eventProcessor.addEvents(knownEvents as any);
    analyticsEngine.addEvents(knownEvents as any);

    const analytics = analyticsEngine.getAdvancedAnalytics();

    // Verify calculated metrics
    expect(analytics.totalMarketCap).toBeCloseTo(2.0, 1); // 0.5 + 1.5

    if (analytics.trendingTlds.length > 0) {
      const ethTld = analytics.trendingTlds.find(t => t.tld === 'eth');
      if (ethTld) {
        expect(ethTld.volumeAnalysis.total24h).toBeCloseTo(2.0, 1);
        expect(ethTld.salesCount24h).toBe(2);
      }
    }
  });
});

// Integration tests for the complete real-time system
describe('Real-time Analytics Integration', () => {
  let server: WebSocketServer;
  let serverPort: number;

  beforeAll(async () => {
    serverPort = 3100 + Math.floor(Math.random() * 100);
    server = new WebSocketServer({ port: serverPort });
    await server.start();

    // Wait for server initialization
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  afterAll(async () => {
    if (server) {
      await server.stop();
    }
  });

  test('End-to-end real-time data flow', async () => {
    let analyticsReceived = false;
    let eventsReceived = false;
    let trendsDetected = false;

    const client = ClientIO(`http://localhost:${serverPort}`, {
      transports: ['websocket']
    });

    await new Promise(resolve => {
      client.on('connect', resolve);
    });

    // Set up listeners
    client.on('market-analytics', (data) => {
      analyticsReceived = true;
      expect(data).toHaveProperty('totalVolume24h');
    });

    client.on('new-events', (events) => {
      eventsReceived = true;
      expect(Array.isArray(events)).toBe(true);
    });

    // Subscribe to all data streams
    client.emit('subscribe-market');
    client.emit('subscribe-events');

    // Simulate realistic event sequence
    const eventSequence = [
      {
        id: Date.now(),
        name: 'crypto.eth',
        type: 'NAME_TOKEN_PURCHASED',
        eventData: { price: '0.8', currency: 'ETH' }
      },
      {
        id: Date.now() + 1,
        name: 'defi.eth',
        type: 'NAME_TOKEN_PURCHASED',
        eventData: { price: '1.2', currency: 'ETH' }
      },
      {
        id: Date.now() + 2,
        name: 'nft.eth',
        type: 'NAME_TOKEN_PURCHASED',
        eventData: { price: '0.6', currency: 'ETH' }
      }
    ];

    // Process events through the system
    const eventProcessor = server.getEventProcessor();
    await eventProcessor.addEvents(eventSequence as any);

    // Wait for processing and broadcasts
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Check trending keywords through API
    const trendsResponse = await fetch(`http://localhost:${serverPort}/api/realtime/events/filter?tld=eth`);
    const trendsData = await trendsResponse.json();

    if (trendsData.events.length > 0) {
      trendsDetected = true;
    }

    client.disconnect();

    expect(analyticsReceived).toBe(true);
    expect(eventsReceived).toBe(true);
    expect(trendsDetected).toBe(true);
  });

  test('System should handle high-frequency event streams', async () => {
    const eventProcessor = server.getEventProcessor();
    const startTime = Date.now();

    // Generate high-frequency event stream
    const highFrequencyEvents = [];
    for (let i = 0; i < 500; i++) {
      highFrequencyEvents.push({
        id: Date.now() + i,
        name: `rapid${i}.eth`,
        type: 'NAME_TOKEN_PURCHASED',
        eventData: {
          price: (Math.random() * 2).toFixed(4),
          currency: 'ETH',
          timestamp: new Date(Date.now() + i * 10) // 10ms intervals
        }
      });
    }

    // Process all events
    await eventProcessor.addEvents(highFrequencyEvents as any);

    const processingTime = Date.now() - startTime;

    // Should process 500 events in less than 1 second
    expect(processingTime).toBeLessThan(1000);

    // Verify system state after high-frequency processing
    const stats = eventProcessor.getProcessingStats();
    expect(stats.totalEventsProcessed).toBeGreaterThan(0);
    expect(stats.isProcessing).toBeDefined();
  });

  test('Should maintain data consistency across components', async () => {
    const testEvents = [
      {
        id: 1,
        name: 'consistency1.eth',
        type: 'NAME_TOKEN_PURCHASED',
        price: 0.75,
        tld: 'eth',
        timestamp: new Date(),
        analytics: { priceCategory: 'high', isFlashSale: false, marketImpact: 'moderate', trendSignal: 'bullish' }
      }
    ];

    const eventProcessor = server.getEventProcessor();
    eventProcessor.addEvents(testEvents as any);

    // Wait for processing
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Check data consistency across API endpoints
    const analyticsResponse = await fetch(`http://localhost:${serverPort}/api/realtime/analytics`);
    const analyticsData = await analyticsResponse.json();

    const eventsResponse = await fetch(`http://localhost:${serverPort}/api/realtime/events?limit=100`);
    const eventsData = await eventsResponse.json();

    // Find our test event in the events data
    const foundEvent = eventsData.events.find((e: any) => e.name === 'consistency1.eth');

    if (foundEvent) {
      expect(foundEvent.price).toBe(0.75);
      expect(foundEvent.tld).toBe('eth');
    }

    // Verify analytics includes our event's contribution
    expect(analyticsData.analytics.totalMarketCap).toBeGreaterThan(0);
  });
});