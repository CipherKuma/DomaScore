import type { Chain } from '../types/web3'

// Helper function to build full URL for local assets
function getFullIconUrl(path: string): string {
  // Check if it's already a full URL
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path
  }

  // For development and production, use the app URL from environment or current origin
  const baseUrl = typeof window !== 'undefined'
    ? window.location.origin
    : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

  return `${baseUrl}${path}`
}

export const polygon: Chain = {
  id: 137,
  name: 'Polygon',
  network: 'matic',
  nativeCurrency: {
    name: 'POL',
    symbol: 'POL',
    decimals: 18,
  },
  rpcUrls: {
public: { http: ['https://polygon-mainnet.g.alchemy.com/v2/'+ process.env.NEXT_PUBLIC_ALCHEMY_API_KEY] },
    default: { http: ['https://polygon-mainnet.g.alchemy.com/v2/'+ process.env.NEXT_PUBLIC_ALCHEMY_API_KEY] },
  },
  blockExplorers: {
    default: { name: 'PolygonScan', url: 'https://polygonscan.com' },
  },
  iconUrl: 'https://icons.llamao.fi/icons/chains/rsz_polygon.jpg'
}

export const base: Chain = {
  id: 8453,
  name: 'Base',
  network: 'base',
  nativeCurrency: {
    name: 'Ether',
    symbol: 'ETH',
    decimals: 18,
  },
  rpcUrls: {
    public: { http: ['https://base-mainnet.g.alchemy.com/v2/'+ process.env.NEXT_PUBLIC_ALCHEMY_API_KEY] },
    default: { http: ['https://base-mainnet.g.alchemy.com/v2/'+ process.env.NEXT_PUBLIC_ALCHEMY_API_KEY] },
  },
  blockExplorers: {
    default: { name: 'BaseScan', url: 'https://basescan.org' },
  },
  iconUrl: 'https://icons.llamao.fi/icons/chains/rsz_base.jpg'
}

export const flowMainnet: Chain = {
  id: 747,
  name: 'Flow EVM',
  network: 'flow-evm',
  nativeCurrency: {
    name: 'Flow',
    symbol: 'FLOW',
    decimals: 18,
  },
  rpcUrls: {
    public: { http: ['https://mainnet.evm.nodes.onflow.org'] },
    default: { http: ['https://mainnet.evm.nodes.onflow.org'] },
  },
  blockExplorers: {
    default: { name: 'FlowScan', url: 'https://evm.flowscan.io' },
  },
  iconUrl: 'https://icons.llamao.fi/icons/chains/rsz_flow.jpg'
}

export const domaTestnet: Chain = {
  id: 97476,
  name: 'Doma Testnet',
  network: 'doma-testnet',
  nativeCurrency: {
    name: 'Ether',
    symbol: 'ETH',
    decimals: 18,
  },
  rpcUrls: {
    public: { http: ['https://rpc-testnet.doma.xyz'] },
    default: { http: ['https://rpc-testnet.doma.xyz'] },
  },
  blockExplorers: {
    default: { name: 'Doma Explorer', url: 'https://explorer-testnet.doma.xyz' },
  },
  testnet: true,
  iconUrl: getFullIconUrl('/chain-logos/doma.png')
}

// Chain collections
export const supportedChains: Chain[] = [
  polygon,
  base,
  flowMainnet,
  domaTestnet
]

export const testnetChains: Chain[] = [
  domaTestnet
]

export const mainnetChains: Chain[] = [
  polygon,
  base,
  flowMainnet
]

// Helper functions
export function getChainById(chainId: number): Chain | undefined {
  return supportedChains.find(chain => chain.id === chainId)
}

export function getChainName(chainId: number): string {
  const chain = getChainById(chainId)
  return chain?.name || 'Unknown Chain'
}

export function getChainIcon(chainId: number): string | undefined {
  const chain = getChainById(chainId)
  return chain?.iconUrl
}

export function getExplorerUrl(chainId: number): string | undefined {
  const chain = getChainById(chainId)
  return chain?.blockExplorers?.default.url
}

export function getExplorerLink(
  chainId: number,
  hash: string,
  type: 'tx' | 'address' | 'token' | 'block' = 'tx'
): string | null {
  const explorerUrl = getExplorerUrl(chainId)
  if (!explorerUrl) return null
  
  switch (type) {
    case 'tx':
      return `${explorerUrl}/tx/${hash}`
    case 'address':
      return `${explorerUrl}/address/${hash}`
    case 'token':
      return `${explorerUrl}/token/${hash}`
    case 'block':
      return `${explorerUrl}/block/${hash}`
    default:
      return `${explorerUrl}/tx/${hash}`
  }
}

export function isTestnet(chainId: number): boolean {
  const chain = getChainById(chainId)
  return chain?.testnet || false
}

// Use getChainMetadata from assets - imported above