import { WagmiAdapter } from '@reown/appkit-adapter-wagmi'
import { cookieStorage, createStorage } from '@wagmi/core'
import { http } from 'viem'
import {
  type EnvConfig,
  type ExtendedSupportedNetwork,
  getNetworkConfigs,
  buildTransportConfig,
  NETWORK_CONFIGS
} from '@/lib/config/env-config'

// Cache for wagmi adapters to avoid recreating unnecessarily
const wagmiAdapterCache = new Map<string, WagmiAdapter>()

export interface ChainValidationResult {
  supportedChains: string[]
  unsupportedChains: string[]
  isValid: boolean
  errorMessage?: string
}

export function validateChains(requestedChains: string[]): ChainValidationResult {
  const supportedChains: string[] = []
  const unsupportedChains: string[] = []

  requestedChains.forEach(chainName => {
    if (chainName in NETWORK_CONFIGS) {
      supportedChains.push(chainName)
    } else {
      unsupportedChains.push(chainName)
    }
  })

  const isValid = supportedChains.length > 0
  let errorMessage: string | undefined

  if (!isValid) {
    errorMessage = `No supported chains found. Supported chains: ${Object.keys(NETWORK_CONFIGS).join(', ')}`
  } else if (unsupportedChains.length > 0) {
    errorMessage = `Some chains are not supported: ${unsupportedChains.join(', ')}. Supported chains: ${Object.keys(NETWORK_CONFIGS).join(', ')}`
  }

  return {
    supportedChains,
    unsupportedChains,
    isValid,
    errorMessage
  }
}

export function createDynamicWagmiAdapter(config: EnvConfig): WagmiAdapter | null {
  // If not configured, return null
  if (!config.walletConnectProjectId || !config.supportedChains.length) {
    return null
  }

  // Validate chains before proceeding
  const chainValidation = validateChains(config.supportedChains)
  if (!chainValidation.isValid) {
    console.error('Chain validation failed:', chainValidation.errorMessage)
    return null
  }

  // Log warnings for unsupported chains
  if (chainValidation.unsupportedChains.length > 0) {
    console.warn('Some chains are not supported:', chainValidation.unsupportedChains)
    console.warn('Only using supported chains:', chainValidation.supportedChains)
  }

  // Create cache key based on configuration
  const cacheKey = JSON.stringify({
    projectId: config.walletConnectProjectId,
    chains: config.supportedChains,
    customRpcs: config.customRpcUrls,
    alchemyKey: config.alchemyApiKey
  })

  // Return cached adapter if available
  if (wagmiAdapterCache.has(cacheKey)) {
    return wagmiAdapterCache.get(cacheKey)!
  }

  try {
    // Get network configurations - only use supported chains
    const networks = getNetworkConfigs(chainValidation.supportedChains as ExtendedSupportedNetwork[])
    if (!networks.length) {
      console.warn('No valid networks found for configuration')
      return null
    }

    // Build transport configuration - only use supported chains
    const transports: Record<number, any> = {}
    chainValidation.supportedChains.forEach(chainName => {
      // Only process networks that exist in NETWORK_CONFIGS (native Reown networks)
      if (chainName in NETWORK_CONFIGS) {
        const networkConfig = NETWORK_CONFIGS[chainName as keyof typeof NETWORK_CONFIGS]

        // Use custom RPC if provided
        const customRpc = config.customRpcUrls?.[chainName]
        if (customRpc) {
          transports[networkConfig.id] = http(customRpc)
          return
        }

        // Use Alchemy for supported networks
        if (config.alchemyApiKey) {
          switch (chainName) {
            case 'ethereum':
              transports[networkConfig.id] = http(`https://eth-mainnet.g.alchemy.com/v2/${config.alchemyApiKey}`)
              break
            case 'polygon':
              transports[networkConfig.id] = http(`https://polygon-mainnet.g.alchemy.com/v2/${config.alchemyApiKey}`)
              break
            case 'arbitrum':
              transports[networkConfig.id] = http(`https://arb-mainnet.g.alchemy.com/v2/${config.alchemyApiKey}`)
              break
            case 'optimism':
              transports[networkConfig.id] = http(`https://opt-mainnet.g.alchemy.com/v2/${config.alchemyApiKey}`)
              break
            case 'base':
              transports[networkConfig.id] = http(`https://base-mainnet.g.alchemy.com/v2/${config.alchemyApiKey}`)
              break
            case 'doma-testnet':
              // Doma testnet uses its own RPC server
              transports[networkConfig.id] = http('https://rpc-testnet.doma.xyz')
              break
            default:
              // Fall back to default RPC
              if (networkConfig.rpcUrls?.default?.http?.[0]) {
                transports[networkConfig.id] = http(networkConfig.rpcUrls.default.http[0])
              }
          }
        } else {
          // Fall back to default RPC if available
          if (networkConfig.rpcUrls?.default?.http?.[0]) {
            transports[networkConfig.id] = http(networkConfig.rpcUrls.default.http[0])
          }
        }
      } else {
        // For extended networks that aren't native to Reown, warn about missing implementation
        console.warn(`Extended network "${chainName}" is not natively supported by Reown AppKit. Custom network configuration would be needed.`)
      }
    })

    // Create Wagmi Adapter
    const adapter = new WagmiAdapter({
      storage: createStorage({
        storage: cookieStorage
      }),
      ssr: true,
      projectId: config.walletConnectProjectId,
      networks,
      transports
    })

    // Cache the adapter
    wagmiAdapterCache.set(cacheKey, adapter)

    return adapter
  } catch (error) {
    console.error('Failed to create dynamic wagmi adapter:', error)
    return null
  }
}

// Clear cache when configuration changes significantly
export function clearWagmiAdapterCache() {
  wagmiAdapterCache.clear()
}

// Build AppKit metadata from configuration
export function buildAppKitMetadata(config: EnvConfig) {
  return {
    name: config.appName,
    description: config.appDescription || `${config.appName} - A Web3 Application`,
    url: config.appUrl,
    icons: config.appIcon ? [config.appIcon] : ['/logo.png']
  }
}

// Build AppKit features configuration
export function buildAppKitFeatures(config: EnvConfig) {
  return {
    analytics: config.features.analytics,
    email: config.features.email,
    socials: config.features.socials,
    emailShowWallets: config.features.emailShowWallets,
    onramp: config.features.onramp,
    swaps: config.features.swap,
    // Note: payWithExchange might need special setup depending on Reown's implementation
  }
}

// Build complete AppKit configuration
export function buildAppKitConfig(config: EnvConfig, wagmiAdapter: WagmiAdapter) {
  const networks = getNetworkConfigs(config.supportedChains)
  const metadata = buildAppKitMetadata(config)
  const features = buildAppKitFeatures(config)

  return {
    adapters: [wagmiAdapter],
    projectId: config.walletConnectProjectId,
    networks,
    metadata,
    features,
    themeMode: config.themeMode,
    allWallets: config.allWallets,
    // Add smart account configuration if enabled
    ...(config.smartAccount.enabled && {
      // Note: Smart account configuration will depend on Reown's specific implementation
      // This is a placeholder for future smart account features
      smartAccount: {
        enabled: true,
        sponsoredTransactions: config.smartAccount.sponsoredTransactions,
        paymasterUrl: config.smartAccount.paymasterUrl,
        bundlerUrl: config.smartAccount.bundlerUrl,
      }
    })
  }
}