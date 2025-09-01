'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Search,
  TrendingUp,
  Globe,
  Star,
  Filter,
  ArrowUpDown,
  ArrowLeft,
  ExternalLink,
  ChevronLeft
} from 'lucide-react'
import { toast } from 'sonner'
import { Logo } from '@/components/ui/logo'

// API configuration
const API_BASE_URL = 'http://localhost:3001'

// TLD categories for display
const TLD_CATEGORIES = {
  commercial: 'Commercial',
  technology: 'Technology',
  network: 'Network',
  generic: 'Generic',
  nonprofit: 'Non-profit'
}

// Fetch domains from backend API
const fetchDomains = async (filters: {
  query?: string;
  tld?: string;
  sortBy?: string;
  limit?: number;
  offset?: number;
}): Promise<{ domains: DomainData[]; total: number }> => {
  try {
    const params = new URLSearchParams();
    if (filters.query) params.set('q', filters.query);
    if (filters.tld) params.set('tld', filters.tld);
    if (filters.sortBy) params.set('sortBy', filters.sortBy);
    if (filters.limit) params.set('limit', filters.limit.toString());
    if (filters.offset) params.set('offset', filters.offset.toString());

    const response = await fetch(`${API_BASE_URL}/api/v1/domains/search?${params}`);
    if (!response.ok) {
      throw new Error('Failed to fetch domains');
    }

    const data = await response.json();
    return {
      domains: data.domains || [],
      total: data.total || 0
    };
  } catch (error) {
    console.error('Error fetching domains:', error);
    return { domains: [], total: 0 };
  }
};

