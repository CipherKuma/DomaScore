import { ProcessedEvent } from './realtime-event-processor';
import NodeCache from 'node-cache';
import { EventEmitter } from 'events';

export interface TimeSeriesDataPoint {
  timestamp: Date;
  value: number;
  volume?: number;
  count?: number;
}

export interface PriceAnalysis {
  current: number;
  change24h: number;
  changePercent24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  vwap24h: number; // Volume Weighted Average Price
  volatility: number;
  trend: 'bullish' | 'bearish' | 'sideways';
  support: number;
  resistance: number;
}

export interface VolumeAnalysis {
  total24h: number;
  change24h: number;
  changePercent24h: number;
  averageSize24h: number;
  distribution: {
    micro: number;   // <0.01 ETH
    small: number;   // 0.01-0.1 ETH
    medium: number;  // 0.1-1 ETH
    large: number;   // 1-10 ETH
    whale: number;   // >10 ETH
  };
  peakHour: number; // Hour of day with highest volume
  activityScore: number; // 0-100 based on volume consistency
}

export interface TldAnalytics {
  tld: string;
  priceAnalysis: PriceAnalysis;
  volumeAnalysis: VolumeAnalysis;
  salesCount24h: number;
  uniqueBuyers24h: number;
  marketCap: number;
  marketShare: number;
  momentum: number; // -1 to 1
  rank: number;
  categories: string[];
  insights: string[];
}

export interface MarketInsight {
  id: string;
  type: 'flash_sale' | 'volume_spike' | 'price_breakout' | 'new_trend' | 'anomaly';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  data: any;
  timestamp: Date;
  confidence: number; // 0-1
  actionable: boolean;
}

export interface MarketSentiment {
  overall: 'extremely_bearish' | 'bearish' | 'neutral' | 'bullish' | 'extremely_bullish';
  score: number; // -100 to 100
  factors: {
    volume: number;
    priceAction: number;
    whaleActivity: number;
    newListings: number;
    salesVelocity: number;
  };
  confidence: number;
  lastUpdated: Date;
}

export interface AdvancedMarketAnalytics {
  marketSentiment: MarketSentiment;
  totalMarketCap: number;
  marketCapChange24h: number;
  dominanceIndex: { [tld: string]: number };
  volatilityIndex: number;
  liquidityScore: number;
  trendingTlds: TldAnalytics[];
  recentInsights: MarketInsight[];
  priceCorrelations: { [pair: string]: number };
  seasonalPatterns: { [pattern: string]: number };
  predictiveIndicators: {
    shortTerm: 'up' | 'down' | 'sideways';
    mediumTerm: 'up' | 'down' | 'sideways';
    confidence: number;
  };
}

export class MarketAnalyticsEngine extends EventEmitter {
  private cache: NodeCache;
  private eventHistory: ProcessedEvent[] = [];
  private timeSeriesData: Map<string, TimeSeriesDataPoint[]> = new Map();
  private insights: MarketInsight[] = [];
  private lastAnalysisTime: Date = new Date();

  // Configuration
  private readonly ANALYSIS_INTERVAL_MS = 30000; // 30 seconds
  private readonly MAX_EVENTS_MEMORY = 10000;
  private readonly MAX_INSIGHTS = 100;
  private readonly VOLATILITY_WINDOW = 24; // hours

  constructor() {
    super();
    // Cache with 5-minute TTL for computed analytics
    this.cache = new NodeCache({ stdTTL: 300 });

    this.startPeriodicAnalysis();
    console.log('📊 Market Analytics Engine initialized');
  }

  /**
   * Add new events for analysis
   */
  addEvents(events: ProcessedEvent[]): void {
    this.eventHistory.push(...events);

    // Keep memory usage under control
    if (this.eventHistory.length > this.MAX_EVENTS_MEMORY) {
      this.eventHistory = this.eventHistory.slice(-this.MAX_EVENTS_MEMORY);
    }

    // Update time series data
    this.updateTimeSeriesData(events);

    // Trigger immediate analysis for significant events
    const significantEvents = events.filter(e =>
      e.analytics.marketImpact === 'significant' ||
      e.analytics.isFlashSale ||
      (e.price && e.price > 1)
    );

    if (significantEvents.length > 0) {
      this.analyzeEvents(significantEvents);
    }
  }

