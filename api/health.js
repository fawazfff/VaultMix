// Shallow health check: confirms this deployment's functions are up
// without hammering Montra or the Elysium RPC. Upstream liveness is
// covered by /api/composites and /api/guard themselves (both fail
// closed / roll back to last-good rather than inventing data).
module.exports = async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'method not allowed' });
  }
  return res.status(200).json({
    ok: true, service: 'vaultmix', version: '1.0.0',
    endpoints: ['/api/composites', '/api/guard', '/api/health'],
    time: new Date().toISOString(),
  });
};
