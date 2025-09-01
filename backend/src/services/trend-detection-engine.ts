import { ProcessedEvent } from './realtime-event-processor';
import NodeCache from 'node-cache';
import { EventEmitter } from 'events';

export interface TrendData {
  identifier: string;
  type: 'keyword' | 'tld' | 'pattern' | 'price_range' | 'time_based';
  strength: number; // 0-100
  direction: 'rising' | 'falling' | 'stable';
  velocity: number; // Rate of change
  confidence: number; // 0-1
  timeframe: '1h' | '6h' | '24h' | '7d' | '30d';
  dataPoints: Array<{
    timestamp: Date;
    value: number;
    volume?: number;
  }>;
  metadata: {
    firstSeen: Date;
    lastSeen: Date;
    peakValue: number;
    averageValue: number;
    totalVolume: number;
    occurrences: number;
  };
}

export interface KeywordTrend extends TrendData {
  type: 'keyword';
  keyword: string;
  relatedKeywords: string[];
  categories: string[];
  semanticScore: number;
  marketImpact: 'low' | 'medium' | 'high';
  examples: Array<{
    domain: string;
    price: number;
    timestamp: Date;
  }>;
}

export interface TldTrend extends TrendData {
  type: 'tld';
  tld: string;
  marketShare: number;
  competitorComparison: { [tld: string]: number };
  priceEvolution: Array<{
    period: string;
    avgPrice: number;
    volume: number;
  }>;
  dominanceChange: number;
}

export interface PatternTrend extends TrendData {
  type: 'pattern';
  pattern: string;
  description: string;
  examples: string[];
  algorithmicScore: number;
  rarity: number;
  premiumPotential: number;
}

export interface AnomalyDetection {
  id: string;
  type: 'price_spike' | 'volume_surge' | 'pattern_break' | 'seasonal_deviation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  detectedAt: Date;
  affectedMetric: string;
  expectedValue: number;
  actualValue: number;
  deviation: number;
  confidence: number;
  relatedEvents: ProcessedEvent[];
  potentialCauses: string[];
}

export interface PredictiveForecast {
  metric: string;
  timeframe: '1h' | '6h' | '24h' | '7d';
  prediction: number;
  confidence: number;
  range: {
    lower: number;
    upper: number;
  };
  methodology: string;
  factors: Array<{
    name: string;
    weight: number;
    impact: number;
  }>;
  generatedAt: Date;
  validUntil: Date;
}

export interface SeasonalPattern {
  pattern: string;
  type: 'hourly' | 'daily' | 'weekly' | 'monthly';
  strength: number;
  cycleDuration: number; // in the unit of type
  peakTimes: number[];
  lowTimes: number[];
  amplitude: number;
  confidence: number;
  dataPoints: Array<{
    cycle: number;
    value: number;
  }>;
}

export class TrendDetectionEngine extends EventEmitter {
  private cache: NodeCache;
  private eventHistory: ProcessedEvent[] = [];
  private trends: Map<string, TrendData> = new Map();
  private anomalies: AnomalyDetection[] = [];
  private seasonalPatterns: Map<string, SeasonalPattern> = new Map();
  private forecasts: Map<string, PredictiveForecast> = new Map();

  // Configuration
  private readonly TREND_DETECTION_INTERVAL = 60000; // 1 minute
  private readonly MIN_DATA_POINTS = 5;
  private readonly ANOMALY_THRESHOLD = 2.5; // Standard deviations
  private readonly MAX_TRENDS = 1000;
  private readonly MAX_ANOMALIES = 500;

  // Algorithm parameters
  private readonly KEYWORD_MIN_OCCURRENCES = 3;
  private readonly TLD_MIN_VOLUME = 0.01;
  private readonly PATTERN_MIN_INSTANCES = 2;

  constructor() {
    super();

    // Cache with 10-minute TTL for computed trends
    this.cache = new NodeCache({ stdTTL: 600 });

    this.startTrendDetection();
    console.log('🔍 Trend Detection Engine initialized');
  }

  /**
   * Add events for trend analysis
   */
  addEvents(events: ProcessedEvent[]): void {
    this.eventHistory.push(...events);

    // Keep memory usage under control
    if (this.eventHistory.length > 50000) {
      this.eventHistory = this.eventHistory.slice(-50000);
    }

    // Immediate analysis for significant events
    const significantEvents = events.filter(e =>
      e.analytics.marketImpact === 'significant' ||
      (e.price && e.price > 1)
    );

    if (significantEvents.length > 0) {
      this.analyzeEvents(significantEvents);
    }
  }

  /**
   * Get trending keywords
   */
  getTrendingKeywords(limit: number = 20, timeframe: TrendData['timeframe'] = '24h'): KeywordTrend[] {
    const cacheKey = `trending_keywords_${limit}_${timeframe}`;
    const cached = this.cache.get<KeywordTrend[]>(cacheKey);

    if (cached) {
      return cached;
    }

    const keywords = this.detectKeywordTrends(timeframe);
    const result = keywords
      .sort((a, b) => b.strength - a.strength)
      .slice(0, limit);

    this.cache.set(cacheKey, result);
    return result;
  }

  /**
   * Get TLD performance trends
   */
  getTldTrends(limit: number = 10, timeframe: TrendData['timeframe'] = '24h'): TldTrend[] {
    const cacheKey = `tld_trends_${limit}_${timeframe}`;
    const cached = this.cache.get<TldTrend[]>(cacheKey);

    if (cached) {
      return cached;
    }

    const tldTrends = this.detectTldTrends(timeframe);
    const result = tldTrends
      .sort((a, b) => b.strength - a.strength)
      .slice(0, limit);

    this.cache.set(cacheKey, result);
    return result;
  }

