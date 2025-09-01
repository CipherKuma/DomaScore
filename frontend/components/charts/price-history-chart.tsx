'use client'

import React, { useState, useEffect, useMemo } from 'react'
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
  Brush,
  ComposedChart,
  Bar
} from 'recharts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CalendarDays, TrendingUp, TrendingDown } from 'lucide-react'
import { motion } from 'framer-motion'

interface PriceDataPoint {
  timestamp: string
  price: number
  volume: number
  date: string
  change: number
  high: number
  low: number
}

interface PriceHistoryChartProps {
  domain: string
  className?: string
  height?: number
}

const timeframes = [
  { label: '24H', value: '24h', days: 1 },
  { label: '7D', value: '7d', days: 7 },
  { label: '30D', value: '30d', days: 30 },
  { label: '90D', value: '90d', days: 90 },
  { label: '1Y', value: '1y', days: 365 },
  { label: 'ALL', value: 'all', days: 1000 }
]

// Generate mock historical data
const generateMockData = (days: number, basePrice: number = 50): PriceDataPoint[] => {
  const data: PriceDataPoint[] = []
  const now = new Date()

  for (let i = days; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
    const dayProgress = (days - i) / days

    // Create realistic price movements with trend and volatility
    const trend = Math.sin(dayProgress * Math.PI * 2) * 0.3 + dayProgress * 0.5
    const volatility = (Math.random() - 0.5) * 0.4
    const price = basePrice * (1 + trend + volatility)

    const volume = Math.random() * 100 + 20
    const previousPrice = i === days ? price : data[data.length - 1]?.price || price
    const change = ((price - previousPrice) / previousPrice) * 100

    data.push({
      timestamp: date.toISOString(),
      price: Math.max(price, 5), // Minimum price
      volume,
      date: date.toISOString().split('T')[0],
      change,
      high: price * (1 + Math.random() * 0.05),
      low: price * (1 - Math.random() * 0.05)
    })
  }

  return data
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-background/95 backdrop-blur-sm border rounded-lg shadow-lg p-4 min-w-[200px]"
      >
        <p className="text-sm font-medium mb-2">
          {new Date(label).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          })}
        </p>
        <div className="space-y-1">
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground text-xs">Price:</span>
            <span className="font-bold">{data.price?.toFixed(3)} ETH</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground text-xs">Volume:</span>
            <span className="text-sm">{data.volume?.toFixed(1)} ETH</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground text-xs">Change:</span>
            <span className={`text-sm ${data.change >= 0 ? 'text-green-500' : 'text-red-500'}`}>
              {data.change >= 0 ? '+' : ''}{data.change?.toFixed(2)}%
            </span>
          </div>
        </div>
      </motion.div>
    )
  }
  return null
}

