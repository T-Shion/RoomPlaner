
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'
import { createPocServer } from './serve.mjs'

const candidates=Object.entries(networkInterfaces()).flatMap(([name,list])=>
  list.filter(i=>!i.internal && i.family==='IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address))
      .map(i=>({name,address:i.address})))
const host=process.argv[2]??(candidates.length===1?candidates[0].address:null)
if(!candidates.some(i=>i.address===host)){
  console.log('信頼できるWi-FiのIPv4を指定してください。')
  for(const i of candidates)console.log(i.name,'→ node tools/phone.mjs',i.address)
  if(!candidates.length)console.log('プライベートIPv4が見つかりません。Wi-Fiを確認してください。')
  process.exit(1)
}
console.log('同じネットワークからアクセスできます。終了は Ctrl+C')
for(const [dir,port,label] of [['dist',4176,'編集'],['dist-check',4177,'性能測定']]){
  const root=new URL('../'+dir+'/',import.meta.url)
  if(dir==='dist-check'&&!existsSync(new URL('index.html',root)))continue
  createPocServer(fileURLToPath(root)).listen(port,host,()=>console.log(label,'http://'+host+':'+port+'/'))
}