  /**
   * Get pattern trends
   */
  getPatternTrends(limit: number = 15, timeframe: TrendData['timeframe'] = '24h'): PatternTrend[] {
    const cacheKey = `pattern_trends_${limit}_${timeframe}`;
    const cached = this.cache.get<PatternTrend[]>(cacheKey);

    if (cached) {
      return cached;
    }

    const patterns = this.detectPatternTrends(timeframe);
    const result = patterns
      .sort((a, b) => b.strength - a.strength)
      .slice(0, limit);

    this.cache.set(cacheKey, result);
    return result;
  }

  /**
   * Get recent anomalies
   */
  getAnomalies(limit: number = 20, severity?: AnomalyDetection['severity']): AnomalyDetection[] {
    let filtered = [...this.anomalies];

    if (severity) {
      filtered = filtered.filter(a => a.severity === severity);
    }

    return filtered
      .sort((a, b) => b.detectedAt.getTime() - a.detectedAt.getTime())
      .slice(0, limit);
  }

  /**
   * Get seasonal patterns
   */
  getSeasonalPatterns(type?: SeasonalPattern['type']): SeasonalPattern[] {
    const patterns = Array.from(this.seasonalPatterns.values());

    if (type) {
      return patterns.filter(p => p.type === type);
    }

    return patterns.sort((a, b) => b.strength - a.strength);
  }

