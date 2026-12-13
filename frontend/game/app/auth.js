// Session lives in Android SecureStore. Only short-lived ID tokens enter this page.
let token='',expires=0,refresh
async function session(op){
 const data=await window.nativeCall(op)
 token=data?.idToken||''
 expires=Date.now()+(Number(data?.expiresIn||3600)-90)*1000
}
export async function google(){
 await session('google')
 if(!token)throw Error('Google sign-in did not return a session.')
}
export async function logout(){await window.nativeCall('logout');token='';localStorage.removeItem('room');localStorage.removeItem('player');window.nativeCall('reset')}
let socket,next=0,retry=0,attempt=0,opening
const requests=new Map()
export const live=()=>socket?.readyState===1&&socket.subscribed
function connect(){
 if(socket?.readyState===1||Date.now()<retry)return
 if(socket?.readyState===0)return opening
 const s=socket=new WebSocket(location.origin.replace(/^http/,'ws')+'/live')
 opening=new Promise(resolve=>{
  const timer=setTimeout(()=>{s.close();resolve()},2600)
  s.onopen=()=>{clearTimeout(timer);attempt=retry=0;resolve()}
  s.addEventListener('close',()=>{clearTimeout(timer);resolve()},{once:true})
 })
 s.onmessage=e=>{
  const msg=JSON.parse(e.data)
  if(msg.changed){window.dispatchEvent(new CustomEvent('room-update',{detail:msg.changed}));return}
  if(msg.status===401)expires=0
  if(msg.status===200)s.subscribed=!!msg.data.room
  const cb=requests.get(msg.key)
  if(cb)cb(new Response(JSON.stringify(msg.data),{status:msg.status,headers:{'content-type':'application/json'}}))
 }
 s.onclose=()=>{
  if(s!==socket)return
  retry=Date.now()+Math.min(30000,500*2**attempt++)+Math.random()*300
  for(const cb of requests.values())cb(null)
 }
 return opening
}
export function disconnect(){
 const old=socket
 socket=null
 old?.close()
 for(const cb of requests.values())cb(null)
}
export async function api(path,options={}){
 if(window.localOnly)return new Response(JSON.stringify({error:'Online play needs a configured server'}),{status:400})
 if(window.popGoogle&&Date.now()>=expires){
  if(!refresh)refresh=session('refresh').finally(()=>refresh=null)
  await refresh
 }
 const authorization=token?'Bearer '+token:undefined
 if(authorization)options.headers={...options.headers,Authorization:authorization}
 if(path==='/api/play'){
  try{await connect()}catch{retry=Date.now()+8000}
  if(socket?.readyState===1){
   const key=++next
   return new Promise((resolve,reject)=>{
    const finish=res=>{
     clearTimeout(timer);requests.delete(key)
     res?resolve(res):reject(new Error('Live connection lost'))
    }
    const timer=setTimeout(()=>{socket?.close();finish(null)},4000)
    requests.set(key,finish)
    socket.send(JSON.stringify({key,body:options.body,authorization}))
   })
  }
 }
 const result=await fetch(path,options)
 if(result.status===401)expires=0
 return result
}
