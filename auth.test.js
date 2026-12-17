import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from './server.js'
import {once} from 'node:events'
test('驗證身分與登出流程，使用模擬 Google 驗證器',async t=>{
 const cfg={RENDER_EXTERNAL_URL:'https://example.org'}
 let nonce
 const server=build(cfg,{async verifyIdToken({idToken,audience}){
  assert.equal(audience,'878483728358-5r9vr6oagkns1h7he4ag6jq7hnn143t2.apps.googleusercontent.com')
  if(idToken==='invalid')throw Error()
  return {getPayload:()=>({nonce:idToken==='wrong'?'mismatch':nonce,email_verified:idToken!=='unverified',email:({other:'Other@GMAIL.COM',workspace:'user@example.com',fake:'user@gmail.com.example.org',subdomain:'user@sub.gmail.com'})[idToken]||'tester@gmail.com',sub:idToken==='other'?'456':'123',exp:Date.now()/1000+(idToken==='expired'?-100:100)})}
 }}).listen(0,'127.0.0.1')
 await once(server,'listening');t.after(()=>server.close())
 const get=(path,opts={})=>fetch('http://127.0.0.1:'+server.address().port+path,{redirect:'manual',...opts})
 assert.equal((await get('/game.js')).status,401)
 let cookie,firstKey
 for(const [credential,status] of [['invalid',401],['wrong',401],['other',204],['workspace',403],['fake',403],['subdomain',403],['expired',401],['unverified',401],['ok',204]]){
  let page=await get('/'),html=await page.text()
  assert(!html.includes('game.js'))
  assert(html.includes("client_id:'878483728358-5r9vr6oagkns1h7he4ag6jq7hnn143t2.apps.googleusercontent.com'"))
  nonce=html.match(/nonce:'([a-f0-9]+)'/)[1]
  const opts={method:'POST',headers:{cookie:page.headers.get('set-cookie').split(';')[0],origin:cfg.RENDER_EXTERNAL_URL,'content-type':'application/json'},body:JSON.stringify({credential})}
  assert.equal((await get('/auth/google',{...opts,headers:{...opts.headers,origin:'https://other.example'}})).status,403)
  let r=await get('/auth/google',opts)
  assert.equal(r.status,status)
  assert.equal((await get('/auth/google',opts)).status,401)
  if(status===204){
   cookie=r.headers.getSetCookie()[1].split(';')[0]
   const page=await (await get('/',{headers:{cookie}})).text()
   const key=page.match(/data-user="([a-f0-9]{64})"/)[1]
   if(firstKey)assert.notEqual(key,firstKey)
   else firstKey=key
  }
 }
 const headers={cookie,origin:cfg.RENDER_EXTERNAL_URL}
 assert.match(await (await get('/',{headers})).text(),/te•••@gmail.com/)
 assert.equal((await get('/game.js',{headers})).status,200)
 assert.equal((await get('/logout',{method:'POST',headers})).status,303)
 assert.equal((await get('/game.js',{headers})).status,401)
})
