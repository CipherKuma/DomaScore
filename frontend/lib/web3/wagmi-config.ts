import { WagmiAdapter } from '@reown/appkit-adapter-wagmi'
import { polygon, base, flowMainnet } from '@reown/appkit/networks'
import { cookieStorage, createStorage } from '@wagmi/core'
import { http } from 'viem'
import { domaTestnet } from '@/lib/web3/chains'
import { getNetworkConfigs, parseEnvConfig } from '@/lib/config/env-config'

// Get projectId from https://dashboard.reown.com
export const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID

if (!projectId) {
  throw new Error('Project ID is not defined')
}

// Get networks from environment configuration
const envConfig = parseEnvConfig()
const configuredNetworks = getNetworkConfigs(envConfig.supportedChains)

// Define networks with custom transports based on environment
export const networks = configuredNetworks.length > 0 ? configuredNetworks : [polygon, base, flowMainnet]

// Build transport configuration based on environment
const transports: Record<number, any> = {}
networks.forEach(network => {
  if (network.id === domaTestnet.id) {
    // Use Doma testnet RPC
    transports[network.id] = http('https://rpc-testnet.doma.xyz')
  } else if (network.id === polygon.id && process.env.NEXT_PUBLIC_ALCHEMY_API_KEY) {
    transports[network.id] = http('https://polygon-mainnet.g.alchemy.com/v2/' + process.env.NEXT_PUBLIC_ALCHEMY_API_KEY)
  } else if (network.id === base.id && process.env.NEXT_PUBLIC_ALCHEMY_API_KEY) {
    transports[network.id] = http('https://base-mainnet.g.alchemy.com/v2/' + process.env.NEXT_PUBLIC_ALCHEMY_API_KEY)
  } else if (network.id === flowMainnet.id) {
    transports[network.id] = http('https://mainnet.evm.nodes.onflow.org')
  } else if (network.rpcUrls?.default?.http?.[0]) {
    // Fallback to default RPC
    transports[network.id] = http(network.rpcUrls.default.http[0])
  }
})

// Create Wagmi Adapter
export const wagmiAdapter = new WagmiAdapter({
  storage: createStorage({
    storage: cookieStorage
  }),
  ssr: true,
  projectId,
  networks,
  transports
})

// Export the wagmi config from the adapter
export const config = wagmiAdapter.wagmiConfig

// Re-export from viem and wagmi for convenience
export { createPublicClient, createWalletClient, http } from 'viem'
export { usePublicClient, useWalletClient } from 'wagmi'