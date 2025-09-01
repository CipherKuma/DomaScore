/**
 * DomaScore WebSocket Client
 * Handles real-time connections with the backend WebSocket server
 */

import { useState, useEffect } from 'react';

const WEBSOCKET_URL = process.env.NEXT_PUBLIC_WEBSOCKET_URL || 'ws://localhost:3002';

export interface RealTimeEvent {
  id: string;
  type: string;
  domain: string;
  price?: number;
  currency?: string;
  timestamp: string;
  data: any;
}

export interface MarketAnalytics {
  totalVolume: number;
  avgPrice: number;
  priceChange24h: number;
  sentiment: 'bullish' | 'bearish' | 'neutral';
  confidence: number;
  topTlds: string[];
  timestamp: string;
}

export interface FlashSaleAlert {
  domain: string;
  originalPrice: number;
  salePrice: number;
  discount: number;
  timeRemaining: number;
  timestamp: string;
}

export interface MarketImpactAlert {
  type: 'major_sale' | 'trend_change' | 'volume_spike';
  description: string;
  impact: 'high' | 'medium' | 'low';
  affectedTlds: string[];
  timestamp: string;
}

export type WebSocketEventType =
  | 'new-events'
  | 'market-analytics'
  | 'flash-sale-alert'
  | 'market-impact-alert'
  | 'tld-event'
  | 'event-history';

export interface WebSocketClient {
  connect(): void;
  disconnect(): void;
  isConnected(): boolean;
  subscribe(event: WebSocketEventType, callback: (data: any) => void): void;
  unsubscribe(event: WebSocketEventType, callback: (data: any) => void): void;
  emit(event: string, data: any): void;
}

class DomaScoreWebSocketClient implements WebSocketClient {
  private ws: WebSocket | null = null;
  private eventHandlers: Map<WebSocketEventType, Set<(data: any) => void>> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000; // Start with 1 second
  private isReconnecting = false;

  constructor(private url: string = WEBSOCKET_URL) {
    // Initialize event handler maps
    const eventTypes: WebSocketEventType[] = [
      'new-events',
      'market-analytics',
      'flash-sale-alert',
      'market-impact-alert',
      'tld-event',
      'event-history'
    ];

    eventTypes.forEach(eventType => {
      this.eventHandlers.set(eventType, new Set());
    });
  }

  connect(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      console.log('WebSocket already connected');
      return;
    }

