import { WebSocketServer } from './websocket-server';
import { RealtimeEventProcessor } from './realtime-event-processor';
import { MarketAnalyticsEngine } from './market-analytics-engine';
import { TrendDetectionEngine } from './trend-detection-engine';
import { DataCollector } from './data-collector';
import { EventEmitter } from 'events';

export interface RealtimeAnalyticsConfig {
  websocketPort?: number;
  pollIntervalMs?: number;
  corsOrigins?: string[];
  maxConnections?: number;
  enablePolling?: boolean;
  enableTrendDetection?: boolean;
  enableMarketAnalytics?: boolean;
}

export interface SystemStats {
  websocketServer: any;
  eventProcessor: any;
  marketAnalytics: any;
  trendDetection: any;
  dataCollector: any;
  uptime: number;
  memoryUsage: NodeJS.MemoryUsage;
  timestamp: Date;
}

/**
 * Unified Real-time Analytics Service
 * Integrates all Track 4 components into a single cohesive system
 */
export class RealtimeAnalyticsService extends EventEmitter {
  private config: Required<RealtimeAnalyticsConfig>;
  private websocketServer: WebSocketServer | undefined;
  private eventProcessor: RealtimeEventProcessor | undefined;
  private marketAnalytics: MarketAnalyticsEngine | undefined;
  private trendDetection: TrendDetectionEngine | undefined;
  private dataCollector: DataCollector | undefined;
  private startTime: Date;
  private isRunning: boolean = false;

  constructor(config: RealtimeAnalyticsConfig = {}) {
    super();

    this.config = {
      websocketPort: config.websocketPort || 3002,
      pollIntervalMs: config.pollIntervalMs || 3000,
      corsOrigins: config.corsOrigins || ['*'],
      maxConnections: config.maxConnections || 1000,
      enablePolling: config.enablePolling !== false,
      enableTrendDetection: config.enableTrendDetection !== false,
      enableMarketAnalytics: config.enableMarketAnalytics !== false
    };

    this.startTime = new Date();
    this.initializeComponents();
    this.setupEventHandlers();

    console.log('🚀 Real-time Analytics Service initialized');
  }

  /**
   * Initialize all service components
   */
  private initializeComponents(): void {
    // Initialize WebSocket server
    this.websocketServer = new WebSocketServer({
      port: this.config.websocketPort,
      corsOrigins: this.config.corsOrigins,
      maxConnections: this.config.maxConnections
    });

    // Get event processor from WebSocket server
    this.eventProcessor = this.websocketServer.getEventProcessor();

    // Initialize analytics engines if enabled
    if (this.config.enableMarketAnalytics) {
      this.marketAnalytics = new MarketAnalyticsEngine();
    }

    if (this.config.enableTrendDetection) {
      this.trendDetection = new TrendDetectionEngine();
    }

    // Initialize data collector for integration with Track 1
    this.dataCollector = new DataCollector();
  }

  /**
   * Set up event handlers between components
   */
  private setupEventHandlers(): void {
    // Event processor events
    this.eventProcessor.on('events-processed', (events) => {
      // Forward events to analytics engines
      if (this.marketAnalytics) {
        this.marketAnalytics.addEvents(events);
      }

      if (this.trendDetection) {
        this.trendDetection.addEvents(events);
      }

      this.emit('events-processed', events);
    });

    // Market analytics events
    if (this.marketAnalytics) {
      this.marketAnalytics.on('insight', (insight) => {
        console.log('💡 Market Insight:', insight.title);
        this.emit('market-insight', insight);
      });
    }

    // Trend detection events
    if (this.trendDetection) {
      this.trendDetection.on('anomaly', (anomaly) => {
        console.log('⚠️ Anomaly Detected:', anomaly.description);
        this.emit('anomaly-detected', anomaly);
      });

      this.trendDetection.on('significant-trends', (trends) => {
        console.log('📈 Significant Trends Detected:', trends.length);
        this.emit('significant-trends', trends);
      });
    }

    // Error handling
    this.eventProcessor.on('error', (error) => {
      console.error('Event Processor Error:', error);
      this.emit('error', error);
    });

    if (this.marketAnalytics) {
      this.marketAnalytics.on('error', (error) => {
        console.error('Market Analytics Error:', error);
        this.emit('error', error);
      });
    }

    if (this.trendDetection) {
      this.trendDetection.on('error', (error) => {
        console.error('Trend Detection Error:', error);
        this.emit('error', error);
      });
    }
  }