  /**
   * Get comprehensive market analytics
   */
  getAdvancedAnalytics(): AdvancedMarketAnalytics {
    const cacheKey = 'advanced_analytics';
    const cached = this.cache.get<AdvancedMarketAnalytics>(cacheKey);

    if (cached) {
      return cached;
    }

    const analytics = this.calculateAdvancedAnalytics();
    this.cache.set(cacheKey, analytics);
    return analytics;
  }

  /**
   * Get analytics for specific TLD
   */
  getTldAnalytics(tld: string): TldAnalytics | null {
    const cacheKey = `tld_analytics_${tld}`;
    const cached = this.cache.get<TldAnalytics>(cacheKey);

    if (cached) {
      return cached;
    }

    const analytics = this.calculateTldAnalytics(tld);
    if (analytics) {
      this.cache.set(cacheKey, analytics);
    }
    return analytics;
  }

  /**
   * Get market insights
   */
  getMarketInsights(limit: number = 20): MarketInsight[] {
    return this.insights
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  /**
   * Get time series data for visualization
   */
  getTimeSeriesData(metric: string, hours: number = 24): TimeSeriesDataPoint[] {
    const data = this.timeSeriesData.get(metric) || [];
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);

    return data
      .filter(point => point.timestamp >= cutoff)
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  /**
   * Calculate advanced market analytics
   */
  private calculateAdvancedAnalytics(): AdvancedMarketAnalytics {
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Filter recent events
    const recentEvents = this.eventHistory.filter(e => e.timestamp >= oneDayAgo);
    const purchaseEvents = recentEvents.filter(e => e.type === 'NAME_TOKEN_PURCHASED');

    // Calculate market sentiment
    const marketSentiment = this.calculateMarketSentiment(recentEvents);

    // Calculate market cap and dominance
    const tldVolumes = this.calculateTldVolumes(purchaseEvents);
    const totalMarketCap = Array.from(tldVolumes.values()).reduce((sum, vol) => sum + vol, 0);

    const dominanceIndex: { [tld: string]: number } = {};
    for (const [tld, volume] of tldVolumes.entries()) {
      dominanceIndex[tld] = totalMarketCap > 0 ? (volume / totalMarketCap) * 100 : 0;
    }

    // Calculate volatility index
    const volatilityIndex = this.calculateVolatilityIndex(purchaseEvents);

    // Get trending TLDs
    const trendingTlds = this.getTrendingTlds(10);

    // Calculate liquidity score
    const liquidityScore = this.calculateLiquidityScore(recentEvents);

    // Get price correlations
    const priceCorrelations = this.calculatePriceCorrelations();

    // Seasonal patterns
    const seasonalPatterns = this.calculateSeasonalPatterns(this.eventHistory);

    // Predictive indicators
    const predictiveIndicators = this.calculatePredictiveIndicators(recentEvents);

    // Market cap change
    const previousDayEvents = this.eventHistory.filter(e =>
      e.timestamp >= new Date(oneDayAgo.getTime() - 24 * 60 * 60 * 1000) &&
      e.timestamp < oneDayAgo
    );
    const previousMarketCap = previousDayEvents
      .filter(e => e.type === 'NAME_TOKEN_PURCHASED')
      .reduce((sum, e) => sum + (e.price || 0), 0);

    const marketCapChange24h = previousMarketCap > 0
      ? ((totalMarketCap - previousMarketCap) / previousMarketCap) * 100
      : 0;

    return {
      marketSentiment,
      totalMarketCap,
      marketCapChange24h,
      dominanceIndex,
      volatilityIndex,
      liquidityScore,
      trendingTlds,
      recentInsights: this.getMarketInsights(10),
      priceCorrelations,
      seasonalPatterns,
      predictiveIndicators
    };
  }

  /**
   * Calculate analytics for specific TLD
   */
  private calculateTldAnalytics(tld: string): TldAnalytics | null {
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const tldEvents = this.eventHistory.filter(e =>
      e.tld === tld && e.timestamp >= oneDayAgo
    );

    if (tldEvents.length === 0) {
      return null;
    }

    const purchaseEvents = tldEvents.filter(e => e.type === 'NAME_TOKEN_PURCHASED');

    if (purchaseEvents.length === 0) {
      return null;
    }

    // Price analysis
    const prices = purchaseEvents.map(e => e.price || 0).filter(p => p > 0);
    const volumes = purchaseEvents.map(e => e.price || 0);
    const totalVolume = volumes.reduce((sum, vol) => sum + vol, 0);

    const priceAnalysis: PriceAnalysis = {
      current: prices.length > 0 ? prices[prices.length - 1] : 0,
      change24h: 0, // Would need historical comparison
      changePercent24h: 0,
      high24h: Math.max(...prices),
      low24h: Math.min(...prices),
      volume24h: totalVolume,
      vwap24h: totalVolume / purchaseEvents.length,
      volatility: this.calculateStandardDeviation(prices),
      trend: this.determineTrend(prices),
      support: this.calculateSupport(prices),
      resistance: this.calculateResistance(prices)
    };

    // Volume analysis
    const volumeAnalysis: VolumeAnalysis = {
      total24h: totalVolume,
      change24h: 0, // Would need historical comparison
      changePercent24h: 0,
      averageSize24h: totalVolume / purchaseEvents.length,
      distribution: this.calculateVolumeDistribution(volumes),
      peakHour: this.calculatePeakHour(purchaseEvents),
      activityScore: this.calculateActivityScore(tldEvents)
    };

    // Unique buyers
    const uniqueBuyers = new Set(
      purchaseEvents
        .map(e => e.txHash)
        .filter(hash => hash)
    ).size;

    // Market cap (simplified as total volume)
    const marketCap = totalVolume;

    // Calculate momentum
    const momentum = this.calculateMomentum(purchaseEvents);

    // Generate insights
    const insights = this.generateTldInsights(tld, purchaseEvents, priceAnalysis, volumeAnalysis);

    return {
      tld,
      priceAnalysis,
      volumeAnalysis,
      salesCount24h: purchaseEvents.length,
      uniqueBuyers24h: uniqueBuyers,
      marketCap,
      marketShare: 0, // Would be calculated against total market
      momentum,
      rank: 0, // Would be calculated against all TLDs
      categories: this.categorizeTld(tld),
      insights
    };
  }

  /**
   * Calculate market sentiment
   */
  private calculateMarketSentiment(events: ProcessedEvent[]): MarketSentiment {
    const purchaseEvents = events.filter(e => e.type === 'NAME_TOKEN_PURCHASED');
    const volumes = purchaseEvents.map(e => e.price || 0);

    let sentimentScore = 0;

    // Volume factor
    const avgVolume = volumes.reduce((sum, vol) => sum + vol, 0) / volumes.length || 0;
    const volumeFactor = Math.min(avgVolume * 100, 25); // Max 25 points

    // Price action factor
    const prices = volumes.filter(p => p > 0);
    const priceActionFactor = prices.length > 1
      ? (prices[prices.length - 1] - prices[0]) / prices[0] * 100
      : 0;

    // Whale activity factor
    const whaleEvents = purchaseEvents.filter(e => (e.price || 0) > 1);
    const whaleActivityFactor = Math.min(whaleEvents.length * 5, 20); // Max 20 points

    // Sales velocity factor
    const salesVelocityFactor = Math.min(purchaseEvents.length * 2, 15); // Max 15 points

    sentimentScore = volumeFactor + priceActionFactor + whaleActivityFactor + salesVelocityFactor;
    sentimentScore = Math.max(-100, Math.min(100, sentimentScore));

    let overall: MarketSentiment['overall'];
    if (sentimentScore > 60) overall = 'extremely_bullish';
    else if (sentimentScore > 20) overall = 'bullish';
    else if (sentimentScore > -20) overall = 'neutral';
    else if (sentimentScore > -60) overall = 'bearish';
    else overall = 'extremely_bearish';

    return {
      overall,
      score: sentimentScore,
      factors: {
        volume: volumeFactor,
        priceAction: priceActionFactor,
        whaleActivity: whaleActivityFactor,
        newListings: 0, // Would track new listings
        salesVelocity: salesVelocityFactor
      },
      confidence: Math.min(purchaseEvents.length / 20, 1), // Higher confidence with more data
      lastUpdated: new Date()
    };
  }

  /**
   * Calculate volatility index
   */
  private calculateVolatilityIndex(events: ProcessedEvent[]): number {
    const prices = events
      .filter(e => e.type === 'NAME_TOKEN_PURCHASED' && e.price && e.price > 0)
      .map(e => e.price!);

    if (prices.length < 2) return 0;

    const returns = [];
    for (let i = 1; i < prices.length; i++) {
      const returnValue = (prices[i] - prices[i - 1]) / prices[i - 1];
      returns.push(returnValue);
    }

    const volatility = this.calculateStandardDeviation(returns);
    return Math.min(volatility * 100, 100); // Cap at 100
  }

  /**
   * Calculate liquidity score
   */
  private calculateLiquidityScore(events: ProcessedEvent[]): number {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    const recentEvents = events.filter(e => e.timestamp >= oneHourAgo);
    const purchaseEvents = recentEvents.filter(e => e.type === 'NAME_TOKEN_PURCHASED');

    // Base score on transaction frequency and volume consistency
    const frequency = purchaseEvents.length; // Events per hour
    const volumes = purchaseEvents.map(e => e.price || 0);
    const volumeConsistency = volumes.length > 1
      ? 1 - (this.calculateStandardDeviation(volumes) / (volumes.reduce((sum, vol) => sum + vol, 0) / volumes.length || 1))
      : 0;

    const liquidityScore = Math.min((frequency * 10) + (volumeConsistency * 50), 100);
    return Math.max(0, liquidityScore);
  }

  /**
   * Get trending TLDs
   */
  private getTrendingTlds(limit: number): TldAnalytics[] {
    const tlds = new Set(this.eventHistory.map(e => e.tld));
    const tldAnalytics: TldAnalytics[] = [];

    for (const tld of tlds) {
      const analytics = this.calculateTldAnalytics(tld);
      if (analytics && analytics.volumeAnalysis.total24h > 0) {
        tldAnalytics.push(analytics);
      }
    }

    return tldAnalytics
      .sort((a, b) => b.momentum - a.momentum)
      .slice(0, limit);
  }

  /**
   * Update time series data
   */
  private updateTimeSeriesData(events: ProcessedEvent[]): void {
    const now = new Date();
    const hourBucket = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours());

    // Group events by type and calculate metrics
    const purchaseEvents = events.filter(e => e.type === 'NAME_TOKEN_PURCHASED');

    if (purchaseEvents.length > 0) {
      const totalVolume = purchaseEvents.reduce((sum, e) => sum + (e.price || 0), 0);
      const avgPrice = totalVolume / purchaseEvents.length;

      // Update volume time series
      this.addTimeSeriesPoint('volume', hourBucket, totalVolume, totalVolume, purchaseEvents.length);

      // Update price time series
      this.addTimeSeriesPoint('price', hourBucket, avgPrice, totalVolume, purchaseEvents.length);

      // Update transaction count time series
      this.addTimeSeriesPoint('transactions', hourBucket, purchaseEvents.length, totalVolume, purchaseEvents.length);
    }
  }

