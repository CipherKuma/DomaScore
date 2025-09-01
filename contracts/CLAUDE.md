# CLAUDE.md - Foundry Template Instructions

## Core Assertions

1. **NEVER use Etherscan** - All verification uses Blockscout
2. **NEVER commit private keys** - Use environment variables only
3. **ALWAYS verify contracts** - Automatic on deployment via Blockscout
4. **ALWAYS use separate keys** - PRIVATE_KEY (testnet), MAINNET_PRIVATE_KEY (mainnet)
5. **ALWAYS test before deploy** - Run full test suite including gas snapshots

## Critical Environment Variables

```bash
PRIVATE_KEY=              # Testnet deployments only
MAINNET_PRIVATE_KEY=      # Mainnet deployments only  
TENDERLY_ACCESS_TOKEN=    # Required for debugging
```

## Development Rules

### Contract Development
- Use custom errors instead of require() strings
- Follow checks-effects-interactions pattern
- Implement access control where needed
- Use existing libraries (OpenZeppelin, Solmate, Solady)
- Place contracts in src/, interfaces in src/interfaces/

### Testing Hierarchy
1. Unit tests first (`make test-unit`)
2. Fuzz tests for edge cases (`make test-fuzz`)
3. Invariant tests for protocol properties (`make test-invariant`)
4. **Fork tests on target network** (`make test-fork NETWORK=sepolia`)
5. Gas snapshots for optimization (`make test-gas-snapshot`)

### Deployment Process - FORK FIRST MANDATORY

**CRITICAL**: Always fork and test before deploying to actual networks

```bash
# Step 1: Fork target network and test deployment
make deploy-fork NETWORK=sepolia        # Test on forked network first
make test-fork-deployment NETWORK=sepolia  # Verify everything works

# Step 2: Only after fork testing succeeds, deploy to actual network
make deploy-testnet NETWORK=sepolia     # Deploy to real network
make verify-deployment NETWORK=sepolia  # Final verification on actual network
```

**Mainnet Process**:
```bash
# Step 1: Fork mainnet and test everything
make deploy-fork NETWORK=mainnet
make test-fork-deployment NETWORK=mainnet

# Step 2: Deploy to actual mainnet only after fork success
make deploy-mainnet NETWORK=mainnet
```

## Debugging Workflow

### Step 1: Use Foundry/Cast Tools First
```bash
# Decode revert reason
cast 4byte-decode 0x08c379a0

# Check transaction
cast tx <tx_hash> --rpc-url $RPC_URL

# Run trace
cast run <tx_hash> --rpc-url $RPC_URL

# Check logs
cast logs --address <contract> --rpc-url $RPC_URL
```

### Step 2: If Cast Fails, Use Tenderly (MANDATORY)
```bash
# Debug failed transaction
make debug-tx TX_HASH=0x... NETWORK=sepolia

# Simulate transaction
make simulate-failure TARGET=0x... DATA=0x... NETWORK=sepolia

# Get Tenderly dashboard link
make tenderly-info
```

**IMPORTANT**: Smart contracts often fail silently. If you can't identify the error with cast, you MUST use Tenderly for debugging.

## Key Commands

```bash
# Development
make build              # Compile contracts
make test              # Run all tests
make test-gas          # Test with gas report
make snapshot          # Create gas snapshot
make size              # Check contract sizes

# Fork Testing (MANDATORY before deployment)
make test-fork NETWORK=sepolia        # Run tests on forked network
make deploy-fork NETWORK=sepolia      # Deploy to forked network
make test-fork-deployment NETWORK=sepolia  # Test fork deployment
make fork-interact NETWORK=sepolia    # Interact with fork deployment

# Security
make slither           # Run security analysis
make format            # Format code
make lint              # Lint contracts

# Deployment & Verification (only AFTER fork testing)
make deploy-local      # Deploy to anvil
make deploy-testnet    # Deploy to testnet (auto-verify)
make deploy-mainnet    # Deploy to mainnet (auto-verify)
make verify           # Manual Blockscout verification
make verify-deployment # Verify deployment works correctly

# Debugging
make debug-tx         # Debug with Tenderly
make interact-info    # Get contract info
```

## Design Practices

1. **Gas Optimization**
   - Always check gas snapshots before/after changes
   - Use unchecked blocks for safe math
   - Pack struct variables efficiently
   - Use immutable/constant where possible

2. **Security First**
   - No external calls in constructors
   - Validate all inputs
   - Use reentrancy guards
   - Emit events for all state changes

3. **Testing Standards**
   - 100% line coverage minimum
   - Fuzz test all public functions
   - Test edge cases explicitly
   - Use table tests for multiple scenarios

4. **Code Organization**
   - One contract per file
   - Clear naming conventions
   - Comprehensive NatSpec comments
   - Follow Solidity style guide

## Package Management

Use Soldeer (native Foundry package manager):
```bash
make soldeer-install PACKAGE=@openzeppelin-contracts
make soldeer-update
```

Dependencies configured in foundry.toml [dependencies] section.

## Fork Testing Rules

### Fork-First Development
1. **NEVER deploy directly to live networks** - Always fork first
2. **Test on exact target network conditions** - Use same RPC, block number
3. **Verify gas estimates are accurate** - Fork shows real network gas costs
4. **Test with real contract interactions** - Fork includes existing contracts
5. **Debug issues cheaply** - Fix problems on fork before expensive mainnet

### Fork Testing Workflow
```bash
# 1. Run standard tests first
make test

# 2. Fork target network and run fork tests  
make test-fork NETWORK=sepolia

# 3. Deploy to fork and test deployment
make deploy-fork NETWORK=sepolia
make test-fork-deployment NETWORK=sepolia

# 4. Only after fork success, deploy to real network
make deploy-testnet NETWORK=sepolia
```

### Fork Environment Variables
Set these in .env for fork testing:
```bash
SEPOLIA_RPC_URL=https://...     # For sepolia forks
MAINNET_RPC_URL=https://...     # For mainnet forks
ARBITRUM_RPC_URL=https://...    # For arbitrum forks
POLYGON_RPC_URL=https://...     # For polygon forks
```

## Remember

- **Fork testing is MANDATORY** - Never skip this step
- Network detection is automatic (uses correct private key)
- Blockscout verification happens during deployment
- Use --slow flag for Tenderly operations
- Always run slither before mainnet deployment
- Gas snapshots help track optimization progress
- Tenderly is MANDATORY when cast debugging fails
- **Fork first, deploy second** - This saves time and money