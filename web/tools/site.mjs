import {readFileSync} from 'node:fs'
import {brand,reading,description,links} from '../src/planner/site.ts'
import {stories} from '../src/planner/stories.ts'

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const footer='<footer>'+links.map(([path,label])=>`<a href="${path}">${label}</a>`).join('')+'</footer>'
const header=`<header><a class="brand" href="/"><img src="/logo.svg" width="180" height="44" alt="${brand}"></a><a href="/">シミュレーターへ →</a></header>`
const home='無料の3D家具配置シミュレーター｜部屋のレイアウトを実寸で試す'
const urlFor=s=>'/tips/'+s.slug+'/'
const picture=s=>'/assets/'+s.slug+'.png'
const photo=s=>`<img src="${picture(s)}" width="480" height="340" alt="${s.room}の家具配置">`
function cards(current){
  return '<div class="cards">'+stories.filter(s=>s!==current).map(s=>`
    <a href="${urlFor(s)}">${photo(s)}
    <div><small>${s.tag}　/　${s.room.split('　')[0]}</small>
    <h2>${s.title}</h2><p>${s.intro}</p><b>記事を読む　→</b></div></a>`).join('')+'</div>'
}

export function generateSite({origin='',operator='',production=false}={}){
  if(production && (!origin || !operator))throw Error('公開用の SITE_URL、SITE_OPERATOR を設定してください')
  if(origin && (!origin.startsWith('https://') || new URL(origin).origin!==origin || /\.(example|invalid|test)$/.test(origin)))throw Error('SITE_URL は末尾の / を除いた正式なHTTPSオリジンを指定してください')
  const files=new Map(), urls=[]
  const css=read('src/planner/tips.css')
  const owner=escape(operator||brand+'運営（公開前の仮表記）')
  function head(path,title,summary,story){
    const indexable=production && path!='/404.html'
    const full=path==='/'?brand+'（'+reading+'）｜'+title:title+' ｜ '+brand
    const url=origin+path
    const image=origin+(story?picture(story):'/share.png')
    const schema=path==='/'?[
      {'@type':'WebSite',name:brand,alternateName:reading,url},
      {'@type':'WebApplication',name:brand,alternateName:reading,url,description,applicationCategory:'DesignApplication',operatingSystem:'Web',isAccessibleForFree:true}
    ]:[{'@type':story?'Article':'WebPage',name:title,headline:title,url,description:summary,image}]
    if(indexable)urls.push(url)
    return `<title>${escape(full)}</title>
<meta name="description" content="${escape(summary)}">
<meta name="theme-color" content="#254e3a">
<link rel="icon" type="image/svg+xml" href="/icon.svg">
<meta property="og:locale" content="ja_JP">
<meta property="og:site_name" content="${brand}">
<meta property="og:type" content="${story?'article':'website'}">
<meta property="og:title" content="${escape(full)}">
<meta property="og:description" content="${escape(summary)}">
<meta property="og:image" content="${image}">
<meta property="og:image:alt" content="${story?story.room+'の家具配置':'madolune｜3D家具配置シミュレーター'}">
<meta name="twitter:card" content="${story?'summary':'summary_large_image'}">
${indexable?`<link rel="canonical" href="${url}">
<meta property="og:url" content="${url}">
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@graph':schema}).replaceAll('<','\\u003c')}</script>`:'<meta name="robots" content="noindex">'}`
  }
  const homeHead=head('/',home,description)
  const fallback=`<main style="max-width:680px;margin:8vh auto;padding:24px;color:#254e3a;font-family:sans-serif;line-height:1.9">
    <h1>${brand}｜無料の3D家具配置シミュレーター</h1><p>${description}</p>
    <p>シミュレーターを読み込んでいます。起動にはJavaScriptとWebGL 2が必要です。</p>
    <h2>部屋づくりのコツ</h2>${stories.map(s=>`<p><a href="${urlFor(s)}">${s.title}</a></p>`).join('')}
    ${footer}</main>`
  function page(path,title,summary,body,story){
    files.set(path,`<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head(path,title,summary,story)}<style>${css}</style></head>
<body>${header}<main>${body}</main>${footer}</body></html>`)
  }
  const intro='4.5畳の寝室、6畳の書斎、10畳のリビング。家具の置き方を見比べて、気になる作例をシミュレーターで動かしてみましょう。'
  page('/tips/','部屋づくりのコツ｜広さ別の家具配置例',intro,
    `<div class="lead"><small>${brand}の実例集</small><h1>部屋づくりのコツ</h1><p>${intro}</p></div>`+cards())
  for(const s of stories){
    files.set(picture(s),readFileSync(new URL('../src/planner/rooms/'+s.sample+'.png',import.meta.url)))
    page(urlFor(s),s.title,s.intro,`<article>
      <a href="/tips/">←　部屋づくりのコツ一覧</a><br><small>${s.tag}　/　${s.room}</small>
      <h1>${s.title}</h1><p>${s.intro}</p>${photo(s)}
      ${s.sections.map(([t,p],i)=>`<section><h2><em>0${i+1}</em>${t}</h2><p>${p}</p></section>`).join('')}
      <aside><strong>この部屋で試してみる</strong><p>${s.trial}</p>
      <a href="/?example=${s.sample}">作例をテンプレートで見る　→</a></aside>
      <h2>ほかの部屋づくりのコツ</h2></article>`+cards(s),s)
  }
  function info(path,title,summary,content){
    page(path,title,summary,`<article><h1>${title}</h1><p>${summary}</p>${content}</article>`)
  }
  info('/terms/','利用規約',brand+'は、引っ越しや模様替えの前に一部屋の配置を試せる無料のサービスです。',`
    <h2>ご利用の範囲</h2><p>運営者は${owner}です。ご自身のレイアウトを作り、出力した画像を家族や引っ越し先の担当者と共有できます。第三者の権利を侵害する行為や、サービスの運営を妨げる行為はお控えください。</p>
    <h2>家具を購入する前に</h2><p>1畳は1.62 m²で換算します。家具同士は重ねて置け、室内体験では家具を通過できます。日当たりや色、窓の外の景色はイメージです。搬入経路や扉の開閉に必要な余白も含め、現地と商品の実寸を確認してください。</p>
    <h2>保存とサービスの変更</h2><p>部屋は端末内のブラウザに保存されます。運営者は消失したデータを復元できません。機能の変更や保守による中断があります。大切な配置は寸法を控え、画像も保存してください。</p>
`)
  info('/privacy/','プライバシーポリシー',brand+'で作成した部屋は、お使いのブラウザの中に保存されます。',`
    <h2>間取りと保存データ</h2><p>部屋名、間取り、家具の配置、照明、目線などを再開のためにローカルストレージに保存します。アプリからこれらの設計データをサーバーに送信しません。画像出力も端末内で行います。</p>
    <h2>削除と引き継ぎ</h2><p>マイルームで編集中以外の案を削除できます。このサイトのデータをブラウザの設定で消去すると、保存した案もすべて消えます。端末やブラウザ、ドメインが変わると自動で引き継がれません。</p>
    <h2>アクセス情報</h2><p>サイトの配信と障害対応のため、配信事業者がIPアドレス、閲覧先、アクセス日時などを処理することがあります。独自の広告・アクセス解析タグは設置していません。</p>
    <p>運営者　${owner}</p>`)
  function licenseSection(name,packages,site,usage){
    // Keep distinct notices if the bundled packages diverge in a future release.
    const notices=new Map()
    for(const pkg of packages){
      const text=read('node_modules/'+pkg+'/LICENSE')
      if(!notices.has(text))notices.set(text,[])
      notices.get(text).push(pkg)
    }
    const fullText=Array.from(notices,([text,names])=>
      (notices.size>1?'<h3>'+names.join(' / ')+'</h3>':'')+
      `<pre lang="en">${escape(text)}</pre>`).join('')
    return `<section class="license">
      <div class="licenseHeading"><h2>${name}</h2><span>MIT License</span></div>
      <p>${usage}</p>
      <a href="${site}">${name} 公式サイト <span aria-hidden="true">↗</span></a>
      <details><summary><span class="licenseName">${name}の</span>ライセンス全文（英語）</summary>${fullText}</details>
    </section>`
  }
  info('/licenses/','オープンソースライセンス',
    brand+'で使用しているソフトウェアの著作権表示とライセンスを掲載しています。',
    licenseSection('React',['react','react-dom','scheduler'],'https://react.dev/',
      'React、React DOM、Scheduler は、家具の選択や寸法の入力に合わせて、メニューや設定画面を更新するために使用しています。')+
    licenseSection('Three.js',['three'],'https://threejs.org/',
      '部屋や家具を立体的に描き、室内を歩いたり、目線の高さを変えて見回したりするために使用しています。')+
    '<p>madoluneの利用条件や画像の共有については、<a href="/terms/">利用規約</a>をご覧ください。</p>')
  info('/404.html','ページが見つかりません','URLをご確認いただくか、次のリンクからお進みください。',
    '<aside><a href="/">部屋をつくる →</a></aside><a href="/tips/">部屋づくりのコツ →</a>')
  files.set('/robots.txt','User-agent: *\nAllow: /\n'+(production?'Sitemap: '+origin+'/sitemap.xml\n':''))
  if(production)files.set('/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url=>`<url><loc>${url}</loc></url>`).join('\n')}
</urlset>`)
  return {files,homeHead,fallback}
}

export function publication(){
  const site=()=>generateSite({production:process.env.SITE_RELEASE==='1',origin:process.env.SITE_URL,
    operator:process.env.SITE_OPERATOR})
  return {
    name:'madolune-pages',
    transformIndexHtml(html){
      const {homeHead,fallback}=site()
      return html.replace('<!--site-head-->',homeHead).replace('<!--site-body-->',fallback)
    },
    generateBundle(){
      for(const [path,source] of site().files)
        this.emitFile({type:'asset',fileName:path.slice(1)+(path.endsWith('/')?'index.html':''),source})
    },
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const path=req.url.split('?')[0]
        if(!/^\/(tips|terms|privacy|licenses|assets|404\.html|robots\.txt|sitemap\.xml)/.test(path))return next()
        const data=site().files.get(path)
        if(!data)return next()
        res.setHeader('Content-Type',Buffer.isBuffer(data)?'image/png':path.endsWith('.txt')?'text/plain':'text/html; charset=utf-8')
        res.end(data)
      })
    }
  }
}
