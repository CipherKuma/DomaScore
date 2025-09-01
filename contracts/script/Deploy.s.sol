// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {BaseScript} from "./Base.s.sol";
import {Counter} from "@/Counter.sol";
import {console2} from "forge-std/console2.sol";

/// @title DeployScript
/// @notice Main deployment script for all contracts
contract DeployScript is BaseScript {
    /// @notice Main deployment function
    function run() public returns (Counter) {
        // Start deployment
        DeploymentConfig memory config = startDeployment();

        // Deploy contracts
        Counter counter = deployCounter();

        // Save deployments
        saveDeployment("Counter", address(counter));

        // Verify contracts if needed
        if (config.verify && !isLocal()) {
            // Use Blockscout for verification by default
            verifyContract(address(counter), "src/Counter.sol:Counter");
        }

        // End deployment
        endDeployment();

        return counter;
    }

    /// @notice Deploy Counter contract
    function deployCounter() internal returns (Counter) {
        console2.log("Deploying Counter...");
        
        Counter counter = new Counter();
        
        console2.log("Counter deployed to:", address(counter));
        console2.log("Counter owner:", counter.owner());
        
        return counter;
    }

    /// @notice Deploy with deterministic address
    function runDeterministic() public returns (Counter) {
        // Start deployment
        DeploymentConfig memory config = startDeployment();

        // Generate salt
        bytes32 salt = generateSalt("Counter");

        // Deploy contracts deterministically
        Counter counter = deployCounterDeterministic(salt);

        // Save deployments
        saveDeployment("Counter", address(counter));

        // Verify contracts if needed
        if (config.verify && !isLocal()) {
            // Use Blockscout for verification by default
            verifyContract(address(counter), "src/Counter.sol:Counter");
        }

        // End deployment
        endDeployment();

        return counter;
    }

    /// @notice Deploy Counter with CREATE2
    function deployCounterDeterministic(bytes32 salt) internal returns (Counter) {
        console2.log("Deploying Counter with CREATE2...");
        console2.log("Salt:", vm.toString(salt));

        // Calculate expected address
        bytes memory bytecode = abi.encodePacked(type(Counter).creationCode);
        address expectedAddress = predictCreate2Address(salt, keccak256(bytecode));
        console2.log("Expected address:", expectedAddress);

        // Deploy
        address deployed = deployDeterministic(bytecode, salt);
        require(deployed == expectedAddress, "Unexpected deployment address");

        Counter counter = Counter(deployed);
        console2.log("Counter deployed to:", address(counter));
        
        return counter;
    }
}

/// @title DeployMultichain
/// @notice Deploy to multiple chains with different configurations
contract DeployMultichain is BaseScript {
    struct ChainConfig {
        address owner;
        uint256 initialValue;
    }

    mapping(uint256 => ChainConfig) public chainConfigs;

    constructor() {
        // Configure per-chain settings
        chainConfigs[MAINNET] = ChainConfig({
            owner: 0x1234567890123456789012345678901234567890,
            initialValue: 0
        });
        
        chainConfigs[SEPOLIA] = ChainConfig({
            owner: msg.sender,
            initialValue: 100
        });
        
        chainConfigs[LOCALHOST] = ChainConfig({
            owner: msg.sender,
            initialValue: 42
        });
    }

    function run() public {
        // Start deployment
        DeploymentConfig memory config = startDeployment();
        
        // Get chain-specific configuration
        ChainConfig memory chainConfig = chainConfigs[block.chainid];
        if (chainConfig.owner == address(0)) {
            chainConfig.owner = config.deployer;
        }

        // Deploy Counter
        Counter counter = new Counter();
        
        // Configure based on chain
        if (chainConfig.initialValue > 0) {
            counter.incrementBy(chainConfig.initialValue);
        }
        
        if (chainConfig.owner != config.deployer) {
            counter.transferOwnership(chainConfig.owner);
        }

        // Save deployment
        saveDeployment("Counter", address(counter));

        // Log configuration
        console2.log("Chain-specific configuration:");
        console2.log("- Owner:", chainConfig.owner);
        console2.log("- Initial value:", chainConfig.initialValue);

        // End deployment
        endDeployment();
    }
}

/// @title UpgradeScript
/// @notice Example upgrade script for migrating between versions
contract UpgradeScript is BaseScript {
    function run() public {
        // Start deployment
        startDeployment();

        // Load existing deployment
        address oldCounter = loadDeployment("Counter");
        console2.log("Old Counter address:", oldCounter);

        // Read state from old contract
        uint256 currentCount = Counter(oldCounter).count();
        address currentOwner = Counter(oldCounter).owner();
        console2.log("Current count:", currentCount);
        console2.log("Current owner:", currentOwner);

        // Deploy new version
        Counter newCounter = new Counter();
        console2.log("New Counter deployed to:", address(newCounter));

        // Migrate state (in a real scenario, you might have a migration function)
        newCounter.incrementBy(currentCount);
        newCounter.transferOwnership(currentOwner);

        // Save new deployment
        saveDeployment("Counter", address(newCounter));
        saveDeployment("CounterV1", oldCounter); // Keep reference to old version

        // End deployment
        endDeployment();
    }
}