import {advance,local,reconcile,type Game,type Guest,type Kind,type Message} from './engine'
import {ApiError,type Network,type RequestBody} from './network'

export class Channel<T>{
 private listeners=new Set<()=>void>()
 constructor(private value:T){}
 get=()=>this.value
 subscribe=(fn:()=>void)=>{this.listeners.add(fn);return ()=>{this.listeners.delete(fn)}}
 set(value:T){
  if(Object.is(value,this.value))return
  this.value=value
  for(const notify of this.listeners)notify()
 }
}
export type Action='roll'|'move'|'chat'|'block'|'report'|'leave'|'poll'|'create'|'world'|'join'
export type Extra=Partial<Pick<RequestBody,'n'|'kind'|'room'|'color'|'skin'|'msg'|'i'|'by'|'at'>>
type Dependencies={uuid:()=>string;die:()=>number;store:(code:string)=>void;notify:(message:string)=>void}
export class MatchSession{
 readonly game=new Channel<Game|null>(null)
 readonly messages=new Channel<Message[]>([])
 readonly rolling=new Channel(false)
 readonly disconnected=new Channel(false)
 readonly busy=new Channel(false)
 private state:Game|null=null
 private lastChat?:number
 private timer?:ReturnType<typeof setTimeout>
 private active=true
 private generation=0
 private inFlight=false
 private polling=false
 private dirty=false
 private sending=false
 private code=''
 private offset=0
 constructor(private network:Network,private deps:Dependencies,private id:string){
  network.changed=room=>{if(this.code===room&&this.active)this.refresh()}
  network.lost=()=>{if(this.code&&this.active){this.disconnected.set(true);this.schedule(600)}}
 }
 now=()=>Date.now()+this.offset
 private schedule(wait?:number){
  clearTimeout(this.timer)
  const g=this.state
  if(!this.active||g?.phase==='win')return
  if(this.code){
   const ms=wait??(this.disconnected.get()?1800:!this.network.online?850:g?.phase==='wait'?2800:10000)
   this.timer=setTimeout(()=>this.refresh(),ms)
  }else if(g&&g.until!==Number.MAX_SAFE_INTEGER){
   this.timer=setTimeout(()=>{
    if(this.state===g)this.commit(advance(g,'tick',this.now(),this.deps.die))
   },Math.max(0,g.until-this.now()+2))
  }
 }
 private refresh(){
  if(this.inFlight||this.polling){this.dirty=true;return}
  if(this.code&&this.active)void this.act('poll')
 }
 private commit(next:Game){
  const old=this.state
  if(old===next){this.schedule();return}
  const g=reconcile(old,next)
  if(g===old)return
  this.state=g
  if(g.room&&this.code!==g.room){this.code=g.room;this.deps.store(g.room)}
  if(g.phase==='win'&&g.room){this.deps.store('');this.network.close()}
  if(this.lastChat!==g.chatVersion||!old){this.lastChat=g.chatVersion;this.messages.set(g.chat)}
  // Chat-only snapshots should not restart motion, reset the die, or remount player cards.
  if(!old||!g.room||old.seq!==g.seq||g.phase==='wait'||old.me!==g.me||
     old.p.some((p,i)=>p.bot!==g.p[i]?.bot)||this.game.get()?.seq!==g.seq)this.game.set(g)
  this.schedule()
 }
 startLocal(mode:'cpu'|'pass',kind:Kind,players:Guest[]){
  if(this.busy.get()||this.code)return
  this.reset()
  this.commit(local(mode,kind,players,this.now()))
 }
 resume(code:string){if(!this.state&&code){this.code=code;this.refresh()}}
 visibility(active:boolean){
  this.active=active
  if(!active){clearTimeout(this.timer);return}
  if(this.code&&this.state?.phase!=='win')this.refresh()
  else this.schedule()
 }
 dispose(){this.active=false;this.generation++;clearTimeout(this.timer);this.network.close()}
 private reset(){
  this.generation++;this.polling=this.sending=this.dirty=this.inFlight=false
  this.offset=0;this.code='';this.lastChat=undefined;this.state=null;this.deps.store('')
  clearTimeout(this.timer);this.network.close()
  this.messages.set([]);this.game.set(null);this.busy.set(false)
  this.disconnected.set(false);this.rolling.set(false)
 }
 act=async(op:Action,extra:Extra={})=>{
  const g=this.state,turn=op==='roll'||op==='move',chat=['chat','report','block'].includes(op)
  const admission=['create','world','join'].includes(op)
  if(op==='leave'&&(!g?.room||g.phase==='win')){this.reset();return}
  if(turn){
   if(!g||g.phase!==op||g.me!==g.turn||this.inFlight||this.now()>=g.until)return
   if(!g.room){this.commit(advance(g,op,this.now(),this.deps.die,extra.i));return}
   if(op==='move'){
    const preview=advance(g,'move',this.now(),this.deps.die,extra.i)
    if(preview===g)return
    this.game.set(preview)
   }else this.rolling.set(true)
   this.inFlight=true
  }else if(chat){
   if(!g?.room||this.sending)return
   this.sending=true
  }else if(admission){
   if(this.busy.get()||g||this.code)return
   this.busy.set(true)
  }else if(op==='poll'){
   if(!this.code||this.polling)return
   this.polling=true
  }else if(op==='leave'){if(this.busy.get())return;this.busy.set(true)}
  const generation=this.generation
  try{
   const packet:RequestBody={op,id:this.id,room:this.code||undefined,...extra,seq:g?.seq,
    ifVersion:op==='poll'?g?.version:undefined,knownChat:this.lastChat,
    actionId:op==='poll'?undefined:this.deps.uuid()}
   const result=await this.network.play(packet)
   if(generation!==this.generation)return
   this.disconnected.set(false)
   if('left' in result){this.reset();return}
   if(!('unchanged' in result)){
    if((result.version??0)<(this.state?.version??0))return
    if(result.now)this.offset=result.now-Date.now()
    if(this.inFlight&&!turn&&result.seq===g?.seq){
     this.dirty=true
    }else this.commit(result)
   }
   if(op==='report'||op==='block')this.deps.notify(op==='report'?'Reported and blocked':'Blocked in this room')
   return true
  }catch(e){
   if(generation!==this.generation)return
   const status=e instanceof ApiError?e.status:0
   if(op==='leave'||op==='poll'&&[400,403,410].includes(status)){
    this.reset()
   }else if(!status||status>=500){
    this.disconnected.set(true)
    if(turn)this.dirty=true
   }
   if(op!=='poll'||status===410)this.deps.notify(e instanceof ApiError?e.message:'Connection lost. Please try again.')
  }finally{
   if(generation===this.generation){
    if(turn){this.inFlight=false;this.rolling.set(false);this.game.set(this.state)}
    if(chat)this.sending=false
    if(op==='poll')this.polling=false
    if(admission||op==='leave')this.busy.set(false)
    if(this.dirty&&!this.inFlight&&!this.polling){this.dirty=false;this.refresh()}
    else this.schedule()
   }
  }
 }
}
