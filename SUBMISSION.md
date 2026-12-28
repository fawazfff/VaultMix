# VaultMix submission pack

STOP: do not submit or post until Fawaz gives the go-ahead.

## Name
VaultMix

## One line
One weekly amount, split across baskets by rules, guarded by live Elysium precompile prices.

## Description
Buying one basket weekly is easy. Buying the right mix of baskets, every week, at the right weights, is where people drift.

VaultMix is the rule book. Pick $25, $50, $100 or your own weekly amount, choose a goal preset like AI growth or Steady, and split it across three live Montra Composites with allocation sliders. You get exact dollar splits and share counts at each basket's live value, your real underlying exposure unpacked and aggregated leg by leg (with any slice under $1 flagged), and the drift trades, in dollars and shares, that bring today's mix back to your target.

Then the guard. Before a rebalance is prepared, VaultMix reads HyperCore mark, oracle and best bid/ask through Elysium's EL1Read precompiles, raw ABI, no selector: markPx 0806, oraclePx 0807, l1BlockNumber 0809, bbo 080e, asset ids verified through perpAssetInfo 080a. If mark and oracle disagree by more than 1%, the rebalance is refused.

Does your project use Elysium precompiles? Yes, honestly. The guard runs on them live, and the repo ships the Solidity adapter and guard contract that run the same rule onchain. The baskets are Montra's mainnet catalogue; the guard reads Elysium testnet alpha, chain 99801, and labels itself. At build time ETH agreed within 0.06% while HYPE's testnet oracle was stale at $110.50 against a $69.267 mark, so the HYPE guard refuses on screen. A guard that never refuses is decoration.

## Links
- Live app: https://vaultmix.vercel.app
- GitHub: https://github.com/fawazfff/VaultMix
- Demo video: demo/VaultMix-demo.mp4 (90s, Kokoro bm_george open-source voice, flowing burned captions, visible cursor clicks; local file, binary not in repo snapshot)

## Why it is different from my other entries
HarvestMate is about rewards. TwinCheck is about baskets sharing a name. LeaveBehind is about redeeming around a frozen leg. VaultMix is the weekly vault rule across baskets, with a precompile price guard. Different problem, different mechanic, different design.

## X post draft (do not post without Fawaz's go-ahead)
One weekly amount. Split across baskets by rules.

I built VaultMix for @MontraXYZ Composites: pick $50 a week and a goal, split it across 3 live baskets, see your real exposure unpacked, and get the drift trades that restore your weights.

Every rebalance is guarded by live Elysium precompile prices. Mark and oracle disagree by over 1%? Refused. HYPE's testnet oracle is stale right now, so watch it refuse.

https://vaultmix.vercel.app

#Montra #Composites #Elysium
