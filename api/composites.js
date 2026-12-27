module.exports = async (req, res) => {
  try {
    const r = await fetch('https://api.montramarkets.xyz/api/composites?show=all&sort=held&limit=100');
    if (!r.ok) throw new Error(String(r.status));
    const data = await r.json();
    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');
    res.status(200).json(data);
  } catch (e) { res.status(502).json({ error: 'catalogue unreachable' }); }
};
