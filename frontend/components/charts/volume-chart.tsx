'use client'

import React, { useMemo } from 'react'
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
  ComposedChart
} from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { BarChart3, TrendingUp } from 'lucide-react'
import { motion } from 'framer-motion'

interface VolumeData {
  date: string
  volume: number
  transactions: number
  avgPrice: number
  change: number
}

interface VolumeChartProps {
  domain: string
  className?: string
  height?: number
}

// Generate mock volume data
const generateVolumeData = (): VolumeData[] => {
  const data: VolumeData[] = []
  const now = new Date()

  for (let i = 29; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
    const dayOfWeek = date.getDay()

    // Higher volume on weekdays
    const baseVolume = dayOfWeek === 0 || dayOfWeek === 6 ? 50 : 80
    const volume = baseVolume + Math.random() * 100
    const transactions = Math.floor(volume / 3 + Math.random() * 20)
    const avgPrice = 20 + Math.random() * 60
    const change = (Math.random() - 0.5) * 40

    data.push({
      date: date.toISOString().split('T')[0],
      volume: Math.round(volume),
      transactions,
      avgPrice: Math.round(avgPrice * 100) / 100,
      change: Math.round(change * 100) / 100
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
            weekday: 'short',
            month: 'short',
            day: 'numeric'
          })}
        </p>
        <div className="space-y-1">
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground text-xs">Volume:</span>
            <span className="font-bold">{data.volume} ETH</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground text-xs">Transactions:</span>
            <span className="text-sm">{data.transactions}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground text-xs">Avg Price:</span>
            <span className="text-sm">{data.avgPrice} ETH</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground text-xs">Change:</span>
            <span className={`text-sm ${data.change >= 0 ? 'text-green-500' : 'text-red-500'}`}>
              {data.change >= 0 ? '+' : ''}{data.change}%
            </span>
          </div>
        </div>
      </motion.div>
    )
  }
  return null
}

const VolumeChart: React.FC<VolumeChartProps> = ({
  domain,
  className = '',
  height = 300
}) => {
  const volumeData = useMemo(() => generateVolumeData(), [])

  const stats = useMemo(() => {
    const totalVolume = volumeData.reduce((sum, item) => sum + item.volume, 0)
    const totalTransactions = volumeData.reduce((sum, item) => sum + item.transactions, 0)
    const avgVolume = totalVolume / volumeData.length
    const maxVolume = Math.max(...volumeData.map(item => item.volume))
    const recentGrowth = volumeData.slice(-7).reduce((sum, item) => sum + item.volume, 0) /
                        volumeData.slice(-14, -7).reduce((sum, item) => sum + item.volume, 0) - 1

    return {
      totalVolume,
      totalTransactions,
      avgVolume,
      maxVolume,
      recentGrowth: recentGrowth * 100
    }
  }, [volumeData])

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Volume Analysis
            </CardTitle>
            <CardDescription>
              Trading volume trends for {domain}
            </CardDescription>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-blue-600">
              {stats.totalVolume.toLocaleString()}
            </div>
            <div className="text-sm text-muted-foreground">Total Volume (ETH)</div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Volume Statistics */}
        <div className="grid grid-cols-4 gap-4 p-4 bg-muted/30 rounded-lg">
          <div className="text-center">
            <div className="text-lg font-bold text-purple-600">{stats.avgVolume.toFixed(1)}</div>
            <div className="text-xs text-muted-foreground">Daily Avg</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-bold text-emerald-600">{stats.maxVolume}</div>
            <div className="text-xs text-muted-foreground">Peak Day</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-bold text-amber-600">{stats.totalTransactions}</div>
            <div className="text-xs text-muted-foreground">Total Txns</div>
          </div>
          <div className="text-center">
            <div className={`text-lg font-bold ${stats.recentGrowth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {stats.recentGrowth >= 0 ? '+' : ''}{stats.recentGrowth.toFixed(1)}%
            </div>
            <div className="text-xs text-muted-foreground">7d Growth</div>
          </div>
        </div>

        {/* Volume Chart */}
        <div style={{ height: height }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={volumeData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <defs>
                <linearGradient id="volumeGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.2}/>
                </linearGradient>
                <linearGradient id="transactionGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.6}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.1}/>
                </linearGradient>
              </defs>

              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#6b7280' }}
                tickFormatter={(value) => {
                  const date = new Date(value)
                  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                }}
              />

              <YAxis
                yAxisId="volume"
                orientation="left"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#6b7280' }}
                tickFormatter={(value) => `${value}`}
              />

              <YAxis
                yAxisId="transactions"
                orientation="right"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#6b7280' }}
                tickFormatter={(value) => `${value}`}
              />

              <Tooltip content={<CustomTooltip />} />

              {/* Volume bars */}
              <Bar
                yAxisId="volume"
                dataKey="volume"
                fill="url(#volumeGradient)"
                radius={[4, 4, 0, 0]}
                name="Volume (ETH)"
              />

              {/* Transaction count area */}
              <Area
                yAxisId="transactions"
                type="monotone"
                dataKey="transactions"
                stroke="#10b981"
                strokeWidth={2}
                fill="url(#transactionGradient)"
                dot={false}
                name="Transactions"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Volume Insights */}
        <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 rounded-lg">
          <h4 className="font-semibold mb-2 flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Volume Insights
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <strong>Peak Activity:</strong> Highest volumes typically occur mid-week
            </div>
            <div>
              <strong>Growth Trend:</strong> {stats.recentGrowth >= 0 ? 'Volume increasing' : 'Volume decreasing'} over past week
            </div>
            <div>
              <strong>Transaction Size:</strong> Average transaction size is {(stats.totalVolume / stats.totalTransactions).toFixed(2)} ETH
            </div>
            <div>
              <strong>Consistency:</strong> {stats.avgVolume > 100 ? 'High' : stats.avgVolume > 50 ? 'Moderate' : 'Low'} trading consistency
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default VolumeChart