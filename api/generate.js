'use strict';

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const renderUrl = process.env.RENDER_API_URL;
  const proxyToken = process.env.DAEDALUS_PROXY_TOKEN;
  const nvidiaKey = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!renderUrl || !proxyToken) return res.status(503).json({ error: 'Daedalus API proxy is not configured.' });
  if (!nvidiaKey || nvidiaKey.length > 500) return res.status(400).json({ error: 'Enter a valid NVIDIA API key.' });
  if (!req.body || !Array.isArray(req.body.messages) || req.body.messages.length === 0) return res.status(400).json({ error: 'A prompt is required.' });

  let destination;
  try {
    destination = new URL('/api/generate', renderUrl);
    if (destination.protocol !== 'https:') throw new Error('HTTPS is required.');
  } catch (_) {
    return res.status(500).json({ error: 'The Render API URL must be a valid HTTPS URL.' });
  }

  try {
    const upstream = await fetch(destination, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + nvidiaKey,
        'Content-Type': 'application/json',
        'x-daedalus-proxy-token': proxyToken
      },
      body: JSON.stringify({ messages: req.body.messages }),
      signal: AbortSignal.timeout(280000)
    });
    const body = await upstream.text();
    res.status(upstream.status);
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
    return res.send(body);
  } catch (error) {
    return res.status(502).json({ error: error.name === 'TimeoutError' ? 'The model request timed out. Please retry.' : 'Could not reach the Render API. Check its deployment status.' });
  }
};
