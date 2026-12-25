import { createServer } from 'node:http'
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { brotliCompressSync, constants } from 'node:zlib'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join, extname } from 'node:path'

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.txt':'text/plain; charset=utf-8', '.xml':'application/xml'
}

// Prepare text compression before any timed navigation. Never serve project sources.
export function createPocServer(root = fileURLToPath(new URL('../dist/', import.meta.url))) {
  const files = new Map()
  function load(path) {
    const raw = readFileSync(join(root, path))
    const type = mime[extname(path)]
    if (!type) return
    const br = brotliCompressSync(raw, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 6 }
    })
    files.set('/' + path, { type, raw, br })
  }
  load('index.html')
  for(const path of ['icon.svg','logo.svg','share.png','404.html','robots.txt','sitemap.xml']){
    if(existsSync(join(root,path)))load(path)
  }
  for(const section of ['tips','privacy','licenses','terms','contact']){
    if(!existsSync(join(root,section)))continue
    for(const name of readdirSync(join(root,section),{recursive:true})){
      if(name==='index.html'||name.endsWith('/index.html')||name.endsWith('\\index.html'))
        load(section+'/'+name.replaceAll('\\','/'))
    }
  }
  if (existsSync(join(root, 'assets'))) {
    for (const file of readdirSync(join(root, 'assets'), { withFileTypes: true })) {
      if (file.isFile()) load('assets/' + file.name)
    }
  }

  return createServer((req, res) => {
    // Each pair of navigations uses its own URL prefix, shared only within that pair.
    const path = req.url.split('?')[0].replace(/^\/sample\/[0-9a-f-]+\//, '/')
    const match = files.get(path.endsWith('/') ? path+'index.html' : path)
    const file = match ?? files.get('/404.html')
    if (!file || !['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(404, { 'Cache-Control': 'no-store' }).end()
      return
    }
    const useBr = /\bbr\b/.test(req.headers['accept-encoding'] ?? '')
    const data = useBr ? file.br : file.raw
    res.writeHead(match ? 200 : 404, {
      'Content-Type': file.type,
      'Content-Length': data.byteLength,
      ...(useBr && { 'Content-Encoding': 'br' }),
      'Cache-Control': !match || !path.startsWith('/assets/')
        ? 'no-store' : 'public, max-age=3600, immutable',
      Vary: 'Accept-Encoding',
      'X-Content-Type-Options': 'nosniff'
    })
    res.end(req.method === 'HEAD' ? undefined : data)
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const poc = process.argv.includes('--poc')
  const port = poc ? 4173 : 4174
  const root = poc ? fileURLToPath(new URL('../dist-poc/', import.meta.url)) : undefined
  createPocServer(root).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/  (Ctrl+C to stop)'))
}