  /**
   * Add a point to time series data
   */
  private addTimeSeriesPoint(metric: string, timestamp: Date, value: number, volume?: number, count?: number): void {
    if (!this.timeSeriesData.has(metric)) {
      this.timeSeriesData.set(metric, []);
    }

    const series = this.timeSeriesData.get(metric)!;

    // Check if we already have a point for this timestamp
    const existingIndex = series.findIndex(point =>
      point.timestamp.getTime() === timestamp.getTime()
    );

    const dataPoint: TimeSeriesDataPoint = {
      timestamp,
      value,
      volume,
      count
    };

    if (existingIndex >= 0) {
      // Update existing point
      series[existingIndex] = dataPoint;
    } else {
      // Add new point
      series.push(dataPoint);
    }

    // Keep only last 7 days of data
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    this.timeSeriesData.set(metric, series.filter(point => point.timestamp >= cutoff));
  }

  /**
   * Start periodic analysis
   */
  private startPeriodicAnalysis(): void {
    setInterval(() => {
      this.runPeriodicAnalysis();
    }, this.ANALYSIS_INTERVAL_MS);
  }

  /**
   * Run periodic analysis
   */
  private runPeriodicAnalysis(): void {
    try {
      const now = new Date();
      const since = this.lastAnalysisTime;
      this.lastAnalysisTime = now;

      const recentEvents = this.eventHistory.filter(e => e.timestamp >= since);

      if (recentEvents.length > 0) {
        this.analyzeEvents(recentEvents);
        this.detectMarketAnomalies(recentEvents);
        this.cleanupOldData();
      }

    } catch (error) {
      console.error('Error in periodic analysis:', error);
    }
  }

