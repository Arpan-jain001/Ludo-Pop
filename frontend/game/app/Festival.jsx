'use client'
import {memo} from 'react'
import {Vibrate,Crown,ChevronRight,Copy,Check,Music,Volume2,VolumeX,CircleQuestionMark,ShieldCheck,ArrowRight,UsersRound} from 'lucide-react'
import Token from './Token'
import {colors} from '../lib/rules'

const lamps=['#ffbd54','#ff7185','#61dbc7','#b597ff']
export const Fair=memo(function Fair(){
 return <div className="fair" aria-hidden="true">
 <div className="moon"/>
 <svg className="skyline" viewBox="0 0 1440 600" preserveAspectRatio="xMidYMax slice">
 <defs>
 <linearGradient id="dusk" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#a868c7"/><stop offset="1" stopColor="#392363"/></linearGradient>
 <g id="pavilion">
 <path fill="#201f54" d="M-81 0v-95H81V0"/><path fill="#8c4b9a" d="M-81-95Q-30-125 0-212Q30-125 81-95Z"/>
 {[-2,-1,0,1,2].map(i=><g key={i} transform={'translate('+i*32+' -95)'}><path d="M-14 0h28v70h-28Z" fill={i%2?'#f07b81':'#67379b'}/><path d="M-16 0a16 15 0 0 0 32 0" fill="#ffca6c"/><circle cy="5" r="4" fill="#fffbc6"/></g>)}
 <path d="M0-210v-49" stroke="#211549" strokeWidth="6"/><path d="M2-259l49 13-49 15Z" fill="#ffb746"/>
 </g></defs>
 <path fill="url(#dusk)" d="M0 339Q224 144 475 348T932 297Q1143 134 1440 330V600H0Z"/>
 <path fill="#472c83" d="M0 298Q99 364 371 353T762 389Q1103 252 1440 275V600H0Z"/>
 <g transform="translate(215,279)">
 <path d="M-92 205L0 0L90 205" stroke="#271d60" strokeWidth="19" fill="none"/>
 <g className="wheel">
 <circle r="162" fill="none" stroke="#35206c" strokeWidth="14"/>
 <circle r="150" fill="none" stroke="#ef88b4" strokeWidth="4"/>
 {Array.from({length:16},(_,i)=><g key={i} transform={'rotate('+i*22.5+')'}><path d="M0 0V-162" stroke="#38267a" strokeWidth="6"/><circle cy="-162" r="15" fill={lamps[i%4]} stroke="#2b2162" strokeWidth="5"/><circle cy="-162" r="6" fill="#fff3bf"/><circle cy="-133" r="4" fill="#ffde8b"/></g>)}
 <circle r="32" fill="#ffaf63" stroke="#502770" strokeWidth="8"/><circle r="12" fill="#fff4be"/>
 </g></g>
 <use href="#pavilion" transform="translate(1215 443) scale(1.52)"/><use href="#pavilion" transform="translate(1397 434) scale(.92)"/>
 <use href="#pavilion" transform="translate(62 509) scale(.86)"/>
 <path fill="#231e59" d="M0 401Q228 365 511 455T1003 432Q1281 327 1440 402V600H0Z"/>
 {Array.from({length:46},(_,i)=><g key={i} transform={'translate('+i*32+' '+(418+Math.sin(i*.72)*17)+')'}><path d="M-14 50v-42L0-9l14 17v42Z" fill="#131b4a"/><rect x="-6" y="15" width="11" height="15" rx="5" fill={lamps[i%4]}/></g>)}
 <path fill="#12173f" d="M0 461Q230 424 505 535T1029 508Q1281 426 1440 460V600H0Z"/>
 </svg>
 {[0,1].map(i=><svg className={'lights lights'+i} key={i} viewBox="0 0 490 150">
 <path d="M-10 24Q240 208 500 -20" stroke="#20194e" strokeWidth="5" fill="none"/>
 {Array.from({length:13},(_,k)=>{const t=(k+.5)/13;return <g key={k} transform={'translate('+(-10+500*t+10*t*t)+' '+(24+368*t-412*t*t)+') rotate('+(33-74*t)+')'}><path d="M0 0v10" stroke="#271951" strokeWidth="6"/><ellipse cy="19" rx="8" ry="11" fill={lamps[k%4]}/><ellipse cx="-2" cy="16" rx="3" ry="5" fill="#fff5c6"/></g>})}
 </svg>)}
 </div>
})

