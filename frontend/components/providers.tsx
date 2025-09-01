'use client'

import * as React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider, type Config } from 'wagmi'
import { createAppKit } from '@reown/appkit/react'
import { cookieToInitialState } from 'wagmi'
import { wagmiAdapter, projectId, networks } from '@/lib/web3/wagmi-config'
import { parseEnvConfig } from '@/lib/config/env-config'

const queryClient = new QueryClient()

// Set up metadata
const metadata = {
  name: process.env.NEXT_PUBLIC_APP_NAME || 'evm-ui-test-project',
  description: 'EVM UI Test Project',
  url: process.env.NEXT_PUBLIC_APP_URL || 'https://example.com', // origin must match your domain & subdomain
  icons: ['/logo.png']
}

// Track AppKit initialization
let appKitInstance: any = null

export function Providers({
  children,
  cookies
}: {
  children: React.ReactNode
  cookies?: string | null
}) {
  const [isAppKitReady, setIsAppKitReady] = React.useState(false)
  const initialState = cookies ? cookieToInitialState(wagmiAdapter.wagmiConfig as Config, cookies) : undefined

  // Initialize AppKit
  React.useEffect(() => {
    if (!appKitInstance && projectId) {
      try {
        const envConfig = parseEnvConfig()

        appKitInstance = createAppKit({
          adapters: [wagmiAdapter],
          projectId,
          networks,
          metadata,
          features: {
            analytics: envConfig.features.analytics,
            email: envConfig.features.email,
            socials: envConfig.features.socials,
            emailShowWallets: envConfig.features.emailShowWallets,
            onramp: envConfig.features.onramp,
            swaps: envConfig.features.swap,
            payWithExchange: envConfig.features.payWithExchange,
          },
          themeMode: envConfig.themeMode,
          allWallets: envConfig.allWallets,
        })
        setIsAppKitReady(true)
      } catch (error) {
        console.error('Failed to initialize AppKit:', error)
      }
    } else if (appKitInstance) {
      setIsAppKitReady(true)
    }
  }, [])

  // Show loading until AppKit is ready
  if (!isAppKitReady) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-r-transparent" />
      </div>
    )
  }

  return (
    <WagmiProvider config={wagmiAdapter.wagmiConfig as Config} initialState={initialState}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </WagmiProvider>
  )
}