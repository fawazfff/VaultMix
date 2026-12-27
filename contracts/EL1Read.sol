// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title EL1Read adapter for Elysium precompiles (HyperCore read precompiles).
/// @notice These precompiles take RAW ABI arguments with no function selector.
///         Calldata is exactly abi.encode(args). Verified live on Elysium
///         testnet alpha, chain 99801: l1BlockNumber at 0x...0809 answers
///         empty calldata; markPx/oraclePx/bbo/perpAssetInfo take one
///         abi-encoded uint32 asset id (HYPE = 135, BTC = 3, ETH = 4, SOL = 0).
library EL1Read {
    address internal constant MARK_PX = 0x0000000000000000000000000000000000000806;
    address internal constant ORACLE_PX = 0x0000000000000000000000000000000000000807;
    address internal constant L1_BLOCK_NUMBER = 0x0000000000000000000000000000000000000809;
    address internal constant PERP_ASSET_INFO = 0x000000000000000000000000000000000000080a;
    address internal constant BBO = 0x000000000000000000000000000000000000080e;

    error PrecompileCallFailed(address precompile);
    error BadReturnData(address precompile, uint256 length);

    function _call(address precompile, bytes memory args) internal view returns (bytes memory out) {
        bool ok;
        (ok, out) = precompile.staticcall(args); // raw ABI: no selector, by design
        if (!ok) revert PrecompileCallFailed(precompile);
    }

    /// @notice HyperCore block number the precompile state is pinned to.
    function l1BlockNumber() internal view returns (uint64) {
        bytes memory out = _call(L1_BLOCK_NUMBER, "");
        if (out.length < 32) revert BadReturnData(L1_BLOCK_NUMBER, out.length);
        return abi.decode(out, (uint64));
    }

    /// @notice Mark price, scaled by 10^(6 - szDecimals) for the asset.
    function markPx(uint32 asset) internal view returns (uint64) {
        bytes memory out = _call(MARK_PX, abi.encode(asset));
        if (out.length < 32) revert BadReturnData(MARK_PX, out.length);
        return abi.decode(out, (uint64));
    }

    /// @notice Oracle price, same scaling as markPx.
    function oraclePx(uint32 asset) internal view returns (uint64) {
        bytes memory out = _call(ORACLE_PX, abi.encode(asset));
        if (out.length < 32) revert BadReturnData(ORACLE_PX, out.length);
        return abi.decode(out, (uint64));
    }

    /// @notice Best bid and ask, same scaling as markPx.
    function bbo(uint32 asset) internal view returns (uint64 bid, uint64 ask) {
        bytes memory out = _call(BBO, abi.encode(asset));
        if (out.length < 64) revert BadReturnData(BBO, out.length);
        return abi.decode(out, (uint64, uint64));
    }
}
