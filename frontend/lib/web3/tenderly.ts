/**
 * Tenderly SDK client-side wrapper
 * Now uses server-side API to protect access token
 */

import { tenderlyCache } from './tenderly-cache'

// Tenderly types - these are not exported from SDK so we define them locally
interface SimulateTransactionParams {
  from: string;
  to: string;
  input?: string;
  value?: string;
  gas?: number;
  gas_price?: string;
  network_id: number;
  save?: boolean;
  save_if_fails?: boolean;
  simulation_type?: string;
  state_objects?: Array<{
    contract: string;
    storage: Record<string, string>;
  }>;
  block_number?: number;
}

interface SimulationData {
  success?: boolean;
  status?: boolean;
  gasUsed?: number;
  gas_used?: number;
  gasLimit?: number;
  gas?: number;
  blockNumber?: number;
  block_number?: number;
  logs?: unknown[];
  stateChanges?: unknown[];
  state_objects?: unknown[];
  assetChanges?: unknown[];
  asset_changes?: unknown[];
  callTrace?: unknown;
  call_trace?: unknown;
  trace?: unknown;
  errorMessage?: string;
  error_message?: string;
  errorInfo?: unknown;
  error_info?: unknown;
}

interface SimulationResponse {
  simulation: SimulationData;
}

// Mock Tenderly client interface for compatibility
export interface TenderlyClient {
  simulator: {
    simulateTransaction: (params: SimulateTransactionParams) => Promise<SimulationResponse>;
  };
}

// Create a mock client that calls our server-side API
export function getTenderlyClient(): TenderlyClient {
  return {
    simulator: {
      simulateTransaction: async (params: SimulateTransactionParams): Promise<SimulationResponse> => {
        try {
          if (!params || !params.from || !params.to) {
            throw new Error('Invalid simulation parameters: missing required fields');
          }
          
          // Check cache first
          const cachedResult = tenderlyCache.get({
            from: params.from as `0x${string}`,
            to: params.to as `0x${string}`,
            input: params.input,
            value: params.value,
            network_id: params.network_id,
            block_number: params.block_number,
          });
          
          if (cachedResult) {
            return cachedResult;
          }
          console.log("Tenderly Params")
          console.log(params)
          
        const response = await fetch('/api/tenderly/simulate', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(params),
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Tenderly API error: ${response.status}`);
          }

          const data = await response.json();
          
          if (!data.success) {
            throw new Error(data.error || 'Simulation failed');
          }

          // Return the raw simulation data in the expected format
          const result = {
            simulation: data.raw || data.simulation,
          } as SimulationResponse;
          
          // Cache the successful result
          tenderlyCache.set({
            from: params.from as `0x${string}`,
            to: params.to as `0x${string}`,
            input: params.input,
            value: params.value,
            network_id: params.network_id,
            block_number: params.block_number,
          }, result);
          
          return result;
        } catch (error) {
          console.log("Tenderly Error")
          console.log(error)
          const errorMessage = error instanceof Error ? error.message : String(error);
          console.error('Failed to simulate transaction:', errorMessage);
          throw error;
        }
      },
    },
  };
}

// Helper function to format simulation results
export function formatSimulationResult(simulation: SimulationResponse) {
  const simulationData = simulation?.simulation || simulation || {}
  return {
    success: simulationData.success || simulationData.status === true,
    gasUsed: simulationData.gasUsed || simulationData.gas_used,
    gasLimit: simulationData.gasLimit || simulationData.gas,
    blockNumber: simulationData.blockNumber || simulationData.block_number,
    logs: simulationData.logs || [],
    stateChanges: simulationData.stateChanges || simulationData.state_objects || [],
    assetChanges: simulationData.assetChanges || simulationData.asset_changes || [],
    callTrace: simulationData.callTrace || simulationData.call_trace || simulationData.trace,
    errorMessage: simulationData.errorMessage || simulationData.error_message,
    errorInfo: simulationData.errorInfo || simulationData.error_info,
  };
}

// Export types for use in other modules
export type { SimulateTransactionParams, SimulationResponse };