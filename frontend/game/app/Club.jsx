import {api,google,logout} from './auth'
import {useState,useEffect} from 'react'
import {Trophy,UserRound,Check,Crown,LogIn} from 'lucide-react'
import Token,{styles} from './Token'
import {clean,colors,opposite} from '../lib/rules'
export function Guests({n,start,kind}){
 const [rows,set]=useState(colors.map((_,i)=>({name:'',color:i,skin:i})))
 const [error,E]=useState('')
 const diagonal=kind==='ludo'&&n===2
 const visible=rows.slice(0,n).map((a,i)=>diagonal&&i===1?{...a,color:opposite(rows[0].color)}:a)
 function change(i,patch){
  const list=rows.map(a=>({...a}))
  if(patch.color!=null){
   const swap=(index,c)=>{list.find(a=>a.color===c).color=list[index].color;list[index].color=c}
   if(diagonal){swap(0,i===0?patch.color:opposite(patch.color));swap(1,opposite(list[0].color))}
   else swap(i,patch.color)
  }
  Object.assign(list[i],patch);set(list);E('')
 }
 function go(){
  const active=visible.map((a,i)=>({...a,name:clean(a.name)||'Player '+(i+1)}))
  if(new Set(active.map(a=>a.name.toLowerCase())).size<n)return E('Use different names for each player.')
  start(active)
 }
 return <><small>{diagonal?'Choose either color · The other player sits diagonally opposite':'Player 1 starts · Turns go clockwise · Tap a token to restyle'}</small>
 <div className="guestRows">{visible.map((a,i)=><div key={i} className={'guest c'+a.color}>
 <button aria-label={'Change style for player '+(i+1)} onClick={()=>change(i,{skin:(a.skin+1)%4})}><Token skin={a.skin}/>{styles[a.skin]}</button>
 <div><input aria-label={'Guest '+(i+1)} autoComplete="off" value={a.name} maxLength={14} placeholder={'Player '+(i+1)} onChange={e=>change(i,{name:e.target.value})}/>
 <div className="swatches">{colors.map((c,k)=><button key={k} className={'c'+k} aria-label={c+' for player '+(i+1)} aria-pressed={a.color===k} onClick={()=>change(i,{color:k})}>{a.color===k&&<Check size={15}/>}</button>)}</div></div></div>)}</div>
 {error&&<p>{error}</p>}<button className="action yellow" onClick={go}>Start {kind==='snake'?'Snakes & Ladders':'Ludo'}</button><small>Names disappear when you leave the game or close the results.</small></>
}
export function Account({account:a,setAccount,privacy}){
 const [name,N]=useState(a.name||''),[error,E]=useState(''),[busy,B]=useState(false),[confirm,C]=useState(false)
 async function submit(body){
  B(true);E('')
  try{
   if(!body)await google()
   const r=await api('/api/account',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
   const v=await r.json()
   if(!r.ok)return E(v.error)
   if(v.deleted){await logout();return}
   setAccount({...v,enabled:a.enabled});N(v.name);C(false)
  }catch{E('Could not finish. Check your connection and try again.')}finally{B(false)}
 }
 return <div className="account"><div className="avatar">{a.name?a.name[0].toUpperCase():<UserRound size={39}/>}</div><h2>{a.name||(a.signedIn?'Create profile':'Player profile')}</h2>
 {!a.signedIn?<><p>Sign in to choose your name and track your World wins.</p>
 {a.enabled&&<button disabled={busy} className="action aqua" onClick={()=>submit()}>Continue with Google</button>}
 <small>{a.enabled?'New here? You can edit your nickname after sign-in.':'Guest play available. Google sign-in requires a configured Android build.'}</small></>:
 <><label>Account email · {a.provider}<input readOnly type="email" value={a.email||''} placeholder="Not supplied by provider"/></label>
 {a.playerId&&<small>Player ID · {a.playerId}</small>}
 <div className="stats">{['ludo','snake'].map(k=>{const r=a.stats?.find(v=>v.game===k);return <div key={k}>{k==='ludo'?'Ludo':'Snakes'}<strong>{r?.wins||0} wins</strong><small>{r?.games||0} games · {r?.winRate||0}%</small></div>})}</div>
 <details className="recent"><summary>Recent matches</summary>
 {a.history?.length?a.history.map((r,i)=><div key={i}><strong>{r.kind==='snake'?'Snakes':'Ludo'} · {r.mode}</strong><b>#{r.place}{r.players?' of '+r.players:''}</b><small>{r.endedAt?new Date(r.endedAt).toLocaleString():'Imported match'}</small></div>):<p>Finish an online match to see your results here.</p>}
 </details>
 <form onSubmit={e=>{e.preventDefault();submit({name})}}><label>Public player name<input required autoComplete="off" placeholder="Choose a nickname" maxLength={14} value={name} onChange={e=>N(e.target.value)}/></label><small>3–14 characters · Start with an English letter</small><button disabled={busy||name===a.name} className="action yellow">Save nickname</button></form>
 <button className="flat" disabled={busy} onClick={logout}>Log out</button>
 {a.name&&(confirm?<><p>Permanently delete this game account, its Firebase login and results? Your Google account stays intact.</p><button disabled={busy} onClick={()=>C(false)}>Cancel</button><button disabled={busy} onClick={()=>submit({deleteAccount:true})}>Yes, delete</button></>:<button className="fine" onClick={()=>C(true)}>Delete account</button>)}</>}
 {error&&<p>{error}</p>}<button className="fine" onClick={privacy}>Privacy policy</button></div>
}
export function Leaders({kind,account,open}){
 const [game,set]=useState(kind),[rows,R]=useState(null)
 useEffect(()=>{let alive=true;R(null);api('/api/account?game='+game).then(r=>r.json()).then(v=>alive&&R(v.rows||false)).catch(()=>alive&&R(false));return ()=>{alive=false}},[game])
 return <><Trophy size={44} color="#ffde63"/><h2>World leaderboard</h2><div className="pick">{['global','ludo','snake'].map(k=><button key={k} aria-pressed={game===k} onClick={()=>set(k)}>{k==='global'?'All':k==='ludo'?'Ludo':'Snakes'}</button>)}</div>
 <small>Ranked by first-place wins in completed World matches.</small>
 {rows===null?<p>Loading…</p>:rows===false?<p>Could not load standings.</p>:!rows.length?<p>No scores yet. Finish a World match with a player profile to get on the board.</p>:<div className="ranks">{rows.map((row,i)=><div key={i}><b>{i===0?'👑':i+1}</b><span>{row.name}</span><strong>{row.wins} wins</strong><small>{row.games} games · {row.winRate}%</small></div>)}</div>}
 {!account.name&&<button className="action aqua" onClick={open}>Get a player profile</button>}</>
}
export function Celebration({party}){
 if(!party)return null
 return <div key={party.id} className="party"><div className="cheer">🎉 {party.label} 🥳</div>
 {Array.from({length:68},(_,i)=><i key={i} style={{left:i*71%100+'%',background:['#fff570','#ff529f','#42fada','#9f93ff','#ffb122'][i%5],animationDelay:(i%9)*.045+'s',rotate:i*71+'deg'}}/>)}</div>
}
export function Garden(){
 return <svg className="garden" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
 <defs><linearGradient id="ridge" x2="0" y2="1"><stop stopColor="#268f75"/><stop offset="1" stopColor="#022c38"/></linearGradient>
 <g id="fern">{[0,1,2,3,4].map(i=><g key={i} transform={'rotate('+(i*28-66)+')'}><path fill={i%2?'#08665c':'#095149'} d="M0 0 Q-84-152 0-260 Q88-160 0 0"/><path stroke="#318e6a" strokeWidth="3" d="M0 0V-230"/></g>)}</g></defs>
 <path fill="url(#ridge)" d="M0 220Q180 280 310 550T685 540L1000 235V1000H0Z"/>
 <path fill="#04454a" d="M0 486Q220 490 290 722T750 670L1000 416V1000H0Z"/>
 {[0,1].map(i=><g key={i} transform={i?'translate(1000 0) scale(-1 1)':''}><use href="#fern" transform="translate(25 1040) rotate(25) scale(1.7)"/><use href="#fern" transform="translate(192 1030) rotate(14)"/><use href="#fern" transform="translate(40 -32) rotate(155)"/><path d="M-15 130 Q150 320 225 -50" stroke="#082e39" strokeWidth="14" fill="none"/><use href="#fern" transform="translate(130 210) rotate(185) scale(.4)"/></g>)}</svg>
}
export function Serpent(){
 return <div className="serpent"><svg viewBox="0 0 400 165">
 <g strokeLinecap="round">{['#4c2614','#ffc451'].map((stroke,i)=><g key={i} stroke={stroke} strokeWidth={i?8:14} transform="translate(242 16) rotate(22)"><path d="M0 0v125M40 0v125M0 14h40M0 44h40M0 74h40M0 104h40"/></g>)}
 {['#073135','#70d750','#e7fa76'].map((c,i)=><path key={c} d="M90 126C100 57 189 152 189 75S126 38 152 52" fill="none" stroke={c} strokeWidth={[40,31,11][i]} strokeDasharray={i===2?'1 22':undefined}/>)}</g>
 <ellipse cx="143" cy="53" rx="41" ry="31" fill="#95f454" stroke="#09383b" strokeWidth="6"/>{[126,157].map(x=><g key={x}><circle cx={x} cy="47" r="13" fill="white"/><circle cx={x+2} cy="48" r="8" fill="#0b3450"/><circle cx={x+4} cy="45" r="3" fill="white"/></g>)}
 <path d="M126 65q14 12 29 0" stroke="#123343" strokeWidth="4" fill="none"/></svg><h1>SNAKES <em>&amp; LADDERS</em></h1></div>
}