  /**
   * Get predictive forecasts
   */
  getForecasts(metric?: string): PredictiveForecast[] {
    const forecasts = Array.from(this.forecasts.values());

    if (metric) {
      return forecasts.filter(f => f.metric === metric);
    }

    return forecasts
      .filter(f => f.validUntil > new Date())
      .sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Detect keyword trends
   */
  private detectKeywordTrends(timeframe: TrendData['timeframe']): KeywordTrend[] {
    const timeframeDuration = this.getTimeframeDuration(timeframe);
    const cutoff = new Date(Date.now() - timeframeDuration);

    const relevantEvents = this.eventHistory.filter(e =>
      e.timestamp >= cutoff && e.type === 'NAME_TOKEN_PURCHASED'
    );

    const keywordStats = new Map<string, {
      occurrences: number;
      totalValue: number;
      examples: Array<{ domain: string; price: number; timestamp: Date }>;
      timestamps: Date[];
    }>();

    // Extract keywords from domain names
    relevantEvents.forEach(event => {
      const keywords = this.extractKeywords(event.name);

      keywords.forEach(keyword => {
        if (!keywordStats.has(keyword)) {
          keywordStats.set(keyword, {
            occurrences: 0,
            totalValue: 0,
            examples: [],
            timestamps: []
          });
        }

        const stats = keywordStats.get(keyword)!;
        stats.occurrences++;
        stats.totalValue += event.price || 0;
        stats.timestamps.push(event.timestamp);

        if (stats.examples.length < 10) {
          stats.examples.push({
            domain: event.name,
            price: event.price || 0,
            timestamp: event.timestamp
          });
        }
      });
    });

    const trends: KeywordTrend[] = [];

    for (const [keyword, stats] of keywordStats.entries()) {
      if (stats.occurrences < this.KEYWORD_MIN_OCCURRENCES) continue;

      const dataPoints = this.aggregateTimestamps(stats.timestamps, timeframeDuration);
      const strength = this.calculateTrendStrength(dataPoints);
      const direction = this.calculateTrendDirection(dataPoints);
      const velocity = this.calculateVelocity(dataPoints);

      trends.push({
        identifier: `keyword_${keyword}`,
        type: 'keyword',
        keyword,
        strength,
        direction,
        velocity,
        confidence: Math.min(stats.occurrences / 10, 1),
        timeframe,
        dataPoints,
        metadata: {
          firstSeen: new Date(Math.min(...stats.timestamps.map(t => t.getTime()))),
          lastSeen: new Date(Math.max(...stats.timestamps.map(t => t.getTime()))),
          peakValue: Math.max(...dataPoints.map(d => d.value)),
          averageValue: stats.totalValue / stats.occurrences,
          totalVolume: stats.totalValue,
          occurrences: stats.occurrences
        },
        relatedKeywords: this.findRelatedKeywords(keyword, keywordStats),
        categories: this.categorizeKeyword(keyword),
        semanticScore: this.calculateSemanticScore(keyword),
        marketImpact: this.calculateMarketImpact(stats.totalValue, stats.occurrences),
        examples: stats.examples.slice(0, 5)
      });
    }

    return trends;
  }

  /**
   * Detect TLD trends
   */
  private detectTldTrends(timeframe: TrendData['timeframe']): TldTrend[] {
    const timeframeDuration = this.getTimeframeDuration(timeframe);
    const cutoff = new Date(Date.now() - timeframeDuration);

    const relevantEvents = this.eventHistory.filter(e =>
      e.timestamp >= cutoff && e.type === 'NAME_TOKEN_PURCHASED'
    );

    const tldStats = new Map<string, {
      volume: number;
      count: number;
      timestamps: Date[];
      prices: number[];
    }>();

    relevantEvents.forEach(event => {
      if (!tldStats.has(event.tld)) {
        tldStats.set(event.tld, {
          volume: 0,
          count: 0,
          timestamps: [],
          prices: []
        });
      }

      const stats = tldStats.get(event.tld)!;
      stats.volume += event.price || 0;
      stats.count++;
      stats.timestamps.push(event.timestamp);
      stats.prices.push(event.price || 0);
    });

    const trends: TldTrend[] = [];
    const totalMarketVolume = Array.from(tldStats.values()).reduce((sum, stats) => sum + stats.volume, 0);

    for (const [tld, stats] of tldStats.entries()) {
      if (stats.volume < this.TLD_MIN_VOLUME) continue;

      const dataPoints = this.aggregateTimestamps(stats.timestamps, timeframeDuration);
      const strength = this.calculateTrendStrength(dataPoints);
      const direction = this.calculateTrendDirection(dataPoints);
      const velocity = this.calculateVelocity(dataPoints);

      const marketShare = totalMarketVolume > 0 ? (stats.volume / totalMarketVolume) * 100 : 0;

      trends.push({
        identifier: `tld_${tld}`,
        type: 'tld',
        tld,
        strength,
        direction,
        velocity,
        confidence: Math.min(stats.count / 20, 1),
        timeframe,
        dataPoints,
        metadata: {
          firstSeen: new Date(Math.min(...stats.timestamps.map(t => t.getTime()))),
          lastSeen: new Date(Math.max(...stats.timestamps.map(t => t.getTime()))),
          peakValue: Math.max(...dataPoints.map(d => d.value)),
          averageValue: stats.volume / stats.count,
          totalVolume: stats.volume,
          occurrences: stats.count
        },
        marketShare,
        competitorComparison: this.calculateCompetitorComparison(tld, tldStats),
        priceEvolution: this.calculatePriceEvolution(stats.prices, stats.timestamps),
        dominanceChange: this.calculateDominanceChange(tld, marketShare)
      });
    }

    return trends;
  }

  /**
   * Detect pattern trends
   */
  private detectPatternTrends(timeframe: TrendData['timeframe']): PatternTrend[] {
    const timeframeDuration = this.getTimeframeDuration(timeframe);
    const cutoff = new Date(Date.now() - timeframeDuration);

    const relevantEvents = this.eventHistory.filter(e =>
      e.timestamp >= cutoff && e.type === 'NAME_TOKEN_PURCHASED'
    );

    const patternStats = new Map<string, {
      instances: string[];
      totalValue: number;
      timestamps: Date[];
    }>();

    relevantEvents.forEach(event => {
      const patterns = this.identifyPatterns(event.name);

      patterns.forEach(pattern => {
        if (!patternStats.has(pattern.type)) {
          patternStats.set(pattern.type, {
            instances: [],
            totalValue: 0,
            timestamps: []
          });
        }

        const stats = patternStats.get(pattern.type)!;
        stats.instances.push(event.name);
        stats.totalValue += event.price || 0;
        stats.timestamps.push(event.timestamp);
      });
    });

    const trends: PatternTrend[] = [];

    for (const [patternType, stats] of patternStats.entries()) {
      if (stats.instances.length < this.PATTERN_MIN_INSTANCES) continue;

      const dataPoints = this.aggregateTimestamps(stats.timestamps, timeframeDuration);
      const strength = this.calculateTrendStrength(dataPoints);
      const direction = this.calculateTrendDirection(dataPoints);
      const velocity = this.calculateVelocity(dataPoints);

      trends.push({
        identifier: `pattern_${patternType}`,
        type: 'pattern',
        pattern: patternType,
        description: this.getPatternDescription(patternType),
        strength,
        direction,
        velocity,
        confidence: Math.min(stats.instances.length / 10, 1),
        timeframe,
        dataPoints,
        metadata: {
          firstSeen: new Date(Math.min(...stats.timestamps.map(t => t.getTime()))),
          lastSeen: new Date(Math.max(...stats.timestamps.map(t => t.getTime()))),
          peakValue: Math.max(...dataPoints.map(d => d.value)),
          averageValue: stats.totalValue / stats.instances.length,
          totalVolume: stats.totalValue,
          occurrences: stats.instances.length
        },
        examples: [...new Set(stats.instances)].slice(0, 10),
        algorithmicScore: this.calculateAlgorithmicScore(patternType),
        rarity: this.calculateRarity(stats.instances.length, relevantEvents.length),
        premiumPotential: this.calculatePremiumPotential(stats.totalValue, stats.instances.length)
      });
    }

    return trends;
  }

  /**
   * Start trend detection loop
   */
  private startTrendDetection(): void {
    setInterval(() => {
      this.runTrendDetection();
    }, this.TREND_DETECTION_INTERVAL);
  }

  /**
   * Run trend detection analysis
   */
  private runTrendDetection(): void {
    try {
      // Detect anomalies
      this.detectAnomalies();

      // Update seasonal patterns
      this.updateSeasonalPatterns();

      // Generate forecasts
      this.generateForecasts();

      // Clean up old data
      this.cleanupOldData();

    } catch (error) {
      console.error('Error in trend detection:', error);
      this.emit('error', error);
    }
  }

  /**
   * Detect anomalies in recent data
   */
  private detectAnomalies(): void {
    const recentEvents = this.eventHistory.filter(e =>
      e.timestamp >= new Date(Date.now() - 60 * 60 * 1000) // Last hour
    );

    if (recentEvents.length < this.MIN_DATA_POINTS) return;

    // Price spike detection
    this.detectPriceSpikes(recentEvents);

    // Volume surge detection
    this.detectVolumeSurges(recentEvents);

    // Pattern break detection
    this.detectPatternBreaks(recentEvents);
  }

  /**
   * Detect price spikes
   */
  private detectPriceSpikes(events: ProcessedEvent[]): void {
    const prices = events
      .filter(e => e.type === 'NAME_TOKEN_PURCHASED' && e.price && e.price > 0)
      .map(e => e.price!);

    if (prices.length < this.MIN_DATA_POINTS) return;

    const mean = prices.reduce((sum, p) => sum + p, 0) / prices.length;
    const stdDev = Math.sqrt(
      prices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / prices.length
    );

    const threshold = mean + (this.ANOMALY_THRESHOLD * stdDev);
    const spikes = prices.filter(p => p > threshold);

    if (spikes.length > 0) {
      const anomaly: AnomalyDetection = {
        id: `price_spike_${Date.now()}`,
        type: 'price_spike',
        severity: this.calculateSeverity(spikes.length, prices.length),
        description: `${spikes.length} price spikes detected above ${threshold.toFixed(4)} ETH`,
        detectedAt: new Date(),
        affectedMetric: 'price',
        expectedValue: mean,
        actualValue: Math.max(...spikes),
        deviation: (Math.max(...spikes) - mean) / mean,
        confidence: Math.min(spikes.length / 5, 1),
        relatedEvents: events.filter(e => e.price && spikes.includes(e.price)),
        potentialCauses: this.identifyPotentialCauses('price_spike', events)
      };

      this.addAnomaly(anomaly);
    }
  }

  /**
   * Detect volume surges
   */
  private detectVolumeSurges(events: ProcessedEvent[]): void {
    const currentHourVolume = events
      .filter(e => e.type === 'NAME_TOKEN_PURCHASED')
      .reduce((sum, e) => sum + (e.price || 0), 0);

    // Compare with previous hours
    const previousHours = [];
    for (let i = 1; i <= 24; i++) {
      const hourStart = new Date(Date.now() - (i + 1) * 60 * 60 * 1000);
      const hourEnd = new Date(Date.now() - i * 60 * 60 * 1000);

      const hourEvents = this.eventHistory.filter(e =>
        e.timestamp >= hourStart &&
        e.timestamp < hourEnd &&
        e.type === 'NAME_TOKEN_PURCHASED'
      );

      const hourVolume = hourEvents.reduce((sum, e) => sum + (e.price || 0), 0);
      previousHours.push(hourVolume);
    }

    if (previousHours.length < this.MIN_DATA_POINTS) return;

    const avgPreviousVolume = previousHours.reduce((sum, vol) => sum + vol, 0) / previousHours.length;
    const stdDev = Math.sqrt(
      previousHours.reduce((sum, vol) => sum + Math.pow(vol - avgPreviousVolume, 2), 0) / previousHours.length
    );

    const threshold = avgPreviousVolume + (this.ANOMALY_THRESHOLD * stdDev);

    if (currentHourVolume > threshold) {
      const anomaly: AnomalyDetection = {
        id: `volume_surge_${Date.now()}`,
        type: 'volume_surge',
        severity: this.calculateSeverity(currentHourVolume, threshold),
        description: `Volume surge detected: ${currentHourVolume.toFixed(4)} ETH vs expected ${threshold.toFixed(4)} ETH`,
        detectedAt: new Date(),
        affectedMetric: 'volume',
        expectedValue: avgPreviousVolume,
        actualValue: currentHourVolume,
        deviation: (currentHourVolume - avgPreviousVolume) / avgPreviousVolume,
        confidence: 0.8,
        relatedEvents: events.filter(e => e.type === 'NAME_TOKEN_PURCHASED'),
        potentialCauses: this.identifyPotentialCauses('volume_surge', events)
      };

      this.addAnomaly(anomaly);
    }
  }

  /**
   * Detect pattern breaks
   */
  private detectPatternBreaks(events: ProcessedEvent[]): void {
    // Check if current patterns differ significantly from established seasonal patterns
    const currentHour = new Date().getHours();
    const currentDayOfWeek = new Date().getDay();

    const hourlyPattern = this.seasonalPatterns.get('hourly_volume');
    const dailyPattern = this.seasonalPatterns.get('daily_volume');

    if (hourlyPattern && hourlyPattern.dataPoints.length > 0) {
      const expectedHourlyValue = hourlyPattern.dataPoints.find(d => d.cycle === currentHour)?.value || 0;
      const actualHourlyValue = events
        .filter(e => e.type === 'NAME_TOKEN_PURCHASED')
        .reduce((sum, e) => sum + (e.price || 0), 0);

      const hourlyDeviation = expectedHourlyValue > 0
        ? Math.abs(actualHourlyValue - expectedHourlyValue) / expectedHourlyValue
        : 0;

      if (hourlyDeviation > 0.5) { // 50% deviation threshold
        const anomaly: AnomalyDetection = {
          id: `pattern_break_hourly_${Date.now()}`,
          type: 'pattern_break',
          severity: hourlyDeviation > 1 ? 'high' : 'medium',
          description: `Hourly pattern break: expected ${expectedHourlyValue.toFixed(4)}, actual ${actualHourlyValue.toFixed(4)}`,
          detectedAt: new Date(),
          affectedMetric: 'hourly_pattern',
          expectedValue: expectedHourlyValue,
          actualValue: actualHourlyValue,
          deviation: hourlyDeviation,
          confidence: hourlyPattern.confidence,
          relatedEvents: events,
          potentialCauses: ['Market event', 'External factor', 'Data anomaly']
        };

        this.addAnomaly(anomaly);
      }
    }
  }

  /**
   * Update seasonal patterns
   */
  private updateSeasonalPatterns(): void {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const recentEvents = this.eventHistory.filter(e =>
      e.timestamp >= sevenDaysAgo && e.type === 'NAME_TOKEN_PURCHASED'
    );

    // Hourly patterns
    this.updateHourlyPattern(recentEvents);

    // Daily patterns
    this.updateDailyPattern(recentEvents);

    // Weekly patterns
    this.updateWeeklyPattern(recentEvents);
  }

  /**
   * Update hourly patterns
   */
  private updateHourlyPattern(events: ProcessedEvent[]): void {
    const hourlyData = new Array(24).fill(0);
    const hourlyCounts = new Array(24).fill(0);

    events.forEach(event => {
      const hour = event.timestamp.getHours();
      hourlyData[hour] += event.price || 0;
      hourlyCounts[hour]++;
    });

    const dataPoints = hourlyData.map((volume, hour) => ({
      cycle: hour,
      value: hourlyCounts[hour] > 0 ? volume / hourlyCounts[hour] : 0
    }));

    const avgValue = dataPoints.reduce((sum, dp) => sum + dp.value, 0) / 24;
    const variance = dataPoints.reduce((sum, dp) => sum + Math.pow(dp.value - avgValue, 2), 0) / 24;
    const amplitude = Math.sqrt(variance);

    const pattern: SeasonalPattern = {
      pattern: 'hourly_volume',
      type: 'hourly',
      strength: this.calculatePatternStrength(dataPoints),
      cycleDuration: 24,
      peakTimes: this.findPeaks(dataPoints),
      lowTimes: this.findLows(dataPoints),
      amplitude,
      confidence: Math.min(events.length / 100, 1),
      dataPoints
    };

    this.seasonalPatterns.set('hourly_volume', pattern);
  }

  /**
   * Update daily patterns
   */
  private updateDailyPattern(events: ProcessedEvent[]): void {
    const dailyData = new Array(7).fill(0);
    const dailyCounts = new Array(7).fill(0);

    events.forEach(event => {
      const day = event.timestamp.getDay();
      dailyData[day] += event.price || 0;
      dailyCounts[day]++;
    });

    const dataPoints = dailyData.map((volume, day) => ({
      cycle: day,
      value: dailyCounts[day] > 0 ? volume / dailyCounts[day] : 0
    }));

    const avgValue = dataPoints.reduce((sum, dp) => sum + dp.value, 0) / 7;
    const variance = dataPoints.reduce((sum, dp) => sum + Math.pow(dp.value - avgValue, 2), 0) / 7;
    const amplitude = Math.sqrt(variance);

    const pattern: SeasonalPattern = {
      pattern: 'daily_volume',
      type: 'daily',
      strength: this.calculatePatternStrength(dataPoints),
      cycleDuration: 7,
      peakTimes: this.findPeaks(dataPoints),
      lowTimes: this.findLows(dataPoints),
      amplitude,
      confidence: Math.min(events.length / 50, 1),
      dataPoints
    };

    this.seasonalPatterns.set('daily_volume', pattern);
  }

  /**
   * Update weekly patterns
   */
  private updateWeeklyPattern(events: ProcessedEvent[]): void {
    // Group by week and analyze pattern over multiple weeks
    const weeklyData: { [week: string]: number } = {};
    const weeklyCounts: { [week: string]: number } = {};

    events.forEach(event => {
      const weekStart = new Date(event.timestamp);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay());
      weekStart.setHours(0, 0, 0, 0);
      const weekKey = weekStart.toISOString().split('T')[0];

      if (!weeklyData[weekKey]) {
        weeklyData[weekKey] = 0;
        weeklyCounts[weekKey] = 0;
      }

      weeklyData[weekKey] += event.price || 0;
      weeklyCounts[weekKey]++;
    });

    const weeks = Object.keys(weeklyData).sort();
    const dataPoints = weeks.map((week, index) => ({
      cycle: index,
      value: weeklyCounts[week] > 0 ? weeklyData[week] / weeklyCounts[week] : 0
    }));

    if (dataPoints.length >= 2) {
      const avgValue = dataPoints.reduce((sum, dp) => sum + dp.value, 0) / dataPoints.length;
      const variance = dataPoints.reduce((sum, dp) => sum + Math.pow(dp.value - avgValue, 2), 0) / dataPoints.length;
      const amplitude = Math.sqrt(variance);

      const pattern: SeasonalPattern = {
        pattern: 'weekly_volume',
        type: 'weekly',
        strength: this.calculatePatternStrength(dataPoints),
        cycleDuration: weeks.length,
        peakTimes: this.findPeaks(dataPoints),
        lowTimes: this.findLows(dataPoints),
        amplitude,
        confidence: Math.min(weeks.length / 4, 1),
        dataPoints
      };

      this.seasonalPatterns.set('weekly_volume', pattern);
    }
  }