const PriceHistoryChart: React.FC<PriceHistoryChartProps> = ({
  domain,
  className = '',
  height = 400
}) => {
  const [selectedTimeframe, setSelectedTimeframe] = useState('30d')
  const [rawData, setRawData] = useState<PriceDataPoint[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Generate data based on timeframe
  const chartData = useMemo(() => {
    const timeframe = timeframes.find(t => t.value === selectedTimeframe)
    if (!timeframe) return []

    return generateMockData(timeframe.days, 45 + Math.random() * 30)
  }, [selectedTimeframe])

  // Calculate price statistics
  const stats = useMemo(() => {
    if (!chartData.length) return null

    const prices = chartData.map(d => d.price)
    const volumes = chartData.map(d => d.volume)
    const currentPrice = prices[prices.length - 1]
    const startPrice = prices[0]
    const change = ((currentPrice - startPrice) / startPrice) * 100
    const high = Math.max(...prices)
    const low = Math.min(...prices)
    const totalVolume = volumes.reduce((sum, vol) => sum + vol, 0)
    const avgVolume = totalVolume / volumes.length

    return {
      current: currentPrice,
      change,
      high,
      low,
      volume: totalVolume,
      avgVolume,
      isPositive: change >= 0
    }
  }, [chartData])

  useEffect(() => {
    setIsLoading(true)
    // Simulate API loading
    const timer = setTimeout(() => {
      setIsLoading(false)
    }, 800)
    return () => clearTimeout(timer)
  }, [selectedTimeframe])

  if (isLoading) {
    return (
      <Card className={className}>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Price History</CardTitle>
              <CardDescription>Loading chart data...</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="flex gap-2">
              {timeframes.map((tf) => (
                <div key={tf.value} className="h-8 w-12 bg-muted rounded"></div>
              ))}
            </div>
            <div className="h-80 bg-muted rounded"></div>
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
              <CalendarDays className="h-5 w-5" />
              Price History
            </CardTitle>
            <CardDescription>
              {domain} price trends and volume analysis
            </CardDescription>
          </div>
          {stats && (
            <div className="text-right">
              <div className="text-2xl font-bold">
                {stats.current.toFixed(3)} ETH
              </div>
              <div className={`flex items-center gap-1 text-sm ${
                stats.isPositive ? 'text-green-500' : 'text-red-500'
              }`}>
                {stats.isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {stats.isPositive ? '+' : ''}{stats.change.toFixed(2)}%
              </div>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Timeframe Selector */}
        <div className="flex gap-2 flex-wrap">
          {timeframes.map((timeframe) => (
            <Button
              key={timeframe.value}
              variant={selectedTimeframe === timeframe.value ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedTimeframe(timeframe.value)}
              className="h-8"
            >
              {timeframe.label}
            </Button>
          ))}
        </div>

        {/* Price Statistics */}
        {stats && (
          <div className="grid grid-cols-4 gap-4 p-4 bg-muted/30 rounded-lg">
            <div className="text-center">
              <div className="text-xs text-muted-foreground">HIGH</div>
              <div className="font-bold text-green-500">{stats.high.toFixed(3)}</div>
            </div>
            <div className="text-center">
              <div className="text-xs text-muted-foreground">LOW</div>
              <div className="font-bold text-red-500">{stats.low.toFixed(3)}</div>
            </div>
            <div className="text-center">
              <div className="text-xs text-muted-foreground">VOLUME</div>
              <div className="font-bold">{stats.volume.toFixed(0)}</div>
            </div>
            <div className="text-center">
              <div className="text-xs text-muted-foreground">AVG VOL</div>
              <div className="font-bold">{stats.avgVolume.toFixed(1)}</div>
            </div>
          </div>
        )}

        {/* Price Chart */}
        <div style={{ height: height }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
              <defs>
                <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.1}/>
                </linearGradient>
                <linearGradient id="volumeGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.6}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.1}/>
                </linearGradient>
              </defs>

              <XAxis
                dataKey="timestamp"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#6b7280' }}
                tickFormatter={(value) => {
                  const date = new Date(value)
                  if (selectedTimeframe === '24h') {
                    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
                  }
                  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                }}
              />

              <YAxis
                yAxisId="price"
                orientation="left"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#6b7280' }}
                tickFormatter={(value) => `${value.toFixed(2)}`}
              />

              <YAxis
                yAxisId="volume"
                orientation="right"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#6b7280' }}
                tickFormatter={(value) => `${value.toFixed(0)}`}
              />

              <Tooltip content={<CustomTooltip />} />

              {/* Volume bars */}
              <Bar
                yAxisId="volume"
                dataKey="volume"
                fill="url(#volumeGradient)"
                opacity={0.7}
                radius={[2, 2, 0, 0]}
              />

              {/* Price area */}
              <Area
                yAxisId="price"
                type="monotone"
                dataKey="price"
                stroke="#3b82f6"
                strokeWidth={2}
                fill="url(#priceGradient)"
                dot={false}
                activeDot={{
                  r: 4,
                  stroke: '#3b82f6',
                  strokeWidth: 2,
                  fill: 'white'
                }}
              />

              {/* Current price reference line */}
              {stats && (
                <ReferenceLine
                  yAxisId="price"
                  y={stats.current}
                  stroke="#6b7280"
                  strokeDasharray="5 5"
                  strokeOpacity={0.5}
                />
              )}

              {/* Brush for zooming (only for longer timeframes) */}
              {chartData.length > 50 && (
                <Brush
                  dataKey="timestamp"
                  height={30}
                  stroke="#3b82f6"
                  fill="#f1f5f9"
                  tickFormatter={(value) => {
                    const date = new Date(value)
                    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                  }}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Chart Legend */}
        <div className="flex items-center justify-center gap-6 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-blue-500 rounded"></div>
            <span>Price (ETH)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-emerald-500 rounded"></div>
            <span>Volume (ETH)</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default PriceHistoryChart