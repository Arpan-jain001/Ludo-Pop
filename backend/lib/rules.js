export const safe=[0,8,13,21,26,34,39,47]
export const colors=['Red','Green','Yellow','Blue']
export const speech=['Good luck!','Nice move!','Your turn','So close!','Good game!','Well played!','😄','👏','🔥','🎲','😭','😎','🥳','🤣','😱','🤩','😜','🫣','💔','👑','🚀','🍀','🤝','💫']
export const jumps={2:21,6:36,12:30,42:64,45:76,52:90,74:96,97:63,92:69,81:59,75:33,56:23,39:4,27:9}
export const opposite=color=>(color+2)%4
export function localGame(guests,kind,now){
 let g=fresh('pass',guests.length,'0',now,guests[0],kind)
 g.p=guests.map((a,i)=>player(String(i),i,g.n,now,false,a,kind))
 if(kind==='ludo'&&g.n===2)g.p[1].color=opposite(g.p[0].color)
 g.me=0;start(g,now);return g
}
export const places=['1st','2nd','3rd','4th']
export function clean(s){
 return typeof s==='string'?s.replace(/[^\p{L}\p{M}\p{N} _-]/gu,'').trim().slice(0,14):''
}
export function player(id,seat,n,now,bot=false,profile={},kind='ludo'){
 let color=Number.isInteger(profile.color)&&colors[profile.color]?profile.color:(seat)
 return {id,color,skin:bot?seat:([0,1,2,3].includes(profile.skin)?profile.skin:0),name:bot?['','Pip','Nova','Zig'][seat]:clean(profile.name)||colors[color],bot,seen:now,t:kind==='snake'?[0]:[-1,-1,-1,-1]}
}
export function fresh(mode,n,id,now,profile={},kind='ludo'){
 let g={kind,ranks:[],mode,n,p:[player(id,0,n,now,false,profile,kind)],turn:0,phase:'wait',seq:0,die:0,until:0,chat:[],log:'',streak:0}
 if(mode==='cpu'){
  while(g.p.length<n){
   const c=kind==='ludo'&&n===2?opposite(g.p[0].color):(g.p[0].color+g.p.length)%4
   g.p.push(player('',g.p.length,n,now,true,{color:c},kind))
  }
  start(g,now)
 }
 return g
}
function finish(g,now){
 g.ranks??=[]
 g.ranks.push(g.turn)
 g.log=g.p[g.turn].name+' finished '+places[g.ranks.length-1]+'!'
 if(g.ranks.length===g.n-1){
  g.ranks.push(g.p.findIndex((_,i)=>!g.ranks.includes(i)))
  phase(g,'win',now)
 }else next(g,now,false)
}
function phase(g,s,now){
 g.phase=s;g.seq++;g.since=now
 if(g.mode==='pass'){g.me=g.turn;if(s==='roll'||s==='move'){g.until=Number.MAX_SAFE_INTEGER;return}}
 g.until=now+(s==='travel'?750:s==='skip'?490:g.p[g.turn].bot?370:s==='roll'?12000:10000)
}
export function start(g,now){phase(g,'roll',now);g.log=g.kind==='snake'?'Race to 100 · Exact roll wins':'Roll a six to leave your base'}
export function choices(g){return g.p[g.turn].t.flatMap((v,i)=>(v<0?g.die===6:v+g.die<=56)?[i]:[])}
function next(g,now,again){
 if(!again){const c=g.p[g.turn].color
   for(let step=1;step<=4;step++){
    const i=g.p.findIndex(p=>p.color===(c+step)%4)
    if(i>=0&&!g.ranks?.includes(i)){g.turn=i;break}
   }
   g.streak=0}
 phase(g,'roll',now)
}
function victims(g,a,v){
 if(v>50||safe.includes((a.color*13+v)%52))return []
 return g.p.flatMap(b=>a===b?[]:b.t.flatMap((w,i)=>w>=0&&w<=50&&(w+b.color*13)%52===(v+a.color*13)%52?[[b,i]]:[]))
}
export function roll(g,now,r){
 if(g.phase!=='roll')return
 let a=g.p[g.turn]
 g.rollNo=(g.rollNo||0)+1;a.lastDie=r;g.die=r;g.rolledBy=g.turn;g.streak=r===6?g.streak+1:0
 g.log=a.name+' rolled '+r
 if(g.kind==='snake'){
  if(a.t[0]+r>100){g.log=a.name+' needs '+(100-a.t[0]);phase(g,'skip',now)}
  else walk(g,now,0,true)
  return
 }
 if(g.streak===3||!choices(g).length){
  g.log+=g.streak===3?' · Three sixes, turn lost':' · No moves'
  phase(g,'skip',now)
 }else{
  const options=choices(g)
  if(options.length===1||options.every(i=>a.t[i]<0))walk(g,now,options[0],true)
  else phase(g,'move',now)
 }
}
export function move(g,now,i){
 if(g.phase!=='move'||!choices(g).includes(i))return
 walk(g,now,i,false)
}
function walk(g,now,i,automatic){
 const a=g.p[g.turn],from=a.t[i],snake=g.kind==='snake'
 const to=from<0?0:from+g.die
 const hit=snake?[]:victims(g,a,to).map(([p,j])=>({seat:g.p.indexOf(p),j,from:p.t[j]}))
 const jump=snake?jumps[to]:null
 const lead=automatic?85:0,step=76
 const tail=hit.length?Math.max(550,Math.max(...hit.map(h=>h.from))*25+95):jump?790:60
 phase(g,'walk',now)
 g.motion={from,to,hit,jump,i,lead,step}
 g.until=now+Math.max(automatic?300:0,lead+step*(to-from)+tail)
}
function land(g,now){
 const {i,to:v,hit,jump}=g.motion,a=g.p[g.turn]
 delete g.motion
 a.t[i]=jump||v
 for(const h of hit)g.p[h.seat].t[h.j]=-1
 if(g.kind==='snake'){
  if(v===100)return finish(g,now)
  g.log=a.name+(jump?(jump>v?' climbed to ':' slid to ')+jump:' reached '+v)
  return next(g,now,g.die===6)
 }
 g.log=a.name+(hit.length?' captured '+g.p[hit[0].seat].name:v===56?' reached home!':v===0?' left base':' moved '+g.die)
 if(a.t.every(x=>x===56))return finish(g,now)
 next(g,now,g.die===6||hit.length>0||v===56)
}
export function tick(g,now,random=()=>{
 let x;do{x=crypto.getRandomValues(new Uint8Array(1))[0]}while(x>=252)
 return 1+x%6
}){
 if(now<g.until)return
 if(g.phase==='walk')return land(g,now)
 if(g.phase==='travel'){
  let a=g.p[g.turn],v=a.t[0]
  if(v===100){finish(g,now);return}
  if(jumps[v]){a.t[0]=jumps[v];g.log=a.name+(jumps[v]>v?' climbed to ':' slid to ')+jumps[v]}
  next(g,now,g.die===6)
 }else if(g.phase==='skip')next(g,now,false)
 else if(g.phase==='roll')roll(g,now,random())
 else if(g.phase==='move'){
  let a=g.p[g.turn]
  function score(i){
   let v=a.t[i]<0?0:a.t[i]+g.die
   return (v===56?200:victims(g,a,v).length?130:v===0?80:safe.includes((v+13*a.color)%52)?55:0)+v
  }
  move(g,now,choices(g).sort((i,j)=>score(j)-score(i))[0])
 }
}