  /**
   * Generate predictive forecasts
   */
  private generateForecasts(): void {
    const now = new Date();

    // Generate volume forecast
    this.generateVolumeForecast();

    // Generate price forecast
    this.generatePriceForecast();

    // Generate trend continuation forecast
    this.generateTrendForecast();
  }

  /**
   * Generate volume forecast
   */
  private generateVolumeForecast(): void {
    const recentEvents = this.eventHistory.filter(e =>
      e.timestamp >= new Date(Date.now() - 24 * 60 * 60 * 1000) &&
      e.type === 'NAME_TOKEN_PURCHASED'
    );

    if (recentEvents.length < this.MIN_DATA_POINTS) return;

    const hourlyVolumes = new Array(24).fill(0);
    recentEvents.forEach(event => {
      const hour = event.timestamp.getHours();
      hourlyVolumes[hour] += event.price || 0;
    });

    const currentHour = new Date().getHours();
    const nextHour = (currentHour + 1) % 24;

    // Simple moving average prediction
    const recentHours = [];
    for (let i = 1; i <= 6; i++) {
      const hour = (currentHour - i + 24) % 24;
      recentHours.push(hourlyVolumes[hour]);
    }

    const avgRecentVolume = recentHours.reduce((sum, vol) => sum + vol, 0) / recentHours.length;
    const prediction = avgRecentVolume * 1.1; // Simple trend adjustment

    const stdDev = Math.sqrt(
      recentHours.reduce((sum, vol) => sum + Math.pow(vol - avgRecentVolume, 2), 0) / recentHours.length
    );

    const forecast: PredictiveForecast = {
      metric: 'volume_next_hour',
      timeframe: '1h',
      prediction,
      confidence: Math.min(recentEvents.length / 20, 0.8),
      range: {
        lower: Math.max(0, prediction - stdDev),
        upper: prediction + stdDev
      },
      methodology: 'moving_average',
      factors: [
        { name: 'recent_average', weight: 0.7, impact: avgRecentVolume },
        { name: 'trend_adjustment', weight: 0.3, impact: prediction - avgRecentVolume }
      ],
      generatedAt: new Date(),
      validUntil: new Date(Date.now() + 60 * 60 * 1000)
    };

    this.forecasts.set('volume_next_hour', forecast);
  }

