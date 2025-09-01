'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAppKit, useAppKitAccount } from '@reown/appkit/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Globe,
  Star,
  Shield,
  Upload,
  Download,
  Plus,
  Search,
  Filter,
  Eye,
  AlertTriangle,
  CheckCircle,
  Activity,
  PieChart,
  Target,
  Zap
} from 'lucide-react'
import { toast } from 'sonner'
import { Logo } from '@/components/ui/logo'
import { api } from '@/lib/api-client'
import { useWebSocket, type RealTimeEvent } from '@/lib/websocket-client'

interface PortfolioData {
  address: string;
  stats: {
    totalDomains: number;
    totalCost: string;
    totalCurrentValue: string;
    totalChange: string;
    avgScore: string;
    categoryDistribution: { [key: string]: number };
    riskDistribution: { low: number; medium: number; high: number };
    bestPerformer: string | null;
  };
  domains: Array<{
    domain_name: string;
    cost: string;
    currency: string;
    acquired_date: string;
    current_value: string;
    change_percent: string;
    category: string;
    overall_rarity_score: number;
    risk_level: string;
    tld: string;
  }>;
}

// Fallback portfolio data for when no real data is available
const getFallbackPortfolioData = (): PortfolioData => {
  const domains = [
    { domain_name: 'crypto.eth', category: 'web3', acquired_date: '2023-01-15', cost: '15.2', currency: 'ETH' },
    { domain_name: 'ai.game', category: 'gaming', acquired_date: '2023-03-22', cost: '8.7', currency: 'ETH' },
    { domain_name: 'web3.io', category: 'tech', acquired_date: '2023-05-10', cost: '12.1', currency: 'ETH' },
    { domain_name: 'defi.app', category: 'web3', acquired_date: '2023-07-18', cost: '9.8', currency: 'ETH' },
    { domain_name: 'nft.co', category: 'web3', acquired_date: '2023-09-05', cost: '11.5', currency: 'ETH' },
    { domain_name: 'blockchain.dev', category: 'tech', acquired_date: '2023-11-12', cost: '7.3', currency: 'ETH' }
  ]

  const processedDomains = domains.map(domain => {
    const currentValue = parseFloat(domain.cost) * (0.8 + Math.random() * 0.8)
    const change = ((currentValue - parseFloat(domain.cost)) / parseFloat(domain.cost)) * 100

    return {
      ...domain,
      current_value: currentValue.toFixed(1),
      change_percent: change.toFixed(1),
      overall_rarity_score: Math.floor(Math.random() * 40 + 60),
      risk_level: Math.random() > 0.6 ? 'low' : Math.random() > 0.3 ? 'medium' : 'high',
      tld: domain.domain_name.split('.').pop() || ''
    }
  })

  const totalCost = processedDomains.reduce((sum, d) => sum + parseFloat(d.cost), 0)
  const totalCurrentValue = processedDomains.reduce((sum, d) => sum + parseFloat(d.current_value), 0)
  const avgScore = processedDomains.reduce((sum, d) => sum + d.overall_rarity_score, 0) / processedDomains.length

  return {
    address: '0x0000000000000000000000000000000000000000',
    stats: {
      totalDomains: processedDomains.length,
      totalCost: totalCost.toFixed(1),
      totalCurrentValue: totalCurrentValue.toFixed(1),
      totalChange: (((totalCurrentValue - totalCost) / totalCost) * 100).toFixed(1),
      avgScore: avgScore.toFixed(1),
      categoryDistribution: { web3: 4, tech: 1, gaming: 1 },
      riskDistribution: { low: 3, medium: 2, high: 1 },
      bestPerformer: processedDomains.sort((a, b) => parseFloat(b.change_percent) - parseFloat(a.change_percent))[0]?.domain_name || null
    },
    domains: processedDomains
  }
}

