'use client'

import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { DollarSign, TrendingUp, TrendingDown, Activity, Clock } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { type RealTimeEvent } from '@/lib/websocket-client'

interface MarketTickerProps {
  events: RealTimeEvent[]
  isConnected: boolean
  className?: string
}

const TransactionItem = ({ event, index }: { event: RealTimeEvent; index: number }) => {
  const isPositive = (event.price || 0) > 50 // Arbitrary threshold for demonstration
  const timeAgo = Math.floor((Date.now() - new Date(event.timestamp).getTime()) / 1000)

  return (
    <motion.div
      key={event.id}
      className="flex-shrink-0 flex items-center gap-3 px-4 py-2 bg-muted/30 rounded-lg border"
      initial={{ opacity: 0, x: 100 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -100 }}
      transition={{ delay: index * 0.1 }}
    >
      <div className={`w-3 h-3 rounded-full ${isPositive ? 'bg-green-500' : 'bg-blue-500'} animate-pulse`} />

      <div className="flex items-center gap-2">
        <DollarSign className="h-4 w-4 text-muted-foreground" />
        <span className="font-medium text-sm">{event.domain}</span>
      </div>

      <div className="flex items-center gap-1">
        {isPositive ? (
          <TrendingUp className="h-3 w-3 text-green-500" />
        ) : (
          <TrendingDown className="h-3 w-3 text-red-500" />
        )}
        <span className={`text-sm font-bold ${isPositive ? 'text-green-600' : 'text-blue-600'}`}>
          {event.price?.toFixed(2)} {event.currency || 'ETH'}
        </span>
      </div>

      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <Clock className="h-3 w-3" />
        <span>{timeAgo < 60 ? `${timeAgo}s` : `${Math.floor(timeAgo / 60)}m`}</span>
      </div>

      <Badge variant="outline" className="text-xs">
        {event.type.replace('_', ' ').toLowerCase()}
      </Badge>
    </motion.div>
  )
}

const MarketTicker: React.FC<MarketTickerProps> = ({
  events,
  isConnected,
  className = ''
}) => {
  const [displayEvents, setDisplayEvents] = useState<RealTimeEvent[]>([])

  useEffect(() => {
    // Keep only the latest 20 events for performance
    setDisplayEvents(events.slice(0, 20))
  }, [events])

  if (!isConnected) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Live Transaction Feed
          </CardTitle>
          <CardDescription>Real-time domain transactions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>Not connected to live data</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Live Transaction Feed
            </CardTitle>
            <CardDescription>
              Real-time domain transactions - {displayEvents.length} recent events
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            <span className="text-xs text-muted-foreground">Live</span>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {displayEvents.length > 0 ? (
          <div className="space-y-3 max-h-96 overflow-y-auto">
            <AnimatePresence mode="popLayout">
              {displayEvents.map((event, index) => (
                <TransactionItem key={event.id} event={event} index={index} />
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <div className="flex items-center justify-center gap-2 mb-2">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse" />
              <Activity className="h-6 w-6 opacity-50" />
            </div>
            <p>Waiting for live transactions...</p>
            <p className="text-sm">New transactions will appear here in real-time</p>
          </div>
        )}

        {/* Statistics footer */}
        {displayEvents.length > 0 && (
          <div className="mt-6 pt-4 border-t">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-lg font-bold text-blue-600">{displayEvents.length}</div>
                <div className="text-xs text-muted-foreground">Recent Transactions</div>
              </div>
              <div>
                <div className="text-lg font-bold text-emerald-600">
                  {displayEvents.reduce((sum, event) => sum + (event.price || 0), 0).toFixed(1)}
                </div>
                <div className="text-xs text-muted-foreground">Total Volume (ETH)</div>
              </div>
              <div>
                <div className="text-lg font-bold text-purple-600">
                  {(displayEvents.reduce((sum, event) => sum + (event.price || 0), 0) / displayEvents.length).toFixed(2)}
                </div>
                <div className="text-xs text-muted-foreground">Avg Price (ETH)</div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default MarketTicker