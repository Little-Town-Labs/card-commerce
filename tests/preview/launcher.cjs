// Run only the local files emitted by @vercel/next. This does not reproduce
// the edge router, CDN, authentication service, or hosted resource limits.
const http = require('node:http');
const handler = require(process.cwd() + '/___next_launcher.cjs');
const [, , route, port] = process.argv;
http
  .createServer((req, res) => {
    if (req.url === '/') return res.end('ready');
    req.headers['x-matched-path'] = route;
    handler(req, res).catch(() => res.destroy());
  })
  .listen(Number(port), '127.0.0.1');
