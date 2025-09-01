# Web3 Frontend Development Guide

## Structure & Naming
- Lowercase filenames: `user-profile.tsx`, `wallet-connection.tsx`
- Modular single-responsibility components
- Organized folders: `components/wallet/`, `hooks/`, `utils/`

## Claude code sub agents
- **ui-builder agent**: UI work, uses pre-built @cipherops/evm-ui-starter components
- **evm-integration agent**: Wallet connections, contracts, transactions
- **supabase-integrator agent**: Database ops (service role access, no auth/RLS)
- **mongodb-integrator agent**: Document operations (direct access)
- **app-flow-tester agent**: E2E testing, coordinates fixes with other agents

## Web3 Patterns
- wagmi hooks for reads, viem clients for writes
- Error boundaries and loading states
- Component composition over custom builds

## EVM Development Patterns
- Use wagmi hooks for blockchain interactions
- Implement proper error handling and loading states
- Follow React patterns for state management
- Use TypeScript for type safety