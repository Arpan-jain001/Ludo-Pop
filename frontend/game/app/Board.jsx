import {memo,useMemo} from 'react'
import {perspective} from '../lib/perspective'
import Token from './Token'
import {Crown} from 'lucide-react'
import {choices,safe,colors,places} from '../lib/rules'
const rotate=([x,y],i)=>i?rotate([14-y,x],i-1):[x,y]
const four=[0,1,2,3]
const track=four.flatMap(i=>[[1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0]].map(q=>rotate(q,i)))
function spot(c,j,v){
 if(v<0)return rotate([1.35+j%2*2.3,1.35+Math.floor(j/2)*2.3],c)
 if(v>50)return rotate([v-50,7],c)
 return track[(13*c+v)%52]
}
function tween(c,j,v){
 const a=spot(c,j,Math.floor(v)),b=spot(c,j,Math.ceil(v)),f=v-Math.floor(v)
 return a.map((k,i)=>k+(b[i]-k)*f)
}
const percent=([x,y])=>({left:(x+.5)*100/15+'%',top:(y+.5)*100/15+'%'})
function Board({g,act}){
 const {corner,point:project,turns}=perspective(g)
 const coords=q=>percent(project(q))
 const base=c=>({left:[1,2].includes(corner(c))?'60%':0,top:corner(c)>1?'60%':0})
 const legal=g.phase==='move'&&g.turn===g.me?choices(g):[]
 const pieces=g.p.flatMap((a,i)=>a.t.map((v,j)=>({seat:i,c:a.color,skin:a.skin,j,v,q:spot(a.color,j,v),ok:i===g.turn&&legal.includes(j)})))
 const surface=useMemo(()=><>
 {track.map((q,k)=><div key={k} className={'sq '+(k%13===0?'c'+k/13:safe.includes(k)?'sanctuary':'')} style={coords(q)}>{safe.includes(k)?'★':''}</div>)}
 {four.flatMap(c=>[1,2,3,4,5].map(k=><div key={c+'-'+k} className={'sq lane c'+c} style={coords(rotate([k,7],c))}><span style={{rotate:corner(c)*90+'deg'}}>›</span></div>))}
 <div className="finish" style={{backgroundImage:"conic-gradient(from "+(45+90*turns)+"deg,#ffc624 25%,#318cff 25% 50%,#fa415d 50% 75%,#12cd88 75%)"}}><Crown fill="gold"/></div>
 </>,[turns])
 return <div className="board">
 {four.map(c=><div className={'base c'+c+(g.p.some(p=>p.color===c)?' occupied':'')+(g.p[g.turn].color===c?' litBase':'')} key={c} style={base(c)}>{g.p.some((a,i)=>a.color===c&&g.ranks.includes(i))?<strong className="badge">{g.p[g.ranks[0]]?.color===c? <Crown fill="gold" color="#4d2046"/> : "★"}{places[g.ranks.indexOf(g.p.findIndex(a=>a.color===c))]} place</strong>:<div>{four.map(j=><i key={j}/>)}</div>}</div>)}
 {surface}
 {g.trail&&Array.from({length:Math.floor(g.trail.v)-g.motion.from},(_,i)=><span key={g.seq+'-'+i} className={'stepMark c'+g.p[g.turn].color} style={coords(spot(g.p[g.turn].color,g.trail.i,g.motion.from+i+1))}>{i+1}</span>)}
 {pieces.map(p=>{
 const moving=p.seat===g.turn&&g.trail?.i===p.j
 const back=g.back?.find(h=>p.seat===h.seat&&p.j===h.j)
 const value=moving?g.trail.v:back?.v
 const point=value!=null?tween(p.c,p.j,value):p.q
 let stack=pieces.filter(o=>o.q[0]===p.q[0]&&o.q[1]===p.q[1])
 let j=value!=null?0:stack.indexOf(p),l=value!=null?1:stack.length
 return <button key={p.c+'-'+p.j} className={'pawn c'+p.c+(p.ok?' legal':moving?' hopping':back?' returning':'')} aria-label={colors[p.c]+' piece '+(p.j+1)} disabled={!p.ok} onClick={()=>act('move',{i:p.j})} style={{...coords(point),transition:"none",zIndex:back?9:moving?8:p.ok?4:1,transform:'translate(-50%,-50%) translate('+((j-(l-1)/2)*Math.min(32,90/l))+'%,0) scale('+(p.v<0?1.9:l>1?.9:1.1)+')'}}><Token skin={p.skin}/></button>
 })}
 </div>
}

export default memo(Board)
