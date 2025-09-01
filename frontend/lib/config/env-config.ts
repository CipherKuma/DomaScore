import { createAppKit } from '@reown/appkit/react'
import {
  polygon,
  base,
  flowMainnet,
  // Note: Import only networks that exist in @reown/appkit/networks
  // The actual availability may vary by Reown AppKit version
} from '@reown/appkit/networks'

// Import additional chains from viem for extended support
import {
  arbitrum,
  optimism,
  scroll,
  mainnet,
} from 'viem/chains'

// Import custom chain definitions
import { domaTestnet } from '../web3/chains'

// Social providers type
export type SocialProvider = 'google' | 'discord' | 'apple' | 'github' | 'x' | 'facebook' | 'twitch' | 'farcaster'

// Available networks (both Reown AppKit native and viem-supported)
export type SupportedNetwork =
  | 'polygon'
  | 'base'
  | 'flow'
  | 'arbitrum'
  | 'optimism'
  | 'scroll'
  | 'ethereum'
  | 'doma-testnet'

// Network configuration mapping
export const NETWORK_CONFIGS = {
  // Reown AppKit native networks
  polygon,
  base,
  flow: flowMainnet,
  // Viem-supported networks (for extended compatibility)
  arbitrum,
  optimism,
  scroll,
  ethereum: mainnet,
  // Custom chains
  'doma-testnet': domaTestnet,
} as const

// Extended network support (for additional chains not yet in main config)
// Users can add custom RPC configurations for these networks
export type ExtendedSupportedNetwork = SupportedNetwork
  | 'avalanche'
  | 'bsc'
  | 'gnosis'
  | 'celo'
  | 'solana'

// Default RPC URLs for extended networks not in NETWORK_CONFIGS
export const DEFAULT_RPC_URLS: Record<string, string> = {
  avalanche: 'https://api.avax.network/ext/bc/C/rpc',
  bsc: 'https://bsc-dataseed.binance.org',
  gnosis: 'https://rpc.gnosischain.com',
  celo: 'https://forno.celo.org',
  solana: 'https://api.mainnet-beta.solana.com',
}

// Environment configuration interface
export interface EnvConfig {
  // Core requirements
  walletConnectProjectId: string
  alchemyApiKey?: string

  // App metadata
  appName: string
  appUrl: string
  appDescription?: string
  appIcon?: string

  // Network configuration
  supportedChains: ExtendedSupportedNetwork[]
  defaultChain?: ExtendedSupportedNetwork

  // Reown feature toggles
  features: {
    analytics: boolean
    email: boolean
    onramp: boolean
    swap: boolean
    payWithExchange: boolean
    socials: SocialProvider[]
    emailShowWallets: boolean
  }

  // Smart account configuration
  smartAccount: {
    enabled: boolean
    sponsoredTransactions: boolean
    paymasterUrl?: string
    bundlerUrl?: string
  }

  // Theme and UI
  themeMode: 'light' | 'dark' | 'auto'
  allWallets: 'SHOW' | 'HIDE' | 'ONLY_MOBILE'

  // Advanced configuration
  enableTestnets: boolean
  customRpcUrls?: Record<string, string>

  // Development shortcuts
  isDefaults: boolean
}

// Default configuration
export const DEFAULT_CONFIG: EnvConfig = {
  walletConnectProjectId: '',
  appName: 'Web3 App',
  appUrl: 'https://localhost:3000',
  appDescription: 'A comprehensive Web3 application',
  supportedChains: ['ethereum', 'arbitrum', 'optimism', 'polygon', 'base'],
  defaultChain: 'ethereum',
  features: {
    analytics: true,
    email: true,
    onramp: true,
    swap: true,
    payWithExchange: false,
    socials: ['google', 'discord', 'apple'],
    emailShowWallets: true
  },
  smartAccount: {
    enabled: false,
    sponsoredTransactions: false
  },
  themeMode: 'auto',
  allWallets: 'SHOW',
  enableTestnets: false,
  isDefaults: false
}

// Required client-side environment variables
export const REQUIRED_CLIENT_ENV_VARS = [
  'NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID',
  'NEXT_PUBLIC_APP_NAME',
  'NEXT_PUBLIC_APP_URL',
  'NEXT_PUBLIC_SUPPORTED_CHAINS'
] as const

