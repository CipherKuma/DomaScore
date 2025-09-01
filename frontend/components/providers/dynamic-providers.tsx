'use client'

import * as React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider, type Config } from 'wagmi'
import { createAppKit } from '@reown/appkit/react'
import { cookieToInitialState } from 'wagmi'
import { useConfiguration } from '@/components/config/configuration-provider'
import {
  createDynamicWagmiAdapter,
  buildAppKitConfig,
  clearWagmiAdapterCache,
  validateChains,
  type ChainValidationResult
} from '@/lib/web3/dynamic-wagmi-config'
import { toast } from 'sonner'

const queryClient = new QueryClient()

// Track AppKit instance globally
let appKitInstance: any = null

interface DynamicProvidersProps {
  children: React.ReactNode
  cookies?: string | null
}

export function DynamicProviders({ children, cookies }: DynamicProvidersProps) {
  const { config, isConfigured } = useConfiguration()
  const [wagmiAdapter, setWagmiAdapter] = React.useState<any>(null)
  const [isAppKitReady, setIsAppKitReady] = React.useState(false)
  const [initializationError, setInitializationError] = React.useState<string | null>(null)
  const [chainValidation, setChainValidation] = React.useState<ChainValidationResult | null>(null)
  const [isInitializing, setIsInitializing] = React.useState(false)

  // Initialize wagmi adapter and AppKit when configuration changes
  React.useEffect(() => {
    let mounted = true

    const initializeProviders = async () => {
      if (!isConfigured || !config.walletConnectProjectId) {
        setWagmiAdapter(null)
        setIsAppKitReady(false)
        setInitializationError(null)
        return
      }

      setIsInitializing(true)
      setInitializationError(null)

      try {
        // Validate chains first
        const validation = validateChains(config.supportedChains)
        setChainValidation(validation)

        if (!validation.isValid) {
          throw new Error(`Chain configuration error: ${validation.errorMessage}`)
        }

        // Show warnings for unsupported chains
        if (validation.unsupportedChains.length > 0) {
          console.warn('Unsupported chains detected:', validation.unsupportedChains)
          toast.warning(`Some chains are not supported: ${validation.unsupportedChains.join(', ')}. Only using: ${validation.supportedChains.join(', ')}`)
        }

        // Debug: Log validation results
        console.log('Chain validation results:', validation)
        console.log('Config:', config)

        // Clear any existing AppKit instance
        if (appKitInstance) {
          try {
            // Note: AppKit might not have a destroy method, but we should clear our reference
            appKitInstance = null
          } catch (error) {
            console.warn('Error clearing AppKit instance:', error)
          }
        }

        // Clear wagmi adapter cache to ensure fresh configuration
        clearWagmiAdapterCache()

        // Create new wagmi adapter
        const newAdapter = createDynamicWagmiAdapter(config)
        if (!newAdapter) {
          throw new Error(`Failed to create wagmi adapter. ${validation.errorMessage || 'Check your configuration'}`)
        }

        if (!mounted) return

        setWagmiAdapter(newAdapter)

        // Build AppKit configuration
        const appKitConfig = buildAppKitConfig(config, newAdapter)

        // Create new AppKit instance
        try {
          console.log('Creating AppKit with config:', appKitConfig)
          appKitInstance = createAppKit(appKitConfig)
          console.log('AppKit created successfully:', appKitInstance)

          if (!mounted) return

          setIsAppKitReady(true)
          toast.success('Web3 providers initialized successfully')
        } catch (appKitError) {
          console.error('AppKit initialization error:', appKitError)
          console.error('AppKit config that failed:', appKitConfig)
          throw new Error(`AppKit initialization failed: ${appKitError instanceof Error ? appKitError.message : 'Unknown error'}`)
        }

      } catch (error) {
        console.error('Provider initialization error:', error)

        if (!mounted) return

        const errorMessage = error instanceof Error ? error.message : 'Unknown initialization error'
        setInitializationError(errorMessage)
        setWagmiAdapter(null)
        setIsAppKitReady(false)

        toast.error(`Failed to initialize Web3 providers: ${errorMessage}`)
      } finally {
        if (mounted) {
          setIsInitializing(false)
        }
      }
    }

    initializeProviders()

    return () => {
      mounted = false
    }
  }, [config, isConfigured])

  // If not configured, show loading or let configuration guard handle it
  if (!isConfigured || !config.walletConnectProjectId) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-r-transparent" />
          <p className="text-muted-foreground">Waiting for configuration...</p>
        </div>
      </div>
    )
  }

  // Show initialization error
  if (initializationError) {
    const isChainError = initializationError.includes('Chain configuration error')

    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="text-center max-w-lg">
          <div className="h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
            <svg className="h-6 w-6 text-destructive" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold mb-2">
            {isChainError ? 'Chain Configuration Error' : 'Initialization Failed'}
          </h2>
          <p className="text-muted-foreground mb-4">{initializationError}</p>

          {chainValidation && (
            <div className="text-left bg-muted/50 rounded-lg p-4 mb-4">
              <h3 className="font-medium mb-2">Chain Configuration Details:</h3>

              {chainValidation.supportedChains.length > 0 && (
                <div className="mb-2">
                  <span className="text-sm font-medium text-green-600">✓ Supported chains:</span>
                  <p className="text-sm text-muted-foreground">{chainValidation.supportedChains.join(', ')}</p>
                </div>
              )}

              {chainValidation.unsupportedChains.length > 0 && (
                <div className="mb-2">
                  <span className="text-sm font-medium text-red-600">✗ Unsupported chains:</span>
                  <p className="text-sm text-muted-foreground">{chainValidation.unsupportedChains.join(', ')}</p>
                </div>
              )}

              <div className="mt-3 pt-3 border-t border-border">
                <p className="text-xs text-muted-foreground">
                  To fix this, update your NEXT_PUBLIC_SUPPORTED_CHAINS environment variable to only include supported chains,
                  or contact your developer to add support for the missing chains.
                </p>
              </div>
            </div>
          )}

          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  // Show loading while initializing
  if (isInitializing || !wagmiAdapter || !isAppKitReady) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-r-transparent" />
          <p className="text-muted-foreground">
            {isInitializing ? 'Initializing Web3 providers...' : 'Loading application...'}
          </p>
        </div>
      </div>
    )
  }

  // Get initial state from cookies
  const initialState = cookies
    ? cookieToInitialState(wagmiAdapter.wagmiConfig as Config, cookies)
    : undefined

  return (
    <WagmiProvider config={wagmiAdapter.wagmiConfig as Config} initialState={initialState}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </WagmiProvider>
  )
}