  /**
   * Generate price forecast
   */
  private generatePriceForecast(): void {
    const recentEvents = this.eventHistory.filter(e =>
      e.timestamp >= new Date(Date.now() - 6 * 60 * 60 * 1000) &&
      e.type === 'NAME_TOKEN_PURCHASED' &&
      e.price && e.price > 0
    );

    if (recentEvents.length < this.MIN_DATA_POINTS) return;

    const prices = recentEvents.map(e => e.price!);
    const recentPrice = prices[prices.length - 1];
    const avgPrice = prices.reduce((sum, p) => sum + p, 0) / prices.length;

    // Simple trend-based prediction
    const priceChanges = [];
    for (let i = 1; i < prices.length; i++) {
      priceChanges.push((prices[i] - prices[i - 1]) / prices[i - 1]);
    }

    const avgChange = priceChanges.reduce((sum, change) => sum + change, 0) / priceChanges.length;
    const prediction = recentPrice * (1 + avgChange);

    const forecast: PredictiveForecast = {
      metric: 'average_price_6h',
      timeframe: '6h',
      prediction,
      confidence: Math.min(prices.length / 15, 0.7),
      range: {
        lower: prediction * 0.8,
        upper: prediction * 1.2
      },
      methodology: 'trend_extrapolation',
      factors: [
        { name: 'recent_price', weight: 0.6, impact: recentPrice },
        { name: 'average_change', weight: 0.4, impact: avgChange }
      ],
      generatedAt: new Date(),
      validUntil: new Date(Date.now() + 6 * 60 * 60 * 1000)
    };

    this.forecasts.set('average_price_6h', forecast);
  }

