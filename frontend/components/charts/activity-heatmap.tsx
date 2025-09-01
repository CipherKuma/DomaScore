'use client'

import React, { useState, useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Calendar, Activity, TrendingUp, Clock } from 'lucide-react'
import { motion } from 'framer-motion'

interface ActivityDataPoint {
  date: string
  hour: number
  count: number
  volume: number
  intensity: number // 0-1 scale
}

interface ActivityHeatmapProps {
  domain: string
  className?: string
}

// Generate mock activity data for the last 30 days
const generateActivityData = (): ActivityDataPoint[] => {
  const data: ActivityDataPoint[] = []
  const now = new Date()

  // Generate data for last 30 days, 24 hours each
  for (let day = 29; day >= 0; day--) {
    const date = new Date(now.getTime() - day * 24 * 60 * 60 * 1000)
    const dateStr = date.toISOString().split('T')[0]

    for (let hour = 0; hour < 24; hour++) {
      // Create realistic activity patterns
      // Higher activity during business hours and weekends
      const isWeekend = date.getDay() === 0 || date.getDay() === 6
      const isBusinessHour = hour >= 9 && hour <= 17

      let baseActivity = 0.1
      if (isBusinessHour) baseActivity += 0.4
      if (isWeekend) baseActivity += 0.2
      if (hour >= 19 && hour <= 23) baseActivity += 0.3 // Evening activity

      // Add some randomness
      const randomFactor = Math.random() * 0.5
      const count = Math.floor((baseActivity + randomFactor) * 50)
      const volume = count * (Math.random() * 2 + 0.5)

      data.push({
        date: dateStr,
        hour,
        count,
        volume,
        intensity: Math.min(count / 40, 1) // Normalize to 0-1
      })
    }
  }

  return data
}

const getIntensityColor = (intensity: number) => {
  if (intensity === 0) return 'bg-gray-100 dark:bg-gray-800'
  if (intensity < 0.2) return 'bg-blue-100 dark:bg-blue-900/30'
  if (intensity < 0.4) return 'bg-blue-200 dark:bg-blue-800/50'
  if (intensity < 0.6) return 'bg-blue-400 dark:bg-blue-700/70'
  if (intensity < 0.8) return 'bg-blue-500 dark:bg-blue-600/80'
  return 'bg-blue-600 dark:bg-blue-500'
}

const getIntensityLabel = (intensity: number) => {
  if (intensity === 0) return 'No activity'
  if (intensity < 0.2) return 'Low activity'
  if (intensity < 0.4) return 'Moderate activity'
  if (intensity < 0.6) return 'High activity'
  if (intensity < 0.8) return 'Very high activity'
  return 'Peak activity'
}

