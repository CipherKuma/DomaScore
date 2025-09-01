'use client'

import * as React from 'react'
import { useAppKit, useAppKitAccount, useAppKitState, useAppKitNetwork, useDisconnect } from '@reown/appkit/react'
import { useBalance, useEnsName, useEnsAvatar } from 'wagmi'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { AddressDisplay } from './address-display'
import { Wallet, LogOut, User, CreditCard, ArrowUpDown, Settings, Send, History, Users } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useConfiguration } from '@/components/config/configuration-provider'

export function WalletConnection() {
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  // Don't render until mounted to avoid hydration issues
  if (!mounted) {
    return (
      <Button disabled variant="outline" className="min-w-[140px]">
        <div className="flex items-center gap-2">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          Loading...
        </div>
      </Button>
    )
  }

  return <WalletConnectionInner />
}

function WalletConnectionInner() {
  // Safe AppKit usage with error handling
  let appKitOpen = () => console.warn('AppKit not available')
  try {
    const { open } = useAppKit()
    appKitOpen = open
  } catch (error) {
    console.warn('AppKit not yet initialized:', error)
  }

  const { config } = useConfiguration()
  const { isConnected, address } = useAppKitAccount()
  const { loading } = useAppKitState()
  const { chainId } = useAppKitNetwork()
  const { disconnect } = useDisconnect()
  const { data: balance } = useBalance({
    address: address as `0x${string}` | undefined,
    chainId: chainId ? Number(chainId) : undefined
  })
  const { data: ensName } = useEnsName({ address: address as `0x${string}` | undefined })
  const { data: ensAvatar } = useEnsAvatar({ name: ensName || undefined })

  // Generate DiceBear avatar URL using address as seed
  const avatarUrl = address ? `https://api.dicebear.com/7.x/pixel-art/svg?seed=${address}` : undefined

  // Show loading state
  if (loading) {
    return (
      <Button disabled variant="outline" className="min-w-[140px]">
        <div className="flex items-center gap-2">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          Connecting...
        </div>
      </Button>
    )
  }

  // Show connect button when not connected
  if (!isConnected) {
    return (
      <Button onClick={() => appKitOpen()} className="min-w-[140px]">
        <Wallet className="mr-2 h-4 w-4" />
        Connect Wallet
      </Button>
    )
  }

  // Show account menu when connected
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="min-w-[200px] justify-start gap-3">
          <div className="flex items-center gap-3 w-full">
            <Avatar className="h-6 w-6">
              <AvatarImage src={avatarUrl} />
              <AvatarFallback>
                <User className="h-3 w-3" />
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col items-start min-w-0">
              <AddressDisplay
                address={address || ''}
                ensName={ensName || undefined}
                showCopy={false}
                showExplorer={false}
                truncateLength={4}
                className="text-sm font-medium"
              />
              {balance && (
                <span className="text-xs text-muted-foreground">
                  {(Number(balance.value) / Math.pow(10, balance.decimals)).toFixed(4)} {balance.symbol}
                </span>
              )}
            </div>
          </div>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onClick={() => appKitOpen()}>
          <User className="mr-2 h-4 w-4" />
          Account Details
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => appKitOpen()}>
          <Settings className="mr-2 h-4 w-4" />
          Switch Network
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {config.features.onramp && (
          <DropdownMenuItem onClick={() => appKitOpen()}>
            <CreditCard className="mr-2 h-4 w-4" />
            Buy Crypto
          </DropdownMenuItem>
        )}
        {config.features.swap && (
          <DropdownMenuItem onClick={() => appKitOpen()}>
            <ArrowUpDown className="mr-2 h-4 w-4" />
            Swap Tokens
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => appKitOpen()}>
          <Send className="mr-2 h-4 w-4" />
          Send Tokens
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => appKitOpen()}>
          <History className="mr-2 h-4 w-4" />
          Transaction History
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={async () => await disconnect()} className="text-red-600">
          <LogOut className="mr-2 h-4 w-4" />
          Disconnect
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}