function Art({op}){
 return <svg aria-hidden viewBox="0 0 80 80" className="modeArt">
 {op==='world'?<g stroke="#172854" strokeWidth="3.4" strokeLinejoin="round"><circle cx="39" cy="41" r="30" fill="#3094ed"/>
 <path fill="#65e094" d="M10 33Q15 14 36 11l-4 11-10 7 5 7 11 4 4 9-10 17-4-17-8-3-5-10ZM51 15q17 9 18 27l-13 7-7-8-2-10 8-6Z"/>
 <path d="M14 29C-18 60 38 72 73 34" stroke="#fff7bb" fill="none" strokeWidth="4"/><path d="M60 4l4 9 10 2-9 5-1 10-6-8-11 1 6-8-4-9 9 4Z" fill="#ffb732"/></g>:
 op==='friends'?<g stroke="#143750" strokeWidth="3.4"><path d="M6 66Q5 38 29 38T51 66Z" fill="#7979ff"/><circle cx="29" cy="29" r="18" fill="#b2a6ff"/><path d="M35 71Q32 45 54 45T76 71Z" fill="#ff8c43"/><circle cx="54" cy="36" r="17" fill="#ffcd6a"/>{[23,34,48,59].map(x=><path key={x} d={'M'+x+' '+(x<40?26:33)+'v5'} strokeWidth="4" strokeLinecap="round"/>)}</g>:
 op==='cpu'?<g stroke="#18284d" strokeWidth="4"><path d="M40 12v16"/><circle cx="40" cy="12" r="7" fill="#ff6d71"/><rect x="5" y="35" width="70" height="20" rx="8" fill="#67d2fd"/><rect x="12" y="22" width="56" height="46" rx="15" fill="#fff"/><rect x="19" y="32" width="42" height="25" rx="10" fill="#222c5b"/><path d="M31 42v6m18-6v6" stroke="#5bffe7" strokeLinecap="round" strokeWidth="6"/></g>:
 <g transform="rotate(14 40 40)" stroke="#262251" strokeWidth="4"><rect x="20" y="8" width="40" height="64" rx="10" fill="#9084fc"/><rect x="26" y="15" width="28" height="44" rx="5" fill="#fef9e7"/><circle cx="40" cy="65" r="2"/><path d="M9 49V28l-6 6m6-6 6 6m56-3v21l-6-6m6 6 6-6" fill="none" strokeLinecap="round" strokeLinejoin="round"/><circle cx="40" cy="37" r="7" fill="#ff6f93"/></g>}
 </svg>
}
export function Modes({busy,open}){
 return <div className="choices">{[['Play with World','Live matchmaking','world','yellow'],['Play with Friends','Create or join a room','friends','aqua'],['Pass & Play','One phone','pass','lilac'],['Computer','Solo game','cpu','pink']].map(([label,desc,op,style])=><button className={'mode '+style} key={op} disabled={busy} onClick={()=>open(op)}><Art op={op}/><div>{label}<small>{desc}</small></div><ChevronRight className="goIcon" strokeWidth={3}/></button>)}</div>
}
export function Room({game:g,copy,copied,cancel,invite}){
 const privateRoom=g.mode==='friends'
 return <section className="panel wait"><div className="seal"><UsersRound/></div>
 <h2>{privateRoom?'Friends room':'Finding players'}</h2>
 <small>{g.kind==='snake'?'Snakes & Ladders':'Ludo'} · {g.n} players</small>
 {privateRoom?<><button onClick={copy} className="code">{g.room} {copied?<Check/>:<Copy/>}</button><small>{copied?'Room code copied':'Tap the code to copy'}</small><button className="invite" onClick={invite}>Share room code ↗</button></>:<p>Waiting for live opponents</p>}
 <div className="rosterList">{Array.from({length:g.n},(_,i)=>{
 const p=g.p[i]
 return <div key={i} className={p?'c'+p.color:''}><span>{p?<Token skin={p.skin}/>:i+1}</span><strong>{p?p.name:'Waiting…'}</strong><small>{p?i===g.me?'You':colors[p.color]:'Open'}</small></div>
 })}</div><p>{g.p.length} of {g.n} ready</p><small>Keep this screen open. Play starts when everyone joins.</small>
 <button className="flat" onClick={cancel}>Leave lobby</button></section>
}
export function Settings({vibrate,toggleHaptics,sound,music,fx,tune,open}){
 return <><h2>Settings</h2>{[[Volume2,'Sound effects',sound,fx],[Music,'Music',music,tune],[Vibrate,'Vibration',vibrate,toggleHaptics]].map(([Icon,label,on,change])=><button className="setting" key={label} role="switch" aria-checked={on} onClick={change}><Icon/>{label}<span>{on?'On':'Off'}</span><i/></button>)}
 <button className="setting" onClick={()=>open('rules')}><CircleQuestionMark/>How to play<ChevronRight/></button><button className="setting" onClick={()=>open('privacy')}><ShieldCheck/>Privacy policy<ChevronRight/></button></>
}
