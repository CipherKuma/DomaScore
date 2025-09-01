'use client'

import React, { useState, useEffect, Suspense } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  ArrowLeft,
  TrendingUp,
  Activity,
  BarChart3,
  Radar,
  PieChart,
  Globe,
  Eye,
  Calendar,
  DollarSign,
  Sparkles,
  Target,
  Timer
} from 'lucide-react'
import { useWebSocket } from '@/lib/websocket-client'
import { api, type DomainValuation } from '@/lib/api-client'
import { toast } from 'sonner'

// Import chart components
import PriceHistoryChart from '@/components/charts/price-history-chart'
import ActivityHeatmap from '@/components/charts/activity-heatmap'
import SentimentPulse from '@/components/charts/sentiment-pulse'
import MarketTicker from '@/components/live-activity/market-ticker'
import VolumeChart from '@/components/charts/volume-chart'
import DomainRadarChart from '@/components/charts/radar-chart'
// import TLDDistributionChart from '@/components/charts/tld-distribution-chart'

interface DomainAnalytics {
  domain: string
  currentPrice: number
  priceChange24h: number
  volume24h: number
  marketCap: number
  holders: number
  transactions: number
  score: number
  rank: number
  lastUpdated: string
}

export default function DomainAnalyticsPage() {
  const params = useParams()
  const router = useRouter()
  const domainName = decodeURIComponent(params.name as string)

  const [domainData, setDomainData] = useState<DomainValuation | null>(null)
  const [analytics, setAnalytics] = useState<DomainAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('overview')

  const { isConnected: wsConnected, events: realTimeEvents, marketAnalytics } = useWebSocket()

  // Load domain data
  useEffect(() => {
    const loadDomainData = async () => {
      try {
        setLoading(true)

        // Get domain valuation
        const valuationResponse = await api.valuateDomain(domainName)
        if (valuationResponse.data) {
          setDomainData(valuationResponse.data)
        }

        // Mock analytics data (would come from API in real implementation)
        const mockAnalytics: DomainAnalytics = {
          domain: domainName,
          currentPrice: Math.random() * 100 + 20,
          priceChange24h: (Math.random() - 0.5) * 20,
          volume24h: Math.random() * 500 + 100,
          marketCap: Math.random() * 10000 + 5000,
          holders: Math.floor(Math.random() * 1000 + 100),
          transactions: Math.floor(Math.random() * 5000 + 500),
          score: Math.floor(Math.random() * 40 + 60),
          rank: Math.floor(Math.random() * 1000 + 1),
          lastUpdated: new Date().toISOString()
        }
        setAnalytics(mockAnalytics)

      } catch (error) {
        console.error('Failed to load domain data:', error)
        toast.error('Failed to load domain analytics')
      } finally {
        setLoading(false)
      }
    }

    if (domainName) {
      loadDomainData()
    }
  }, [domainName])

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-6xl mx-auto">
            {/* Loading skeleton */}
            <div className="animate-pulse">
              <div className="h-8 bg-muted rounded w-1/3 mb-8"></div>
              <div className="grid gap-6 md:grid-cols-4 mb-8">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-24 bg-muted rounded"></div>
                ))}
              </div>
              <div className="h-96 bg-muted rounded mb-6"></div>
              <div className="grid gap-6 md:grid-cols-2">
                <div className="h-64 bg-muted rounded"></div>
                <div className="h-64 bg-muted rounded"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">

          {/* Header */}
          <div className="flex items-center gap-4 mb-8">
            <Button
              variant="ghost"
              onClick={() => router.back()}
              className="gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-3">
                <Globe className="h-8 w-8 text-primary" />
                {domainName}
                <Badge variant="secondary" className="text-lg px-3 py-1">
                  Score: {analytics?.score || 0}
                </Badge>
              </h1>
              <p className="text-muted-foreground mt-1">
                Comprehensive analytics and market insights
              </p>
            </div>
          </div>

          {/* Key Metrics */}
          <div className="grid gap-6 md:grid-cols-4 mb-8">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Current Price</p>
                    <p className="text-2xl font-bold">
                      {analytics?.currentPrice.toFixed(2)} ETH
                    </p>
                  </div>
                  <DollarSign className="h-8 w-8 text-green-500" />
                </div>
                <div className={`text-sm mt-2 ${
                  (analytics?.priceChange24h || 0) >= 0 ? 'text-green-500' : 'text-red-500'
                }`}>
                  {(analytics?.priceChange24h || 0) >= 0 ? '+' : ''}{analytics?.priceChange24h.toFixed(2)}% (24h)
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">24h Volume</p>
                    <p className="text-2xl font-bold">
                      {analytics?.volume24h.toFixed(0)} ETH
                    </p>
                  </div>
                  <Activity className="h-8 w-8 text-blue-500" />
                </div>
                <div className="text-sm text-muted-foreground mt-2">
                  {analytics?.transactions} transactions
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Market Rank</p>
                    <p className="text-2xl font-bold">
                      #{analytics?.rank}
                    </p>
                  </div>
                  <Target className="h-8 w-8 text-purple-500" />
                </div>
                <div className="text-sm text-muted-foreground mt-2">
                  {analytics?.holders} holders
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Live Status</p>
                    <p className="text-lg font-bold flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${wsConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
                      {wsConnected ? 'Connected' : 'Offline'}
                    </p>
                  </div>
                  <Sparkles className="h-8 w-8 text-amber-500" />
                </div>
                <div className="text-sm text-muted-foreground mt-2">
                  Real-time data
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Analytics Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className="grid w-full grid-cols-6">
              <TabsTrigger value="overview" className="gap-2">
                <Eye className="h-4 w-4" />
                Overview
              </TabsTrigger>
              <TabsTrigger value="price" className="gap-2">
                <TrendingUp className="h-4 w-4" />
                Price
              </TabsTrigger>
              <TabsTrigger value="activity" className="gap-2">
                <Activity className="h-4 w-4" />
                Activity
              </TabsTrigger>
              <TabsTrigger value="sentiment" className="gap-2">
                <Radar className="h-4 w-4" />
                Sentiment
              </TabsTrigger>
              <TabsTrigger value="market" className="gap-2">
                <BarChart3 className="h-4 w-4" />
                Market
              </TabsTrigger>
              <TabsTrigger value="insights" className="gap-2">
                <Sparkles className="h-4 w-4" />
                AI Insights
              </TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <DomainRadarChart
                  domain={domainName}
                  scores={domainData?.scores}
                />

                <MarketTicker
                  events={realTimeEvents}
                  isConnected={wsConnected}
                />
              </div>
            </TabsContent>

            {/* Price Tab */}
            <TabsContent value="price" className="space-y-6">
              <PriceHistoryChart domain={domainName} height={400} />
            </TabsContent>

            {/* Activity Tab */}
            <TabsContent value="activity" className="space-y-6">
              <ActivityHeatmap domain={domainName} />
            </TabsContent>

            {/* Sentiment Tab */}
            <TabsContent value="sentiment" className="space-y-6">
              <SentimentPulse domain={domainName} size={350} />
            </TabsContent>

            {/* Market Tab */}
            <TabsContent value="market" className="space-y-6">
              <VolumeChart domain={domainName} height={350} />

              <div className="grid gap-6 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Market Comparison</CardTitle>
                    <CardDescription>Similar domains performance</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {[
                        { name: `similar.${domainName.split('.')[1] || 'eth'}`, price: '42.3 ETH', change: '+15.2%', score: 87 },
                        { name: `related.${domainName.split('.')[1] || 'eth'}`, price: '38.1 ETH', change: '+12.8%', score: 82 },
                        { name: `variant.${domainName.split('.')[1] || 'eth'}`, price: '35.7 ETH', change: '+8.4%', score: 79 },
                        { name: `alternate.${domainName.split('.')[1] || 'eth'}`, price: '41.9 ETH', change: '+18.1%', score: 85 }
                      ].map((item, index) => (
                        <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                          <div>
                            <div className="font-medium">{item.name}</div>
                            <div className="text-sm text-muted-foreground">Score: {item.score}</div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold">{item.price}</div>
                            <div className="text-sm text-green-500">{item.change}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Market Trends</CardTitle>
                    <CardDescription>Price movement patterns</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex justify-between items-center p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg">
                        <div className="flex items-center gap-2">
                          <TrendingUp className="h-4 w-4 text-emerald-600" />
                          <span className="text-sm font-medium">Bullish Trend</span>
                        </div>
                        <span className="text-sm text-emerald-600">+24.5%</span>
                      </div>
                      <div className="flex justify-between items-center p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg">
                        <div className="flex items-center gap-2">
                          <Activity className="h-4 w-4 text-blue-600" />
                          <span className="text-sm font-medium">High Volume</span>
                        </div>
                        <span className="text-sm text-blue-600">↑ 187%</span>
                      </div>
                      <div className="flex justify-between items-center p-3 bg-purple-50 dark:bg-purple-950/30 rounded-lg">
                        <div className="flex items-center gap-2">
                          <Star className="h-4 w-4 text-purple-600" />
                          <span className="text-sm font-medium">Quality Score</span>
                        </div>
                        <span className="text-sm text-purple-600">Above Avg</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* AI Insights Tab */}
            <TabsContent value="insights" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>AI-Powered Insights</CardTitle>
                  <CardDescription>Machine learning predictions and recommendations</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="p-4 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30 rounded-lg">
                      <h4 className="font-semibold mb-2">Price Prediction</h4>
                      <p className="text-sm text-muted-foreground">
                        Based on historical data and market trends, this domain is predicted to appreciate by 15-25% in the next 30 days.
                      </p>
                    </div>
                    <div className="p-4 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30 rounded-lg">
                      <h4 className="font-semibold mb-2">Investment Score</h4>
                      <p className="text-sm text-muted-foreground">
                        High-quality domain with strong brandability and memorability scores. Recommended for long-term holding.
                      </p>
                    </div>
                    <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 rounded-lg">
                      <h4 className="font-semibold mb-2">Market Opportunity</h4>
                      <p className="text-sm text-muted-foreground">
                        Similar domains in this category have shown 40% average growth. Consider diversifying with related domains.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

        </div>
      </div>
    </div>
  )
}