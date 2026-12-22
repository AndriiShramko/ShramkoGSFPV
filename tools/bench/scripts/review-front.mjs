// Review of lane m93-paths: a server between the walker and the local site. It notes every request that is not a read and every
// WebSocket that reaches it, and lists one open room (GET /api/rooms), as the live site does when a pilot has one open.
//   node review-front.mjs <port> <target port> <log file>
import { appendFileSync } from 'node:fs';
import { createServer, request } from 'node:http';

const [port, to, log] = process.argv.slice(2);
const note = (o) => appendFileSync(log, JSON.stringify(o) + '\n');
const ROOM = { id: 'reviewRoom1', name: 'A real pilot', scene: { id: 'eb5f51dc' }, cap: 8, members: 1, listed: true, kind: 'temp', state: 'open', createdAt: 1 };
const server = createServer((req, res) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) note({ method: req.method, url: req.url });
    if (req.method === 'GET' && req.url === '/api/rooms') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ v: 1, rooms: [ROOM] })); return; }
    const up = request({ host: 'localhost', port: Number(to), path: req.url, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
    up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
    req.pipe(up);
});
server.on('upgrade', (req, socket) => { note({ method: 'WEBSOCKET', url: req.url }); socket.on('error', () => undefined); socket.destroy(); });
server.listen(Number(port), () => console.log(`front on ${port} to ${to}`));
