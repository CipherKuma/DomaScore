'use client'

import React, { useMemo } from 'react'
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Legend
} from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Target, Star, TrendingUp } from 'lucide-react'
import { motion } from 'framer-motion'

interface RadarData {
  category: string
  domain: number
  market: number
  fullMark: 100
}

interface DomainRadarChartProps {
  domain: string
  scores?: {
    rarity: number
    premium: number
    brandability: number
    memorability: number
    pronunciation: number
    typing: number
  }
  className?: string
}

// Generate mock market average data for comparison
const generateMarketAverage = () => ({
  rarity: 45 + Math.random() * 20,
  premium: 40 + Math.random() * 25,
  brandability: 50 + Math.random() * 20,
  memorability: 55 + Math.random() * 15,
  pronunciation: 60 + Math.random() * 20,
  typing: 65 + Math.random() * 15
})

const DomainRadarChart: React.FC<DomainRadarChartProps> = ({
  domain,
  scores,
  className = ''
}) => {
  const marketAverage = useMemo(() => generateMarketAverage(), [])

  const radarData = useMemo(() => {
    if (!scores) {
      // Generate mock scores if none provided
      const mockScores = {
        rarity: 60 + Math.random() * 30,
        premium: 55 + Math.random() * 35,
        brandability: 70 + Math.random() * 25,
        memorability: 65 + Math.random() * 30,
        pronunciation: 75 + Math.random() * 20,
        typing: 80 + Math.random() * 15
      }
      scores = mockScores
    }

    return [
      { category: 'Rarity', domain: scores.rarity, market: marketAverage.rarity, fullMark: 100 },
      { category: 'Premium', domain: scores.premium, market: marketAverage.premium, fullMark: 100 },
      { category: 'Brandability', domain: scores.brandability, market: marketAverage.brandability, fullMark: 100 },
      { category: 'Memorability', domain: scores.memorability, market: marketAverage.memorability, fullMark: 100 },
      { category: 'Pronunciation', domain: scores.pronunciation, market: marketAverage.pronunciation, fullMark: 100 },
      { category: 'Typing', domain: scores.typing, market: marketAverage.typing, fullMark: 100 }
    ]
  }, [scores, marketAverage])

  const stats = useMemo(() => {
    const domainAvg = radarData.reduce((sum, item) => sum + item.domain, 0) / radarData.length
    const marketAvg = radarData.reduce((sum, item) => sum + item.market, 0) / radarData.length
    const advantage = domainAvg - marketAvg

    const strongestCategory = radarData.reduce((max, item) =>
      item.domain > max.domain ? item : max
    )

    const weakestCategory = radarData.reduce((min, item) =>
      item.domain < min.domain ? item : min
    )

    return {
      domainAvg,
      marketAvg,
      advantage,
      strongestCategory: strongestCategory.category,
      strongestScore: strongestCategory.domain,
      weakestCategory: weakestCategory.category,
      weakestScore: weakestCategory.domain
    }
  }, [radarData])

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5" />
              Score Breakdown
            </CardTitle>
            <CardDescription>
              Detailed analysis of {domain} vs market average
            </CardDescription>
          </div>
          <Badge
            variant={stats.advantage > 0 ? 'default' : 'secondary'}
            className={stats.advantage > 0 ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : ''}
          >
            {stats.advantage > 0 ? '+' : ''}{stats.advantage.toFixed(1)} vs Market
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Overall Statistics */}
        <div className="grid grid-cols-3 gap-4 p-4 bg-muted/30 rounded-lg">
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">{stats.domainAvg.toFixed(1)}</div>
            <div className="text-xs text-muted-foreground">Domain Score</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600">{stats.marketAvg.toFixed(1)}</div>
            <div className="text-xs text-muted-foreground">Market Average</div>
          </div>
          <div className="text-center">
            <div className={`text-2xl font-bold ${stats.advantage >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {stats.advantage >= 0 ? '+' : ''}{stats.advantage.toFixed(1)}
            </div>
            <div className="text-xs text-muted-foreground">Advantage</div>
          </div>
        </div>

        {/* Radar Chart */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
        >
          <ResponsiveContainer width="100%" height={350}>
            <RadarChart data={radarData} margin={{ top: 20, right: 80, bottom: 20, left: 80 }}>
              <PolarGrid
                gridType="polygon"
                stroke="#e2e8f0"
                className="dark:stroke-slate-700"
              />
              <PolarAngleAxis
                dataKey="category"
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickFormatter={(value) => value}
              />
              <PolarRadiusAxis
                domain={[0, 100]}
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                angle={0}
                tickFormatter={(value) => `${value}`}
              />

              {/* Market Average */}
              <Radar
                name="Market Average"
                dataKey="market"
                stroke="#94a3b8"
                fill="#94a3b8"
                fillOpacity={0.1}
                strokeWidth={2}
                dot={{ fill: '#94a3b8', strokeWidth: 2, r: 4 }}
              />

              {/* Domain Score */}
              <Radar
                name={domain}
                dataKey="domain"
                stroke="#3b82f6"
                fill="#3b82f6"
                fillOpacity={0.3}
                strokeWidth={3}
                dot={{ fill: '#3b82f6', strokeWidth: 2, r: 5 }}
              />

              <Legend
                wrapperStyle={{ paddingTop: '20px' }}
                iconType="circle"
              />
            </RadarChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Individual Score Details */}
        <div className="space-y-3">
          <h4 className="font-semibold flex items-center gap-2">
            <Star className="h-4 w-4" />
            Score Details
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {radarData.map((item, index) => (
              <motion.div
                key={item.category}
                className="flex items-center justify-between p-3 rounded-lg bg-muted/20"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${
                    item.domain > item.market ? 'bg-green-500' :
                    item.domain === item.market ? 'bg-yellow-500' : 'bg-red-500'
                  }`} />
                  <span className="text-sm font-medium">{item.category}</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-sm font-bold">{item.domain.toFixed(1)}</div>
                    <div className="text-xs text-muted-foreground">
                      vs {item.market.toFixed(1)}
                    </div>
                  </div>
                  <div className={`text-xs ${
                    item.domain > item.market ? 'text-green-500' :
                    item.domain === item.market ? 'text-yellow-500' : 'text-red-500'
                  }`}>
                    {item.domain > item.market ? '+' : ''}{(item.domain - item.market).toFixed(1)}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Performance Insights */}
        <div className="p-4 bg-gradient-to-r from-emerald-50 to-blue-50 dark:from-emerald-950/30 dark:to-blue-950/30 rounded-lg">
          <h4 className="font-semibold mb-2 flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Performance Insights
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <strong>Strongest Asset:</strong> {stats.strongestCategory} ({stats.strongestScore.toFixed(1)}/100)
            </div>
            <div>
              <strong>Improvement Area:</strong> {stats.weakestCategory} ({stats.weakestScore.toFixed(1)}/100)
            </div>
            <div>
              <strong>Market Position:</strong> {stats.advantage > 10 ? 'Well above' : stats.advantage > 0 ? 'Above' : stats.advantage > -10 ? 'Below' : 'Well below'} average
            </div>
            <div>
              <strong>Investment Grade:</strong> {stats.domainAvg > 80 ? 'Premium' : stats.domainAvg > 60 ? 'High Quality' : stats.domainAvg > 40 ? 'Standard' : 'Speculative'}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default DomainRadarChart