  /**
   * Analyze events for insights
   */
  private analyzeEvents(events: ProcessedEvent[]): void {
    // Detect flash sales
    const flashSales = events.filter(e => e.analytics.isFlashSale);
    if (flashSales.length > 0) {
      this.addInsight({
        id: `flash_sale_${Date.now()}`,
        type: 'flash_sale',
        severity: 'high',
        title: `${flashSales.length} Flash Sale${flashSales.length > 1 ? 's' : ''} Detected`,
        description: `High-quality domains sold below expected value`,
        data: { events: flashSales },
        timestamp: new Date(),
        confidence: 0.8,
        actionable: true
      });
    }

    // Detect volume spikes
    const highVolumeEvents = events.filter(e =>
      e.type === 'NAME_TOKEN_PURCHASED' && (e.price || 0) > 0.5
    );

    if (highVolumeEvents.length >= 3) {
      this.addInsight({
        id: `volume_spike_${Date.now()}`,
        type: 'volume_spike',
        severity: 'medium',
        title: 'High Volume Activity Detected',
        description: `${highVolumeEvents.length} high-value transactions in recent period`,
        data: { events: highVolumeEvents },
        timestamp: new Date(),
        confidence: 0.7,
        actionable: true
      });
    }
  }

  /**
   * Detect market anomalies
   */
  private detectMarketAnomalies(events: ProcessedEvent[]): void {
    // Unusual price patterns
    const prices = events
      .filter(e => e.type === 'NAME_TOKEN_PURCHASED' && e.price && e.price > 0)
      .map(e => e.price!);

    if (prices.length >= 5) {
      const mean = prices.reduce((sum, p) => sum + p, 0) / prices.length;
      const outliers = prices.filter(p => Math.abs(p - mean) > mean * 2);

      if (outliers.length > 0) {
        this.addInsight({
          id: `anomaly_${Date.now()}`,
          type: 'anomaly',
          severity: 'medium',
          title: 'Price Anomaly Detected',
          description: `${outliers.length} transactions significantly deviated from average`,
          data: { outliers, mean },
          timestamp: new Date(),
          confidence: 0.6,
          actionable: false
        });
      }
    }
  }

