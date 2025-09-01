import { Server as HTTPServer } from 'http';
import { RealtimeEventProcessor } from './realtime-event-processor';
import express from 'express';
import cors from 'cors';

export interface WebSocketServerConfig {
  port?: number;
  corsOrigins?: string[];
  rateLimitRpm?: number;
  maxConnections?: number;
}

export class WebSocketServer {
  private app: express.Application;
  private httpServer: HTTPServer;
  private eventProcessor: RealtimeEventProcessor;
  private config: Required<WebSocketServerConfig>;

  constructor(config: WebSocketServerConfig = {}) {
    this.config = {
      port: config.port || 3002,
      corsOrigins: config.corsOrigins || ['*'],
      rateLimitRpm: config.rateLimitRpm || 60,
      maxConnections: config.maxConnections || 1000
    };

    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();

    this.httpServer = new HTTPServer(this.app);
    this.eventProcessor = new RealtimeEventProcessor(this.httpServer);

    this.setupEventProcessorListeners();
  }

  /**
   * Setup Express middleware
   */
  private setupMiddleware(): void {
    this.app.use(cors({
      origin: this.config.corsOrigins,
      credentials: true
    }));

    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Basic security headers
    this.app.use((req, res, next) => {
      res.header('X-Content-Type-Options', 'nosniff');
      res.header('X-Frame-Options', 'DENY');
      res.header('X-XSS-Protection', '1; mode=block');
      next();
    });
  }

  /**
   * Setup REST API routes for WebSocket server
   */
  private setupRoutes(): void {
    // Health check
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        server: 'websocket-server',
        timestamp: new Date().toISOString(),
        stats: this.eventProcessor.getProcessingStats()
      });
    });

    // Real-time analytics endpoint
    this.app.get('/api/realtime/analytics', (req, res) => {
      try {
        const analytics = this.eventProcessor.getMarketAnalytics();
        res.json({
          analytics,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        res.status(500).json({
          error: 'Failed to get real-time analytics',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    // Recent events endpoint
    this.app.get('/api/realtime/events', (req, res) => {
      try {
        const limit = parseInt(req.query.limit as string) || 50;
        const events = this.eventProcessor.getRecentEvents(limit);

        res.json({
          events,
          total: events.length,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        res.status(500).json({
          error: 'Failed to get recent events',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    // Filtered events endpoint
    this.app.get('/api/realtime/events/filter', (req, res) => {
      try {
        const filter = {
          tld: req.query.tld as string,
          type: req.query.type as string,
          priceMin: req.query.priceMin ? parseFloat(req.query.priceMin as string) : undefined,
          priceMax: req.query.priceMax ? parseFloat(req.query.priceMax as string) : undefined,
          timeframe: req.query.timeframe ? parseInt(req.query.timeframe as string) : undefined
        };

        const events = this.eventProcessor.getEventsByFilter(filter);

        res.json({
          events,
          filter,
          total: events.length,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        res.status(500).json({
          error: 'Failed to filter events',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    // Processing stats endpoint
    this.app.get('/api/realtime/stats', (req, res) => {
      try {
        const stats = this.eventProcessor.getProcessingStats();
        res.json({
          stats,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        res.status(500).json({
          error: 'Failed to get processing stats',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    // Control endpoints
    this.app.post('/api/realtime/start', async (req, res) => {
      try {
        const intervalMs = parseInt(req.body.intervalMs) || 3000;
        await this.eventProcessor.startProcessing(intervalMs);

        res.json({
          message: 'Real-time processing started',
          intervalMs,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        res.status(500).json({
          error: 'Failed to start processing',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    this.app.post('/api/realtime/stop', (req, res) => {
      try {
        this.eventProcessor.stopProcessing();

        res.json({
          message: 'Real-time processing stopped',
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        res.status(500).json({
          error: 'Failed to stop processing',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    // Test endpoint to simulate events (for development)
    this.app.post('/api/realtime/test-event', (req, res) => {
      try {
        const testEvent = {
          id: Date.now(),
          name: req.body.name || 'test.eth',
          type: req.body.type || 'NAME_TOKEN_PURCHASED',
          eventData: {
            price: req.body.price || '0.1',
            currency: 'ETH',
            txHash: '0x' + Math.random().toString(16).substr(2, 64),
            blockNumber: Math.floor(Math.random() * 1000000),
            ...req.body.eventData
          }
        };

        // Emit test event (this would normally come from the poll client)
        this.eventProcessor.emit('test-event', testEvent);

        res.json({
          message: 'Test event emitted',
          event: testEvent,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        res.status(500).json({
          error: 'Failed to emit test event',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({
        error: 'Endpoint not found',
        path: req.path,
        method: req.method,
        timestamp: new Date().toISOString()
      });
    });

    // Error handler
    this.app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
      console.error('WebSocket server error:', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error.message,
        timestamp: new Date().toISOString()
      });
    });
  }

  /**
   * Setup event processor listeners
   */
  private setupEventProcessorListeners(): void {
    this.eventProcessor.on('events-processed', (events) => {
      console.log(`📊 WebSocket Server: ${events.length} events processed and broadcasted`);
    });

    this.eventProcessor.on('error', (error) => {
      console.error('❌ Event processor error:', error);
    });
  }

  /**
   * Start the WebSocket server
   */
  async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.httpServer.listen(this.config.port, () => {
          console.log(`🚀 WebSocket Server running on port ${this.config.port}`);
          console.log(`📊 Real-time analytics: http://localhost:${this.config.port}/api/realtime/analytics`);
          console.log(`🔔 Recent events: http://localhost:${this.config.port}/api/realtime/events`);
          console.log(`📈 Processing stats: http://localhost:${this.config.port}/api/realtime/stats`);
          console.log(`💡 Health check: http://localhost:${this.config.port}/health`);

          // Start event processing
          this.eventProcessor.startProcessing(3000)
            .then(() => {
              console.log('✅ Real-time event processing started');
              resolve();
            })
            .catch(reject);
        });

        this.httpServer.on('error', (error) => {
          console.error('HTTP server error:', error);
          reject(error);
        });

      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Stop the WebSocket server
   */
  async stop(): Promise<void> {
    return new Promise((resolve) => {
      console.log('🛑 Stopping WebSocket server...');

      this.eventProcessor.cleanup().then(() => {
        this.httpServer.close(() => {
          console.log('✅ WebSocket server stopped');
          resolve();
        });
      }).catch((error) => {
        console.error('Error during cleanup:', error);
        resolve(); // Resolve anyway to prevent hanging
      });
    });
  }

  /**
   * Get server stats
   */
  getStats() {
    return {
      config: this.config,
      eventProcessor: this.eventProcessor.getProcessingStats(),
      httpServer: {
        listening: this.httpServer.listening,
        connections: this.httpServer.listenerCount('connection')
      }
    };
  }

  /**
   * Get event processor instance
   */
  getEventProcessor(): RealtimeEventProcessor {
    return this.eventProcessor;
  }
}

// CLI interface for standalone usage
if (require.main === module) {
  const server = new WebSocketServer({
    port: parseInt(process.env.WEBSOCKET_PORT || '3002'),
    corsOrigins: process.env.CORS_ORIGINS?.split(',') || ['*'],
    maxConnections: parseInt(process.env.MAX_CONNECTIONS || '1000')
  });

  // Graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\n📴 Received SIGINT, gracefully shutting down...');
    await server.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('\n📴 Received SIGTERM, gracefully shutting down...');
    await server.stop();
    process.exit(0);
  });

  // Start server
  server.start().catch((error) => {
    console.error('❌ Failed to start WebSocket server:', error);
    process.exit(1);
  });
}