'use client'

import { useState, useEffect } from 'react'
import { useAppKit, useAppKitAccount, useAppKitState, useAppKitTheme } from '@reown/appkit/react'
import { useAppKitWallet } from '@reown/appkit-wallet-button/react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  CreditCard,
  ArrowUpDown,
  Mail,
  Smartphone,
  Monitor,
  Palette,
  Wallet,
  Globe,
  QrCode,
  Shield
} from 'lucide-react'

export function ReownFeaturesShowcase() {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Don't render until mounted to avoid hydration issues
  if (!mounted) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-current border-t-transparent mx-auto mb-4" />
          <p className="text-muted-foreground">Loading Reown AppKit...</p>
        </div>
      </div>
    )
  }

  return <ReownFeaturesShowcaseInner />
}

function ReownFeaturesShowcaseInner() {
  const { open } = useAppKit()
  const { isConnected, address, embeddedWalletInfo } = useAppKitAccount()
  const { loading, initialized } = useAppKitState()
  const { setThemeMode, themeMode } = useAppKitTheme()
  const [activeDemo, setActiveDemo] = useState<string>('')

  // Direct wallet connection hook
  const {
    isReady,
    isPending,
    connect
  } = useAppKitWallet({
    onSuccess: (caipAddress) => {
      console.log('Wallet connected:', caipAddress)
    },
    onError: (error) => {
      console.error('Connection failed:', error)
    }
  })

  const handleFeatureDemo = (feature: string) => {
    setActiveDemo(feature)

    switch (feature) {
      case 'onramp':
        open({ view: 'OnRampProviders' })
        break
      case 'swap':
        open({ view: 'Swap' })
        break
      case 'networks':
        open({ view: 'Networks' })
        break
      case 'account':
        open({ view: 'Account' })
        break
      default:
        open()
    }
  }


  if (!initialized) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-current border-t-transparent mx-auto mb-4" />
          <p className="text-muted-foreground">Initializing Reown AppKit...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Status Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Reown AppKit Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <Badge variant={initialized ? "default" : "secondary"}>
                {initialized ? "Ready" : "Loading"}
              </Badge>
              <p className="text-sm text-muted-foreground mt-1">AppKit Status</p>
            </div>
            <div className="text-center">
              <Badge variant={isConnected ? "default" : "outline"}>
                {isConnected ? "Connected" : "Disconnected"}
              </Badge>
              <p className="text-sm text-muted-foreground mt-1">Wallet Status</p>
            </div>
            <div className="text-center">
              <Badge variant="outline">
                {themeMode || 'auto'}
              </Badge>
              <p className="text-sm text-muted-foreground mt-1">Theme Mode</p>
            </div>
            <div className="text-center">
              <Badge variant="outline">
                {embeddedWalletInfo?.authProvider || 'None'}
              </Badge>
              <p className="text-sm text-muted-foreground mt-1">Auth Provider</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="connection" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="connection">Connection</TabsTrigger>
          <TabsTrigger value="features">Features</TabsTrigger>
          <TabsTrigger value="theme">Customization</TabsTrigger>
        </TabsList>

        {/* Connection Methods */}
        <TabsContent value="connection" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Wallet className="h-5 w-5" />
                  Traditional Wallets
                </CardTitle>
                <CardDescription>
                  Connect with MetaMask, WalletConnect, and other wallets
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button
                  onClick={() => open()}
                  className="w-full"
                  disabled={loading}
                >
                  <Wallet className="mr-2 h-4 w-4" />
                  Open Wallet Modal
                </Button>
                <Button
                  onClick={() => connect('walletConnect')}
                  variant="outline"
                  className="w-full"
                  disabled={!isReady || isPending}
                >
                  <QrCode className="mr-2 h-4 w-4" />
                  {isPending ? 'Connecting...' : 'WalletConnect QR'}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-5 w-5" />
                  Email & Phone Wallets
                </CardTitle>
                <CardDescription>
                  Create smart wallets with email or phone number
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button
                  onClick={() => open()}
                  className="w-full"
                  variant="outline"
                >
                  <Mail className="mr-2 h-4 w-4" />
                  Email Wallet
                </Button>
                <Button
                  onClick={() => open()}
                  className="w-full"
                  variant="outline"
                >
                  <Smartphone className="mr-2 h-4 w-4" />
                  Phone Wallet
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* DeFi Features */}
        <TabsContent value="features" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5" />
                  Buy Crypto
                </CardTitle>
                <CardDescription>
                  Purchase crypto with credit/debit cards
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  onClick={() => handleFeatureDemo('onramp')}
                  className="w-full"
                  disabled={!isConnected}
                >
                  Open On-Ramp
                </Button>
                {!isConnected && (
                  <p className="text-xs text-muted-foreground mt-2">
                    Connect wallet to access
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ArrowUpDown className="h-5 w-5" />
                  Token Swaps
                </CardTitle>
                <CardDescription>
                  Swap tokens with DEX aggregation
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  onClick={() => handleFeatureDemo('swap')}
                  className="w-full"
                  disabled={!isConnected}
                >
                  Open Swap
                </Button>
                {!isConnected && (
                  <p className="text-xs text-muted-foreground mt-2">
                    Connect wallet to access
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Globe className="h-5 w-5" />
                  Multi-Chain
                </CardTitle>
                <CardDescription>
                  Switch between supported networks
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  onClick={() => handleFeatureDemo('networks')}
                  className="w-full"
                >
                  Network Settings
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Theme Customization */}
        <TabsContent value="theme" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-5 w-5" />
                Theme Controls
              </CardTitle>
              <CardDescription>
                Customize the AppKit modal appearance
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Button
                  onClick={() => setThemeMode('light')}
                  variant={themeMode === 'light' ? 'default' : 'outline'}
                  size="sm"
                >
                  Light
                </Button>
                <Button
                  onClick={() => setThemeMode('dark')}
                  variant={themeMode === 'dark' ? 'default' : 'outline'}
                  size="sm"
                >
                  Dark
                </Button>
                <Button
                  onClick={() => setThemeMode('auto')}
                  variant={themeMode === 'auto' ? 'default' : 'outline'}
                  size="sm"
                >
                  <Monitor className="mr-1 h-3 w-3" />
                  Auto
                </Button>
              </div>

              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">
                  Current theme: <strong>{themeMode}</strong>
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Changes apply to the AppKit modal interface
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Account Info (when connected) */}
      {isConnected && (
        <Card>
          <CardHeader>
            <CardTitle>Connected Account</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Address:</span>
                <span className="text-sm font-mono">{address}</span>
              </div>
              {embeddedWalletInfo && (
                <>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Wallet Type:</span>
                    <Badge variant="outline">Smart Contract</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Auth Provider:</span>
                    <Badge variant="outline">{embeddedWalletInfo.authProvider}</Badge>
                  </div>
                  {embeddedWalletInfo.user?.email && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Email:</span>
                      <span className="text-sm">{embeddedWalletInfo.user.email}</span>
                    </div>
                  )}
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}