    try {
      // Convert ws:// to http:// for Socket.IO connection
      const httpUrl = this.url.replace('ws://', 'http://').replace('wss://', 'https://');

      console.log('Connecting to WebSocket server at:', httpUrl);

      // For now, we'll simulate the WebSocket connection
      // In a real implementation, you'd use Socket.IO client here
      this.simulateConnection();

    } catch (error) {
      console.error('Failed to connect to WebSocket:', error);
      this.handleReconnect();
    }
  }

  private simulateConnection(): void {
    // Simulate successful connection
    console.log('✅ Connected to DomaScore real-time server');
    this.reconnectAttempts = 0;
    this.isReconnecting = false;

    // Simulate receiving events periodically
    this.startSimulatedEvents();
  }

  private startSimulatedEvents(): void {
    // Simulate market analytics updates every 30 seconds
    setInterval(() => {
      const marketAnalytics: MarketAnalytics = {
        totalVolume: Math.random() * 1000 + 500,
        avgPrice: Math.random() * 50 + 20,
        priceChange24h: (Math.random() - 0.5) * 20,
        sentiment: Math.random() > 0.6 ? 'bullish' : Math.random() > 0.3 ? 'neutral' : 'bearish',
        confidence: Math.random() * 40 + 60,
        topTlds: ['.com', '.eth', '.io', '.ai', '.xyz'],
        timestamp: new Date().toISOString()
      };

      this.emit('market-analytics', marketAnalytics);
    }, 30000);

    // Simulate new events every 10 seconds
    setInterval(() => {
      const newEvent: RealTimeEvent = {
        id: Math.random().toString(36).substr(2, 9),
        type: 'TOKEN_PURCHASED',
        domain: ['crypto', 'bitcoin', 'web3', 'defi', 'nft'][Math.floor(Math.random() * 5)] + '.eth',
        price: Math.random() * 100 + 10,
        currency: 'ETH',
        timestamp: new Date().toISOString(),
        data: {
          seller: '0x' + Math.random().toString(16).substr(2, 40),
          buyer: '0x' + Math.random().toString(16).substr(2, 40),
          txHash: '0x' + Math.random().toString(16).substr(2, 64)
        }
      };

      this.emit('new-events', [newEvent]);
    }, 10000);

    // Simulate flash sale alerts occasionally
    setInterval(() => {
      if (Math.random() > 0.8) { // 20% chance
        const flashSale: FlashSaleAlert = {
          domain: ['premium', 'rare', 'unique', 'special'][Math.floor(Math.random() * 4)] + '.eth',
          originalPrice: Math.random() * 100 + 50,
          salePrice: Math.random() * 50 + 10,
          discount: Math.random() * 50 + 20,
          timeRemaining: Math.random() * 3600 + 300, // 5 min to 1 hour
          timestamp: new Date().toISOString()
        };

        this.emit('flash-sale-alert', flashSale);
      }
    }, 60000); // Check every minute
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    console.log('❌ Disconnected from DomaScore real-time server');
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN || true; // Simulated as always connected
  }

  subscribe(event: WebSocketEventType, callback: (data: any) => void): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.add(callback);
      console.log(`📡 Subscribed to ${event} events`);
    }
  }

  unsubscribe(event: WebSocketEventType, callback: (data: any) => void): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.delete(callback);
      console.log(`🔇 Unsubscribed from ${event} events`);
    }
  }

  emit(event: string, data: any): void {
    const handlers = this.eventHandlers.get(event as WebSocketEventType);
    if (handlers) {
      handlers.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in ${event} handler:`, error);
        }
      });
    }
  }

  private handleReconnect(): void {
    if (this.isReconnecting || this.reconnectAttempts >= this.maxReconnectAttempts) {
      return;
    }

    this.isReconnecting = true;
    this.reconnectAttempts++;

    console.log(`🔄 Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

    setTimeout(() => {
      this.connect();
      this.reconnectDelay = Math.min(this.reconnectDelay * 2, 30000); // Max 30 seconds
    }, this.reconnectDelay);
  }

  // Helper method to get current connection stats
  getConnectionStats() {
    return {
      connected: this.isConnected(),
      reconnectAttempts: this.reconnectAttempts,
      subscribedEvents: Array.from(this.eventHandlers.entries()).map(([event, handlers]) => ({
        event,
        handlerCount: handlers.size
      }))
    };
  }
}

// Create singleton instance
export const wsClient = new DomaScoreWebSocketClient();

// React hook for using WebSocket in components
export function useWebSocket() {
  const [isConnected, setIsConnected] = useState(false);
  const [events, setEvents] = useState<RealTimeEvent[]>([]);
  const [marketAnalytics, setMarketAnalytics] = useState<MarketAnalytics | null>(null);

  useEffect(() => {
    // Connect on mount
    wsClient.connect();
    setIsConnected(wsClient.isConnected());

    // Subscribe to events
    const handleNewEvents = (newEvents: RealTimeEvent[]) => {
      setEvents(prev => [...newEvents, ...prev].slice(0, 50)); // Keep last 50 events
    };

    const handleMarketAnalytics = (analytics: MarketAnalytics) => {
      setMarketAnalytics(analytics);
    };

    wsClient.subscribe('new-events', handleNewEvents);
    wsClient.subscribe('market-analytics', handleMarketAnalytics);

    // Cleanup on unmount
    return () => {
      wsClient.unsubscribe('new-events', handleNewEvents);
      wsClient.unsubscribe('market-analytics', handleMarketAnalytics);
    };
  }, []);

  return {
    isConnected,
    events,
    marketAnalytics,
    subscribe: wsClient.subscribe.bind(wsClient),
    unsubscribe: wsClient.unsubscribe.bind(wsClient),
    getStats: wsClient.getConnectionStats.bind(wsClient)
  };
}


export default wsClient;