  /**
   * Start the complete real-time analytics system
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.log('⚠️ Real-time Analytics Service already running');
      return;
    }

    try {
      console.log('🎯 Starting Real-time Analytics Service...');

      // Start WebSocket server
      await this.websocketServer.start();

      // Start event processing if polling is enabled
      if (this.config.enablePolling) {
        await this.eventProcessor.startProcessing(this.config.pollIntervalMs);
      }

      this.isRunning = true;

      console.log(`✅ Real-time Analytics Service started successfully`);
      console.log(`📊 WebSocket Server: http://localhost:${this.config.websocketPort}`);
      console.log(`🔔 Real-time Events: ws://localhost:${this.config.websocketPort}`);
      console.log(`📈 Market Analytics: http://localhost:${this.config.websocketPort}/api/realtime/analytics`);

      this.emit('started');

    } catch (error) {
      console.error('❌ Failed to start Real-time Analytics Service:', error);
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Stop the real-time analytics system
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      console.log('⚠️ Real-time Analytics Service not running');
      return;
    }

    try {
      console.log('🛑 Stopping Real-time Analytics Service...');

      // Stop event processing
      this.eventProcessor.stopProcessing();

      // Stop WebSocket server
      await this.websocketServer.stop();

      // Cleanup analytics engines
      if (this.marketAnalytics) {
        this.marketAnalytics.cleanup();
      }

      if (this.trendDetection) {
        this.trendDetection.cleanup();
      }

      this.isRunning = false;

      console.log('✅ Real-time Analytics Service stopped');
      this.emit('stopped');

    } catch (error) {
      console.error('❌ Error stopping Real-time Analytics Service:', error);
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Get comprehensive system statistics
   */
  getSystemStats(): SystemStats {
    const uptime = Date.now() - this.startTime.getTime();

    return {
      websocketServer: this.websocketServer.getStats(),
      eventProcessor: this.eventProcessor.getProcessingStats(),
      marketAnalytics: this.marketAnalytics ? {
        insights: this.marketAnalytics.getMarketInsights(5).length,
        analytics: !!this.marketAnalytics.getAdvancedAnalytics()
      } : null,
      trendDetection: this.trendDetection ? {
        trendingKeywords: this.trendDetection.getTrendingKeywords(5).length,
        anomalies: this.trendDetection.getAnomalies(5).length,
        forecasts: this.trendDetection.getForecasts().length
      } : null,
      dataCollector: {
        isConnected: true // Would check actual connection status
      },
      uptime,
      memoryUsage: process.memoryUsage(),
      timestamp: new Date()
    };
  }

  /**
   * Get current market analytics
   */
  getMarketAnalytics() {
    if (!this.marketAnalytics) {
      throw new Error('Market analytics not enabled');
    }
    return this.marketAnalytics.getAdvancedAnalytics();
  }

  /**
   * Get trending keywords
   */
  getTrendingKeywords(limit: number = 20, timeframe: any = '24h') {
    if (!this.trendDetection) {
      throw new Error('Trend detection not enabled');
    }
    return this.trendDetection.getTrendingKeywords(limit, timeframe);
  }

  /**
   * Get TLD trends
   */
  getTldTrends(limit: number = 10, timeframe: any = '24h') {
    if (!this.trendDetection) {
      throw new Error('Trend detection not enabled');
    }
    return this.trendDetection.getTldTrends(limit, timeframe);
  }

  /**
   * Get recent anomalies
   */
  getAnomalies(limit: number = 20) {
    if (!this.trendDetection) {
      throw new Error('Trend detection not enabled');
    }
    return this.trendDetection.getAnomalies(limit);
  }

  /**
   * Get predictive forecasts
   */
  getForecasts() {
    if (!this.trendDetection) {
      throw new Error('Trend detection not enabled');
    }
    return this.trendDetection.getForecasts();
  }

  /**
   * Get recent events with filtering
   */
  getRecentEvents(limit: number = 50, filter?: any) {
    if (!this.eventProcessor) {
      throw new Error('Event processor not initialized');
    }
    if (filter) {
      return this.eventProcessor.getEventsByFilter(filter);
    }
    return this.eventProcessor.getRecentEvents(limit);
  }

  /**
   * Manually add events for testing or integration
   */
  addEvents(events: any[]): void {
    if (!this.eventProcessor) {
      throw new Error('Event processor not initialized');
    }
    this.eventProcessor.addEvents(events);
  }

