'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAppKitAccount } from '@reown/appkit/react'
import { useAppKit } from '@reown/appkit/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Search,
  TrendingUp,
  Shield,
  DollarSign,
  Globe,
  Star,
  Activity,
  ChevronRight,
  Sparkles
} from 'lucide-react'
import { toast } from 'sonner'
import { Logo } from '@/components/ui/logo'
import { api, type TrendingDomain, type MarketStats } from '@/lib/api-client'
import { useWebSocket, type RealTimeEvent, type MarketAnalytics } from '@/lib/websocket-client'
import TransactionBubbles from '@/components/live-activity/transaction-bubbles'

// Popular TLDs for autocomplete
const POPULAR_TLDS = [
  '.com', '.org', '.net', '.io', '.ai', '.app', '.dev', '.co', '.me', '.xyz',
  '.eth', '.ens', '.crypto', '.nft', '.dao', '.web3', '.defi', '.game',
  '.metaverse', '.chain', '.token', '.swap', '.dex', '.yield', '.vault'
]

// Search input with local state to prevent re-render issues
const SearchInput = ({ onSearch }: { onSearch: (query: string) => void }) => {
  const [localQuery, setLocalQuery] = useState('')

  // Generate suggestions based on local query
  const suggestions = localQuery.trim() && !localQuery.includes('.')
    ? POPULAR_TLDS
        .filter(tld =>
          tld.toLowerCase().includes(localQuery.toLowerCase()) ||
          localQuery.toLowerCase().includes(tld.slice(1))
        )
        .map(tld => localQuery + tld)
        .slice(0, 8)
    : []

  const handleSearch = () => {
    if (localQuery.trim()) {
      onSearch(localQuery.trim())
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch()
    }
  }

  const handleSuggestionClick = (suggestion: string) => {
    setLocalQuery(suggestion)
    onSearch(suggestion)
  }

  return (
    <div className="max-w-2xl mx-auto relative">
      <div className="relative">
        <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-6 w-6 text-muted-foreground" />
        <input
          type="text"
          placeholder="Enter domain name (e.g., crypto, bitcoin.eth, web3.game)"
          value={localQuery}
          onChange={(e) => setLocalQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          className="w-full px-4 py-2 rounded-lg border border-border bg-card text-card-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all pl-12 pr-20 h-14 text-lg border-2"
        />
        <Button
          onClick={handleSearch}
          className="absolute right-2 top-1/2 transform -translate-y-1/2 h-10"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* TLD Suggestions */}
      {suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-background border border-border rounded-lg shadow-lg z-10 max-h-60 overflow-y-auto">
          {suggestions.map((suggestion, index) => (
            <button
              key={index}
              onMouseDown={(e) => {
                e.preventDefault()
                handleSuggestionClick(suggestion)
              }}
              className="w-full text-left px-4 py-3 hover:bg-muted transition-colors border-b border-border last:border-b-0 flex items-center gap-3"
            >
              <Globe className="h-4 w-4 text-muted-foreground" />
              <span>{suggestion}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function DomaScoreHomepage() {
  const { address, isConnected } = useAppKitAccount()
  const router = useRouter()
  const [trendingDomains, setTrendingDomains] = useState<TrendingDomain[]>([])
  const [marketStats, setMarketStats] = useState<MarketStats | null>(null)
  const [loading, setLoading] = useState(true)

  // WebSocket real-time data
  const { isConnected: wsConnected, events: realTimeEvents, marketAnalytics } = useWebSocket()
  const [showLiveEvents, setShowLiveEvents] = useState(false)

  // Safe AppKit usage
  let appKitOpen = () => console.warn('AppKit not available')
  try {
    const { open } = useAppKit()
    appKitOpen = open
  } catch (error) {
    console.warn('AppKit not yet initialized:', error)
  }

  // Load data from API
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true)

        // Load market stats and trending domains in parallel
        const [marketStatsResult, trendingDomainsResult] = await Promise.allSettled([
          api.getMarketStats(),
          api.getTrendingDomains()
        ])

        if (marketStatsResult.status === 'fulfilled' && marketStatsResult.value) {
          setMarketStats(marketStatsResult.value)
        } else {
          // Fallback to mock data if API fails
          setMarketStats({
            totalVolume: '2,847 ETH',
            dailyVolume: '187 ETH',
            avgScore: '76.3',
            activeDomains: '12,847',
            marketCap: '150,000 ETH',
            priceChange24h: '+5.2'
          })
        }

        if (trendingDomainsResult.status === 'fulfilled' && trendingDomainsResult.value) {
          setTrendingDomains(trendingDomainsResult.value)
        } else {
          // Fallback to mock data if API fails
          setTrendingDomains([
            { name: 'ai.eth', price: '45.2 ETH', change: '+28.5%', score: 98 },
            { name: 'crypto.game', price: '32.1 ETH', change: '+22.3%', score: 94 },
            { name: 'defi.io', price: '28.7 ETH', change: '+18.9%', score: 91 },
            { name: 'web3.app', price: '25.4 ETH', change: '+15.2%', score: 89 }
          ])
        }
      } catch (error) {
        console.error('Failed to load dashboard data:', error)
        toast.error('Failed to load market data. Showing cached data.')

        // Use fallback data
        setMarketStats({
          totalVolume: '2,847 ETH',
          dailyVolume: '187 ETH',
          avgScore: '76.3',
          activeDomains: '12,847',
          marketCap: '150,000 ETH',
          priceChange24h: '+5.2'
        })
        setTrendingDomains([
          { name: 'ai.eth', price: '45.2 ETH', change: '+28.5%', score: 98 },
          { name: 'crypto.game', price: '32.1 ETH', change: '+22.3%', score: 94 },
          { name: 'defi.io', price: '28.7 ETH', change: '+18.9%', score: 91 },
          { name: 'web3.app', price: '25.4 ETH', change: '+15.2%', score: 89 }
        ])
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const handleSearch = (query: string) => {
    if (!query.trim()) {
      toast.error('Please enter a domain name')
      return
    }

    // If exact domain (contains .), go to domain page
    if (query.includes('.')) {
      router.push(`/domain/${encodeURIComponent(query)}`)
    } else {
      // If just name, go to domain search results
      router.push(`/domains?search=${encodeURIComponent(query)}`)
    }
  }

  const ConnectWalletPrompt = () => (
    <div className="text-center py-20">
      <div className="flex justify-center items-center space-x-4 mb-8">
        <div className="relative ">
        <Logo size={72} className="mx-auto rounded-xl" />
      </div>
      <h1 className="text-5xl font-bold">
        DomaScore
      </h1>
      </div>
      
    
      <Button onClick={() => appKitOpen()} size="lg" className="gap-2 text-lg px-8 py-3">
        <Shield className="h-5 w-5" />
        Connect Wallet
      </Button>
    </div>
  )

  const SearchSection = () => (
    <div className="text-center py-16">
      <div className="flex space-x-4 items-center justify-center mb-12">
        <Logo size={64} className="rounded-xl" />
        <h1 className="text-6xl font-bold">
          DomaScore
        </h1>
      </div>

      {/* Search Interface */}
      <SearchInput onSearch={handleSearch} />

      <p className="text-sm text-muted-foreground mt-6">
        Try: "crypto", "bitcoin.eth", "web3.game", or any domain name
      </p>
    </div>
  )

  if (!isConnected) {
    return (
      <main className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <ConnectWalletPrompt />

          {/* Market Stats Preview */}
          <div className="max-w-4xl mx-auto mt-16">
            <h2 className="text-2xl font-bold text-center mb-8">Market Overview</h2>
            <div className="grid gap-6 md:grid-cols-4">
              <Card className="text-center">
                <CardContent className="pt-6">
                  <DollarSign className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <div className="text-2xl font-bold">{marketStats?.totalVolume || 'Loading...'}</div>
                  <p className="text-sm text-muted-foreground">Total Volume</p>
                </CardContent>
              </Card>
              <Card className="text-center">
                <CardContent className="pt-6">
                  <Activity className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <div className="text-2xl font-bold">{marketStats?.dailyVolume || 'Loading...'}</div>
                  <p className="text-sm text-muted-foreground">Daily Volume</p>
                </CardContent>
              </Card>
              <Card className="text-center">
                <CardContent className="pt-6">
                  <Star className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <div className="text-2xl font-bold">{marketStats?.avgScore || 'Loading...'}</div>
                  <p className="text-sm text-muted-foreground">Avg Score</p>
                </CardContent>
              </Card>
              <Card className="text-center">
                <CardContent className="pt-6">
                  <Globe className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <div className="text-2xl font-bold">{marketStats?.activeDomains || 'Loading...'}</div>
                  <p className="text-sm text-muted-foreground">Active Domains</p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-background relative">
      {/* Floating Transaction Bubbles */}
      <TransactionBubbles
        events={realTimeEvents}
        isConnected={wsConnected}
        maxBubbles={15}
      />

      <div className="container mx-auto px-4 py-8 relative z-10">
        <SearchSection />

        {/* Trending Domains */}
        <div className="max-w-6xl mx-auto mt-16">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-2xl font-bold">Trending Domains</h2>
            <Button variant="outline" onClick={() => router.push('/domains?sort=trending')}>View All</Button>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {loading ? (
              // Loading skeleton
              Array.from({ length: 4 }).map((_, index) => (
                <Card key={index} className="animate-pulse">
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-start mb-2">
                      <div className="h-4 bg-muted rounded w-20"></div>
                      <div className="h-5 bg-muted rounded w-8"></div>
                    </div>
                    <div className="h-6 bg-muted rounded w-24 mb-1"></div>
                    <div className="h-4 bg-muted rounded w-16"></div>
                  </CardContent>
                </Card>
              ))
            ) : (
              // Actual trending domains
              trendingDomains.map((domain, index) => (
                <Card key={index} className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => router.push(`/domain/${domain.name}`)}>
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold">{domain.name}</h3>
                      <Badge variant="secondary">{domain.score}</Badge>
                    </div>
                    <div className="text-2xl font-bold text-primary mb-1">{domain.price}</div>
                    <div className="text-sm font-medium">{domain.change}</div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>

        {/* Live Market Analytics */}
        {isConnected && marketAnalytics && (
          <div className="max-w-6xl mx-auto mt-16">
            <div className="flex items-center gap-3 mb-8">
              <h2 className="text-2xl font-bold">Live Market Activity</h2>
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${wsConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
                <span className="text-sm text-muted-foreground">
                  {wsConnected ? 'Live Data' : 'Disconnected'}
                </span>
              </div>
              <div className="text-xs text-muted-foreground ml-auto">
                Watch transactions float up in real-time!
              </div>
            </div>

            <Card className="bg-gradient-to-br from-background to-muted/30 border-muted backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Live Market Analytics
                </CardTitle>
                <CardDescription>
                  Real-time market sentiment and volume data - transactions appear as floating bubbles
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-6 md:grid-cols-4">
                  <div className="text-center">
                    <div className="text-3xl font-bold bg-gradient-to-r from-blue-500 to-purple-500 bg-clip-text text-transparent">
                      {marketAnalytics.totalVolume.toFixed(0)} ETH
                    </div>
                    <p className="text-sm text-muted-foreground">Live Volume</p>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold bg-gradient-to-r from-emerald-500 to-teal-500 bg-clip-text text-transparent">
                      {marketAnalytics.avgPrice.toFixed(1)} ETH
                    </div>
                    <p className="text-sm text-muted-foreground">Avg Price</p>
                  </div>
                  <div className="text-center">
                    <div className={`text-3xl font-bold ${
                      marketAnalytics.sentiment === 'bullish' ? 'text-green-500' :
                      marketAnalytics.sentiment === 'bearish' ? 'text-red-500' : 'text-yellow-500'
                    }`}>
                      {marketAnalytics.sentiment.toUpperCase()}
                    </div>
                    <p className="text-sm text-muted-foreground">Market Sentiment</p>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold bg-gradient-to-r from-amber-500 to-orange-500 bg-clip-text text-transparent">
                      {marketAnalytics.confidence.toFixed(0)}%
                    </div>
                    <p className="text-sm text-muted-foreground">Confidence</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

      </div>
    </main>
  )
}

