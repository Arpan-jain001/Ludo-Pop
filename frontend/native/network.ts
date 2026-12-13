import type { Game,Kind,Message } from './engine'
export type Stats={game:Kind|'global';games:number;wins:number;winRate:number;losses:number}
export type Standing=Stats&{rank:number;name:string}
export type Account={signedIn:boolean;name:string;email?:string;playerId?:string;skin?:number;color?:number;stats?:Stats[];history?:{kind:Kind;mode:string;players?:number;place:number;endedAt?:string}[]}
export type RequestBody={op:string;id:string;actionId?:string;room?:string;n?:number;color?:number;skin?:number;kind?:Kind;i?:number;seq?:number;ifVersion?:number;knownChat?:number;msg?:string;at?:number;by?:number}
export type Reply=Game|{left:true}|{unchanged:true;now:number}
type Envelope={status:number;data:any}
type Credential={idToken:string;expiresIn:string|number}|null
type Auth=(op:string)=>Promise<Credential>
export class ApiError extends Error{
 constructor(public status:number,message:string){super(message)}
}
export class Network {
 private socket?:WebSocket
 private opening?:Promise<void>
 private retryAt=0
 private failureCount=0
 private next=0
 private requests=new Map<number,(r?:Envelope)=>void>()
 private refresh?:Promise<void>
 private token=''
 private expires=0
 private authEpoch=0
 private closed=false
 changed:(room:string)=>void=()=>{}
 lost:()=>void=()=>{}
 constructor(public host:string,private auth?:Auth){}
 get online(){return this.socket?.readyState===1}
 private async session(op:string){
  const epoch=++this.authEpoch
  const result=await this.auth?.(op)
  if(epoch!==this.authEpoch)return
  this.token=result?.idToken||''
  this.expires=Date.now()+(Number(result?.expiresIn||3600)-90)*1000
 }
 async signIn(){await this.session('google');return this.account()}
 async logout(){this.close();this.token='';await this.session('logout')}
 private async credentials(){
  if(!this.host)throw new ApiError(400,'Configure the API URL to play online.')
  if(this.auth&&Date.now()>=this.expires){
   this.refresh??=this.session('refresh').finally(()=>this.refresh=undefined)
   await this.refresh
  }
  return this.token?'Bearer '+this.token:undefined
 }
 private unwrap<T>({data,status}:Envelope):T{
  if(status===401)this.expires=0
  if(status!==200)throw new ApiError(status,data?.error||'Service unavailable')
  return data as T
 }
 private async http<T>(path:string,body?:string,authorization?:string){
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),8500)
  try{
   const response=await fetch(this.host+path,{method:body?'POST':'GET',body,signal:controller.signal,
    headers:{'Content-Type':'application/json',...(authorization?{Authorization:authorization}:{})}})
   return this.unwrap<T>({status:response.status,data:await response.json()})
  }finally{clearTimeout(timeout)}
 }
 async account(change?:Record<string,unknown>){
  return this.http<Account>('/api/account',change?JSON.stringify(change):undefined,await this.credentials())
 }
 async ranks(game:Stats['game']){
  return (await this.http<{rows:Standing[]}>('/api/account?game='+game,undefined,await this.credentials())).rows
 }
 private connect(){
  if(this.opening||this.online||Date.now()<this.retryAt||this.closed)return this.opening
  const ws=this.socket=new WebSocket(this.host.replace(/^http/,'ws')+'/live')
  this.opening=new Promise<void>(resolve=>{
   const done=()=>{clearTimeout(timeout);if(this.socket===ws)this.opening=undefined;resolve()}
   const timeout=setTimeout(()=>{ws.close();done()},2500)
   ws.onopen=()=>{this.failureCount=0;this.retryAt=0;done()}
   ws.onerror=()=>ws.close()
   ws.onmessage=e=>{
    if(this.socket!==ws)return
    try{
     const packet=JSON.parse(String(e.data))
     if(packet.changed)this.changed(packet.changed)
     else this.requests.get(packet.key)?.(packet)
    }catch{ws.close()}
   }
   ws.onclose=()=>{
    done()
    if(ws!==this.socket)return
    this.socket=undefined
    this.retryAt=Date.now()+Math.min(15000,500*2**this.failureCount++)+Math.random()*300
    this.flush()
    this.lost()
   }
  })
  return this.opening
 }
 async play(command:RequestBody):Promise<Reply>{
  this.closed=false
  const authorization=await this.credentials()
  if(this.closed)throw Error('Closed')
  await this.connect()
  if(this.closed)throw Error('Closed')
  const body=JSON.stringify(command)
  const ws=this.socket
  if(!ws||ws.readyState!==1)return this.http<Reply>('/api/play',body,authorization)
  const key=++this.next
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{this.requests.get(key)?.();ws.close()},5500)
   this.requests.set(key,reply=>{
    this.requests.delete(key);clearTimeout(timer)
    if(!reply)return reject(Error('Connection lost'))
    try{resolve(this.unwrap<Reply>(reply))}catch(e){reject(e)}
   })
   try{ws.send(JSON.stringify({key,body,authorization}))}catch{this.requests.get(key)?.()}
  })
 }
 private flush(){for(const finish of this.requests.values())finish()}
 close(){
  this.closed=true
  const ws=this.socket
  this.socket=undefined;this.opening=undefined
  this.flush();ws?.close()
 }
}
export function messageKey(m:Message){return m.by+'-'+m.at}