// Optional client-side environment variables
export const OPTIONAL_CLIENT_ENV_VARS = [
  'NEXT_PUBLIC_ALCHEMY_API_KEY',
  'NEXT_PUBLIC_APP_DESCRIPTION',
  'NEXT_PUBLIC_DEFAULT_CHAIN',
  'NEXT_PUBLIC_ENABLE_ANALYTICS',
  'NEXT_PUBLIC_ENABLE_EMAIL',
  'NEXT_PUBLIC_ENABLE_ONRAMP',
  'NEXT_PUBLIC_ENABLE_SWAP',
  'NEXT_PUBLIC_ENABLE_PAY_WITH_EXCHANGE',
  'NEXT_PUBLIC_SOCIAL_PROVIDERS',
  'NEXT_PUBLIC_EMAIL_SHOW_WALLETS',
  'NEXT_PUBLIC_SMART_ACCOUNT_ENABLED',
  'NEXT_PUBLIC_SPONSORED_TRANSACTIONS',
  'NEXT_PUBLIC_PAYMASTER_URL',
  'NEXT_PUBLIC_BUNDLER_URL',
  'NEXT_PUBLIC_THEME_MODE',
  'NEXT_PUBLIC_ALL_WALLETS',
  'NEXT_PUBLIC_ENABLE_TESTNETS',
  'NEXT_PUBLIC_CUSTOM_RPC_URLS',
  'NEXT_PUBLIC_IS_DEFAULTS',
  'NEXT_PUBLIC_TENDERLY_USERNAME',
  'NEXT_PUBLIC_TENDERLY_PROJECT_SLUG'
] as const

// Required server-side environment variables
export const REQUIRED_SERVER_ENV_VARS = [
  // Add any truly required server vars here
] as const

// Optional server-side environment variables
export const OPTIONAL_SERVER_ENV_VARS = [
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'DISABLE_AI_SUMMARIES',
  'TENDERLY_ACCESS_TOKEN',
  'PINATA_JWT',
  'DATABASE_URL',
  'MONGODB_URI',
  'NEXTAUTH_SECRET',
  'NEXTAUTH_URL'
] as const

// Parse environment variables
export function parseEnvConfig(): EnvConfig {
  const isDefaults = process.env.NEXT_PUBLIC_IS_DEFAULTS === 'true'

  if (isDefaults) {
    return { ...DEFAULT_CONFIG, isDefaults: true }
  }

  const config: EnvConfig = {
    walletConnectProjectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || '',
    alchemyApiKey: process.env.NEXT_PUBLIC_ALCHEMY_API_KEY,
    appName: process.env.NEXT_PUBLIC_APP_NAME || DEFAULT_CONFIG.appName,
    appUrl: process.env.NEXT_PUBLIC_APP_URL || DEFAULT_CONFIG.appUrl,
    appDescription: process.env.NEXT_PUBLIC_APP_DESCRIPTION,
    appIcon: process.env.NEXT_PUBLIC_APP_ICON,

    supportedChains: process.env.NEXT_PUBLIC_SUPPORTED_CHAINS
      ? (process.env.NEXT_PUBLIC_SUPPORTED_CHAINS.split(',') as ExtendedSupportedNetwork[])
      : DEFAULT_CONFIG.supportedChains,
    defaultChain: (process.env.NEXT_PUBLIC_DEFAULT_CHAIN as ExtendedSupportedNetwork) || DEFAULT_CONFIG.defaultChain,

    features: {
      analytics: process.env.NEXT_PUBLIC_ENABLE_ANALYTICS !== 'false',
      email: process.env.NEXT_PUBLIC_ENABLE_EMAIL !== 'false',
      onramp: process.env.NEXT_PUBLIC_ENABLE_ONRAMP !== 'false',
      swap: process.env.NEXT_PUBLIC_ENABLE_SWAP !== 'false',
      payWithExchange: process.env.NEXT_PUBLIC_ENABLE_PAY_WITH_EXCHANGE === 'true',
      socials: process.env.NEXT_PUBLIC_SOCIAL_PROVIDERS
        ? (process.env.NEXT_PUBLIC_SOCIAL_PROVIDERS.split(',') as SocialProvider[])
        : DEFAULT_CONFIG.features.socials,
      emailShowWallets: process.env.NEXT_PUBLIC_EMAIL_SHOW_WALLETS !== 'false'
    },

    smartAccount: {
      enabled: process.env.NEXT_PUBLIC_SMART_ACCOUNT_ENABLED === 'true',
      sponsoredTransactions: process.env.NEXT_PUBLIC_SPONSORED_TRANSACTIONS === 'true',
      paymasterUrl: process.env.NEXT_PUBLIC_PAYMASTER_URL,
      bundlerUrl: process.env.NEXT_PUBLIC_BUNDLER_URL
    },

    themeMode: (process.env.NEXT_PUBLIC_THEME_MODE as 'light' | 'dark' | 'auto') || DEFAULT_CONFIG.themeMode,
    allWallets: (process.env.NEXT_PUBLIC_ALL_WALLETS as 'SHOW' | 'HIDE' | 'ONLY_MOBILE') || DEFAULT_CONFIG.allWallets,
    enableTestnets: process.env.NEXT_PUBLIC_ENABLE_TESTNETS === 'true',
    customRpcUrls: process.env.NEXT_PUBLIC_CUSTOM_RPC_URLS
      ? JSON.parse(process.env.NEXT_PUBLIC_CUSTOM_RPC_URLS)
      : undefined,

    isDefaults: false
  }

  return config
}