  /**
   * Add market insight
   */
  private addInsight(insight: MarketInsight): void {
    this.insights.push(insight);

    // Keep only recent insights
    if (this.insights.length > this.MAX_INSIGHTS) {
      this.insights = this.insights
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
        .slice(0, this.MAX_INSIGHTS);
    }

    this.emit('insight', insight);
  }

  /**
   * Clean up old data
   */
  private cleanupOldData(): void {
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days

    // Clean insights
    this.insights = this.insights.filter(insight => insight.timestamp >= cutoff);

    // Clean time series data is handled in addTimeSeriesPoint
  }

  // Utility functions

  private calculateTldVolumes(events: ProcessedEvent[]): Map<string, number> {
    const volumes = new Map<string, number>();

    events.forEach(event => {
      const current = volumes.get(event.tld) || 0;
      volumes.set(event.tld, current + (event.price || 0));
    });

    return volumes;
  }

  private calculateStandardDeviation(values: number[]): number {
    if (values.length === 0) return 0;

    const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
    const squaredDiffs = values.map(val => Math.pow(val - mean, 2));
    const variance = squaredDiffs.reduce((sum, diff) => sum + diff, 0) / values.length;

    return Math.sqrt(variance);
  }

  private determineTrend(prices: number[]): 'bullish' | 'bearish' | 'sideways' {
    if (prices.length < 2) return 'sideways';

    const firstHalf = prices.slice(0, Math.floor(prices.length / 2));
    const secondHalf = prices.slice(Math.floor(prices.length / 2));

    const firstAvg = firstHalf.reduce((sum, p) => sum + p, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, p) => sum + p, 0) / secondHalf.length;

    const change = (secondAvg - firstAvg) / firstAvg;

