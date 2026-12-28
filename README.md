# VaultMix

One weekly amount, split across baskets by rules.

VaultMix is a rule book for buying Montra Composites weekly: pick $25, $50, $100 or your own amount, choose a goal preset, and split it across three live Composites with allocation sliders. It shows exact dollar splits and share counts, unpacks your real underlying exposure leg by leg, plans the drift trades that restore your target weights, and guards every rebalance with live Elysium precompile prices.

## The price guard (Elysium precompiles, actually used)

Before a rebalance is prepared, VaultMix reads HyperCore prices through Elysium's EL1Read precompiles on testnet alpha, chain 99801, RPC https://testnet-rpc.elysium.kinetiq.xyz:

- markPx at 0x0000000000000000000000000000000000000806
- oraclePx at 0x0000000000000000000000000000000000000807
- l1BlockNumber at 0x0000000000000000000000000000000000000809
- perpAssetInfo at 0x000000000000000000000000000000000000080a (asset ids verified: SOL 0, BTC 3, ETH 4, HYPE 135)
- bbo at 0x000000000000000000000000000000000000080e

Calls use raw ABI eth_call with no selector, exactly as the precompiles expect: calldata is abi.encode(uint32 asset). Prices scale by 10^(6-szDecimals).

Rule: if mark and oracle disagree by more than 1%, the rebalance is refused. This is live, not theoretical. At build time ETH agreed within about 0.06% and SOL within about 0.56%, while HYPE read mark $69.267 against a stale oracle at $110.50, a gap over 37%. The HYPE guard refuses, on screen, by name.

Honesty labels: the baskets are Montra's live mainnet catalogue. The guard reads Elysium testnet alpha and says so. If the live guard fetch fails, the panel shows the last verified reading, labels it as a snapshot, and preparing a rebalance waits for a live read. No price is ever invented. Baskets with no catalogue value or leg weights that do not add up are left out of the planner rather than silently dropping their dollars from the exposure view.

## Solidity

- `contracts/EL1Read.sol`: adapter library, raw staticcall to the precompiles, no selector.
- `contracts/VaultMixGuard.sol`: gap check in basis points, `requireGuard` reverts when mark and oracle disagree by more than 100 bps.

## How it is different

HarvestMate is about rewards. TwinCheck is about baskets sharing a name. LeaveBehind is about redeeming around a frozen leg. VaultMix is about the weekly rule across baskets, with a precompile price guard on the rebalance. The small-money dust check survives as a secondary insight inside the exposure view.

## Run it

Any static server, or `npm start`. On Vercel, `/api/composites` proxies Montra's catalogue and `/api/guard` reads the Elysium precompiles server-side with caching and rate-limit-friendly spacing. Bundled snapshots are fallbacks and are labelled when used.

Tests: `npm test`

## Production hardening

- Validation: catalogue entries are sanitised before use (string lengths capped, holder counts coerced to safe integers, basket values must be finite and positive, leg weights must be finite and sum to ~10,000 bps). URL mix weights default safely instead of rendering `undefined`. Amounts and vault value are clamped.
- XSS: all catalogue text is escaped, image URLs must parse as `https:` with no embedded credentials, and image fallbacks use a delegated error listener instead of inline `onerror`, so the CSP in `vercel.json` can keep `script-src 'self'` with no `unsafe-inline`. Security headers also set `nosniff`, referrer and permissions policies, and deny framing.
- Retries: the client retries transient catalogue failures (network, timeout, 429, 5xx) with backoff; `/api/composites` retries Montra up to 3 times and `/api/guard` retries each precompile RPC call once on transient errors. Non-transient errors are not retried.
- Images: lazy-loaded, async-decoded, `referrerpolicy="no-referrer"`, with a letter/hide fallback when a catalogue image fails.
- Health: `GET /api/health` is a shallow liveness check for the deployment's functions (no upstream calls).
- Rollback: if Montra or the Elysium RPC stays down after retries, the API functions serve the last good response from that instance, labelled `stale` with its original timestamp (`X-VaultMix-Stale` header). With no good response, they fail closed (502) and the client falls back to its bundled snapshots, labelled as snapshots, and refuses to prepare rebalances without a live guard read. To roll back a bad deployment itself, promote the previous deployment in Vercel (Deployments tab) or revert the commit on `main`; snapshots in the repo keep the planner honest either way.

## Design

Dark allocator dashboard adapted from Oravo, a free Framer template for automated investing and DCA tools (https://www.framer.com/marketplace/templates/oravo/), recoloured in Montra blue, lime and orange. Fixed sidebar, left-aligned hero, dashboard panels: deliberately distinct from the cream pill-nav layout of HedgeBasket and SmallBag.

Demo voice: Kokoro open-source TTS (bm_george), generated locally, no paid voice service.