// Server-side validation result type
export interface ServerValidationResult {
  valid: boolean
  missing: string[]
  configured: string[]
  warnings: string[]
  categories: Record<string, {
    configured: number
    total: number
    vars: Array<{
      name: string
      configured: boolean
      description: string
    }>
  }>
}

// Combined validation result
export interface FullValidationResult {
  clientSide: {
    valid: boolean
    missing: string[]
    recommended: string[]
  }
  serverSide?: ServerValidationResult
  overall: {
    valid: boolean
    hasServerIssues: boolean
    hasClientIssues: boolean
  }
}

// Validate server-side environment variables via API call
export async function validateServerEnvironment(): Promise<ServerValidationResult | null> {
  try {
    const response = await fetch('/api/validate-server-env', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    })

    if (!response.ok) {
      console.warn('Server environment validation failed:', response.statusText)
      return null
    }

    const data = await response.json()

    if (data.success) {
      return data.serverEnv
    } else {
      console.warn('Server environment validation error:', data.error)
      return null
    }
  } catch (error) {
    console.warn('Failed to validate server environment:', error)
    return null
  }
}

// Get actual environment variable statuses
export function getClientEnvStatus(): { present: string[]; missing: string[]; values: Record<string, string> } {
  const present: string[] = []
  const missing: string[] = []
  const values: Record<string, string> = {}

  // Direct mapping of environment variables to avoid dynamic access issues
  const envVars: Record<string, string | undefined> = {
    // Required client vars
    'NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID': process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID,
    'NEXT_PUBLIC_APP_NAME': process.env.NEXT_PUBLIC_APP_NAME,
    'NEXT_PUBLIC_APP_URL': process.env.NEXT_PUBLIC_APP_URL,
    'NEXT_PUBLIC_SUPPORTED_CHAINS': process.env.NEXT_PUBLIC_SUPPORTED_CHAINS,

    // Optional client vars
    'NEXT_PUBLIC_ALCHEMY_API_KEY': process.env.NEXT_PUBLIC_ALCHEMY_API_KEY,
    'NEXT_PUBLIC_APP_DESCRIPTION': process.env.NEXT_PUBLIC_APP_DESCRIPTION,
    'NEXT_PUBLIC_APP_ICON': process.env.NEXT_PUBLIC_APP_ICON,
    'NEXT_PUBLIC_DEFAULT_CHAIN': process.env.NEXT_PUBLIC_DEFAULT_CHAIN,
    'NEXT_PUBLIC_ENABLE_ANALYTICS': process.env.NEXT_PUBLIC_ENABLE_ANALYTICS,
    'NEXT_PUBLIC_ENABLE_EMAIL': process.env.NEXT_PUBLIC_ENABLE_EMAIL,
    'NEXT_PUBLIC_ENABLE_ONRAMP': process.env.NEXT_PUBLIC_ENABLE_ONRAMP,
    'NEXT_PUBLIC_ENABLE_SWAP': process.env.NEXT_PUBLIC_ENABLE_SWAP,
    'NEXT_PUBLIC_ENABLE_PAY_WITH_EXCHANGE': process.env.NEXT_PUBLIC_ENABLE_PAY_WITH_EXCHANGE,
    'NEXT_PUBLIC_SOCIAL_PROVIDERS': process.env.NEXT_PUBLIC_SOCIAL_PROVIDERS,
    'NEXT_PUBLIC_EMAIL_SHOW_WALLETS': process.env.NEXT_PUBLIC_EMAIL_SHOW_WALLETS,
    'NEXT_PUBLIC_SMART_ACCOUNT_ENABLED': process.env.NEXT_PUBLIC_SMART_ACCOUNT_ENABLED,
    'NEXT_PUBLIC_SPONSORED_TRANSACTIONS': process.env.NEXT_PUBLIC_SPONSORED_TRANSACTIONS,
    'NEXT_PUBLIC_PAYMASTER_URL': process.env.NEXT_PUBLIC_PAYMASTER_URL,
    'NEXT_PUBLIC_BUNDLER_URL': process.env.NEXT_PUBLIC_BUNDLER_URL,
    'NEXT_PUBLIC_THEME_MODE': process.env.NEXT_PUBLIC_THEME_MODE,
    'NEXT_PUBLIC_ALL_WALLETS': process.env.NEXT_PUBLIC_ALL_WALLETS,
    'NEXT_PUBLIC_ENABLE_TESTNETS': process.env.NEXT_PUBLIC_ENABLE_TESTNETS,
    'NEXT_PUBLIC_CUSTOM_RPC_URLS': process.env.NEXT_PUBLIC_CUSTOM_RPC_URLS,
    'NEXT_PUBLIC_IS_DEFAULTS': process.env.NEXT_PUBLIC_IS_DEFAULTS,
    'NEXT_PUBLIC_TENDERLY_USERNAME': process.env.NEXT_PUBLIC_TENDERLY_USERNAME,
    'NEXT_PUBLIC_TENDERLY_PROJECT_SLUG': process.env.NEXT_PUBLIC_TENDERLY_PROJECT_SLUG,
  }

  const allClientVars = [...REQUIRED_CLIENT_ENV_VARS, ...OPTIONAL_CLIENT_ENV_VARS]

  allClientVars.forEach(varName => {
    const value = envVars[varName]

    if (value && value.trim() !== '') {
      present.push(varName)
      // Mask sensitive values for display
      if (varName.includes('KEY') || varName.includes('SECRET') || varName.includes('TOKEN')) {
        const maskedValue = value.length > 12
          ? `${value.substring(0, 8)}...${value.substring(value.length - 4)}`
          : `${value.substring(0, 4)}...`
        values[varName] = maskedValue
      } else {
        values[varName] = value
      }
    } else {
      missing.push(varName)
      values[varName] = ''
    }
  })

  return { present, missing, values }
}

