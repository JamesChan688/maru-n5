import {createServer} from 'node:http'
import {randomBytes,createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {OAuth2Client} from 'google-auth-library'
import {pathToFileURL} from 'node:url'
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const page=read('game/index.html'),code=read('game/game.js'),login=read('login.html')
const random=()=>randomBytes(32).toString('hex')
export function build(config,google=new OAuth2Client()){
 const {GOOGLE_CLIENT_ID:client="878483728358-5r9vr6oagkns1h7he4ag6jq7hnn143t2.apps.googleusercontent.com",APP_ORIGIN:origin=config.RENDER_EXTERNAL_URL}=config
 if(!/^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(client||'')) throw Error('請設定 GOOGLE_CLIENT_ID')
 const url=new URL(origin)
 const local=url.protocol==='http:'&&url.hostname==='localhost'
 if(url.origin!==origin||(!local&&url.protocol!=='https:'))throw Error('APP_ORIGIN 請使用 HTTPS 網站來源，或 http://localhost:8080，不含結尾斜線')
 const prefix=local?'':'__Host-',sessions=new Map(),challenges=new Map()
 const cleanup=setInterval(()=>{for(const map of [sessions,challenges])for(const [k,v] of map)if(v.until<=Date.now())map.delete(k)},60000)
 cleanup.unref()
 const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin')
  res.setHeader('Cross-Origin-Opener-Policy','same-origin-allow-popups')
  res.setHeader('X-Frame-Options','DENY')
  const send=(status,data='',mime='text/plain')=>{res.writeHead(status,{'Content-Type':mime+'; charset=utf-8'});res.end(data)}
  const cookies=Object.fromEntries((req.headers.cookie||'').split(';').map(x=>x.trim().split('=')))
  const set=(name,val,age)=>res.appendHeader('Set-Cookie',prefix+name+'='+val+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(local?'':'; Secure'))
  const sid=cookies[prefix+'maru'],session=sessions.get(sid)
  const path=req.url.split('?')[0]
  try{
   if(req.method==='POST'){
    if(req.headers.origin!==origin)return send(403)
    if(path==='/logout'){sessions.delete(sid);set('maru','',0);res.setHeader('Location','/');return send(303)}
    if(path!=='/auth/google'||req.headers['content-type']!=='application/json')return send(400)
    const key=cookies[prefix+'challenge'],challenge=challenges.get(key)
    if(!challenge||challenge.until<=Date.now())return send(401)
    challenges.delete(key)
    let raw=''
    for await(const chunk of req){raw+=chunk;if(raw.length>16384)return send(413)}
    const {credential}=JSON.parse(raw)
    if(typeof credential!=='string'||!credential)return send(400)
    const ticket=await google.verifyIdToken({idToken:credential,audience:client})
    const p=ticket.getPayload()
    if(!p?.sub||p.nonce!==challenge.nonce||p.email_verified!==true||!Number.isFinite(p.exp)||p.exp<=Date.now()/1000)return send(401)
    const email=(p.email||'').toLowerCase()
    if(!/^[a-z0-9.]+(?:\+[a-z0-9._-]+)?@gmail\.com$/.test(email))return send(403)
    const sessionId=random()
    sessions.delete(sid)
    sessions.set(sessionId,{until:Date.now()+3600000,masked:email.slice(0,2)+'•••@gmail.com',user:createHash('sha256').update(p.sub).digest('hex')})
    set('challenge','',0);set('maru',sessionId,3600)
    return send(204)
   }
   if(req.method!=='GET')return send(405)
   if(!['/','/game.js'].includes(path))return send(404)
   if(!session||session.until<=Date.now()){
    if(path!=='/')return send(401)
    if(challenges.size>=5000)return send(429)
    const key=random(),nonce=random()
    challenges.set(key,{nonce,until:Date.now()+600000});set('challenge',key,600)
    return send(200,login.replace('CLIENT_ID',client).replace('NONCE_VALUE',nonce),'text/html')
   }
   if(path==='/game.js')return send(200,code,'text/javascript')
   send(200,page.replace('MASKED_EMAIL',session.masked).replace('ACCOUNT_KEY',session.user),'text/html')
  }catch{send(401)}
 })
 server.on('close',()=>clearInterval(cleanup))
 return server
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)build(process.env).listen(Number(process.env.PORT||8080),'0.0.0.0')
