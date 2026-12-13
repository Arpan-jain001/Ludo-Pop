import Token,{styles} from './Token'
import {useState,useEffect,memo} from 'react'
import {Crown,Share2,Download,Check} from 'lucide-react'
import {jumps,colors,places,clean} from '../lib/rules'
const palette=['#ff5669','#17c492','#ffbf24','#369aff']
const pos=n=>{
 if(n===0)return [25,475]
 let y=Math.floor((n-1)/10),d=(n-1)%10
 return [(y%2?9-d:d)*50+25,475-50*y]
}
function point(a,b,t){
 const [x,y]=pos(a),[u,v]=pos(b),dx=u-x,dy=v-y,len=Math.hypot(dx,dy)
 if(!len)return [x,y]
 const m=b>a?0:Math.sin(t*Math.PI*4)*Math.min(16,len/9)
 return [x+t*dx+m*dy/len,y+t*dy-m*dx/len]
}
function Path({a,b}){
 let [x,y]=pos(a),[u,v]=pos(b),dx=u-x,dy=v-y,len=Math.hypot(dx,dy)
 if(b>a)return <g transform={'translate('+x+' '+y+') rotate('+Math.atan2(dy,dx)*180/Math.PI+')'} strokeLinecap="round">
 {[9,5].map(w=><g key={w} stroke={w===9?'#784830':'#f9b650'} strokeWidth={w}>{Array.from({length:Math.floor(len/18)},(_,i)=><path key={i} d={'M'+(i*18+10)+' -8v16'}/>)}<path d={'M0 -9h'+len+' M0 9h'+len}/></g>)}</g>
 let c=['#e34667','#8955dc','#04ad91'][a%3]
 const path=Array.from({length:61},(_,i)=>(i?'L':'M')+point(a,b,i/60).join(' ')).join(' ')
 return <g strokeLinecap="round">
 <path d={path} fill="none" stroke="#152942" strokeWidth="19"/>
 <path d={path} fill="none" stroke={c} strokeWidth="14"/>
 <path d={path} fill="none" stroke="#fffac3" strokeDasharray="2 14" strokeWidth="6"/>
 <g transform={'translate('+x+' '+y+')'}>
 <ellipse rx="18" ry="15" fill={c} stroke="#18253e" strokeWidth="2.5"/>
 {[-7,7].map(i=><g key={i}><circle cx={i} cy="-3" r="6" fill="white"/><circle cx={i} cy="-2" r="3.4" fill="#172a40"/><circle cx={i+1} cy="-3" r="1" fill="white"/></g>)}
 <path d="M-6 6 Q0 11 6 6" stroke="#152942" strokeWidth="2" fill="none"/><path d="M0 10v8l-3 3m3-3 3 3" stroke="#e32e54" strokeWidth="2.5" fill="none"/></g></g>
}
const art=<svg viewBox="0 0 500 500" className="track"><rect width="500" height="500" fill="#84c6a6"/>
 {Array.from({length:100},(_,i)=>{let [x,y]=pos(i+1);return <rect key={i} x={x-25} y={y-25} width="49" height="49" rx="6" stroke="#fff9dd" strokeWidth="1.3" fill={i===99?'#ffca45':i===0?'#a7eb86':i%2?'#d1f3d5':'#fff6d8'}/>})}
 {Object.entries(jumps).sort(([a,b])=>Number(jumps[a]<a)-Number(jumps[b]<b)).map(([a,b])=><Path key={a} a={+a} b={b}/>)}
 {Array.from({length:100},(_,i)=>{let [x,y]=pos(i+1);return <text key={i} x={x-22} y={y-8} fontSize="17" fontWeight="700" fill="#143d42" stroke="#fffbde" strokeWidth="3" paintOrder="stroke">{i+1}</text>})}
 </svg>
