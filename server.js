'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
const PROXY_TOKEN = process.env.DAEDALUS_PROXY_TOKEN || '';
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml' };
function send(res, status, body, type='application/json; charset=utf-8') { res.writeHead(status, { 'Content-Type': type, 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer', 'X-Frame-Options':'DENY' }); res.end(body); }
function readBody(req, max=1500000) { return new Promise((resolve,reject)=>{ let data=''; req.on('data', c=>{ data+=c; if(data.length>max){ reject(new Error('Request is too large.')); req.destroy(); } }); req.on('end',()=>resolve(data)); req.on('error',reject); }); }
const server = http.createServer(async (req,res)=>{
  const url = new URL(req.url, 'http://localhost');
  if (process.env.NODE_ENV === 'production' && !url.pathname.startsWith('/api/')) return send(res,404,JSON.stringify({error:'Not found.'}));
  if (req.method === 'POST' && url.pathname === '/api/generate') {
    if (process.env.NODE_ENV === 'production' && !PROXY_TOKEN) return send(res,503,JSON.stringify({error:'API proxy is not configured.'}));
    const suppliedToken = Buffer.from(String(req.headers['x-daedalus-proxy-token'] || ''));
    const expectedToken = Buffer.from(PROXY_TOKEN);
    if (PROXY_TOKEN && (suppliedToken.length !== expectedToken.length || !crypto.timingSafeEqual(suppliedToken, expectedToken))) return send(res,401,JSON.stringify({error:'Unauthorized API request.'}));    try {
      const raw = await readBody(req);
      const input = JSON.parse(raw || '{}');
      const key = String(req.headers.authorization || '').replace(/^Bearer\s+/i,'').trim();
      if (!key || key.length > 500) return send(res,400,JSON.stringify({error:'Enter a valid NVIDIA API key.'}));
      if (!Array.isArray(input.messages) || input.messages.length === 0) return send(res,400,JSON.stringify({error:'A prompt is required.'}));
      const upstream = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
        method:'POST', headers:{ 'Authorization':'Bearer '+key, 'Content-Type':'application/json', 'Accept':'application/json' },
        body:JSON.stringify({ model:'nvidia/nemotron-3.5-super-vl-120b-a12b', messages:input.messages, temperature:0.4, top_p:0.95, max_tokens:8192, stream:false, reasoning_effort:'high' }), signal:AbortSignal.timeout(280000)
      });
      const text = await upstream.text();
      res.writeHead(upstream.status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' });
      res.end(text);
    } catch (e) { send(res, 502, JSON.stringify({error:e.name === 'TimeoutError' ? 'The model request timed out. Try again.' : (e.message || 'Could not reach NVIDIA. Check your connection and key.')})); }
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res,405,JSON.stringify({error:'Method not allowed.'}));
  let requested = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  const file = path.resolve(PUBLIC, '.'+requested);
  if (!file.startsWith(PUBLIC+path.sep)) return send(res,403,JSON.stringify({error:'Forbidden.'}));
  fs.readFile(file,(err,data)=>{ if(err) return send(res,404,JSON.stringify({error:'Not found.'})); res.writeHead(200, { 'Content-Type':MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer', 'X-Frame-Options':'DENY' }); if(req.method==='HEAD') return res.end(); res.end(data); });
});
server.listen(PORT, HOST, ()=>console.log('Daedalus server listening on '+HOST+':'+PORT));