  /**
   * Generate trend continuation forecast
   */
  private generateTrendForecast(): void {
    const keywordTrends = this.getTrendingKeywords(5, '6h');
    const strongTrends = keywordTrends.filter(t => t.strength > 70 && t.direction === 'rising');

    if (strongTrends.length > 0) {
      const topTrend = strongTrends[0];
      const continuationProbability = Math.min(topTrend.strength / 100 * topTrend.confidence, 0.9);

      const forecast: PredictiveForecast = {
        metric: `keyword_trend_${topTrend.keyword}`,
        timeframe: '24h',
        prediction: continuationProbability,
        confidence: topTrend.confidence,
        range: {
          lower: continuationProbability * 0.7,
          upper: Math.min(continuationProbability * 1.3, 1)
        },
        methodology: 'trend_momentum',
        factors: [
          { name: 'current_strength', weight: 0.5, impact: topTrend.strength },
          { name: 'velocity', weight: 0.3, impact: topTrend.velocity },
          { name: 'confidence', weight: 0.2, impact: topTrend.confidence }
        ],
        generatedAt: new Date(),
        validUntil: new Date(Date.now() + 24 * 60 * 60 * 1000)
      };

      this.forecasts.set(`keyword_trend_${topTrend.keyword}`, forecast);
    }
  }

  // Utility functions

  private getTimeframeDuration(timeframe: TrendData['timeframe']): number {
    switch (timeframe) {
      case '1h': return 60 * 60 * 1000;
      case '6h': return 6 * 60 * 60 * 1000;
      case '24h': return 24 * 60 * 60 * 1000;
      case '7d': return 7 * 24 * 60 * 60 * 1000;
      case '30d': return 30 * 24 * 60 * 60 * 1000;
      default: return 24 * 60 * 60 * 1000;
    }
  }

