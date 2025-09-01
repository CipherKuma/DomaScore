import { DomaPollClient } from './doma-poll-client';
import { Server as SocketIOServer } from 'socket.io';
import { Server as HTTPServer } from 'http';
import NodeCache from 'node-cache';
import { EventEmitter } from 'events';

export interface ProcessedEvent {
  id: string;
  name: string;
  type: string;
  price?: number;
  currency?: string;
  timestamp: Date;
  blockNumber?: number;
  txHash?: string;
  tld: string;
  analytics: {
    priceCategory: 'low' | 'medium' | 'high' | 'premium';
    isFlashSale: boolean;
    marketImpact: 'minimal' | 'moderate' | 'significant';
    trendSignal: 'neutral' | 'bullish' | 'bearish';
  };
}

export interface MarketAnalytics {
  totalVolume24h: number;
  totalSales24h: number;
  averagePrice24h: number;
  topPerformingTlds: Array<{
    tld: string;
    volume: number;
    avgPrice: number;
    salesCount: number;
  }>;
  priceDistribution: {
    low: number;    // 0-0.01 ETH
    medium: number; // 0.01-0.1 ETH
    high: number;   // 0.1-1 ETH
    premium: number; // >1 ETH
  };
  trending: {
    keywords: string[];
    tlds: string[];
    patterns: string[];
  };
}

export interface EventAcknowledgment {
  eventId: string;
  processed: boolean;
  timestamp: Date;
  error?: string;
}

export class RealtimeEventProcessor extends EventEmitter {
  private pollClient: DomaPollClient;
  private io: SocketIOServer;
  private cache: NodeCache;
  private isProcessing: boolean = false;
  private lastProcessedEventId: number = 0;
  private eventHistory: ProcessedEvent[] = [];
  private acknowledgments: Map<string, EventAcknowledgment> = new Map();
  private connectedClients: Set<string> = new Set();

  // Market analytics storage
  private currentAnalytics: MarketAnalytics = {
    totalVolume24h: 0,
    totalSales24h: 0,
    averagePrice24h: 0,
    topPerformingTlds: [],
    priceDistribution: { low: 0, medium: 0, high: 0, premium: 0 },
    trending: { keywords: [], tlds: [], patterns: [] }
  };

