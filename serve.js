const { readFile, realpath, stat } = require('node:fs/promises');
const { createServer } = require('node:http');
const { extname, isAbsolute, join, relative, sep } = require('node:path');

const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 8080);
const siteFiles = new Set(['/index.html', '/styles.css', '/app.js', '/birthday-gifts.js']);
const assetsDirectory = join(__dirname, 'assets');
const contentTypes = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(request.url.split('?')[0]);
  } catch {
    response.writeHead(400).end();
    return;
  }

  if (pathname === '/') pathname = '/index.html';
  const isAsset = pathname.startsWith('/assets/');
  if ((!isAsset && !siteFiles.has(pathname)) || /[\\:\0]/.test(pathname)) {
    response.writeHead(404).end();
    return;
  }

  const requestedPath = join(__dirname, pathname);
  try {
    const filePath = await realpath(requestedPath);
    const assetPath = relative(assetsDirectory, filePath);
    const isInsideAssets = assetPath && !isAbsolute(assetPath) &&
      assetPath !== '..' && !assetPath.startsWith(`..${sep}`);
    const isAllowed = isAsset ? isInsideAssets : relative(requestedPath, filePath) === '';

    if (!isAllowed || !(await stat(filePath)).isFile()) {
      response.writeHead(404).end();
      return;
    }

    const body = await readFile(filePath);
    response.writeHead(200, {
      'Cache-Control': 'no-cache',
      'Content-Length': body.length,
      'Content-Type': contentTypes[extname(filePath).toLowerCase()] ?? 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    const notFound = error.code === 'ENOENT' || error.code === 'ENOTDIR';
    response.writeHead(notFound ? 404 : 500).end();
  }
});

server.listen(port, host, () => {
  console.log(`http://${host}:${server.address().port}`);
});