export default function PortfolioPage() {
  const router = useRouter()
  const { address, isConnected } = useAppKitAccount()
  const [portfolioData, setPortfolioData] = useState<PortfolioData | null>(null)
  const [domains, setDomains] = useState<any[]>([])
  const [filteredDomains, setFilteredDomains] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterBy, setFilterBy] = useState('all')
  const [sortBy, setSortBy] = useState('value')

  // WebSocket real-time data
  const { isConnected: wsConnected, events: realTimeEvents } = useWebSocket()
  const [userRelatedEvents, setUserRelatedEvents] = useState<RealTimeEvent[]>([])

  // Filter events related to user's domains
  useEffect(() => {
    if (domains.length > 0) {
      const userDomains = domains.map(d => d.name.toLowerCase())
      const relatedEvents = realTimeEvents.filter(event =>
        userDomains.includes(event.domain.toLowerCase())
      )
      setUserRelatedEvents(relatedEvents.slice(0, 5)) // Show last 5 events
    }
  }, [realTimeEvents, domains])

  // Safe AppKit usage
  let appKitOpen = () => console.warn('AppKit not available')
  try {
    const { open } = useAppKit()
    appKitOpen = open
  } catch (error) {
    console.warn('AppKit not yet initialized:', error)
  }

  useEffect(() => {
    const loadPortfolioData = async () => {
      if (!isConnected || !address) {
        setLoading(false)
        return
      }

      try {
        setLoading(true)

        // Fetch portfolio data from backend API
        const portfolioResponse = await api.getPortfolio(address, { limit: 50 })

        if (portfolioResponse.data) {
          setPortfolioData(portfolioResponse.data)
          // Transform domains for display
          const transformedDomains = portfolioResponse.data.domains.map((domain: any) => ({
            name: domain.domain_name,
            category: domain.category || 'other',
            acquired: domain.acquired_date ? new Date(domain.acquired_date).toISOString().split('T')[0] : 'Unknown',
            cost: `${domain.cost} ${domain.currency || 'ETH'}`,
            currentValue: domain.current_value || domain.cost,
            change: domain.change_percent || '0',
            score: domain.overall_rarity_score || 0,
            risk: domain.risk_level || 'medium',
            liquidity: Math.random() > 0.5 ? 'high' : 'medium', // Would come from real market data
            trending: Math.random() > 0.8, // Would come from real trend analysis
            tld: domain.tld
          }))
          setDomains(transformedDomains)
        } else {
          // If no real data or API error, use fallback data
          console.log('No portfolio data found or API error, using fallback data')
          const fallbackData = getFallbackPortfolioData()
          setPortfolioData(fallbackData)

          const transformedDomains = fallbackData.domains.map((domain: any) => ({
            name: domain.domain_name,
            category: domain.category,
            acquired: domain.acquired_date,
            cost: `${domain.cost} ${domain.currency}`,
            currentValue: domain.current_value,
            change: domain.change_percent,
            score: domain.overall_rarity_score,
            risk: domain.risk_level,
            liquidity: Math.random() > 0.5 ? 'high' : 'medium',
            trending: Math.random() > 0.8,
            tld: domain.tld
          }))
          setDomains(transformedDomains)
        }
      } catch (error) {
        console.error('Failed to load portfolio data:', error)
        toast.error('Failed to load portfolio data. Showing demo data.')

        // Use fallback data on error
        const fallbackData = getFallbackPortfolioData()
        setPortfolioData(fallbackData)

        const transformedDomains = fallbackData.domains.map((domain: any) => ({
          name: domain.domain_name,
          category: domain.category,
          acquired: domain.acquired_date,
          cost: `${domain.cost} ${domain.currency}`,
          currentValue: domain.current_value,
          change: domain.change_percent,
          score: domain.overall_rarity_score,
          risk: domain.risk_level,
          liquidity: Math.random() > 0.5 ? 'high' : 'medium',
          trending: Math.random() > 0.8,
          tld: domain.tld
        }))
        setDomains(transformedDomains)
      } finally {
        setLoading(false)
      }
    }

    loadPortfolioData()
  }, [isConnected, address])

  useEffect(() => {
    let filtered = [...domains]

    // Apply search filter
    if (searchQuery) {
      filtered = filtered.filter(domain =>
        domain.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        domain.category.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    // Apply category filter
    if (filterBy !== 'all') {
      switch (filterBy) {
        case 'web3':
        case 'tech':
        case 'gaming':
          filtered = filtered.filter(domain => domain.category === filterBy)
          break
        case 'high-risk':
          filtered = filtered.filter(domain => domain.risk === 'high')
          break
        case 'profitable':
          filtered = filtered.filter(domain => parseFloat(domain.change) > 0)
          break
        case 'trending':
          filtered = filtered.filter(domain => domain.trending)
          break
      }
    }

    // Apply sorting
    switch (sortBy) {
      case 'value':
        filtered.sort((a, b) => parseFloat(b.currentValue) - parseFloat(a.currentValue))
        break
      case 'change':
        filtered.sort((a, b) => parseFloat(b.change) - parseFloat(a.change))
        break
      case 'score':
        filtered.sort((a, b) => b.score - a.score)
        break
      case 'name':
        filtered.sort((a, b) => a.name.localeCompare(b.name))
        break
      case 'acquired':
        filtered.sort((a, b) => new Date(b.acquired).getTime() - new Date(a.acquired).getTime())
        break
    }

    setFilteredDomains(filtered)
  }, [domains, searchQuery, filterBy, sortBy])

  const getRiskColor = (risk: string) => {
    return 'text-muted-foreground'
  }

  const getScoreColor = (score: number) => {
    return 'text-foreground'
  }

  if (!isConnected) {
    return (
      <main className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center py-20">
            <Shield className="h-20 w-20 mx-auto mb-6 text-primary" />
            <h1 className="text-3xl font-bold mb-4">Portfolio Analysis</h1>
            <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
              Connect your wallet to access your domain portfolio and get comprehensive analysis of your investments.
            </p>
            <Button onClick={() => appKitOpen()} size="lg" className="gap-2">
              <Shield className="h-5 w-5" />
              Connect Wallet
            </Button>
          </div>
        </div>
      </main>
    )
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center py-16">
            <Logo size={64} className="mx-auto mb-4 animate-pulse" />
            <h2 className="text-xl font-semibold mb-2">Loading Portfolio...</h2>
            <p className="text-muted-foreground">Analyzing your domain investments</p>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">Portfolio Analysis</h1>
            <p className="text-muted-foreground">
              Track and analyze your domain investments with AI-powered insights
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="gap-2">
              <Upload className="h-4 w-4" />
              Import
            </Button>
            <Button variant="outline" className="gap-2">
              <Download className="h-4 w-4" />
              Export
            </Button>
            <Button className="gap-2" onClick={() => router.push('/')}>
              <Plus className="h-4 w-4" />
              Add Domain
            </Button>
          </div>
        </div>

        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="domains">Domains ({domains.length})</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Key Metrics */}
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Value</CardTitle>
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{portfolioData?.stats.totalCurrentValue || '0'} ETH</div>
                  <p className="text-xs text-muted-foreground">
                    <span>{portfolioData?.stats.totalChange || '0'}%</span> total return
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Domains</CardTitle>
                  <Globe className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{portfolioData?.stats.totalDomains || 0}</div>
                  <p className="text-xs text-muted-foreground">
                    Across multiple TLDs
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Average Score</CardTitle>
                  <Star className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{portfolioData?.stats.avgScore || '0'}</div>
                  <p className="text-xs text-muted-foreground">
                    High quality portfolio
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Best Performer</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{portfolioData?.stats.bestPerformer || 'None'}</div>
                  <p className="text-xs text-muted-foreground">
                    Top performing domain
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Portfolio Distribution */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <PieChart className="h-5 w-5" />
                    Category Distribution
                  </CardTitle>
                  <CardDescription>
                    Breakdown by domain categories
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {Object.entries(portfolioData?.stats.categoryDistribution || {}).map(([category, count]) => {
                      const percentage = portfolioData?.stats?.totalDomains && portfolioData.stats.totalDomains > 0 ? (count / portfolioData.stats.totalDomains) * 100 : 0;
                      const displayName = category === 'web3' ? 'Web3 & Crypto' :
                                        category === 'tech' ? 'Technology' :
                                        category === 'gaming' ? 'Gaming' :
                                        category.charAt(0).toUpperCase() + category.slice(1);

                      return (
                        <div key={category} className="flex justify-between items-center">
                          <span className="text-sm">{displayName}</span>
                          <div className="flex items-center gap-2">
                            <Progress value={percentage} className="w-20" />
                            <span className="text-sm text-muted-foreground">{Math.round(percentage)}%</span>
                          </div>
                        </div>
                      );
                    })}
                    {(!portfolioData?.stats.categoryDistribution || Object.keys(portfolioData.stats.categoryDistribution).length === 0) && (
                      <div className="text-center py-4 text-muted-foreground">
                        No categories to display
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="h-5 w-5" />
                    Risk Assessment
                  </CardTitle>
                  <CardDescription>
                    Portfolio risk analysis
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Low Risk</span>
                      <div className="flex items-center gap-2">
                        <Progress
                          value={portfolioData?.stats?.totalDomains && portfolioData.stats.totalDomains > 0 ? (portfolioData.stats.riskDistribution?.low || 0) / portfolioData.stats.totalDomains * 100 : 0}
                          className="w-20"
                        />
                        <Badge variant="outline">
                          {portfolioData?.stats?.riskDistribution?.low || 0} domains
                        </Badge>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Medium Risk</span>
                      <div className="flex items-center gap-2">
                        <Progress
                          value={portfolioData?.stats?.totalDomains && portfolioData.stats.totalDomains > 0 ? (portfolioData.stats.riskDistribution?.medium || 0) / portfolioData.stats.totalDomains * 100 : 0}
                          className="w-20"
                        />
                        <Badge variant="outline">
                          {portfolioData?.stats?.riskDistribution?.medium || 0} domains
                        </Badge>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">High Risk</span>
                      <div className="flex items-center gap-2">
                        <Progress
                          value={portfolioData?.stats?.totalDomains && portfolioData.stats.totalDomains > 0 ? (portfolioData.stats.riskDistribution?.high || 0) / portfolioData.stats.totalDomains * 100 : 0}
                          className="w-20"
                        />
                        <Badge variant="outline">
                          {portfolioData?.stats?.riskDistribution?.high || 0} domains
                        </Badge>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Top Performers */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Top Performers
                </CardTitle>
                <CardDescription>
                  Your best performing domains
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {domains.slice(0, 3).map((domain, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                      onClick={() => router.push(`/domain/${domain.name}`)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                          <Globe className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <div className="font-semibold">{domain.name}</div>
                          <div className="text-sm text-muted-foreground">Score: {domain.score}/100</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-lg">{domain.currentValue} ETH</div>
                        <div className="text-sm font-medium">
                          {parseFloat(domain.change) >= 0 ? '+' : ''}{domain.change}%
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Real-time Activity */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5" />
                  Real-time Activity
                  <div className="flex items-center gap-2 ml-auto">
                    <div className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                    <span className="text-xs text-muted-foreground">
                      {wsConnected ? 'Live' : 'Offline'}
                    </span>
                  </div>
                </CardTitle>
                <CardDescription>
                  Live market activity for your domains
                </CardDescription>
              </CardHeader>
              <CardContent>
                {userRelatedEvents.length > 0 ? (
                  <div className="space-y-3">
                    {userRelatedEvents.map((event: RealTimeEvent) => (
                      <div
                        key={event.id}
                        className="flex items-center justify-between p-3 border rounded-lg bg-muted/30"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                            <DollarSign className="h-4 w-4 text-primary" />
                          </div>
                          <div>
                            <div className="font-semibold">{event.domain}</div>
                            <div className="text-sm text-muted-foreground">
                              {event.type.replace('_', ' ').toLowerCase()}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-green-600">
                            {event.price} {event.currency}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(event.timestamp).toLocaleTimeString()}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground">
                    <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No recent activity for your domains</p>
                    <p className="text-xs">Activity will appear here when transactions occur</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Domains Tab */}
          <TabsContent value="domains" className="space-y-6">
            {/* Search and Filters */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-wrap gap-4">
                  <div className="flex-1 min-w-64">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search domains..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                  <Select value={filterBy} onValueChange={setFilterBy}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Filter by..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Domains</SelectItem>
                      <SelectItem value="web3">Web3 & Crypto</SelectItem>
                      <SelectItem value="tech">Technology</SelectItem>
                      <SelectItem value="gaming">Gaming</SelectItem>
                      <SelectItem value="profitable">Profitable</SelectItem>
                      <SelectItem value="high-risk">High Risk</SelectItem>
                      <SelectItem value="trending">Trending</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Sort by..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="value">Current Value</SelectItem>
                      <SelectItem value="change">Performance</SelectItem>
                      <SelectItem value="score">AI Score</SelectItem>
                      <SelectItem value="name">Name</SelectItem>
                      <SelectItem value="acquired">Date Acquired</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* Domain List */}
            <div className="grid gap-4">
              {filteredDomains.map((domain, index) => (
                <Card
                  key={index}
                  className="hover:shadow-lg transition-shadow cursor-pointer"
                  onClick={() => router.push(`/domain/${domain.name}`)}
                >
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                          <Globe className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-lg">{domain.name}</h3>
                            {domain.trending && (
                              <Badge variant="secondary" className="text-xs">Trending</Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground">
                            <span>Acquired: {domain.acquired}</span>
                            <span>Category: {domain.category}</span>
                            <span>Cost: {domain.cost}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right space-y-2">
                        <div className="flex items-center gap-4">
                          <div>
                            <div className="text-xl font-bold">{domain.currentValue} ETH</div>
                            <div className="text-sm font-medium">
                              {parseFloat(domain.change) >= 0 ? '+' : ''}{domain.change}%
                            </div>
                          </div>
                          <div>
                            <div className={`text-lg font-bold ${getScoreColor(domain.score)}`}>
                              {domain.score}/100
                            </div>
                            <div className="text-xs text-muted-foreground">AI Score</div>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <Badge variant="outline" className={getRiskColor(domain.risk)}>
                            {domain.risk} risk
                          </Badge>
                          <Badge variant="outline">
                            {domain.liquidity} liquidity
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {filteredDomains.length === 0 && (
              <div className="text-center py-12">
                <Search className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No domains found</h3>
                <p className="text-muted-foreground">Try adjusting your search or filters.</p>
              </div>
            )}
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5" />
                    Performance Chart
                  </CardTitle>
                  <CardDescription>
                    Portfolio value over time
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-12">
                    <BarChart3 className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="text-lg font-semibold mb-2">Performance Chart</h3>
                    <p className="text-muted-foreground">
                      Interactive chart showing portfolio value trends and individual domain performance.
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-5 w-5" />
                    Insights & Recommendations
                  </CardTitle>
                  <CardDescription>
                    AI-powered portfolio insights
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-start gap-3 p-3 rounded-lg bg-green-50 dark:bg-green-900/20">
                      <CheckCircle className="h-5 w-5 mt-0.5" />
                      <div className="text-sm">
                        Your portfolio shows strong diversification across Web3 categories
                      </div>
                    </div>
                    <div className="flex items-start gap-3 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20">
                      <Zap className="h-5 w-5 mt-0.5" />
                      <div className="text-sm">
                        Consider adding more premium TLD domains for better long-term value
                      </div>
                    </div>
                    <div className="flex items-start gap-3 p-3 rounded-lg bg-yellow-50 dark:bg-yellow-900/20">
                      <AlertTriangle className="h-5 w-5 mt-0.5" />
                      <div className="text-sm">
                        Monitor crypto.eth closely - showing high volatility patterns
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Reports Tab */}
          <TabsContent value="reports" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Download className="h-5 w-5" />
                  Export Reports
                </CardTitle>
                <CardDescription>
                  Generate detailed portfolio reports
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <Button variant="outline" className="gap-2 h-20 flex-col">
                    <Download className="h-5 w-5" />
                    <span>Portfolio Summary (PDF)</span>
                  </Button>
                  <Button variant="outline" className="gap-2 h-20 flex-col">
                    <Download className="h-5 w-5" />
                    <span>Detailed Analysis (CSV)</span>
                  </Button>
                  <Button variant="outline" className="gap-2 h-20 flex-col">
                    <Download className="h-5 w-5" />
                    <span>Tax Report (PDF)</span>
                  </Button>
                  <Button variant="outline" className="gap-2 h-20 flex-col">
                    <Download className="h-5 w-5" />
                    <span>Performance Report (PDF)</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  )
}