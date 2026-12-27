// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {EL1Read} from "./EL1Read.sol";

/// @title VaultMix rebalance price guard.
/// @notice A weekly vault rebalance may only execute while HyperCore mark and
///         oracle prices agree. If they drift apart (stale oracle, disorderly
///         market), the rebalance is refused rather than priced on a lie.
///         On Elysium testnet alpha this is not theoretical: at build time
///         HYPE (asset 135) read mark 69.267 against oracle 110.50, a gap
///         over 37%, and this guard correctly refuses. ETH and SOL agreed
///         within 1% and pass.
contract VaultMixGuard {
    uint256 public constant MAX_GAP_BPS = 100; // 1%

    error PriceGapTooWide(uint32 asset, uint64 mark, uint64 oracle, uint256 gapBps);
    error ZeroOraclePrice(uint32 asset);

    event GuardChecked(uint32 indexed asset, uint64 mark, uint64 oracle, uint256 gapBps, bool ok, uint64 l1Block);

    /// @notice Gap between mark and oracle in basis points, plus raw prices.
    function gapBps(uint32 asset) public view returns (uint256 gap, uint64 mark, uint64 oracle) {
        mark = EL1Read.markPx(asset);
        oracle = EL1Read.oraclePx(asset);
        if (oracle == 0) revert ZeroOraclePrice(asset);
        uint256 diff = mark > oracle ? uint256(mark - oracle) : uint256(oracle - mark);
        gap = (diff * 10_000) / uint256(oracle);
    }

    function check(uint32 asset) public view returns (bool ok, uint256 gap, uint64 mark, uint64 oracle, uint64 l1Block) {
        (gap, mark, oracle) = gapBps(asset);
        l1Block = EL1Read.l1BlockNumber();
        ok = gap <= MAX_GAP_BPS;
    }

    /// @notice Call at the top of any rebalance. Reverts when the guard refuses.
    function requireGuard(uint32 asset) external returns (uint64 l1Block) {
        (bool ok, uint256 gap, uint64 mark, uint64 oracle, uint64 block_) = check(asset);
        emit GuardChecked(asset, mark, oracle, gap, ok, block_);
        if (!ok) revert PriceGapTooWide(asset, mark, oracle, gap);
        return block_;
    }
}