  private extractKeywords(domain: string): string[] {
    const name = domain.toLowerCase().split('.')[0];
    const keywords = [];

    // Extract obvious keywords
    if (name.length >= 3 && name.length <= 12) {
      keywords.push(name);
    }

    // Extract numeric patterns
    if (/^[0-9]+$/.test(name)) {
      keywords.push('numeric');
      if (name.length <= 3) keywords.push('short_numeric');
    }

    // Extract letter patterns
    if (/^[a-z]+$/.test(name)) {
      keywords.push('alphabetic');
      if (name.length <= 3) keywords.push('short_alpha');
    }

    // Extract mixed patterns
    if (/^[a-z0-9]+$/.test(name) && /[a-z]/.test(name) && /[0-9]/.test(name)) {
      keywords.push('alphanumeric');
    }

    return keywords;
  }

  private identifyPatterns(domain: string): Array<{ type: string; description: string }> {
    const name = domain.toLowerCase().split('.')[0];
    const patterns = [];

    if (/^[0-9]+$/.test(name)) {
      patterns.push({ type: 'numeric', description: 'Pure numeric domain' });
    }

    if (name.length <= 3) {
      patterns.push({ type: 'short', description: 'Short domain (≤3 chars)' });
    }

    if (name === name.split('').reverse().join('')) {
      patterns.push({ type: 'palindrome', description: 'Palindromic domain' });
    }

    if (/^(.)\1+$/.test(name)) {
      patterns.push({ type: 'repeating', description: 'Repeating character pattern' });
    }

    if (/^(01|10|101|010)+$/.test(name)) {
      patterns.push({ type: 'binary', description: 'Binary pattern' });
    }

    return patterns;
  }

  private aggregateTimestamps(timestamps: Date[], duration: number): Array<{ timestamp: Date; value: number; volume?: number }> {
    const bucketSize = Math.max(duration / 20, 60 * 60 * 1000); // At least 1 hour buckets
    const buckets = new Map<number, number>();

    timestamps.forEach(timestamp => {
      const bucketKey = Math.floor(timestamp.getTime() / bucketSize) * bucketSize;
      buckets.set(bucketKey, (buckets.get(bucketKey) || 0) + 1);
    });

    return Array.from(buckets.entries()).map(([key, count]) => ({
      timestamp: new Date(key),
      value: count
    }));
  }

  private calculateTrendStrength(dataPoints: Array<{ timestamp: Date; value: number }>): number {
    if (dataPoints.length < 2) return 0;

    const values = dataPoints.map(d => d.value);
    const firstHalf = values.slice(0, Math.floor(values.length / 2));
    const secondHalf = values.slice(Math.floor(values.length / 2));

    const firstAvg = firstHalf.reduce((sum, v) => sum + v, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, v) => sum + v, 0) / secondHalf.length;

    const change = secondAvg - firstAvg;
    const maxValue = Math.max(...values);

