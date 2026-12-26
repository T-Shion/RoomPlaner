import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {generateSite} from '../tools/site.mjs'
import {stories} from '../src/planner/stories.ts'

const config={production:true,origin:'https://example.org',operator:'A&B'}
test('licenses group identical React notices and preserve both original texts',()=>{
  const html=generateSite(config).files.get('/licenses/')
  const groups=[...html.matchAll(/<section class="license">([\s\S]*?)<\/section>/g)].map(m=>m[1])
  assert.equal(groups.length,2)
  assert.match(groups[0],/React、React DOM、Scheduler/)
  assert.match(groups[1],/Three\.js/)
  for(const [i,pkg] of ['react','three'].entries()){
    const text=readFileSync(new URL('../node_modules/'+pkg+'/LICENSE',import.meta.url),'utf8')
    assert.match(groups[i],/<details><summary>/)
    assert.equal(groups[i].split('<pre lang="en">').length,2)
    assert.ok(groups[i].includes(text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')))
  }
})
test('preview and release settings stay separate',()=>{
  const preview=generateSite()
  assert.match(preview.homeHead,/noindex/)
  assert.equal(preview.files.has('/sitemap.xml'),false)
  assert.throws(()=>generateSite({production:true}))
  assert.throws(()=>generateSite({...config,origin:'http://example.org'}))
  assert.throws(()=>generateSite({...config,operator:''}))
})
test('public HTML includes matching metadata, canonical links, sitemap without contact',()=>{
  const {homeHead,files}=generateSite(config)
  const sitemap=files.get('/sitemap.xml')
  assert.match(files.get('/robots.txt'),/Sitemap: https:\/\/example.org\/sitemap.xml/)
  assert.equal(files.has('/contact/'),false)
  assert.match(files.get('/terms/'),/A&amp;B/)
  for(const content of [homeHead,...files.values()])if(typeof content==='string')assert.doesNotMatch(content,/mailto:|お問い合わせ|メール|\/contact\//)
  assert.match(files.get('/404.html'),/noindex/)
  assert.ok(!sitemap.includes('404'))
  const titles=new Set()
  for(const [path,html] of [['/',homeHead],...files]){
    if(!path.endsWith('/'))continue
    const url=config.origin+path
    assert.ok(sitemap.includes('<loc>'+url+'</loc>'))
    assert.ok(html.includes('rel="canonical" href="'+url+'"'))
    assert.ok(!html.includes('noindex'))
    assert.ok(html.includes('property="og:site_name" content="madolune"'))
    assert.ok(html.includes('href="/icon.svg"'))
    assert.doesNotMatch(html,/ヘヤネリ|heyaneri|roomly/i)
    if(path!=='/')assert.ok(html.includes('src="/logo.svg"'))
    else assert.ok(html.includes('madolune（マドルーン）'))
    assert.ok(html.includes('property="og:image" content="https://example.org/'))
    const schema=JSON.parse(html.match(/application\/ld\+json">([^<]+)/)[1])
    assert.equal(schema['@graph'][0].url,url)
    titles.add(html.match(/<title>([^<]+)/)[1])
  }
  assert.equal(titles.size,8)
})
test('article text, images and template links work without JS',()=>{
  const {files}=generateSite()
  for(const s of stories){
    const html=files.get('/tips/'+s.slug+'/')
    assert.ok(html.includes(s.sections[0][1]))
    assert.ok(html.includes('/?example='+s.sample))
    assert.ok(files.get('/assets/'+s.slug+'.png').length>1000)
  }
})