// Validate client-side configuration
export function validateConfig(config: EnvConfig): { valid: boolean; missing: string[]; recommended: string[] } {
  if (config.isDefaults) {
    return { valid: true, missing: [], recommended: [] }
  }

  const missing: string[] = []
  const recommended: string[] = []

  // Check all required environment variables systematically
  REQUIRED_CLIENT_ENV_VARS.forEach(envVar => {
    switch (envVar) {
      case 'NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID':
        if (!config.walletConnectProjectId) {
          missing.push(envVar)
        }
        break
      case 'NEXT_PUBLIC_APP_NAME':
        if (!config.appName || config.appName === DEFAULT_CONFIG.appName) {
          missing.push(envVar)
        }
        break
      case 'NEXT_PUBLIC_APP_URL':
        if (!config.appUrl || config.appUrl === DEFAULT_CONFIG.appUrl) {
          missing.push(envVar)
        }
        break
      case 'NEXT_PUBLIC_SUPPORTED_CHAINS':
        if (!config.supportedChains || config.supportedChains.length === 0) {
          missing.push(envVar)
        }
        break
    }
  })

  // Check important optional variables that are commonly needed
  if (!config.alchemyApiKey) {
    recommended.push('NEXT_PUBLIC_ALCHEMY_API_KEY')
  }

  if (!config.appDescription) {
    recommended.push('NEXT_PUBLIC_APP_DESCRIPTION')
  }

  if (config.smartAccount.enabled && !config.smartAccount.paymasterUrl) {
    missing.push('NEXT_PUBLIC_PAYMASTER_URL')
  }

  if (config.smartAccount.enabled && !config.smartAccount.bundlerUrl) {
    recommended.push('NEXT_PUBLIC_BUNDLER_URL')
  }

  // Optional but recommended validations (console warnings)
  if (config.features.onramp && !config.alchemyApiKey) {
    console.warn('NEXT_PUBLIC_ALCHEMY_API_KEY recommended for onramp functionality')
  }

  if (config.smartAccount.enabled && !config.smartAccount.paymasterUrl) {
    console.warn('NEXT_PUBLIC_PAYMASTER_URL required for sponsored transactions')
  }

  return {
    valid: missing.length === 0,
    missing,
    recommended
  }
}

