import {useState} from 'react'
import {ArrowLeft,Check,ChevronRight,Copy,History,LogOut,Pencil,Settings2,ShieldCheck,Trash2,Trophy} from 'lucide-react'
import Token from './Token'
import {api,google,logout} from './auth'

export function SnakeIcon(){return <svg viewBox="0 0 40 40" aria-hidden><path d="M5 31Q5 16 18 25T34 13" fill="none" stroke="#223147" strokeWidth="11" strokeLinecap="round"/><path d="M5 31Q5 16 18 25T34 13" fill="none" stroke="#80de61" strokeWidth="7" strokeLinecap="round"/><ellipse cx="26" cy="12" rx="11" ry="9" fill="#90e165" stroke="#223147" strokeWidth="2"/><circle cx="23" cy="10" r="2"/><circle cx="30" cy="10" r="2"/><path d="M15 13H8l-3-3m3 3-3 3" stroke="#ff4878" strokeWidth="3" fill="none"/></svg>}

export default function Account({color,skin,account:a,setAccount,privacy}){
 const [name,N]=useState(a.name||''),[error,E]=useState(''),[busy,B]=useState(false),[confirm,C]=useState(false)
 const [view,show]=useState('stats'),[copied,setCopied]=useState(false)
 const editing=a.signedIn&&(view==='edit'||!a.name)
 const settings=view==='settings'
 function change(next){
  show(next);E('');C(false);N(a.name||'');setCopied(false)
 }
 async function copyId(){
  try{await window.nativeCall('copy',a.playerId);setCopied(true);E('')}
  catch{E('Could not copy. Press and hold the player ID to select it.')}
 }
 async function signOut(){
  B(true);E('')
  try{await logout()}catch{E('Could not log out. Please retry.');B(false)}
 }
 async function submit(body){
  if(busy)return
  B(true);E('')
  try{
   if(!body){
    try{await google()}catch(error){return E(error.message||'Google sign-in failed. Please retry.')}
   }
   const r=await api('/api/account',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
   const v=await r.json().catch(()=>null)
   if(!r.ok)return E((v?.error||'Account request failed.')+' (HTTP '+r.status+')')
   if(!v)return E('Invalid response from the account server.')
   if(v.deleted){await logout();return}
   if(!v.signedIn)return E('The account server did not receive your sign-in. Please retry.')
   setAccount({...v,enabled:a.enabled});N(v.name);C(false);show('stats')
  }catch{E('Could not reach the Ludo Pop account server. Please retry.')}finally{B(false)}
 }
 const nickname=name.trim().replace(/ +/g,' ')
 const valid=/^[A-Za-z][A-Za-z0-9 _-]{2,13}$/.test(nickname)
 const title=settings?'Account settings':editing?'Edit nickname':a.name||'Player profile'
 return <div className="account">
  {(settings||editing)&&a.name&&<button className="profileBack" aria-label="Back to profile" disabled={busy} onClick={()=>change('stats')}><ArrowLeft size={21}/></button>}
  <div className="profileHero">
   <div className="profileEmblem" aria-hidden="true">
    <svg viewBox="0 0 260 100">
     {[false,true].map(flip=><g key={String(flip)} transform={flip?'translate(260 0) scale(-1 1)':undefined}>
      <path fill="#ef9e39" d="M100 55Q63 55 33 34Q41 61 62 65L54 65Q66 84 103 81Z"/>
      <path fill="#ffdf75" d="M100 47Q62 48 33 30Q43 55 94 61L98 70Q68 66 52 58Q65 78 102 78Z"/>
      <path fill="#fff5bc" d="M96 48Q64 48 33 30Q51 47 96 52Z"/>
      <path fill="#ffda6b" d="M65 5l3 8 9 3-9 3-3 9-3-9-9-3 9-3Z M18 54l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/>
      <circle cx="41" cy="83" r="2.5" fill="#fff5cb"/>
     </g>)}
    </svg>
    <div className={'profileMedal c'+color}><Token skin={skin}/></div>
   </div>
   <h2 className={!editing&&!settings&&a.name?.length>=13?'longNickname':undefined}>{title}</h2>
   {a.signedIn&&!settings&&!editing&&<button className="rename" onClick={()=>change('edit')}><Pencil size={15}/>Edit nickname</button>}
  </div>
  {!a.signedIn?<div className="profileGuest">
   <p>Choose your nickname, track your World wins and see your recent matches.</p>
   {a.enabled?<button disabled={busy} className="action aqua" onClick={()=>submit()}>{busy?'Signing in…':'Continue with Google'}</button>:
    <small>Guest play available. Google sign-in requires a configured Android build.</small>}
   <button className="profileLink" onClick={privacy}>Privacy policy</button>
  </div>:settings?<>
   <div className="accountDetails">
    <small>Signed in with {a.provider}</small><strong>{a.email||'Email unavailable'}</strong>
    {a.playerId&&<><small>Player ID</small><div className="profileId"><span>{a.playerId}</span>
     <button onClick={copyId} aria-label={copied?'Player ID copied':'Copy player ID'}>{copied?<Check/>:<Copy size={19}/>}</button></div></>}
   </div>
   <button className="profileRow" onClick={privacy}><ShieldCheck size={20}/>Privacy policy<ChevronRight size={18}/></button>
   <button className="profileRow" disabled={busy} onClick={signOut}><LogOut size={20}/>Log out</button>
   {confirm?<div className="profileDelete">
    <strong>Delete this account?</strong>
    <p>Your profile, Firebase login and match results will be permanently deleted. Your Google account stays intact.</p>
    <div><button disabled={busy} onClick={()=>{C(false);E('')}}>Cancel</button>
    <button disabled={busy} onClick={()=>submit({deleteAccount:true})}>Yes, delete</button></div>
   </div>:<button className="profileLink danger" disabled={busy} onClick={()=>C(true)}><Trash2 size={16}/>Delete account</button>}
  </>:editing?<form className="profileEdit" onSubmit={e=>{e.preventDefault();if(valid&&nickname!==a.name)submit({name:nickname})}}>
   <label htmlFor="nickname">Public player name <span>{name.length}/14</span></label>
   <input id="nickname" autoComplete="off" autoCapitalize="words" spellCheck={false} required placeholder="Choose a nickname" maxLength={14}
    value={name} disabled={busy} onChange={e=>{N(e.target.value);E('')}} aria-describedby="nicknameHint"/>
   <small id="nicknameHint">Start with an English letter. Use 3–14 letters, numbers, spaces, underscores or hyphens.</small>
   <button disabled={busy||!valid||nickname===a.name} className="action yellow">{busy?'Saving…':'Save nickname'}</button>
  </form>:<>
   <div className="profileTabs">
    <button onClick={()=>change('stats')} aria-pressed={view==='stats'}><Trophy size={17}/>World stats</button>
    <button onClick={()=>change('history')} aria-pressed={view==='history'}><History size={18}/>History</button>
   </div>
   {view==='stats'?<WorldStats stats={a.stats}/>:<MatchHistory matches={a.history}/>}
   <button className="profileRow" onClick={()=>change('settings')}><Settings2 size={20}/>Account settings<ChevronRight size={19}/></button>
  </>}
  {error&&<p className="profileError" role="alert">{error}</p>}
 </div>
}

function WorldStats({stats=[]}){
 return <div className="worldStats">
  {['ludo','snake'].map(game=>{
   const {wins=0,games=0,winRate=0}=stats.find(s=>s.game===game)||{}
   return <div key={game} className={'worldCard '+game+'Card'}>
    <strong>{game==='ludo'?<><span className="miniBoard"/>Ludo</>:<><SnakeIcon/>Snakes</>}</strong>
    <div className="winRing" style={{'--rate':winRate+'%'}}><div><b>{winRate}%</b><small>Win rate</small></div></div>
    <div className="worldScores"><div><b>{wins}</b><small>Wins</small></div><div><b>{games}</b><small>Games</small></div></div>
   </div>
  })}
 </div>
}

function MatchHistory({matches=[]}){
 if(!matches.length)return <div className="profileEmpty"><History size={36}/><strong>No matches yet</strong><small>Finish a Friends or World match to see it here.</small></div>
 return <div className="profileMatches" aria-label="Recent matches">
  {matches.map((r,i)=><div key={i}>
   {r.kind==='snake'?<SnakeIcon/>:<span className="miniBoard"/>}
   <div><strong>{r.kind==='snake'?'Snakes':'Ludo'} · {r.mode==='world'?'World':r.mode==='friends'?'Friends':r.mode}</strong>
   <small>{r.endedAt?new Date(r.endedAt).toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}):'Imported match'}</small></div>
   <b className={r.place===1?'firstPlace':''}>#{r.place}{r.players?' / '+r.players:''}</b>
  </div>)}
 </div>
}
