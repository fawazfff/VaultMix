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
async function ethCallOnce(suf, asset) {
  const data = asset === null ? '0x' : '0x' + asset.toString(16).padStart(64, '0');
  const r = await fetch(RPC, { method: 'POST', signal: AbortSignal.timeout(8000),
    headers: { 'content-type': 'application/json', 'user-agent': 'VaultMix/1.0' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: '0x' + suf.padStart(40, '0'), data }, 'latest'] }) });
  if (!r.ok) { const e = new Error('RPC HTTP ' + r.status); e.status = r.status; throw e; }
  const j = await r.json();
  if (!j || typeof j !== 'object') throw new Error('invalid RPC response');
  if (j.error) throw new Error(String(j.error.message || 'RPC error').slice(0, 120));
  if (typeof j.result !== 'string' || !/^0x[0-9a-fA-F]{64,}$/.test(j.result)) throw new Error('empty precompile return');
  const b = j.result.slice(2); const out = [];
  for (let i = 0; i + 64 <= b.length; i += 64) out.push(BigInt('0x' + b.slice(i, i + 64)));
  return out;
}
async function ethCall(suf, asset) {
  // One retry on transient RPC failures (network, timeout, 429, 5xx);
  // a JSON-RPC error from the precompile itself is not retried.
  try { return await ethCallOnce(suf, asset); }
  catch (e) {
    if (e.status && e.status !== 429 && e.status < 500) throw e;
    if (!e.status && !/fetch|abort|timeout|network/i.test(e.message || '')) throw e;
    await sleep(600);
    return ethCallOnce(suf, asset);
  }
}
module.exports = async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'method not allowed' });
  }
  if (cache.data && Date.now() - cache.at < 60000) { res.setHeader('Cache-Control', 's-maxage=30'); return res.status(200).json({ ...cache.data, cached: true }); }
  const assets = {}; const errors = []; let l1Block = null;
  for (const [sym, cfg] of Object.entries(ASSETS)) {
    const a = { asset: cfg.asset, szDecimals: cfg.szDecimals }; const scale = Math.pow(10, 6 - cfg.szDecimals);
    for (const [kind, suf] of [['mark', '806'], ['oracle', '807'], ['bbo', '80e']]) {
      try { const w = await ethCall(suf, cfg.asset);
        if (kind === 'bbo') {
          a.bid = w[0] > 0n ? Number(w[0]) / scale : null;
          a.ask = w.length > 1 && w[1] > 0n ? Number(w[1]) / scale : null;
        } else a[kind] = w[0] > 0n ? Number(w[0]) / scale : null;
      } catch (e) { errors.push(sym + ' ' + kind + ': ' + e.message); }
      await sleep(450);
    }
    if (a.mark && a.oracle) { a.gapPct = Math.abs(a.mark - a.oracle) / a.oracle * 100; a.guardOk = a.gapPct <= 1; }
    assets[sym] = a;
  }
  try { l1Block = Number((await ethCall('809', null))[0]); } catch (e) { errors.push('l1Block: ' + e.message); }
  const data = { source: 'Elysium testnet alpha', chainId: 99801, rpc: RPC, l1Block, assets,
    errors: errors.slice(0, 12), fetchedAt: new Date().toISOString() };
  if (Object.values(assets).some(a => a.mark && a.oracle)) {
    cache = { at: Date.now(), data };
    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');
    return res.status(200).json(data);
  }
  // Rollback: a failed refresh serves the last good reading, labelled
  // stale with its original timestamp, never presented as live. With no
  // good reading at all, fail closed with 502 so the client falls back
  // to its bundled snapshot and refuses to prepare rebalances.
  if (cache.data) {
    res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=60');
    res.setHeader('X-VaultMix-Stale', String(Math.round((Date.now() - cache.at) / 1000)));
    return res.status(200).json({ ...cache.data, cached: true, stale: true });
  }
  res.setHeader('Cache-Control', 'no-store');
  return res.status(502).json({ error: 'guard prices unavailable', errors: data.errors });
};