  constructor(httpServer: HTTPServer) {
    super();
    this.pollClient = new DomaPollClient();

    // Initialize Socket.IO server
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: "*", // Configure this properly for production
        methods: ["GET", "POST"]
      },
      transports: ['websocket', 'polling']
    });

    // Cache with 1-hour TTL for analytics
    this.cache = new NodeCache({ stdTTL: 3600 });

    this.setupSocketHandlers();
    console.log('🚀 Real-time Event Processor initialized');
  }

  /**
   * Set up Socket.IO event handlers
   */
  private setupSocketHandlers(): void {
    this.io.on('connection', (socket) => {
      console.log(`👤 Client connected: ${socket.id}`);
      this.connectedClients.add(socket.id);

      // Send current analytics to new client
      socket.emit('market-analytics', this.currentAnalytics);

      // Send recent events to new client
      const recentEvents = this.eventHistory.slice(-50); // Last 50 events
      socket.emit('event-history', recentEvents);

      // Handle client subscriptions
      socket.on('subscribe-market', () => {
        socket.join('market-analytics');
        console.log(`📊 Client ${socket.id} subscribed to market analytics`);
      });

      socket.on('subscribe-events', (filters) => {
        socket.join('live-events');
        if (filters?.tlds) {
          filters.tlds.forEach((tld: string) => {
            socket.join(`tld-${tld}`);
          });
        }
        console.log(`🔔 Client ${socket.id} subscribed to live events`);
      });

      // Handle disconnection
      socket.on('disconnect', () => {
        console.log(`👋 Client disconnected: ${socket.id}`);
        this.connectedClients.delete(socket.id);
      });

      // Handle acknowledgments from clients
      socket.on('acknowledge-event', (eventId: string) => {
        this.recordAcknowledgment(eventId, socket.id);
      });
    });
  }

  /**
   * Start real-time event processing
   */
  async startProcessing(intervalMs: number = 3000): Promise<void> {
    if (this.isProcessing) {
      console.log('⚠️ Event processing already running');
      return;
    }

    console.log(`🎯 Starting real-time event processing (${intervalMs}ms interval)`);
    this.isProcessing = true;

    // Get the latest processed event ID from cache
    const cachedLastId = this.cache.get<number>('lastProcessedEventId');
    if (cachedLastId) {
      this.lastProcessedEventId = cachedLastId;
    }

    // Start continuous polling
    this.pollClient.startPolling(
      async (events) => {
        await this.processEvents(events);
      },
      intervalMs,
      ['NAME_TOKEN_PURCHASED', 'NAME_TOKEN_LISTED', 'NAME_TOKEN_DELISTED', 'NAME_TOKEN_TRANSFERRED']
    );
  }

  /**
   * Stop event processing
   */
  stopProcessing(): void {
    this.isProcessing = false;
    console.log('🛑 Real-time event processing stopped');
  }

  /**
   * Process incoming events
   */
  private async processEvents(rawEvents: any[]): Promise<void> {
    const processedEvents: ProcessedEvent[] = [];

    for (const rawEvent of rawEvents) {
      try {
        // Skip if already processed
        if (rawEvent.id <= this.lastProcessedEventId) {
          continue;
        }

        const processedEvent = await this.transformEvent(rawEvent);
        if (processedEvent) {
          processedEvents.push(processedEvent);
          this.eventHistory.push(processedEvent);

          // Keep only last 1000 events in memory
          if (this.eventHistory.length > 1000) {
            this.eventHistory = this.eventHistory.slice(-1000);
          }
        }

        // Update last processed ID
        this.lastProcessedEventId = Math.max(this.lastProcessedEventId, rawEvent.id);

      } catch (error) {
        console.error(`❌ Error processing event ${rawEvent.id}:`, error);
        this.recordAcknowledgment(rawEvent.id.toString(), 'system', false, error instanceof Error ? error.message : 'Unknown error');
      }
    }

    if (processedEvents.length > 0) {
      // Update analytics
      await this.updateMarketAnalytics(processedEvents);

      // Broadcast to connected clients
      this.broadcastEvents(processedEvents);

      // Cache the last processed ID
      this.cache.set('lastProcessedEventId', this.lastProcessedEventId);

      console.log(`✅ Processed ${processedEvents.length} new events`);

      // Emit event for external listeners
      this.emit('events-processed', processedEvents);
    }
  }

  /**
   * Transform raw event to processed event with analytics
   */
  private async transformEvent(rawEvent: any): Promise<ProcessedEvent | null> {
    try {
      const eventData = rawEvent.eventData || {};
      const price = eventData.price ? parseFloat(eventData.price) : 0;
      const name = rawEvent.name || eventData.name || '';
      const tld = this.extractTLD(name);

      const processedEvent: ProcessedEvent = {
        id: rawEvent.id.toString(),
        name,
        type: rawEvent.type,
        price,
        currency: eventData.currency || 'ETH',
        timestamp: new Date(),
        blockNumber: eventData.blockNumber,
        txHash: eventData.txHash,
        tld,
        analytics: this.calculateEventAnalytics(name, price, rawEvent.type)
      };

      return processedEvent;
    } catch (error) {
      console.error('Error transforming event:', error);
      return null;
    }
  }

  /**
   * Calculate analytics for a single event
   */
  private calculateEventAnalytics(name: string, price: number, eventType: string): ProcessedEvent['analytics'] {
    const priceCategory = this.categorizePrice(price);
    const isFlashSale = this.detectFlashSale(name, price);
    const marketImpact = this.calculateMarketImpact(price, eventType);
    const trendSignal = this.analyzeTrendSignal(name, price, eventType);

    return {
      priceCategory,
      isFlashSale,
      marketImpact,
      trendSignal
    };
  }

  /**
   * Categorize price into ranges
   */
  private categorizePrice(price: number): 'low' | 'medium' | 'high' | 'premium' {
    if (price <= 0.01) return 'low';
    if (price <= 0.1) return 'medium';
    if (price <= 1) return 'high';
    return 'premium';
  }

  /**
   * Detect if this is a flash sale (unusually low price for quality domain)
   */
  private detectFlashSale(name: string, price: number): boolean {
    const qualityScore = this.calculateDomainQuality(name);
    const expectedMinPrice = qualityScore * 0.001; // Simple heuristic
    return price < expectedMinPrice && qualityScore > 70;
  }

  /**
   * Calculate market impact of an event
   */
  private calculateMarketImpact(price: number, eventType: string): 'minimal' | 'moderate' | 'significant' {
    if (eventType === 'NAME_TOKEN_PURCHASED') {
      if (price > 1) return 'significant';
      if (price > 0.1) return 'moderate';
    }
    return 'minimal';
  }

  /**
   * Analyze trend signal from event
   */
  private analyzeTrendSignal(name: string, price: number, eventType: string): 'neutral' | 'bullish' | 'bearish' {
    if (eventType === 'NAME_TOKEN_PURCHASED' && price > 0.1) return 'bullish';
    if (eventType === 'NAME_TOKEN_LISTED' && price < 0.01) return 'bearish';
    return 'neutral';
  }

  /**
   * Simple domain quality calculation
   */
  private calculateDomainQuality(name: string): number {
    let score = 50; // Base score

    // Length scoring
    if (name.length <= 3) score += 30;
    else if (name.length <= 5) score += 20;
    else if (name.length <= 8) score += 10;
    else score -= 10;

    // Pattern scoring
    if (/^[0-9]+$/.test(name)) score += 15; // Numbers
    if (/^[a-z]+$/.test(name)) score += 10; // Letters only
    if (name === name.split('').reverse().join('')) score += 20; // Palindrome

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Extract TLD from domain name
   */
  private extractTLD(name: string): string {
    const parts = name.split('.');
    return parts.length > 1 ? parts[parts.length - 1] : 'unknown';
  }

  /**
   * Update market analytics with new events
   */
  private async updateMarketAnalytics(events: ProcessedEvent[]): Promise<void> {
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Filter events from last 24h including new ones
    const recent24hEvents = [
      ...this.eventHistory.filter(e => e.timestamp >= oneDayAgo),
      ...events
    ];

    // Calculate 24h metrics
    const purchaseEvents = recent24hEvents.filter(e => e.type === 'NAME_TOKEN_PURCHASED');

    this.currentAnalytics.totalSales24h = purchaseEvents.length;
    this.currentAnalytics.totalVolume24h = purchaseEvents.reduce((sum, e) => sum + (e.price || 0), 0);
    this.currentAnalytics.averagePrice24h = this.currentAnalytics.totalSales24h > 0
      ? this.currentAnalytics.totalVolume24h / this.currentAnalytics.totalSales24h
      : 0;

    // Price distribution
    this.currentAnalytics.priceDistribution = {
      low: purchaseEvents.filter(e => e.analytics.priceCategory === 'low').length,
      medium: purchaseEvents.filter(e => e.analytics.priceCategory === 'medium').length,
      high: purchaseEvents.filter(e => e.analytics.priceCategory === 'high').length,
      premium: purchaseEvents.filter(e => e.analytics.priceCategory === 'premium').length,
    };

    // Top performing TLDs
    const tldStats = new Map<string, { volume: number; count: number; totalPrice: number }>();

    purchaseEvents.forEach(event => {
      const existing = tldStats.get(event.tld) || { volume: 0, count: 0, totalPrice: 0 };
      existing.volume += event.price || 0;
      existing.count += 1;
      existing.totalPrice += event.price || 0;
      tldStats.set(event.tld, existing);
    });

    this.currentAnalytics.topPerformingTlds = Array.from(tldStats.entries())
      .map(([tld, stats]) => ({
        tld,
        volume: stats.volume,
        avgPrice: stats.count > 0 ? stats.totalPrice / stats.count : 0,
        salesCount: stats.count
      }))
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 10);

    // Update trending analysis
    await this.updateTrendingAnalysis(recent24hEvents);

    // Cache analytics
    this.cache.set('currentAnalytics', this.currentAnalytics);
  }

  /**
   * Update trending analysis
   */
  private async updateTrendingAnalysis(events: ProcessedEvent[]): Promise<void> {
    // Trending TLDs (by volume growth)
    const tldVolumes = new Map<string, number>();
    events.forEach(event => {
      if (event.type === 'NAME_TOKEN_PURCHASED') {
        const current = tldVolumes.get(event.tld) || 0;
        tldVolumes.set(event.tld, current + (event.price || 0));
      }
    });

    this.currentAnalytics.trending.tlds = Array.from(tldVolumes.entries())
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([tld]) => tld);

    // Trending keywords (extract from domain names)
    const keywords = new Map<string, number>();
    events.forEach(event => {
      if (event.type === 'NAME_TOKEN_PURCHASED') {
        const domain = event.name.toLowerCase();
        // Extract potential keywords (simple approach)
        if (domain.length >= 3 && domain.length <= 10) {
          const count = keywords.get(domain) || 0;
          keywords.set(domain, count + 1);
        }
      }
    });

    this.currentAnalytics.trending.keywords = Array.from(keywords.entries())
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([keyword]) => keyword);

    // Trending patterns
    const patterns = new Map<string, number>();
    events.forEach(event => {
      if (event.type === 'NAME_TOKEN_PURCHASED') {
        const name = event.name.toLowerCase();
        if (/^[0-9]+$/.test(name)) {
          patterns.set('numeric', (patterns.get('numeric') || 0) + 1);
        }
        if (name.length <= 3) {
          patterns.set('short', (patterns.get('short') || 0) + 1);
        }
        if (name === name.split('').reverse().join('')) {
          patterns.set('palindrome', (patterns.get('palindrome') || 0) + 1);
        }
      }
    });

    this.currentAnalytics.trending.patterns = Array.from(patterns.entries())
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([pattern]) => pattern);
  }

  /**
   * Broadcast events to connected clients
   */
  private broadcastEvents(events: ProcessedEvent[]): void {
    // Broadcast to all clients subscribed to live events
    this.io.to('live-events').emit('new-events', events);

    // Broadcast individual events to TLD-specific rooms
    events.forEach(event => {
      this.io.to(`tld-${event.tld}`).emit('tld-event', event);
    });

    // Broadcast updated analytics to market subscribers
    this.io.to('market-analytics').emit('market-analytics', this.currentAnalytics);

    // Broadcast flash sale alerts
    const flashSales = events.filter(e => e.analytics.isFlashSale);
    if (flashSales.length > 0) {
      this.io.emit('flash-sale-alert', flashSales);
    }

    // Broadcast significant market impact events
    const significantEvents = events.filter(e => e.analytics.marketImpact === 'significant');
    if (significantEvents.length > 0) {
      this.io.emit('market-impact-alert', significantEvents);
    }
  }

  /**
   * Record event acknowledgment
   */
  private recordAcknowledgment(eventId: string, clientId: string, processed: boolean = true, error?: string): void {
    this.acknowledgments.set(eventId, {
      eventId,
      processed,
      timestamp: new Date(),
      error
    });

    // Clean up old acknowledgments (keep last 1000)
    if (this.acknowledgments.size > 1000) {
      const sortedKeys = Array.from(this.acknowledgments.keys()).sort();
      const toDelete = sortedKeys.slice(0, this.acknowledgments.size - 1000);
      toDelete.forEach(key => this.acknowledgments.delete(key));
    }
  }

  /**
   * Get current market analytics
   */
  getMarketAnalytics(): MarketAnalytics {
    return { ...this.currentAnalytics };
  }

  /**
   * Get recent events
   */
  getRecentEvents(limit: number = 50): ProcessedEvent[] {
    return this.eventHistory.slice(-limit);
  }

  /**
   * Add events manually (for testing or external integration)
   */
  async addEvents(events: any[]): Promise<void> {
    await this.processEvents(events);
  }

  /**
   * Get processing statistics
   */
  getProcessingStats() {
    return {
      isProcessing: this.isProcessing,
      lastProcessedEventId: this.lastProcessedEventId,
      totalEventsProcessed: this.eventHistory.length,
      connectedClients: this.connectedClients.size,
      acknowledgementsCount: this.acknowledgments.size,
      cacheStats: this.cache.getStats()
    };
  }

  /**
   * Get events by filter
   */
  getEventsByFilter(filter: {
    tld?: string;
    type?: string;
    priceMin?: number;
    priceMax?: number;
    timeframe?: number; // hours
  }): ProcessedEvent[] {
    let filtered = [...this.eventHistory];

    if (filter.tld) {
      filtered = filtered.filter(e => e.tld === filter.tld);
    }

    if (filter.type) {
      filtered = filtered.filter(e => e.type === filter.type);
    }

    if (filter.priceMin !== undefined) {
      filtered = filtered.filter(e => (e.price || 0) >= filter.priceMin!);
    }

    if (filter.priceMax !== undefined) {
      filtered = filtered.filter(e => (e.price || 0) <= filter.priceMax!);
    }

    if (filter.timeframe) {
      const cutoff = new Date(Date.now() - filter.timeframe * 60 * 60 * 1000);
      filtered = filtered.filter(e => e.timestamp >= cutoff);
    }

    return filtered;
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    this.stopProcessing();
    this.io.close();
    this.cache.close();
    this.removeAllListeners();
    console.log('🧹 Real-time Event Processor cleanup completed');
  }
}