export const Snake=memo(function Snake({g}){
 return <div className="board snakes">{art}{g.p.map((a,i)=>{
 const moving=g.trail&&g.turn===i
 let [x,y]=moving?(g.sliding?point(g.motion.to,g.motion.jump,g.sliding):point(Math.floor(g.trail.v),Math.floor(g.trail.v)+1,g.trail.v%1)):pos(a.t[0]||1),stack=g.p.filter(p=>(p.t[0]||1)===(a.t[0]||1))
 return <div key={i} className={'pawn c'+a.color+(moving?' hopping':'')} style={{transition:'none',left:(x+(moving?0:(stack.indexOf(a)-(stack.length-1)/2)*10))/5+'%',top:(y+5)/5+'%',zIndex:g.turn===i?2:1}}><Token skin={a.skin}/></div>
 })}</div>
})
export function Profile({name,color,setName,setColor,skin,setSkin,save}){
 return <div className="profile">
 <h3>TOKEN COLOR</h3><div className="tokens">{colors.map((x,i)=><button key={i} aria-label={x} aria-pressed={i===color} onClick={()=>setColor(i)} className={'c'+i}><i/>{x}{i===color&&<Check size={17}/>}</button>)}</div>
 <h3>TOKEN STYLE</h3><div className="tokens styles">{styles.map((label,i)=><button key={label} aria-pressed={skin===i} onClick={()=>setSkin(i)} className={"c"+color}><Token skin={i}/>{label}{skin===i&&<Check size={16}/>}</button>)}</div>
 <button className="save" onClick={save} >Save token</button></div>
}
export function Results({g,home,replay}){
 const [url,setUrl]=useState(''),[blob,setBlob]=useState(null),[note,notify]=useState('')
 const players=g.ranks.map(i=>g.p[i]),title=g.kind==='snake'?'Snakes & Ladders':'Ludo'
 useEffect(()=>{
  let link,off=false
  async function draw(){
   await document.fonts.ready
   const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1200
   let c=canvas.getContext('2d'),grad=c.createLinearGradient(0,0,1080,1200)
   grad.addColorStop(0,'#742cce');grad.addColorStop(1,'#200e55');c.fillStyle=grad;c.fillRect(0,0,1080,1200)
   function text(s,x,y,size,col='#fff',max=900){
    c.fillStyle=col;c.font='700 '+size+'px Round, sans-serif';c.textAlign='center';c.fillText(s,x,y,max)
   }
   for(let i=0;i<54;i++)text('✦',i*311%1080,i*167%1200,22,'#ffffff40')
   text('LUDO POP',540,114,75,'#ffe467')
   text(title+'  •  '+g.n+' players',540,179,42)
   c.fillStyle='#ffdc58';c.beginPath()
   ;[[455,240],[498,277],[540,214],[582,277],[625,240],[606,322],[474,322]].forEach(([x,y])=>c.lineTo(x,y))
   c.fill()
   text(players[0].name+' wins!',540,426,86)
   players.forEach((a,i)=>{
    let y=500+i*146
    c.fillStyle=i?'#321866':'#fff1c6';c.beginPath();c.roundRect(78,y,924,124,35);c.fill()
    text(places[i],198,y+81,56,i?'#ffdc60':'#402058')
    c.fillStyle=palette[a.color];c.beginPath();c.arc(337,y+61,28,0,7);c.fill()
    text(a.name,661,y+80,55,i?'#fff':'#402058',540)
   })
   text('Match results  •  Ludo Pop',540,1145,36,'#dcc7ff')
   canvas.toBlob(b=>{if(b&&!off){setBlob(b);link=URL.createObjectURL(b);setUrl(link)}},'image/png')
  }
  draw().catch(()=>notify('Image unavailable on this browser'))
  return ()=>{off=true;if(link)URL.revokeObjectURL(link)}
 },[])
 async function share(){
  try{
   const image=await new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onerror=reject;reader.onload=()=>resolve(reader.result.split(',')[1])
    reader.readAsDataURL(blob)
   })
   await window.nativeCall('share',image)
  }catch{notify('Could not open sharing on this device.')}
 }
 return <section className="panel results"><div className="seal"><Crown fill="#ffd14d" color="#ffde63" size={54}/></div><h2>{players[0].name} wins!</h2><p>{title} · Final standings</p>
 {players.map((a,i)=><div className={'place c'+a.color} key={i}><b>{places[i]}</b><span className="resultToken"><Token skin={a.skin}/></span><strong>{a.name}</strong>{g.mode!=='pass'&&g.ranks[i]===g.me&&<small> You</small>}</div>)}
 <button className="action yellow" disabled={!blob} onClick={share}><Share2/> Share result</button>
 <small>{note}</small><div className="afterGame">{replay&&<button className="flat" onClick={replay}>{g.mode==="pass"?"New players":"Play again"}</button>}<button className="flat" onClick={home}>Back to lobby</button></div></section>
}
