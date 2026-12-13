import {useEffect,useState} from 'react'
import {places} from '../lib/rules'
export function useMotion(g,now,sound,tone,hiss){

 const id=g?.seq, m=g?.motion,active=g?.phase==='walk'
 const [frame,draw]=useState(0)
 useEffect(()=>{
  if(!active)return
  const start=performance.now(),delay=Math.max(0,Math.min(g.until-g.since,now-g.since))
  let prev=0,landed=false,frameId,last=0
  const show=(time)=>{
   if(time-last<14){frameId=requestAnimationFrame(show);return}
   last=time
   const ms=time-start+delay
   draw({id,ms})
   let count=Math.max(0,Math.floor((ms-m.lead)/m.step))
   if(count>prev&&count<=m.to-m.from&&sound)tone(290+count*49,.095,.092)
   prev=count
   if(!landed&&count>=m.to-m.from){
    landed=true
    if(sound){
     if(m.hit.length||m.jump<m.to&&m.jump)hiss(m.hit.length?Math.max(455,...m.hit.map(h=>h.from*25)):700)
     if(m.jump>m.to)for(let k=0;k<7;k++)tone(350*2**(k/6),.19,.1,k*.09)
    }
   }
   if(ms<g.until-g.since)frameId=requestAnimationFrame(show)
  }
  frameId=requestAnimationFrame(show)
  return ()=>cancelAnimationFrame(frameId)
 },[id,active])
 if(!active)return g
 let ms=frame.id===id?frame.ms:0
 const progress=Math.max(0,Math.min(m.to-m.from,(ms-m.lead)/m.step))
 const after=ms-m.lead-m.step*(m.to-m.from)
 let view={...g,p:g.p.map(p=>({...p,t:[...p.t]})),trail:{i:m.i,v:m.from+progress}}
 if(g.kind==='snake')view.sliding=after>0&&m.jump?Math.min(1,after/710):0
 view.p[g.turn].t[m.i]=m.from+Math.floor(progress)
 if(after>=0&&m.hit.length){
  view.cry=m.hit.map(h=>h.seat)
  view.back=m.hit.map(h=>({...h,v:Math.max(-1,h.from-(h.from+1)*Math.min(1,after/Math.max(455,h.from*25)))}))
  for(const h of view.back)view.p[h.seat].t[h.j]=Math.ceil(h.v)
  view.log=g.p[g.turn].name+' captured '+g.p[view.cry[0]].name+'!'
 }else if(after>=0&&m.jump)view.log=m.jump>m.to?'🪜 Climb to '+m.jump:'🐍 Slide to '+m.jump
 return view
}

export function useParty(g,sound,tone){
 const [party,setParty]=useState(null)
 const id=g?.seq
 const ranks=g?.ranks.length||0,homes=g?.kind==='ludo'?g.p.reduce((n,p)=>n+p.t.filter(x=>x===56).length,0):0
 useEffect(()=>{
  if(!g||!g.motion&&!g.since||(!homes&&!ranks))return
  let rank=g.phase==='win'?ranks-2:ranks-1
  const ranked=g.log?.includes('finished')||g.phase==='win'
  const label=ranked?g.p[g.ranks[rank]].name+' • '+places[rank]+' place!':g.log
  if(!ranked&&!label?.includes('reached home'))return
  setParty({id,label})
  if(sound)[523,659,784,1047].forEach((v,k)=>tone(v,.4,.09,.1*k))
  const timer=setTimeout(()=>setParty(null),1850)
  return ()=>{clearTimeout(timer);setParty(null)}
 },[ranks,homes])
 return party
}