    return Math.min(Math.abs(change) / maxValue * 100, 100);
  }

  private calculateTrendDirection(dataPoints: Array<{ timestamp: Date; value: number }>): 'rising' | 'falling' | 'stable' {
    if (dataPoints.length < 2) return 'stable';

    const values = dataPoints.map(d => d.value);
    const firstValue = values[0];
    const lastValue = values[values.length - 1];

    const change = (lastValue - firstValue) / firstValue;

    if (change > 0.1) return 'rising';
    if (change < -0.1) return 'falling';
    return 'stable';
  }

  private calculateVelocity(dataPoints: Array<{ timestamp: Date; value: number }>): number {
    if (dataPoints.length < 2) return 0;

    const timeSpan = dataPoints[dataPoints.length - 1].timestamp.getTime() - dataPoints[0].timestamp.getTime();
    const valueChange = dataPoints[dataPoints.length - 1].value - dataPoints[0].value;

    return (valueChange / timeSpan) * (60 * 60 * 1000); // Per hour
  }

  private findRelatedKeywords(keyword: string, keywordStats: Map<string, any>): string[] {
    // Simple similarity-based approach
    const related = [];
    for (const [otherKeyword] of keywordStats) {
      if (otherKeyword !== keyword) {
        const similarity = this.calculateSimilarity(keyword, otherKeyword);
        if (similarity > 0.5) {
          related.push(otherKeyword);
        }
      }
    }
    return related.slice(0, 5);
  }

  private calculateSimilarity(str1: string, str2: string): number {
    // Simple Levenshtein distance-based similarity
    const len1 = str1.length;
    const len2 = str2.length;
    const maxLen = Math.max(len1, len2);

    if (maxLen === 0) return 1;

    const distance = this.levenshteinDistance(str1, str2);
    return (maxLen - distance) / maxLen;
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const matrix = [];

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  }

  private categorizeKeyword(keyword: string): string[] {
    const categories = [];

    if (/^[0-9]+$/.test(keyword)) categories.push('numeric');
    if (/^[a-z]+$/.test(keyword)) categories.push('alphabetic');
    if (keyword.length <= 3) categories.push('short');
    if (keyword.length >= 8) categories.push('long');

    return categories;
  }

  private calculateSemanticScore(keyword: string): number {
    // Simple semantic scoring based on patterns and commonality
    let score = 50;

    if (/^[0-9]+$/.test(keyword)) score += 20;
    if (keyword.length <= 3) score += 15;
    if (keyword === keyword.split('').reverse().join('')) score += 10;

    return Math.min(score, 100);
  }

  private calculateMarketImpact(totalValue: number, occurrences: number): 'low' | 'medium' | 'high' {
    const avgValue = totalValue / occurrences;

    if (avgValue > 1 || occurrences > 20) return 'high';
    if (avgValue > 0.1 || occurrences > 10) return 'medium';
    return 'low';
  }

  private calculateCompetitorComparison(tld: string, allTlds: Map<string, any>): { [tld: string]: number } {
    const comparison: { [tld: string]: number } = {};
    const currentVolume = allTlds.get(tld)?.volume || 0;

    for (const [otherTld, stats] of allTlds) {
      if (otherTld !== tld) {
        comparison[otherTld] = currentVolume > 0 ? stats.volume / currentVolume : 0;
      }
    }

    return comparison;
  }

  private calculatePriceEvolution(prices: number[], timestamps: Date[]): Array<{ period: string; avgPrice: number; volume: number }> {
    // Group by hour for simplicity
    const hourlyData = new Map<string, { sum: number; count: number }>();

    prices.forEach((price, index) => {
      const hour = timestamps[index].toISOString().split('T')[1].split(':')[0];
      const period = timestamps[index].toISOString().split('T')[0] + 'T' + hour;

      if (!hourlyData.has(period)) {
        hourlyData.set(period, { sum: 0, count: 0 });
      }

      const data = hourlyData.get(period)!;
      data.sum += price;
      data.count++;
    });

    return Array.from(hourlyData.entries()).map(([period, data]) => ({
      period,
      avgPrice: data.sum / data.count,
      volume: data.sum
    }));
  }

  private calculateDominanceChange(tld: string, currentShare: number): number {
    // Would need historical data to calculate actual change
    // For now, return a simple estimate
    return 0;
  }

  private getPatternDescription(patternType: string): string {
    const descriptions: { [key: string]: string } = {
      'numeric': 'Pure numeric domains (e.g., 123, 456)',
      'short': 'Short domains with 3 or fewer characters',
      'palindrome': 'Domains that read the same forwards and backwards',
      'repeating': 'Domains with repeating character patterns',
      'binary': 'Domains following binary number patterns'
    };

    return descriptions[patternType] || 'Unknown pattern type';
  }

  private calculateAlgorithmicScore(patternType: string): number {
    const scores: { [key: string]: number } = {
      'numeric': 85,
      'short': 90,
      'palindrome': 75,
      'repeating': 60,
      'binary': 70
    };

    return scores[patternType] || 50;
  }

  private calculateRarity(instances: number, totalEvents: number): number {
    return Math.max(0, 100 - (instances / totalEvents * 100));
  }

  private calculatePremiumPotential(totalValue: number, instances: number): number {
    const avgValue = totalValue / instances;
    return Math.min(avgValue * 100, 100);
  }

  private analyzeEvents(events: ProcessedEvent[]): void {
    // Emit significant trend events
    const significantTrends = events.filter(e => e.analytics.marketImpact === 'significant');

    if (significantTrends.length > 0) {
      this.emit('significant-trends', significantTrends);
    }
  }

  private calculateSeverity(actual: number, expected: number): AnomalyDetection['severity'] {
    const ratio = actual / expected;

    if (ratio > 3) return 'critical';
    if (ratio > 2) return 'high';
    if (ratio > 1.5) return 'medium';
    return 'low';
  }

  private identifyPotentialCauses(anomalyType: string, events: ProcessedEvent[]): string[] {
    const causes = [];

    if (anomalyType === 'price_spike') {
      causes.push('High-value domain sale', 'Market speculation', 'Whale activity');
    } else if (anomalyType === 'volume_surge') {
      causes.push('Market event', 'New trend emergence', 'Coordinated buying');
    }

    return causes;
  }

  private addAnomaly(anomaly: AnomalyDetection): void {
    this.anomalies.push(anomaly);

    // Keep only recent anomalies
    if (this.anomalies.length > this.MAX_ANOMALIES) {
      this.anomalies = this.anomalies
        .sort((a, b) => b.detectedAt.getTime() - a.detectedAt.getTime())
        .slice(0, this.MAX_ANOMALIES);
    }

    this.emit('anomaly', anomaly);
  }

  private calculatePatternStrength(dataPoints: Array<{ cycle: number; value: number }>): number {
    if (dataPoints.length < 2) return 0;

    const values = dataPoints.map(d => d.value);
    const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;

    return Math.min(Math.sqrt(variance) / mean * 100, 100);
  }

  private findPeaks(dataPoints: Array<{ cycle: number; value: number }>): number[] {
    const peaks = [];
    for (let i = 1; i < dataPoints.length - 1; i++) {
      if (dataPoints[i].value > dataPoints[i - 1].value && dataPoints[i].value > dataPoints[i + 1].value) {
        peaks.push(dataPoints[i].cycle);
      }
    }
    return peaks;
  }

  private findLows(dataPoints: Array<{ cycle: number; value: number }>): number[] {
    const lows = [];
    for (let i = 1; i < dataPoints.length - 1; i++) {
      if (dataPoints[i].value < dataPoints[i - 1].value && dataPoints[i].value < dataPoints[i + 1].value) {
        lows.push(dataPoints[i].cycle);
      }
    }
    return lows;
  }

  private cleanupOldData(): void {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days

    // Clean anomalies
    this.anomalies = this.anomalies.filter(a => a.detectedAt >= cutoff);

    // Clean expired forecasts
    const now = new Date();
    for (const [key, forecast] of this.forecasts.entries()) {
      if (forecast.validUntil <= now) {
        this.forecasts.delete(key);
      }
    }
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    this.cache.close();
    this.removeAllListeners();
    console.log('🧹 Trend Detection Engine cleanup completed');
  }
}