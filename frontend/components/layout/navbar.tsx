'use client'

import { useAppKitAccount, useAppKitNetwork } from '@reown/appkit/react'
import { useAppKit } from '@reown/appkit/react'
import { useBalance, useGasPrice } from 'wagmi'
import { useRouter, usePathname } from 'next/navigation'
import { GasPriceDisplay } from '@/components/web3/transactions/gas-display'
import { ReownNetworkSwitcher } from '@/components/web3/wallet/reown-network-switcher'
import { WalletConnection } from '@/components/web3/wallet/wallet-connection'
import { Button } from '@/components/ui/button'
import { Fuel, Settings, Info, Home, BarChart3, Search, TrendingUp, Menu } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatGasPrice } from '@/lib/web3/format'
import { Badge } from '@/components/ui/badge'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { useConfiguration } from '@/components/config/configuration-provider'
import { Logo } from '@/components/ui/logo'

interface NavbarProps {
  className?: string
}

export function Navbar({ className }: NavbarProps) {
  const { address, isConnected } = useAppKitAccount()
  const { chainId } = useAppKitNetwork()
  const { data: balance } = useBalance({ address })
  const { data: gasPrice } = useGasPrice({ chainId: chainId ? Number(chainId) : undefined })
  const { config, isConfigured, showConfigDialog, missingVars } = useConfiguration()
  const router = useRouter()
  const pathname = usePathname()

  return (
    <nav className={cn('border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60', className)}>
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo and Navigation */}
        <div className="flex items-center gap-6">
          <div
            className="flex items-center gap-3 cursor-pointer"
            onClick={() => router.push('/')}
          >
            <Logo size={32} className='rounded-lg' />
            <h1 className="text-xl font-semibold">DomaScore</h1>
            {/* Configuration Status Indicator */}
            {!isConfigured && !config.isDefaults && (
              <Badge variant="destructive" className="text-xs">
                Setup Required
              </Badge>
            )}
            {config.isDefaults && (
              <Badge variant="outline" className="text-xs">
                Using Defaults
              </Badge>
            )}
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/')}
              className={cn(
                "gap-2",
                pathname === '/'
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <Home className="h-4 w-4" />
              Home
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/domains?sort=trending')}
              className={cn(
                "gap-2",
                pathname.startsWith('/domains')
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <Search className="h-4 w-4" />
              Explore
            </Button>

            {isConnected && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push('/portfolio')}
                className={cn(
                  "gap-2",
                  pathname === '/portfolio'
                    ? "text-foreground"
                    : "text-muted-foreground"
                )}
              >
                <BarChart3 className="h-4 w-4" />
                Portfolio
              </Button>
            )}

            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "gap-2",
                pathname.startsWith('/analytics')
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <TrendingUp className="h-4 w-4" />
              Analytics
            </Button>
          </nav>
        </div>

        {/* Right Side Actions */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Mobile Navigation Menu */}
          <div className="md:hidden">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm">
                  <Menu className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-56">
                <div className="space-y-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => router.push('/')}
                    className={cn(
                      "w-full justify-start gap-2",
                      pathname === '/'
                        ? "text-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    <Home className="h-4 w-4" />
                    Home
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => router.push('/domains?sort=trending')}
                    className={cn(
                      "w-full justify-start gap-2",
                      pathname.startsWith('/domains')
                        ? "text-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    <Search className="h-4 w-4" />
                    Explore
                  </Button>
                  {isConnected && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => router.push('/portfolio')}
                      className={cn(
                        "w-full justify-start gap-2",
                        pathname === '/portfolio'
                          ? "text-foreground"
                          : "text-muted-foreground"
                      )}
                    >
                      <BarChart3 className="h-4 w-4" />
                      Portfolio
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "w-full justify-start gap-2",
                      pathname.startsWith('/analytics')
                        ? "text-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    <TrendingUp className="h-4 w-4" />
                    Analytics
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          </div>
          {/* Configuration Settings */}
          <div className="hidden sm:block">
            <Popover>
            <PopoverTrigger asChild>
              <Button
                variant={!isConfigured && !config.isDefaults ? "destructive" : "outline"}
                size="sm"
                className="gap-2 text-sm h-9"
              >
                <Settings className="h-4 w-4" />
                <span className="hidden sm:inline">Settings</span>
                {missingVars.length > 0 && !config.isDefaults && (
                  <Badge variant="secondary" className="text-xs px-1">
                    {missingVars.length}
                  </Badge>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80">
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium mb-2">App Configuration</h3>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <div className="flex justify-between">
                      <span>Status:</span>
                      <Badge variant={isConfigured ? "default" : "destructive"}>
                        {isConfigured ? "Configured" : "Incomplete"}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>Mode:</span>
                      <Badge variant="outline">
                        {config.isDefaults ? "Defaults" : "Custom"}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>Networks:</span>
                      <span>{config.supportedChains.length} chains</span>
                    </div>
                  </div>
                </div>

                {missingVars.length > 0 && !config.isDefaults && (
                  <div>
                    <h4 className="text-sm font-medium text-destructive mb-2">Missing Configuration:</h4>
                    <ul className="text-xs text-muted-foreground space-y-1">
                      {missingVars.slice(0, 3).map(varName => (
                        <li key={varName} className="flex items-center gap-1">
                          <Info className="h-3 w-3" />
                          <code>{varName}</code>
                        </li>
                      ))}
                      {missingVars.length > 3 && (
                        <li className="text-muted-foreground">
                          ...and {missingVars.length - 3} more
                        </li>
                      )}
                    </ul>
                  </div>
                )}

                <Button onClick={showConfigDialog} className="w-full" size="sm">
                  <Settings className="h-3 w-3 mr-2" />
                  Open Configuration
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          </div>

          {isConnected && (
            <>
              {/* Gas Price Display */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2 text-sm h-9">
                    <Fuel className="h-4 w-4" />
                    {gasPrice ? (
                      <span className="font-medium">{formatGasPrice(gasPrice)}</span>
                    ) : (
                      <span className="text-muted-foreground">--</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80">
                  <GasPriceDisplay showUSD={true} />
                </PopoverContent>
              </Popover>

              {/* Network Switcher */}
              <div className="hidden sm:block">
                <ReownNetworkSwitcher className="w-48" />
              </div>
            </>
          )}

          {/* Custom Wallet Connection */}
          <WalletConnection />
          <ThemeToggle />

        </div>
      </div>
    </nav>
  )
}