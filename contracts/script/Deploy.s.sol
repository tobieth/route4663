// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../src/Route4663.sol";

interface VmDeploy {
    function envAddress(string calldata key) external returns (address);
    function envOr(string calldata key, uint256 defaultValue) external returns (uint256);
    function envOr(string calldata key, address defaultValue) external returns (address);
    function startBroadcast() external;
    function stopBroadcast() external;
}

/// @notice Deploy Route4663 to Robinhood Chain Mainnet (4663) or Testnet (46630)
/// Usage:
///   forge script script/Deploy.s.sol:DeployRoute4663 \
///     --rpc-url robinhood --private-key $DEPLOYER_PK --broadcast --verify
contract DeployRoute4663 {
    VmDeploy constant vm = VmDeploy(address(uint160(uint256(keccak256("hevm cheat code")))));

    /// @notice Canonical Uniswap V3 SwapRouter02 on Robinhood Chain (Chain ID 4663)
    address constant DEFAULT_SWAP_ROUTER_02 = 0xCAf6c0d489b4B0870F032227d8Db547848DF5cB2;

    function run() external returns (Route4663 deployed) {
        address owner = vm.envAddress("OWNER_ADDRESS");
        address feeRecipient = vm.envOr("FEE_RECIPIENT", owner);
        address swapRouter = vm.envOr("SWAP_ROUTER_02", DEFAULT_SWAP_ROUTER_02);
        uint16 feeBps = uint16(vm.envOr("INITIAL_FEE_BPS", 10)); // default 0.10% (10 bps)

        vm.startBroadcast();
        deployed = new Route4663(swapRouter, owner, feeRecipient, feeBps);
        vm.stopBroadcast();
    }
}