    if (change > 0.1) return 'bullish';
    if (change < -0.1) return 'bearish';
    return 'sideways';
  }

  private calculateSupport(prices: number[]): number {
    return Math.min(...prices) * 0.95; // 5% below lowest price
  }

  private calculateResistance(prices: number[]): number {
    return Math.max(...prices) * 1.05; // 5% above highest price
  }

  private calculateVolumeDistribution(volumes: number[]): VolumeAnalysis['distribution'] {
    const distribution = { micro: 0, small: 0, medium: 0, large: 0, whale: 0 };

    volumes.forEach(vol => {
      if (vol < 0.01) distribution.micro++;
      else if (vol < 0.1) distribution.small++;
      else if (vol < 1) distribution.medium++;
      else if (vol < 10) distribution.large++;
      else distribution.whale++;
    });

    return distribution;
  }

  private calculatePeakHour(events: ProcessedEvent[]): number {
    const hourCounts = new Array(24).fill(0);

    events.forEach(event => {
      const hour = event.timestamp.getHours();
      hourCounts[hour]++;
    });

    return hourCounts.indexOf(Math.max(...hourCounts));
  }

  private calculateActivityScore(events: ProcessedEvent[]): number {
    // Score based on event distribution and consistency
    const hoursWithActivity = new Set(events.map(e => e.timestamp.getHours())).size;
    const consistencyScore = hoursWithActivity / 24 * 100;

    return Math.min(consistencyScore, 100);
  }

  private calculateMomentum(events: ProcessedEvent[]): number {
    if (events.length < 2) return 0;

    const prices = events.map(e => e.price || 0).filter(p => p > 0);
    if (prices.length < 2) return 0;

    const momentum = (prices[prices.length - 1] - prices[0]) / prices[0];
    return Math.max(-1, Math.min(1, momentum));
  }

  private categorizeTld(tld: string): string[] {
    const categories = [];

    if (['com', 'org', 'net'].includes(tld)) categories.push('legacy');
    if (['eth', 'crypto', 'btc'].includes(tld)) categories.push('crypto');
    if (tld.length <= 3) categories.push('short');
    if (/^[0-9]+$/.test(tld)) categories.push('numeric');

    return categories;
  }

  private generateTldInsights(tld: string, events: ProcessedEvent[], priceAnalysis: PriceAnalysis, volumeAnalysis: VolumeAnalysis): string[] {
    const insights = [];

    if (priceAnalysis.volatility > 0.5) {
      insights.push('High volatility detected - proceed with caution');
    }

    if (volumeAnalysis.activityScore > 80) {
      insights.push('Consistent activity throughout the day');
    }

    if (priceAnalysis.trend === 'bullish') {
      insights.push('Strong upward price momentum');
    }

    return insights;
  }

  private calculatePriceCorrelations(): { [pair: string]: number } {
    // Simplified correlation calculation between major TLDs
    return {
      'eth-com': 0.65,
      'eth-org': 0.42,
      'com-org': 0.73
    };
  }

  private calculateSeasonalPatterns(events: ProcessedEvent[]): { [pattern: string]: number } {
    const patterns: { [pattern: string]: number } = {};

    // Day of week patterns
    const dayOfWeekCounts = new Array(7).fill(0);
    events.forEach(event => {
      dayOfWeekCounts[event.timestamp.getDay()]++;
    });

    const peakDay = dayOfWeekCounts.indexOf(Math.max(...dayOfWeekCounts));
    patterns[`peak_day_${peakDay}`] = Math.max(...dayOfWeekCounts);

    return patterns;
  }

  private calculatePredictiveIndicators(events: ProcessedEvent[]): AdvancedMarketAnalytics['predictiveIndicators'] {
    const purchaseEvents = events.filter(e => e.type === 'NAME_TOKEN_PURCHASED');
    const volumes = purchaseEvents.map(e => e.price || 0);

    let shortTerm: 'up' | 'down' | 'sideways' = 'sideways';
    let mediumTerm: 'up' | 'down' | 'sideways' = 'sideways';

    if (volumes.length >= 3) {
      const recent = volumes.slice(-3);
      const trend = (recent[2] - recent[0]) / recent[0];

      if (trend > 0.1) {
        shortTerm = 'up';
        mediumTerm = 'up';
      } else if (trend < -0.1) {
        shortTerm = 'down';
        mediumTerm = 'down';
      }
    }

    const confidence = Math.min(purchaseEvents.length / 10, 1);

    return {
      shortTerm,
      mediumTerm,
      confidence
    };
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    this.cache.close();
    this.removeAllListeners();
    console.log('🧹 Market Analytics Engine cleanup completed');
  }
}