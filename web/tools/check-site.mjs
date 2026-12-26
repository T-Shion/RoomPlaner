import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {createPocServer} from './serve.mjs'
import {once} from 'node:events'

const server=createPocServer(fileURLToPath(new URL('../'+(process.argv[2]||'dist')+'/',import.meta.url)))
server.listen(0,'127.0.0.1')
await once(server,'listening')
const root='http://127.0.0.1:'+server.address().port
try{
  const sitemap=await (await fetch(root+'/sitemap.xml')).text()
  const pages=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]))
  assert.equal(pages.length,8)
  const checks=new Set(['/robots.txt'])
  const licenseLinks=new Set(['https://react.dev/','https://threejs.org/'])
  for(const {href,pathname,origin} of pages){
    assert.equal(origin,process.env.SITE_URL)
    const response=await fetch(root+pathname)
    assert.equal(response.status,200,pathname)
    const html=await response.text()
    assert.ok(html.includes('rel="canonical" href="'+href+'"'))
    assert.ok(!html.includes('noindex'))
    for(const m of html.matchAll(/(?:href|src|property="og:image" content)="([^"]+)"/g)){
      const url=new URL(m[1],href)
      if(pathname==='/licenses/' && m[0].startsWith('href=') && licenseLinks.delete(url.href))continue
      assert.equal(url.origin,origin)
      checks.add(url.pathname+url.search)
    }
  }
  assert.equal(licenseLinks.size,0,'Missing official project links')
  for(const path of checks)assert.equal((await fetch(root+path,{method:'HEAD'})).status,200,path)
  for(const path of ['/contact/','/bad-url','/package.json','/src/planner/app.tsx']){
    const res=await fetch(root+path)
    assert.equal(res.status,404)
    assert.match(await res.text(),/ページが見つかりません/)
  }
  console.log(pages.length+' pages, '+checks.size+' link targets, 4 missing paths OK')
}finally{server.close()}
