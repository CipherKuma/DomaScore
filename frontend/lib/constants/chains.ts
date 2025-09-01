/**
 * Chain ID constants
 */

export const CHAIN_IDS = {
  POLYGON_MAINNET: 137,
  BASE_MAINNET: 8453,
  FLOW_EVM_MAINNET: 747,
  DOMA_TESTNET: 97476,
} as const

/**
 * Chains that don't support Tenderly simulation
 */
export const TENDERLY_UNSUPPORTED_CHAINS = [
  CHAIN_IDS.FLOW_EVM_MAINNET,
] as const

/**
 * Check if Tenderly simulation is supported for a chain
 */
export function isTenderlySupported(chainId: number): boolean {
  return !TENDERLY_UNSUPPORTED_CHAINS.includes(chainId as any)
}