'use client'

import * as React from 'react'
import { useAppKitNetwork } from '@reown/appkit/react'
import { Check, ChevronDown, Globe } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { getLocalChainLogo } from '@/logo-mappings'
import { CHAIN_METADATA, getChainMetadata } from '@/lib/web3/assets'
import { envConfig, NETWORK_CONFIGS } from '@/lib/config/env-config'

interface ReownNetworkSwitcherProps {
  className?: string
  variant?: 'select' | 'button'
}

export function ReownNetworkSwitcher({
  className,
  variant = 'select'
}: ReownNetworkSwitcherProps) {
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  // Don't render until mounted to avoid hydration issues
  if (!mounted) {
    return (
      <div className={cn("w-48", className)}>
        <Button variant="outline" size="sm" disabled className="w-full">
          <Globe className="h-4 w-4 mr-2" />
          Loading...
        </Button>
      </div>
    )
  }

  return <ReownNetworkSwitcherInner className={className} variant={variant} />
}

function ReownNetworkSwitcherInner({
  className,
  variant = 'select'
}: ReownNetworkSwitcherProps) {
  const { caipNetwork, chainId, switchNetwork } = useAppKitNetwork()
  const [switching, setSwitching] = React.useState(false)

  const handleNetworkSwitch = async (networkId: string | number) => {
    if (switching) return

    const network = availableNetworks.find(net => net.id.toString() === networkId.toString())
    if (!network) return

    setSwitching(true)
    try {
      // Get the actual network config from NETWORK_CONFIGS
      const chainName = envConfig.supportedChains.find(name => {
        const config = NETWORK_CONFIGS[name as keyof typeof NETWORK_CONFIGS]
        return config && config.id === network.id
      })

      if (chainName && chainName in NETWORK_CONFIGS) {
        const networkConfig = NETWORK_CONFIGS[chainName as keyof typeof NETWORK_CONFIGS]
        await switchNetwork(networkConfig)
      }
    } catch (error) {
      console.error('Failed to switch network:', error)
    } finally {
      setSwitching(false)
    }
  }

  // Available networks from environment configuration
  const availableNetworks = React.useMemo(() => {
    return envConfig.supportedChains.map(chainName => {
      if (chainName in NETWORK_CONFIGS) {
        const networkConfig = NETWORK_CONFIGS[chainName as keyof typeof NETWORK_CONFIGS]
        return {
          id: networkConfig.id,
          chainId: networkConfig.id, // Chain ID as number
          name: networkConfig.name,
          symbol: networkConfig.nativeCurrency.symbol,
          logo: CHAIN_METADATA[networkConfig.id]?.logo || '/images/chains/generic-chain.svg'
        }
      }
      return null
    }).filter(Boolean) as Array<{
      id: number
      chainId: number
      name: string
      symbol: string
      logo: string
    }>
  }, [])

  const currentNetwork = availableNetworks.find(
    net => net.id === caipNetwork?.id || net.chainId === chainId
  ) || availableNetworks[0]

  // Handle case where no networks are configured
  if (!availableNetworks.length) {
    return (
      <div className={cn("w-48", className)}>
        <Button variant="outline" size="sm" disabled className="w-full">
          <Globe className="h-4 w-4 mr-2" />
          No networks configured
        </Button>
      </div>
    )
  }

  if (variant === 'button') {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => handleNetworkSwitch(currentNetwork.id.toString())}
        disabled={switching}
        className={cn("gap-2", className)}
      >
        <Globe className="h-4 w-4" />
        {switching ? 'Switching...' : currentNetwork.name}
      </Button>
    )
  }

  return (
    <div className={cn("w-48", className)}>
      <Select
        value={currentNetwork.id.toString()}
        onValueChange={handleNetworkSwitch}
        disabled={switching}
      >
        <SelectTrigger className="w-full">
          <SelectValue>
            <div className="flex items-center gap-2">
              <img
                src={currentNetwork.logo}
                alt={currentNetwork.name}
                className="h-4 w-4 rounded-full"
                onError={(e) => {
                  const target = e.target as HTMLImageElement
                  const chainMeta = getChainMetadata(currentNetwork.chainId)
                  target.style.display = 'none'
                  const fallback = target.nextElementSibling as HTMLElement
                  if (fallback) {
                    fallback.style.display = 'block'
                    fallback.style.backgroundColor = chainMeta?.color || '#666'
                  }
                }}
              />
              <div
                className="h-4 w-4 rounded-full hidden"
                style={{ display: 'none' }}
              />
              <span className="font-medium">{currentNetwork.name}</span>
            </div>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {availableNetworks.map((network) => (
            <SelectItem key={network.id} value={network.id.toString()}>
              <div className="flex items-center gap-2 w-full">
                <img
                  src={network.logo}
                  alt={network.name}
                  className="h-4 w-4 rounded-ful"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement
                    const chainMeta = getChainMetadata(network.chainId)
                    target.style.display = 'none'
                    const fallback = target.nextElementSibling as HTMLElement
                    if (fallback) {
                      fallback.style.display = 'block'
                      fallback.style.backgroundColor = chainMeta?.color || '#666'
                    }
                  }}
                />
                <div
                  className="h-4 w-4 rounded-full hidden"
                  style={{ display: 'none' }}
                />
                <span className="font-medium">{network.name}</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}