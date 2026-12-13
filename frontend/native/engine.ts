import * as rules from '../game/lib/rules'
import {perspective} from '../game/lib/perspective'
export type Kind='ludo'|'snake'
export type Mode='cpu'|'world'|'friends'|'pass'
export type Guest={color:number;skin:number;name:string}
export type Player=Guest&{bot:boolean;t:number[];lastDie?:number}
export type Message={by:number;at:number;text:string}
export type Hit={seat:number;j:number;from:number}
export type Game={
 kind:Kind; mode:Mode; n:number; p:Player[]; turn:number; me:number; ranks:number[]
 phase:'wait'|'roll'|'move'|'walk'|'skip'|'travel'|'win';seq:number;until:number;since:number
 die:number;rollNo?:number;rolledBy?:number;log:string;room?:string;version?:number;now?:number
 chat:Message[];chatVersion?:number;motion?:{i:number;from:number;to:number;lead:number;step:number;jump?:number;hit:Hit[]}
}
export type Quality='Auto'|'Low'|'Medium'|'High'
export type Preferences={sound:boolean;music:boolean;vibration:boolean;mute:boolean;quality:Quality;color:number;skin:number}
export const defaults:Preferences={sound:true,music:true,vibration:true,mute:false,quality:'Auto',color:0,skin:0}
export const qualityFor=(value:Quality,ram:number|null)=>value!=='Auto'?value:!ram?'Medium':ram<=3*1024**3?'Low':ram<=4*1024**3?'Medium':'High'
export const {speech,colors,places,clean,opposite,safe}=rules
export const legal=(g:Game):number[]=>g.phase==='move'&&g.turn===g.me?rules.choices(g):[]
export const project=(g:Game)=>perspective(g) as {turns:number;top:number[];bottom:number[];point:(p:Point)=>Point}
export const local=(mode:'cpu'|'pass',kind:Kind,players:Guest[],time:number):Game=>
 (mode==='cpu'?{...rules.fresh('cpu',players.length,'local',time,players[0],kind),me:0}:rules.localGame(players,kind,time)) as unknown as Game
export function advance(g:Game,action:'roll'|'move'|'tick',time:number,random:()=>number,i?:number):Game{
 if(g.phase==='win'||g.phase==='wait')return g
 if(action==='tick'&&(g.room||time<g.until))return g
 if(action!=='tick'&&(action!==g.phase||g.me!==g.turn||time>=g.until))return g
 if(action==='roll'&&g.room)return g
 if(action==='move'&&(i===undefined||!legal(g).includes(i)))return g
 // Only the engine can mutate a copy. No online roll or timer ever enters tick().
 const next={...g,p:g.p.map(p=>({...p,t:[...p.t]})),ranks:g.ranks.slice()}
 if(action==='move')rules.move(next,time,i)
 else{if(action==='roll')next.until=time;rules.tick(next,time,random)}
 return next
}
export function reconcile(current:Game|null,next:Game):Game{
 if(current?.room&&current.room===next.room){
  if((current.version??-1)>(next.version??-1))return current
  if(!next.chat)next.chat=current.chat
 }
 return next
}
export type Point=[number,number]
const rotate=([x,y]:Point,n:number):Point=>{while(n-->0)[x,y]=[14-y,x];return [x,y]}
export const track=[0,1,2,3].flatMap(c=>[[1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0]].map(p=>rotate(p as Point,c)))
export const square=(n:number):Point=>{
 const i=Math.max(0,n-1),row=Math.floor(i/10)
 return [(row%2?9-i%10:i%10)*50+25,475-50*row]
}
export function spot(color:number,j:number,v:number,turns:number):Point{
 const pos=v<0?rotate([1.35+j%2*2.3,1.35+Math.floor(j/2)*2.3],color):
 v>50?rotate([v-50,7],color):track[(13*color+v)%52]
 const [x,y]=rotate(pos,turns)
 return [(x+.5)*500/15,(y+.5)*500/15]
}
export type Path={time:number[];x:number[];y:number[]}
export function pathFor(g:Game,seat:number,j:number,turns:number):Path{
 const m=g.motion,p=g.p[seat],snake=g.kind==='snake'
 const at=(v:number)=>snake?square(v):spot(p.color,j,v,turns)
 const [x,y]=at(p.t[j])
 const path={time:[0],x:[x],y:[y]}
 function add(t:number,[a,b]:Point){path.time.push(t);path.x.push(a);path.y.push(b)}
 if(g.phase!=='walk'||!m)return path
 const landing=m.lead+(m.to-m.from)*m.step
 const hit=m.hit.find(h=>h.seat===seat&&h.j===j)
 if(hit){
  add(landing,at(hit.from))
  for(let k=1;k<=hit.from+1;k++)add(landing+Math.max(455,hit.from*25)*k/(hit.from+1),at(hit.from-k))
 }else if(g.turn===seat&&m.i===j){
  if(m.lead)add(m.lead,at(m.from))
  for(let v=m.from+1;v<=m.to;v++)add(m.lead+(v-m.from)*m.step,at(v))
  if(m.jump){
   const [a,b]=at(m.to),[u,v]=at(m.jump),dx=u-a,dy=v-b,len=Math.hypot(dx,dy)
   for(let k=1;k<=48;k++){
    const t=k/48,w=m.jump>m.to?0:Math.sin(t*Math.PI*4)*Math.min(16,len/9)
    add(landing+t*710,[a+t*dx+w*dy/len,b+t*dy-w*dx/len])
   }
  }
 }
 return path
}
export function pieces(g:Game){
 const {turns}=project(g),choices=legal(g)
 const groups=new Map<string,number>()
 const all=g.p.flatMap((p,seat)=>p.t.map((v,j)=>{
  const path=pathFor(g,seat,j,turns),key=path.x[0]+'/'+path.y[0],index=groups.get(key)||0
  groups.set(key,index+1)
  return {p,seat,j,v,path,key,index,enabled:seat===g.turn&&choices.includes(j)}
 }))
 return all.map(piece=>{
  const count=groups.get(piece.key)!,moving=piece.path.time.length>1
  const offset=(piece.index-(count-1)/2)*Math.min(11,35/count)
  const size=g.kind==='snake'?37:piece.v<0?53:count>1?28:35
  return {...piece,offset:moving?0:offset,size,moving}
 })
}