// Validate both client-side and server-side configuration
export async function validateFullEnvironment(config: EnvConfig): Promise<FullValidationResult> {
  // Client-side validation
  const clientValidation = validateConfig(config)

  // Server-side validation
  const serverValidation = await validateServerEnvironment()

  // Determine overall status
  const hasClientIssues = !clientValidation.valid
  const hasServerIssues = serverValidation ? !serverValidation.valid : false
  const overall = {
    valid: clientValidation.valid && (serverValidation?.valid ?? true),
    hasServerIssues,
    hasClientIssues
  }

  return {
    clientSide: clientValidation,
    serverSide: serverValidation ?? undefined,
    overall
  }
}

// Get network configurations for the selected chains
export function getNetworkConfigs(supportedChains: ExtendedSupportedNetwork[]) {
  return supportedChains.map(chain => {
    // First try to get from NETWORK_CONFIGS (native Reown networks)
    if (chain in NETWORK_CONFIGS) {
      return NETWORK_CONFIGS[chain as keyof typeof NETWORK_CONFIGS]
    }

    // For extended networks, create basic network config
    // Note: These will need custom RPC configuration
    return null // Placeholder - will be handled in transport config
  }).filter((network): network is NonNullable<typeof network> => Boolean(network))
}

// Build RPC transport configuration
export function buildTransportConfig(config: EnvConfig) {
  const transports: Record<number, any> = {}

  config.supportedChains.forEach(chainName => {
    // Check if it's a native Reown network
    if (chainName in NETWORK_CONFIGS) {
      const networkConfig = NETWORK_CONFIGS[chainName as keyof typeof NETWORK_CONFIGS]

      // Use custom RPC if provided
      const customRpc = config.customRpcUrls?.[chainName]
      if (customRpc) {
        transports[networkConfig.id] = customRpc
        return
      }

      // Use Alchemy for supported networks
      if (config.alchemyApiKey) {
        switch (chainName) {
          case 'ethereum':
            transports[networkConfig.id] = `https://eth-mainnet.g.alchemy.com/v2/${config.alchemyApiKey}`
            break
          case 'polygon':
            transports[networkConfig.id] = `https://polygon-mainnet.g.alchemy.com/v2/${config.alchemyApiKey}`
            break
          case 'arbitrum':
            transports[networkConfig.id] = `https://arb-mainnet.g.alchemy.com/v2/${config.alchemyApiKey}`
            break
          case 'optimism':
            transports[networkConfig.id] = `https://opt-mainnet.g.alchemy.com/v2/${config.alchemyApiKey}`
            break
          case 'base':
            transports[networkConfig.id] = `https://base-mainnet.g.alchemy.com/v2/${config.alchemyApiKey}`
            break
          case 'doma-testnet':
            // Doma testnet uses its own RPC server
            transports[networkConfig.id] = 'https://rpc-testnet.doma.xyz'
            break
        }
      }

      // Fall back to default RPC if available
      if (!transports[networkConfig.id] && networkConfig.rpcUrls?.default?.http?.[0]) {
        transports[networkConfig.id] = networkConfig.rpcUrls.default.http[0]
      }
    } else {
      // For extended networks, use custom RPC or default RPC
      const customRpc = config.customRpcUrls?.[chainName]
      const defaultRpc = DEFAULT_RPC_URLS[chainName]

      if (customRpc || defaultRpc) {
        // Note: For extended networks, we'd need to create the network config
        // This is a simplified approach - in practice, you'd need full network definitions
        console.warn(`Extended network ${chainName} configured but may need custom network definition`)
      }
    }
  })

  return transports
}

// Global configuration instance
export const envConfig = parseEnvConfig()
export const configValidation = validateConfig(envConfig)