  /**
   * Test system connectivity and health
   */
  async healthCheck(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    components: { [key: string]: 'ok' | 'error' | 'disabled' };
    details: any;
  }> {
    const components: { [key: string]: 'ok' | 'error' | 'disabled' } = {};
    const details: any = {};

    try {
      // Test WebSocket server
      const wsStats = this.websocketServer.getStats();
      components.websocketServer = wsStats.httpServer.listening ? 'ok' : 'error';
      details.websocketServer = wsStats;

      // Test event processor
      const processorStats = this.eventProcessor.getProcessingStats();
      components.eventProcessor = 'ok';
      details.eventProcessor = processorStats;

      // Test market analytics
      if (this.marketAnalytics) {
        try {
          const analytics = this.marketAnalytics.getAdvancedAnalytics();
          components.marketAnalytics = 'ok';
          details.marketAnalytics = { enabled: true };
        } catch (error) {
          components.marketAnalytics = 'error';
          details.marketAnalytics = { error: error instanceof Error ? error.message : 'Unknown error' };
        }
      } else {
        components.marketAnalytics = 'disabled';
      }

      // Test trend detection
      if (this.trendDetection) {
        try {
          const trends = this.trendDetection.getTrendingKeywords(1);
          components.trendDetection = 'ok';
          details.trendDetection = { enabled: true, trendsCount: trends.length };
        } catch (error) {
          components.trendDetection = 'error';
          details.trendDetection = { error: error instanceof Error ? error.message : 'Unknown error' };
        }
      } else {
        components.trendDetection = 'disabled';
      }

      // Test data collector connectivity
      try {
        const connections = await this.dataCollector.testConnections();
        components.dataCollector = connections.poll && connections.subgraph ? 'ok' : 'error';
        details.dataCollector = connections;
      } catch (error) {
        components.dataCollector = 'error';
        details.dataCollector = { error: error instanceof Error ? error.message : 'Unknown error' };
      }

      // Determine overall status
      const errorCount = Object.values(components).filter(status => status === 'error').length;
      const status = errorCount === 0 ? 'healthy' : errorCount <= 2 ? 'degraded' : 'unhealthy';

      return {
        status,
        components,
        details
      };

    } catch (error) {
      return {
        status: 'unhealthy',
        components: { system: 'error' },
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      };
    }
  }

  /**
   * Get service configuration
   */
  getConfig(): Required<RealtimeAnalyticsConfig> {
    return { ...this.config };
  }

  /**
   * Check if service is running
   */
  isServiceRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Get uptime in milliseconds
   */
  getUptime(): number {
    return Date.now() - this.startTime.getTime();
  }
}

// CLI interface for standalone usage
if (require.main === module) {
  const service = new RealtimeAnalyticsService({
    websocketPort: parseInt(process.env.WEBSOCKET_PORT || '3002'),
    pollIntervalMs: parseInt(process.env.POLL_INTERVAL_MS || '3000'),
    corsOrigins: process.env.CORS_ORIGINS?.split(',') || ['*'],
    maxConnections: parseInt(process.env.MAX_CONNECTIONS || '1000'),
    enablePolling: process.env.ENABLE_POLLING !== 'false',
    enableTrendDetection: process.env.ENABLE_TREND_DETECTION !== 'false',
    enableMarketAnalytics: process.env.ENABLE_MARKET_ANALYTICS !== 'false'
  });

  // Event handlers
  service.on('started', () => {
    console.log('🎉 Real-time Analytics Service is now operational');
  });

  service.on('events-processed', (events) => {
    console.log(`📊 Processed ${events.length} new events`);
  });

  service.on('market-insight', (insight) => {
    console.log(`💡 Market Insight [${insight.severity}]: ${insight.title}`);
  });

  service.on('anomaly-detected', (anomaly) => {
    console.log(`⚠️ Anomaly [${anomaly.severity}]: ${anomaly.description}`);
  });

  service.on('significant-trends', (trends) => {
    console.log(`📈 ${trends.length} significant trends detected`);
  });

  service.on('error', (error) => {
    console.error('❌ Service error:', error);
  });

  // Graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\n📴 Received SIGINT, gracefully shutting down...');
    await service.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('\n📴 Received SIGTERM, gracefully shutting down...');
    await service.stop();
    process.exit(0);
  });

  // Start service
  service.start().catch((error) => {
    console.error('❌ Failed to start Real-time Analytics Service:', error);
    process.exit(1);
  });

  // Health check endpoint for monitoring
  setInterval(async () => {
    const health = await service.healthCheck();
    if (health.status !== 'healthy') {
      console.warn(`🔍 Health check: ${health.status}`, health.components);
    }
  }, 30000); // Every 30 seconds
}