const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({ domain, className = '' }) => {
  const [selectedView, setSelectedView] = useState<'day' | 'hour'>('day')
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  const activityData = useMemo(() => generateActivityData(), [])

  // Aggregate data by day for day view
  const dayData = useMemo(() => {
    const dayMap = new Map<string, { count: number; volume: number; intensity: number }>()

    activityData.forEach(item => {
      const existing = dayMap.get(item.date) || { count: 0, volume: 0, intensity: 0 }
      existing.count += item.count
      existing.volume += item.volume
      existing.intensity = Math.max(existing.intensity, item.intensity)
      dayMap.set(item.date, existing)
    })

    return Array.from(dayMap.entries()).map(([date, data]) => ({
      date,
      ...data,
      intensity: Math.min(data.count / 200, 1) // Normalize for daily view
    }))
  }, [activityData])

  // Get hourly data for selected date
  const hourlyData = useMemo(() => {
    if (!selectedDate) return []
    return activityData.filter(item => item.date === selectedDate)
  }, [activityData, selectedDate])

  const stats = useMemo(() => {
    const totalCount = dayData.reduce((sum, item) => sum + item.count, 0)
    const totalVolume = dayData.reduce((sum, item) => sum + item.volume, 0)
    const avgDaily = totalCount / dayData.length
    const peakDay = dayData.reduce((max, item) => item.count > max.count ? item : max, dayData[0])

    return {
      totalCount,
      totalVolume,
      avgDaily,
      peakDay: peakDay?.date,
      peakCount: peakDay?.count || 0
    }
  }, [dayData])

  const hours = Array.from({ length: 24 }, (_, i) => i)
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Activity Heatmap
            </CardTitle>
            <CardDescription>
              Transaction activity patterns for {domain}
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              variant={selectedView === 'day' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedView('day')}
            >
              <Calendar className="h-3 w-3 mr-1" />
              Daily
            </Button>
            <Button
              variant={selectedView === 'hour' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedView('hour')}
              disabled={!selectedDate}
            >
              <Clock className="h-3 w-3 mr-1" />
              Hourly
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Statistics */}
        <div className="grid grid-cols-4 gap-4 p-4 bg-muted/30 rounded-lg">
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">{stats.totalCount}</div>
            <div className="text-xs text-muted-foreground">Total Transactions</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-emerald-600">{stats.totalVolume.toFixed(1)}</div>
            <div className="text-xs text-muted-foreground">Total Volume (ETH)</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600">{stats.avgDaily.toFixed(1)}</div>
            <div className="text-xs text-muted-foreground">Avg Daily</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-amber-600">{stats.peakCount}</div>
            <div className="text-xs text-muted-foreground">Peak Day</div>
          </div>
        </div>

        <TooltipProvider>
          {selectedView === 'day' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">Last 30 Days</h4>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Less</span>
                  <div className="flex gap-1">
                    {[0, 0.2, 0.4, 0.6, 0.8, 1].map((intensity, i) => (
                      <div
                        key={i}
                        className={`w-3 h-3 rounded-sm ${getIntensityColor(intensity)}`}
                      />
                    ))}
                  </div>
                  <span>More</span>
                </div>
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-1">
                {/* Day headers */}
                {days.map(day => (
                  <div key={day} className="text-xs text-muted-foreground text-center py-2">
                    {day}
                  </div>
                ))}

                {/* Activity cells */}
                {dayData.map((item, index) => {
                  const date = new Date(item.date)
                  const dayOfWeek = date.getDay()

                  // Add empty cells for proper alignment
                  const emptyCells = index === 0 ? dayOfWeek : 0

                  return (
                    <React.Fragment key={item.date}>
                      {Array.from({ length: emptyCells }, (_, i) => (
                        <div key={`empty-${i}`} />
                      ))}
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <motion.div
                            className={`w-4 h-4 rounded-sm cursor-pointer ${getIntensityColor(item.intensity)}
                              ${selectedDate === item.date ? 'ring-2 ring-blue-500 ring-offset-1' : ''}
                              hover:ring-2 hover:ring-blue-400 hover:ring-offset-1 transition-all`}
                            onClick={() => {
                              setSelectedDate(selectedDate === item.date ? null : item.date)
                              if (selectedDate !== item.date) setSelectedView('hour')
                            }}
                            whileHover={{ scale: 1.2 }}
                            whileTap={{ scale: 0.9 }}
                          />
                        </TooltipTrigger>
                        <TooltipContent>
                          <div className="text-sm">
                            <div className="font-medium">
                              {date.toLocaleDateString('en-US', {
                                weekday: 'long',
                                month: 'short',
                                day: 'numeric'
                              })}
                            </div>
                            <div className="text-muted-foreground">
                              {item.count} transactions
                            </div>
                            <div className="text-muted-foreground">
                              {item.volume.toFixed(1)} ETH volume
                            </div>
                            <div className="text-muted-foreground">
                              {getIntensityLabel(item.intensity)}
                            </div>
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    </React.Fragment>
                  )
                })}
              </div>
            </div>
          ) : (
            // Hourly View
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">
                  Hourly Activity - {selectedDate && new Date(selectedDate).toLocaleDateString('en-US', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric'
                  })}
                </h4>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedView('day')
                    setSelectedDate(null)
                  }}
                >
                  Back to Daily
                </Button>
              </div>

              {/* Hour labels */}
              <div className="grid grid-cols-24 gap-1 mb-2">
                {hours.map(hour => (
                  <div key={hour} className="text-xs text-muted-foreground text-center">
                    {hour}
                  </div>
                ))}
              </div>

              {/* Hourly activity grid */}
              <div className="grid grid-cols-24 gap-1">
                {hourlyData.map(item => (
                  <Tooltip key={`${item.date}-${item.hour}`}>
                    <TooltipTrigger asChild>
                      <motion.div
                        className={`h-8 rounded-sm cursor-pointer ${getIntensityColor(item.intensity)}
                          hover:ring-2 hover:ring-blue-400 transition-all`}
                        whileHover={{ scale: 1.1 }}
                      />
                    </TooltipTrigger>
                    <TooltipContent>
                      <div className="text-sm">
                        <div className="font-medium">
                          {item.hour}:00 - {(item.hour + 1) % 24}:00
                        </div>
                        <div className="text-muted-foreground">
                          {item.count} transactions
                        </div>
                        <div className="text-muted-foreground">
                          {item.volume.toFixed(1)} ETH volume
                        </div>
                        <div className="text-muted-foreground">
                          {getIntensityLabel(item.intensity)}
                        </div>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>

              {/* Hour labels at bottom */}
              <div className="grid grid-cols-24 gap-1 text-xs text-muted-foreground">
                {[0, 6, 12, 18].map(hour => (
                  <div key={hour} className={`text-center ${hour === 0 ? 'col-start-1' : hour === 6 ? 'col-start-7' : hour === 12 ? 'col-start-13' : 'col-start-19'}`}>
                    {hour}:00
                  </div>
                ))}
              </div>
            </div>
          )}
        </TooltipProvider>

        {/* Activity Insights */}
        <div className="mt-6 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 rounded-lg">
          <h4 className="font-semibold mb-2 flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Activity Insights
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <strong>Peak Activity:</strong> Most transactions occur during business hours and weekends
            </div>
            <div>
              <strong>Pattern:</strong> Consistent daily activity with occasional spikes
            </div>
            <div>
              <strong>Volume Trend:</strong> Higher volume transactions in evening hours
            </div>
            <div>
              <strong>Growth:</strong> Activity trending upward over the past week
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default ActivityHeatmap