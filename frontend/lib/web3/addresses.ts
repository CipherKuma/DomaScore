import type { Address } from 'viem'

// Contract addresses organized by chain ID and contract name
export const ADDRESSES: Record<number, Record<string, Address>> = {
  11155111: {
    Counter: '0x773d64029E11408B2D455e5931Bc5F1C2e828b6B',
    FreeMintERC20: '0xab11cda079c613eFA68C35dC46e4C05E0b1e1645',
    FreeMintERC721: '0xCAe1c804932AB07d3428774058eC14Fb4dfb2baB',
  },
} as const

// Helper function to get contract address
export function getContractAddress(chainId: number, contractName: string): Address | undefined {
  return ADDRESSES[chainId]?.[contractName]
}

// Helper function to get all addresses for a chain
export function getChainAddresses(chainId: number): Record<string, Address> | undefined {
  return ADDRESSES[chainId]
}

// Helper function to check if contract is deployed on chain
export function isContractDeployed(chainId: number, contractName: string): boolean {
  const address = getContractAddress(chainId, contractName)
  return address !== undefined && address !== '0x0000000000000000000000000000000000000000'
}