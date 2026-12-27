// Live Elysium testnet alpha (chain 99801) EL1Read precompile reader.
// Raw ABI eth_call, no selector: calldata is abi.encode(uint32 asset).
// markPx 0x...0806, oraclePx 0x...0807, l1BlockNumber 0x...0809, bbo 0x...080e.
// Asset ids verified via perpAssetInfo 0x...080a: SOL 0, BTC 3, ETH 4, HYPE 135.
// Prices scale by 10^(6-szDecimals): ETH sz 4, SOL sz 2, HYPE sz 2.
// Calls are sequential with spacing: the public RPC rate-limits bursts.
const RPC = 'https://testnet-rpc.elysium.kinetiq.xyz';
const ASSETS = { ETH: { asset: 4, szDecimals: 4 }, SOL: { asset: 0, szDecimals: 2 }, HYPE: { asset: 135, szDecimals: 2 } };
let cache = { at: 0, data: null };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function ethCall(suf, asset) {
  const data = asset === null ? '0x' : '0x' + asset.toString(16).padStart(64, '0');
  const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'VaultMix/1.0' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: '0x' + suf.padStart(40, '0'), data }, 'latest'] }) });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message || 'RPC error');
  const b = j.result.slice(2); const out = [];
  for (let i = 0; i + 64 <= b.length; i += 64) out.push(BigInt('0x' + b.slice(i, i + 64)));
  return out;
}
module.exports = async (req, res) => {
  if (cache.data && Date.now() - cache.at < 60000) { res.setHeader('Cache-Control', 's-maxage=30'); return res.status(200).json({ ...cache.data, cached: true }); }
  const assets = {}; const errors = []; let l1Block = null;
  for (const [sym, cfg] of Object.entries(ASSETS)) {
    const a = { asset: cfg.asset, szDecimals: cfg.szDecimals }; const scale = Math.pow(10, 6 - cfg.szDecimals);
    for (const [kind, suf] of [['mark', '806'], ['oracle', '807'], ['bbo', '80e']]) {
      try { const w = await ethCall(suf, cfg.asset);
        if (kind === 'bbo') { a.bid = Number(w[0]) / scale; a.ask = Number(w[1]) / scale; }
        else a[kind] = Number(w[0]) / scale;
      } catch (e) { errors.push(sym + ' ' + kind + ': ' + e.message); }
      await sleep(450);
    }
    if (a.mark && a.oracle) { a.gapPct = Math.abs(a.mark - a.oracle) / a.oracle * 100; a.guardOk = a.gapPct <= 1; }
    assets[sym] = a;
  }
  try { l1Block = Number((await ethCall('809', null))[0]); } catch (e) { errors.push('l1Block: ' + e.message); }
  const data = { source: 'Elysium testnet alpha', chainId: 99801, rpc: RPC, l1Block, assets, errors, fetchedAt: new Date().toISOString() };
  if (Object.values(assets).some(a => a.mark)) cache = { at: Date.now(), data };
  res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');
  res.status(200).json(data);
};
