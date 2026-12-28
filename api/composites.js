// Montra catalogue proxy: retries transient upstream failures and, if the
// upstream stays down, rolls back to the last good catalogue this instance
// saw (labelled stale) instead of failing the planner outright.
const UPSTREAM = 'https://api.montramarkets.xyz/api/composites?show=all&sort=held&limit=100';
let lastGood = null; // { at, data }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function fetchCatalogue() {
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(UPSTREAM, { signal: AbortSignal.timeout(10000),
        headers: { accept: 'application/json', 'user-agent': 'VaultMix/1.0' } });
      if (!r.ok) { const e = new Error(String(r.status)); e.status = r.status; throw e; }
      const data = await r.json();
      if (!data || !Array.isArray(data.composites) || !data.composites.length ||
          data.composites.length > 500) throw new Error('invalid catalogue');
      return data;
    } catch (e) {
      last = e;
      const transient = !e.status || e.status === 429 || e.status >= 500;
      if (!transient || attempt === 2) throw e;
      await sleep(400 * (attempt + 1));
    }
  }
  throw last;
}
module.exports = async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'method not allowed' });
  }
  try {
    const data = await fetchCatalogue();
    lastGood = { at: Date.now(), data };
    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');
    return res.status(200).json(data);
  } catch (e) {
    if (lastGood) {
      res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=60');
      res.setHeader('X-VaultMix-Stale', String(Math.round((Date.now() - lastGood.at) / 1000)));
      return res.status(200).json({ ...lastGood.data, stale: true, staleSince: new Date(lastGood.at).toISOString() });
    }
    return res.status(502).json({ error: 'catalogue unreachable' });
  }
};