// Fetch top domains by rarity
const fetchTopDomains = async (limit = 20): Promise<DomainData[]> => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/top-domains?limit=${limit}`);
    if (!response.ok) {
      throw new Error('Failed to fetch top domains');
    }

    const data = await response.json();
    return data.domains || [];
  } catch (error) {
    console.error('Error fetching top domains:', error);
    return [];
  }
};

// Convert backend domain data to frontend format
const convertDomainData = (backendDomain: any): DomainSuggestion => {
  const score = Math.round(parseFloat(backendDomain.overall_rarity_score));
  const estimatedPrice = (score * 0.05 + Math.random() * 2).toFixed(2); // Simple price estimation

  return {
    domain: backendDomain.domain_name,
    price: `${estimatedPrice} ETH`,
    priceNumeric: parseFloat(estimatedPrice),
    score,
    category: backendDomain.tld_category,
    categoryDescription: TLD_CATEGORIES[backendDomain.tld_category as keyof typeof TLD_CATEGORIES] || 'Unknown',
    available: Math.random() > 0.3, // Mock availability for now
    popularity: Math.min(100, score + Math.floor(Math.random() * 20)),
    trending: score > 30,
    registered: Math.random() > 0.7,
    registrationDate: Math.random() > 0.7 ? '2023-05-15' : null,
    // Additional backend data
    id: backendDomain.id,
    length: backendDomain.length,
    tld: backendDomain.tld,
    premiumScore: parseFloat(backendDomain.premium_score),
    phoneticScore: parseFloat(backendDomain.phonetic_quality_score),
    isPalindrome: backendDomain.is_palindrome,
    hasSequence: backendDomain.has_sequence
  };
};

type SortOption = 'score' | 'price-low' | 'price-high' | 'popularity' | 'name' | 'trending'
type FilterOption = 'all' | 'available' | 'registered' | 'premium' | 'web3' | 'tech' | 'gaming' | 'commercial' | 'short' | 'palindrome'

interface DomainData {
  id: string;
  domain_name: string;
  length: number;
  tld: string;
  tld_category: string;
  overall_rarity_score: string;
  premium_score: string;
  phonetic_quality_score: string;
  is_palindrome: boolean;
  has_sequence: boolean;
  created_at: string;
}

interface DomainSuggestion {
  domain: string;
  price: string;
  priceNumeric: number;
  score: number;
  category: string;
  categoryDescription: string;
  available: boolean;
  popularity: number;
  trending: boolean;
  registered: boolean;
  registrationDate: string | null;
  // Additional backend data
  id?: string;
  length?: number;
  tld?: string;
  premiumScore?: number;
  phoneticScore?: number;
  isPalindrome?: boolean;
  hasSequence?: boolean;
}

export default function DomainsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const query = searchParams.get('search') || ''
  const hasSearchParam = searchParams.has('search') // Check if search param exists (even if empty)
  const sortParam = searchParams.get('sort') as SortOption || 'score'
  const filterParam = searchParams.get('filter') as FilterOption || 'all'

  const [domains, setDomains] = useState<any[]>([])
  const [filteredDomains, setFilteredDomains] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState(query)
  const [sortBy, setSortBy] = useState<SortOption>(sortParam)
  const [filterBy, setFilterBy] = useState<FilterOption>(filterParam)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadDomains = async () => {
      setLoading(true);
      try {
        let domainsData: DomainData[] = [];

        if (query) {
          // Search for domains based on query
          const result = await fetchDomains({
            query,
            sortBy: sortBy === 'score' ? 'overall_rarity_score' : sortBy,
            limit: 50
          });
          domainsData = result.domains;
        } else {
          // Show all domains when no search query (empty search or trending)
          const result = await fetchDomains({
            sortBy: sortBy === 'score' ? 'overall_rarity_score' : sortBy,
            limit: sortBy === 'trending' ? 30 : 50
          });
          domainsData = result.domains;
        }

        const convertedDomains = domainsData.map(convertDomainData);
        setDomains(convertedDomains);
        setFilteredDomains(convertedDomains);
      } catch (error) {
        console.error('Error loading domains:', error);
        toast.error('Failed to load domains');
      } finally {
        setLoading(false);
      }
    };

    loadDomains();
  }, [query, sortBy, hasSearchParam])

  useEffect(() => {
    let filtered = [...domains]

    // Apply filters
    switch (filterBy) {
      case 'available':
        // Use mock availability for now (can be enhanced with real data later)
        filtered = filtered.filter(d => d.available)
        break
      case 'registered':
        // Use mock registration for now (can be enhanced with real data later)
        filtered = filtered.filter(d => d.registered)
        break
      case 'premium':
        // Premium domains based on premium score >= 35
        filtered = filtered.filter(d => (d.premiumScore || 0) >= 35)
        break
      case 'tech':
        // Technology category domains
        filtered = filtered.filter(d => d.category === 'technology')
        break
      case 'web3':
        // Web3 domains based on TLD (.nft, .crypto, .dao, .eth, etc.)
        filtered = filtered.filter(d => {
          const web3TLDs = ['nft', 'crypto', 'dao', 'eth', 'blockchain', 'defi', 'web3'];
          return web3TLDs.includes(d.tld?.toLowerCase() || '');
        })
        break
      case 'gaming':
        // Gaming domains based on TLD (.game, .games, .esports, etc.)
        filtered = filtered.filter(d => {
          const gamingTLDs = ['game', 'games', 'esports', 'gaming', 'gg'];
          return gamingTLDs.includes(d.tld?.toLowerCase() || '');
        })
        break
      case 'commercial':
        // Commercial category domains (.com, .biz, etc.)
        filtered = filtered.filter(d => d.category === 'commercial')
        break
      case 'short':
        // Short domains (3 characters or less)
        filtered = filtered.filter(d => (d.length || 0) <= 3)
        break
      case 'palindrome':
        // Palindrome domains
        filtered = filtered.filter(d => d.isPalindrome === true)
        break
    }

    // Apply sorting
    switch (sortBy) {
      case 'score':
        filtered.sort((a, b) => b.score - a.score)
        break
      case 'price-low':
        filtered.sort((a, b) => a.priceNumeric - b.priceNumeric)
        break
      case 'price-high':
        filtered.sort((a, b) => b.priceNumeric - a.priceNumeric)
        break
      case 'popularity':
        filtered.sort((a, b) => b.popularity - a.popularity)
        break
      case 'name':
        filtered.sort((a, b) => a.domain.localeCompare(b.domain))
        break
      case 'trending':
        // Sort by trending status first, then by score
        filtered.sort((a, b) => {
          if (a.trending && !b.trending) return -1
          if (!a.trending && b.trending) return 1
          return b.score - a.score
        })
        break
    }

    setFilteredDomains(filtered)
  }, [domains, sortBy, filterBy])

  const updateUrl = (newSearch?: string, newSort?: SortOption, newFilter?: FilterOption) => {
    const params = new URLSearchParams()

    const search = newSearch !== undefined ? newSearch : searchQuery
    const sort = newSort !== undefined ? newSort : sortBy
    const filter = newFilter !== undefined ? newFilter : filterBy

    // Always set search param when search is performed (even if empty)
    if (newSearch !== undefined) {
      params.set('search', search)
    } else if (search) {
      params.set('search', search)
    }

    if (sort !== 'score') params.set('sort', sort)
    if (filter !== 'all') params.set('filter', filter)

    const queryString = params.toString()
    router.push(`/domains${queryString ? '?' + queryString : ''}`)
  }

  const handleNewSearch = () => {
    // Allow empty search to show all domains
    updateUrl(searchQuery.trim())
  }

  const handleDomainClick = (domain: string) => {
    router.push(`/domain/${encodeURIComponent(domain)}`)
  }

  const getScoreColor = (score: number) => {
    return 'text-foreground'
  }

  const getScoreBadge = (score: number) => {
    if (score >= 90) return 'Excellent'
    if (score >= 75) return 'Good'
    if (score >= 60) return 'Fair'
    return 'Poor'
  }

  // If no search has been performed yet, show a search interface
  if (!hasSearchParam) {
    return (
      <main className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center gap-4 mb-8">
            <Button variant="ghost" size="sm" onClick={() => router.push('/')}>
              <ChevronLeft className="h-4 w-4 mr-2" />
            </Button>
            <div className="flex-1">
              <h1 className="text-3xl font-bold mb-2">Domain Search</h1>
              <p className="text-muted-foreground">Search for domains to analyze and get valuations</p>
            </div>
          </div>

          <Card className="max-w-2xl mx-auto">
            <CardHeader>
              <CardTitle>Search for Domains</CardTitle>
              <CardDescription>Enter a domain name or keyword to get started</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Enter domain name or keyword..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleNewSearch()}
                    className="pl-10"
                  />
                </div>
                <Button onClick={handleNewSearch}>Search</Button>
              </div>
            </CardContent>
          </Card>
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
            <h2 className="text-xl font-semibold mb-2">Analyzing domains...</h2>
            <p className="text-muted-foreground">
              {query ? `Finding the best options for "${query}"` : 'Loading all available domains...'}
            </p>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" size="sm" onClick={() => router.push('/')}>
            <ChevronLeft className="h-4 w-4 mr-2" />
          </Button>
          <div className="flex-1">
            <h1 className="text-3xl font-bold mb-2">
              {query ? 'Domain Search Results' : 'All Available Domains'}
            </h1>
            <p className="text-muted-foreground">
              {query
                ? `Found ${filteredDomains.length} options for "${query}"`
                : `Showing ${filteredDomains.length} available domains`
              }
            </p>
          </div>
        </div>

        {/* New Search */}
        <Card className="mb-8">
          <CardContent className="pt-6">
            <div className="flex gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={query ? "Search for another domain..." : "Search for domains or leave empty to view all..."}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleNewSearch()}
                  className="pl-10"
                />
              </div>
              <Button onClick={handleNewSearch}>Search</Button>
            </div>
          </CardContent>
        </Card>

        {/* Filters and Sorting */}
        <div className="flex flex-wrap gap-4 mb-8">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Select value={filterBy} onValueChange={(value: FilterOption) => {
              setFilterBy(value)
              updateUrl(undefined, undefined, value)
            }}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Domains</SelectItem>
                <SelectItem value="available">Available Only</SelectItem>
                <SelectItem value="registered">Registered Only</SelectItem>
                <SelectItem value="premium">Premium Domains</SelectItem>
                <SelectItem value="commercial">Commercial (.com, .biz)</SelectItem>
                <SelectItem value="tech">Technology</SelectItem>
                <SelectItem value="web3">Web3 & Crypto</SelectItem>
                <SelectItem value="gaming">Gaming</SelectItem>
                <SelectItem value="short">Short Domains (≤3 chars)</SelectItem>
                <SelectItem value="palindrome">Palindromes</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
            <Select value={sortBy} onValueChange={(value: SortOption) => {
              setSortBy(value)
              updateUrl(undefined, value, undefined)
            }}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Sort by..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="score">Score (High to Low)</SelectItem>
                <SelectItem value="trending">Trending</SelectItem>
                <SelectItem value="price-low">Price (Low to High)</SelectItem>
                <SelectItem value="price-high">Price (High to Low)</SelectItem>
                <SelectItem value="popularity">Popularity</SelectItem>
                <SelectItem value="name">Name (A-Z)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Domain Grid */}
        {filteredDomains.length === 0 ? (
          <div className="text-center py-16">
            <Search className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No domains found</h3>
            <p className="text-muted-foreground">Try adjusting your filters or searching for a different term.</p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredDomains.map((domain, index) => (
              <Card
                key={index}
                className={`hover:shadow-lg transition-all cursor-pointer ${
                  domain.trending ? 'ring-2 ring-primary/20' : ''
                } ${
                  !domain.available ? 'opacity-75' : ''
                }`}
                onClick={() => handleDomainClick(domain.domain)}
              >
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Globe className="h-5 w-5 text-primary" />
                      {domain.domain}
                    </CardTitle>
                    {domain.trending && (
                      <Badge variant="secondary" className="text-xs">Trending</Badge>
                    )}
                  </div>
                  <CardDescription className="text-xs">
                    {domain.categoryDescription} • Length: {domain.length || 'N/A'}
                  </CardDescription>
                </CardHeader>

                <CardContent className="pt-0">
                  <div className="space-y-3">
                    {/* Price and Availability */}
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="text-2xl font-bold text-primary">{domain.price}</div>
                        <div className="text-xs text-muted-foreground">
                          {domain.available ? 'Available' : 'Registered'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-xl font-bold ${getScoreColor(domain.score)}`}>
                          {domain.score}
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {getScoreBadge(domain.score)}
                        </Badge>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div className="flex justify-between items-center">
                      <Badge
                        variant={domain.available ? 'default' : 'secondary'}
                        className="text-xs"
                      >
                        {domain.available ? 'Available' : 'Registered'}
                      </Badge>

                      {domain.category === 'premium' && (
                        <Badge variant="outline" className="text-xs">
                          Premium
                        </Badge>
                      )}
                    </div>

                    {/* Quick Stats */}
                    <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                      <div>Length: {domain.length || 'N/A'}</div>
                      <div>TLD: {domain.tld || 'N/A'}</div>
                      {domain.isPalindrome && (
                        <div className="col-span-2 text-primary font-medium">🔄 Palindrome</div>
                      )}
                      {domain.hasSequence && (
                        <div className="col-span-2 text-secondary font-medium">📊 Sequence Pattern</div>
                      )}
                    </div>

                    {/* Action Button */}
                    <Button
                      className="w-full mt-3"
                      variant={domain.available ? 'default' : 'outline'}
                      size="sm"
                    >
                      {domain.available ? 'Analyze Domain' : 'View Details'}
                      <ExternalLink className="h-3 w-3 ml-2" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Show More Button */}
        {filteredDomains.length > 0 && (
          <div className="text-center mt-12">
            <Button variant="outline" onClick={() => router.push('/')}>
              <Search className="h-4 w-4 mr-2" />
              Search for Different Domain
            </Button>
          </div>
        )}
      </div>
    </main>
  )
}