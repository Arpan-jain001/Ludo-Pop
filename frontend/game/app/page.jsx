'use client'
import {useState,useEffect,useRef,useCallback,memo} from 'react'
import {Volume2,VolumeX,Earth,UsersRound,Bot,CircleQuestionMark,Copy,X,DoorOpen,MessageCircle,Send,Check,Settings2,Music,Crown,Trophy,UserRound,Smartphone} from 'lucide-react'
import {opposite,fresh,localGame,clean,move,tick,places,colors,speech} from '../lib/rules'
import {Profile,Snake,Results} from './Extras'
import {Dice,Seats} from './Seats'
import {useMotion,useParty} from './Motion'
import {Guests,Account,Leaders,Celebration,Garden,Serpent} from './Club'
import Token from './Token'
import {api,initAuth,live,disconnect} from './auth'
import Board from './Board'
import {Fair,Modes,Room,Settings} from './Festival'
import {Island,Loading,Privacy} from './Studio'
const noiseBuffers=new Map()
let ctx,rollBuffer
function readyAudio(){
 try{
  if(!ctx){
   ctx=new AudioContext()
   fetch(window.rollSoundFile).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>rollBuffer=b).catch(()=>{})
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
 }catch{}
}
function hiss(ms){
 try{readyAudio()
 const length=ms/1000,t=ctx.currentTime,b=noiseBuffers.get(ms)||ctx.createBuffer(1,Math.floor(ctx.sampleRate*length),ctx.sampleRate)
 const a=b.getChannelData(0)
 if(!noiseBuffers.has(ms))for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.sin(i/a.length*Math.PI)**.5
 noiseBuffers.set(ms,b)
 const noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),v=ctx.createGain()
 v.gain.value=.19;noise.buffer=b;filter.type='bandpass'
 filter.frequency.setValueAtTime(7400,t);filter.frequency.exponentialRampToValueAtTime(700,t+length)
 noise.connect(filter).connect(v).connect(ctx.destination);noise.start()
 }catch{}
}
function tone(f,len=.16,volume=.06,delay=0){
 try{readyAudio()
 const o=ctx.createOscillator(),a=ctx.createGain()
 o.frequency.value=f;a.gain.setValueAtTime(volume,ctx.currentTime+delay);a.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+len+delay)
 o.connect(a).connect(ctx.destination);o.start(ctx.currentTime+delay);o.stop(ctx.currentTime+len+delay)}catch{}
}
function Title(){
 return <div className="brand"><div className="burst"/><div className="dicepair"><Dice v={3}/><Dice/></div><h1>LUDO <em>POP</em></h1><b>✦</b><b>✦</b></div>
}
export default function Play(){
 const [n,N]=useState(2),[g,G]=useState(null),[modal,M]=useState(''),[code,C]=useState(''),[now,T]=useState(0),[error,E]=useState(''),[copied,K]=useState(false),[sound,S]=useState(true),[music,U]=useState(false),[msg,D]=useState(''),[busy,B]=useState(false),[mute,H]=useState(false)
 const [intro,I]=useState('splash'),[percent,P]=useState(0),[kind,J]=useState('ludo'),[color,A]=useState(0),[saved,V]=useState(false)
 const [vibrate,setVibrate]=useState(true)
 const audio=useRef(null),rattle=useRef(null)
 const [account,setAccount]=useState({name:'',signedIn:false})
 const party=useParty(g,sound,tone)
 const [sending,sendBusy]=useState(false)
 const chatBusy=useRef(false),dirty=useRef(false),backgrounded=useRef(false)
 const latestAction=useRef(null)
 latestAction.current=act
 const dispatch=useCallback((...args)=>latestAction.current(...args),[])
 const inFlight=useRef(false),[rolling,setRolling]=useState(false)
 const [blocked,setBlocked]=useState(false)
 const [joining,setJoining]=useState(false),[offline,setOffline]=useState(false),[lost,setLost]=useState(false)
 const [skin,F]=useState(0)
 function save(){
  if(account.signedIn)api('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({color,skin})}).then(r=>{if(!r.ok)E('Token saved on this device only')}).catch(()=>E('Token saved on this device only'))
  localStorage.popColor=color;localStorage.popSkin=skin;V(true)
 }
 function start(op){
  save();act(op,{kind,name:account.name||colors[color],color,skin,...(op==='join'?{room:code}:{})})
 }
 const ref=useRef(null),offset=useRef(0),user=useRef(''),pending=useRef(false),end=useRef(null),version=useRef(0)
 function refreshStats(){
  api('/api/account').then(r=>r.ok?r.json():null).then(v=>{
   if(v?.name)setAccount(prev=>prev.name===v.name?{...prev,...v}:prev)
  }).catch(()=>{})
 }
 function rollSound(){
   if(localStorage.fx==='off'||document.hidden||backgrounded.current)return
   const a=rattle.current
   if(rollBuffer&&ctx?.state==='running'){
    const src=ctx.createBufferSource(),gain=ctx.createGain()
    gain.gain.value=.68;src.buffer=rollBuffer;src.connect(gain).connect(ctx.destination);src.start()
   }else if(a){a.currentTime=0;a.play().catch(()=>{})}
 }
 function accept(x){
  if(x?.room&&x.room===ref.current?.room&&ref.current.version>x.version)return
  if(x?.phase==='win'&&x.room&&ref.current?.phase!=='win')refreshStats()
  if(!x){
   disconnect();dirty.current=false
   // Discard late responses when leaving while a request is pending.
   version.current++;pending.current=false;inFlight.current=false
   sendBusy(false);setRolling(false);B(false);D('');K(false);setLost(false)
  }
  if(x&&(x.mode==='pass'||x.mode==='cpu')&&!ref.current){version.current++;pending.current=false;B(false);E('')}
  if(x?.phase==='win'&&ref.current?.phase!=='win')M('')
  if(x?.now)offset.current=x.now-Date.now()
  else offset.current=0
  if(x?.rollNo&&ref.current&&x.rollNo!==ref.current.rollNo&&!(inFlight.current==='roll'&&x.rolledBy===x.me))rollSound()
  ref.current=x;G(x);T(Date.now()+offset.current)
  if(x?.room&&x.phase!=='win')localStorage.room=x.room
  else localStorage.removeItem('room')
 }
 async function message(op,extra,game){
  if(chatBusy.current||!game?.room)return
  chatBusy.current=true;sendBusy(true)
  try{
   const body=JSON.stringify({op,...extra,room:game.room,id:user.current,actionId:crypto.randomUUID()})
   const res=await api('/api/play',{method:'POST',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(8500)})
   const data=await res.json()
   if(ref.current?.room!==game.room)return
   if(!res.ok){E(data.error);return}
   if(inFlight.current)dirty.current=true
   else accept(data)
   if(op==='chat'){D(text=>text===extra.msg?'':text);M(m=>m==='chat'?'':m)}
   else E(op==='block'?'Blocked for this room':'Reported and blocked for this room')
  }catch{E('Message not confirmed. Check your connection.')}
  finally{chatBusy.current=false;sendBusy(false)}
 }
 async function act(op,extra={}){
  const game=ref.current
  if(op==='poll'&&game&&!game.room)return
  if(op==='poll'&&game?.phase==='win')return
  if(op==='cpu'&&game?.phase==='win'){ref.current=null}
  if(op==='leave'&&game?.phase==='win'){accept(null);M('');E('');return}
  if(op==='move'&&(!game||game.turn!==game.me||game.phase!=='move'||Date.now()+offset.current>=game.until))return
  if(op==='roll'&&(!game||game.turn!==game.me||game.phase!=='roll'||Date.now()+offset.current>=game.until))return
  if(['chat','block','report'].includes(op))return message(op,extra,game)
  if(inFlight.current&&op!=='leave')return
  if(['create','join','world'].includes(op)&&pending.current)return
  if(vibrate&&(op==='roll'||op==='move'))window.nativeCall('tap').catch(()=>{})
  if(op==='cpu'){accept({...fresh('cpu',n,'me',Date.now(),extra,kind),me:0});M('');return}
  if(game?.mode==='cpu'||game?.mode==='pass'){
   if(op==='leave'){accept(null);M('');D('');E('');return}
   let x=structuredClone(game)
   if(x.turn===x.me&&Date.now()<x.until){
    if(op==='roll'){x.until=0;tick(x,Date.now())}
    if(op==='move')move(x,Date.now(),extra.i)
    accept(x)
   }
   return
  }
  if(window.localOnly&&op!=='leave'){E('Online play needs a configured server');return}
  if(!navigator.onLine){setOffline(true);if(op==='leave'){accept(null);M('');E('Left on this device. The room will time out.')}return}
  if(op==='poll'&&pending.current)return
  if(op==='roll'){inFlight.current='roll';setRolling(true);rollSound()}
  if(op==='move'){
   // Animate the chosen legal path immediately. Only a server reply commits it.
   const preview=structuredClone(game)
   const time=Date.now()+offset.current
   move(preview,time,extra.i)
   if(preview.phase!=='walk')return
   inFlight.current=true
   G(preview);T(time)
  }
  const serial=++version.current
  pending.current=true
  if(!game)B(true)
  try{
   const res=await api('/api/play',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,ifVersion:op==='poll'?game?.version:undefined,actionId:op==='poll'?undefined:crypto.randomUUID(),id:user.current,n,room:game?.room,seq:game?.seq,...extra}),signal:AbortSignal.timeout(8500)})
   const data=await res.json()
   if(serial!==version.current)return
   if(!res.ok){
    if(res.status>=500)setLost(true)
    if((op==='poll'||op==='leave')&&[400,403,410].includes(res.status)){accept(null);M('')}
    if(op==='move')G(game)
    E(data.error||'Please try again');return
   }
   setLost(false)
   if(op!=='poll')E('')
   else E(e=>e==='Connection lost. Please retry.'||e==='Busy, try again'?'':e)
   if(op==='leave'){accept(null);M('');D('');E('');return}
   if(op==='poll'&&game&&game.version===data.version){offset.current=data.now-Date.now();return}
   if(!game){J(data.kind);M('')}
   accept(data)
   if(['join','create','world'].includes(op)){M('');C('')}
  }catch{if(serial===version.current){if(op==='move')G(game);setLost(true);E('Connection lost. Please retry.')}}
  finally{if(serial===version.current){pending.current=false;inFlight.current=false;setRolling(false);B(false);if(dirty.current&&ref.current?.room){dirty.current=false;dispatch('poll')}}}
 }
 useEffect(()=>{
  const online=()=>{
   setOffline(false)
   if(ref.current?.room||localStorage.room)dispatch('poll',{room:ref.current?.room||localStorage.room})
  }
  const sync=e=>{
   if(ref.current?.room===e.detail&&!document.hidden&&!backgrounded.current){
    if(!pending.current)dispatch('poll')
    else dirty.current=true
   }
  }
  window.addEventListener('room-update',sync)
  const disconnected=()=>setOffline(true)
  setOffline(!navigator.onLine)
  window.addEventListener('offline',disconnected)
  window.addEventListener('online',online)
  user.current=localStorage.player ||= sessionStorage.player||crypto.randomUUID()
  if(!localStorage.room&&sessionStorage.room)localStorage.room=sessionStorage.room
  sessionStorage.removeItem('room');sessionStorage.removeItem('player')
  setVibrate(localStorage.haptic!=='off')
  S(localStorage.fx!=='off');U(false);H(localStorage.chatMute==='on')
  F([1,2,3].includes(+localStorage.popSkin)?+localStorage.popSkin:0)
  rattle.current=new Audio(window.rollSoundFile);rattle.current.preload='auto'
  rattle.current.volume=.68
  localStorage.removeItem('popName')
  readyAudio()
  initAuth().then(async enabled=>{const v=await (await api('/api/account')).json();setAccount({...v,enabled});if(v.signedIn){A(v.color);F(v.skin)}if(v.signedIn&&!v.name&&!localStorage.room&&!ref.current)M(m=>m||'account')}).catch(()=>{})
  A([1,2,3].includes(+localStorage.popColor)?+localStorage.popColor:0)
  const background=e=>{
   backgrounded.current=e.detail
   if(e.detail){song.pause();rattle.current?.pause();ctx?.suspend().catch(()=>{})}
   else {ctx?.resume().catch(()=>{});visible();if(ref.current?.room)dispatch('poll')}
  }
  window.addEventListener('background',background)
  const song=new Audio(window.songFile)
  song.loop=true;song.volume=.35;audio.current=song
  let gone=false
  const begin=setTimeout(async()=>{
   I('load');U(localStorage.tune!=='off')
   const tasks=[document.fonts.ready,...[130,300,480,660,840].map(ms=>new Promise(resolve=>setTimeout(resolve,ms))),Promise.race([new Promise(resolve=>{if(song.readyState>=3)resolve();else song.addEventListener('canplay',resolve,{once:true})}),new Promise(r=>setTimeout(r,2200))])]
   let done=0
   await Promise.allSettled(tasks.map(t=>t.finally(()=>{if(!gone)P(Math.round(++done/tasks.length*100))})))
   if(!gone)setTimeout(()=>I(''),180)
  },860)
  const visible=()=>{if(document.hidden||backgrounded.current){song.pause();rattle.current?.pause()}else if(localStorage.tune!=='off')song.play().catch(()=>{})}
  document.addEventListener('visibilitychange',visible)
  if(window.localOnly)localStorage.removeItem('room')
  if(localStorage.room)act('poll',{room:localStorage.room})
  let last=0
  const id=setInterval(()=>{
   if(document.hidden||backgrounded.current)return
   const x=ref.current
   if(!x){
    if(localStorage.room&&!document.hidden&&Date.now()-last>=3500&&!pending.current){
     last=Date.now();act('poll',{room:localStorage.room})
    }
    return
   }
   if(x.phase==='win')return
   const time=Date.now()
   if((x.phase==='roll'||x.phase==='move')&&x.mode!=='pass')T(Math.floor((time+offset.current)/250)*250)
   if(x.mode==='cpu'||x.mode==='pass'){
    if(time>=x.until){let copy=structuredClone(x);tick(copy,time);accept(copy)}
   }else if(!document.hidden&&!pending.current){
    const due=x.until-(time+offset.current)
    const moving=x.phase==='walk'||x.phase==='skip'
    const interval=live()?(x.phase==='wait'?3000:12000):x.phase==='wait'?760:moving?750:x.turn===x.me?480:240
    if(time-last>=interval||moving&&due<=-350&&time-last>=500){
     last=time;act('poll')
    }
   }
  },200)
  return ()=>{gone=true;disconnect();window.removeEventListener('background',background);window.removeEventListener('room-update',sync);window.removeEventListener('offline',disconnected);window.removeEventListener('online',online);clearTimeout(begin);clearInterval(id);song.pause();document.removeEventListener('visibilitychange',visible)}
 },[])
 useEffect(()=>{
  if(!g||g.phase==='wait'||g.phase==='win'||g.until===Number.MAX_SAFE_INTEGER)return
  const seq=g.seq
  const handle=setTimeout(()=>{
   const x=ref.current
   if(document.hidden||backgrounded.current||!x||x.seq!==seq||x.phase!==g.phase)return
   if(x.mode==='cpu'||x.mode==='pass'){
    const copy=structuredClone(x)
    tick(copy,Date.now());accept(copy)
   }else if(!document.hidden&&!pending.current&&!live())dispatch('poll')
  },Math.max(0,g.until-Date.now()-offset.current)+3)
  return ()=>clearTimeout(handle)
 },[g?.seq,g?.until,g?.room,g?.phase])
 useEffect(()=>{
  if(!error)return
  const handle=setTimeout(()=>E(''),3500)
  return ()=>clearTimeout(handle)
 },[error])
 useEffect(()=>{if(!music)audio.current?.pause();else audio.current?.play().then(()=>setBlocked(false)).catch(()=>setBlocked(true))},[music])
 useEffect(()=>{
  if(modal==='chat')requestAnimationFrame(()=>document.querySelector('.chatPanel')?.scrollIntoView({block:'start'}))
  else document.querySelector('.playing')?.scrollTo(0,0)
 },[modal])
 const latest=g?.chat.at(-1)
 useEffect(()=>{
  if(latest&&!mute&&sound&&latest.by!==g.p[g.me]?.color&&Date.now()+offset.current-latest.at<2000&&!document.hidden)tone(880,.12,.035)
 },[latest?.at,latest?.by])
 useEffect(()=>{
  if(g?.room&&g.turn===g.me&&['roll','move'].includes(g.phase))M(m=>m==='chat'?'':m)
 },[g?.seq,g?.me])
 useEffect(()=>{end.current?.scrollIntoView({block:'nearest'})},[latest?.at,modal])
 const waiting=g?.phase==='wait',cpu=g?.mode==='cpu',mine=g&&g.me===g.turn,who=g?.p[g.turn],seconds=g?Math.max(0,Math.ceil((g.until-now)/1000)):0
 const pick=<div className="pick" aria-label="Total players">{[2,3,4].map(v=><button key={v} aria-pressed={n===v} onClick={()=>N(v)}>{v} <span>Players</span></button>)}</div>
 function close(){M('');E('');C('');setJoining(false)}
 function openMode(mode){if(window.localOnly&&['friends','world'].includes(mode)){E('Server not configured. Try Computer or Pass & Play.');return}setLost(false);setJoining(false);C('');E('');M(mode)}
 function changeMusic(){localStorage.tune=music&&!blocked?'off':'on';U(localStorage.tune==='on');setBlocked(false)}
 function changeFX(){localStorage.fx=sound?'off':'on';if(sound)rattle.current?.pause();S(!sound)}
 useEffect(()=>{
  if(!modal)return
  const escape=e=>{if(e.key==='Escape'&&!busy)close()}
  document.addEventListener('keydown',escape)
  return ()=>document.removeEventListener('keydown',escape)
 },[modal,busy])
 useEffect(()=>{
  if(!modal||modal==='chat')return
  const panel=document.querySelector('.shade .panel')
  if(!panel)return
  const prior=document.activeElement
  const controls=()=>Array.from(panel.querySelectorAll('button:enabled,input:enabled,a[href],textarea:enabled')).filter(el=>el.getClientRects().length)
  panel.scrollTop=0
  controls()[0]?.focus({preventScroll:true})
  function trap(e){
   if(e.key!=='Tab')return
   const list=controls()
   if(!list.includes(document.activeElement)||document.activeElement===(e.shiftKey?list[0]:list.at(-1))){
    e.preventDefault()
    list[e.shiftKey?list.length-1:0]?.focus()
   }
  }
  document.addEventListener('keydown',trap)
  return ()=>{document.removeEventListener('keydown',trap);prior?.focus({preventScroll:true})}
 },[modal])
 const isJoin=modal==='friends'&&joining
 async function copy(){try{await window.nativeCall('copy',g.room);K(true);setTimeout(()=>K(false),2000)}catch{window.prompt('Copy room code',g.room)}}
 const snake=g?.kind==='snake',title=kind==='snake'?'Snakes & Ladders':'Ludo'
 const canRoll=mine&&g.phase==='roll'&&!rolling&&now<g.until
 const pass=g?.mode==='pass',jungle=g?snake:kind==='snake'
 const setup=['cpu','friends','world'].includes(modal)
 function playMusic(){if(localStorage.tune!=='off'&&audio.current?.paused)audio.current.play().then(()=>setBlocked(false)).catch(()=>setBlocked(true))}
 if(intro)return <main className="intro festival" onClick={playMusic}>
 <Fair/><div className="orbit"/><div className="orbit inner"/>
 {intro==='splash'?<div className="splash"><Title/><p>THE BOARD GAME CLUB</p></div>:<Loading percent={percent} blocked={blocked} music={music}/>}</main>
 return <main className={'festival '+(jungle?'jungle ':'arcade ')+(g&&!waiting&&g.phase!=='win'?'playing':'')} onClick={e=>{if(sound)readyAudio();if(sound&&e.target.closest('button')&&!e.target.closest('.playerDie,.quickRoll'))tone(740,.09);playMusic()}}>
 {jungle?<Garden/>:<Fair/>}
 <Celebration party={party}/>
 <div className="decor" aria-hidden>{Array.from({length:28},(_,i)=><i key={i} style={{left:(i*37+7)%99+'%',top:(i*19+8)%98+'%',rotate:i*67+'deg',animationDelay:-i*.24+'s'}}>{['✦','•','✧','+'][i%4]}</i>)}</div>
 <header>{g?<><button aria-label="Leave match" onClick={()=>g.phase==='win'?act('leave'):M('leave')}><DoorOpen/></button>
 <strong>{jungle?'Snakes & Ladders':'Ludo Pop'}<small>{({world:'World',friends:'Friends',pass:'Pass & Play',cpu:'Computer'})[g.mode]} · {g.n} players</small></strong></>:
 <><button className="myProfile" onClick={()=>M('account')}><span className={'c'+color}><Token skin={skin}/></span><div>{account.name||'Player profile'}<small>{account.name?'My stats':account.signedIn?'Set up profile':'Sign in'}</small></div></button>
 <button className="trophyNav" onClick={()=>M('leaders')}><Trophy size={20} fill="#ffd662"/>Ranks</button></>}
 <button aria-label="Settings" onClick={()=>M('settings')}><Settings2/></button></header>
 {(offline||lost)&&!cpu&&!pass&&<div className="connection" role="status">{offline?'Offline · Local games available':g?'Reconnecting…':'Connection issue · Retry online play'}</div>}
 {!g?<section className="lobby"><div className="hero" key={kind}><div className="scene">{jungle?<Serpent/>:<Title/>}<Island jungle={jungle}/></div></div>
 <div className="menu">
 <div className="pick games">{['ludo','snake'].map((x,i)=><button key={x} aria-pressed={kind===x} onClick={()=>J(x)}>{i?<><svg viewBox="0 0 40 40" aria-hidden><path d="M5 31Q5 16 18 25T34 13" fill="none" stroke="#223147" strokeWidth="11" strokeLinecap="round"/><path d="M5 31Q5 16 18 25T34 13" fill="none" stroke="#80de61" strokeWidth="7" strokeLinecap="round"/><ellipse cx="26" cy="12" rx="11" ry="9" fill="#90e165" stroke="#223147" strokeWidth="2"/><circle cx="23" cy="10" r="2"/><circle cx="30" cy="10" r="2"/><path d="M15 13H8l-3-3m3 3-3 3" stroke="#ff4878" strokeWidth="3" fill="none"/></svg>Snakes &amp; Ladders</>:<><span className="miniBoard"/>Ludo</>}</button>)}</div>
 <Modes key={kind} busy={busy} open={openMode}/>
 <div className="menuFoot"><button onClick={()=>M('rules')}><CircleQuestionMark size={17}/>How to play</button><button onClick={changeMusic}>{music&&!blocked?<Volume2 size={17}/>:<VolumeX size={17}/>} {blocked&&music?'Tap for music':music?'Music on':'Music off'}</button></div>
 </div>
 </section>:g.phase==='win'?<Results g={g} home={()=>act('leave')} replay={cpu?()=>start('cpu'):pass?()=>{act('leave');M('pass')}:null}/>:waiting?<Room game={g} invite={()=>window.nativeCall('invite',g.room).catch(()=>E('Use the code to invite friends'))} copy={copy} copied={copied} cancel={()=>act('leave')}/>:
 <section className="match">
 <Playfield g={g} now={now} sound={sound} mute={mute} rolling={rolling} dispatch={dispatch}>
 <div role="status" className={'turnLine c'+who.color}>
 <span className="pip"/><strong>{mine&&!pass?'Your turn':who.name+'’s turn'}</strong>
 {canRoll&&!pass?<button className="quickRoll" onClick={()=>act('roll')}><Dice v={5}/>Roll dice</button>:<span>{rolling?'Rolling…':g.phase==='walk'?'Moving '+g.die:g.phase==='travel'?'Moving '+g.die:g.phase==='skip'?'Rolled '+g.die+' · Pass':g.phase==='move'?(mine?'Tap a glowing token':'Choosing a token'):mine?'Tap your dice':'Waiting for roll'}</span>}
 {!pass&&['roll','move'].includes(g.phase)&&<b className={seconds<=3?'urgent':''}>{seconds}s</b>}
 </div>
 </Playfield>
 <div className="foot"><button onClick={()=>M('rules')}><CircleQuestionMark size={19}/> Rules</button>
 {!cpu&&!pass&&<button onClick={()=>M('chat')}><MessageCircle size={21}/> {mute?'Muted':'Live chat'}{!mute&&latest&&now-latest.at<3600&&<i className="newChat"/>}</button>}
 </div>
 </section>}
 {modal&&<div className={modal==='chat'?'shade chatDock':'shade'} onClick={e=>{if(e.target===e.currentTarget&&!busy)close()}}><section className={'panel'+(setup||modal==='pass'?' setup':modal==='chat'?' chatPanel':'')} role="dialog" aria-modal={modal!=='chat'}>
 <button className="x" aria-label="Close" disabled={busy} onClick={close}><X/></button>
 {modal==='pass'&&<><h2>Pass &amp; Play</h2>{pick}<Guests n={n} kind={kind} start={guests=>{accept(localGame(guests,kind,Date.now()));M('')}}/></>}
 {modal==='privacy'&&<Privacy/>}
 {modal==='account'&&<Account privacy={()=>M('privacy')} account={account} setAccount={setAccount}/>}
 {modal==='leaders'&&<Leaders kind={kind} account={account} open={()=>M('account')}/>}
 {setup&&<><h2>{modal==='friends'?'Play with Friends':modal==='cpu'?'Computer':'Play with World'}</h2>
 {modal==='friends'&&<div className="pick roomTabs"><button disabled={busy} aria-pressed={!joining} onClick={()=>{setJoining(false);E('')}}>Create</button><button disabled={busy} aria-pressed={joining} onClick={()=>{setJoining(true);E('')}}>Join by code</button></div>}
 {isJoin?<><h3>ROOM CODE</h3><input className="roomInput" aria-label="Room code" autoComplete="off" value={code} placeholder="Enter 6 characters" onKeyDown={e=>{if(e.key==='Enter'&&code.length===6&&!busy)start('join')}} onChange={e=>{C(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,6));E('')}}/></>:<><h3>{title} · Total players</h3>{pick}</>}
 <small>{account.name?'Playing as '+account.name:'Guest · '+colors[color]}</small>
 <Profile skin={skin} setSkin={v=>{F(v);V(false)}} color={color} setColor={v=>{A(v);V(false);E('')}} save={save}/>
 {saved&&<small>Saved on this device</small>}
 {isJoin?<small>The host sets the game and player count.</small>:kind==='ludo'&&n===2?<small>{modal==='cpu'?colors[color]+' vs '+colors[opposite(color)]+' · Opposite corners':'Two players sit in opposite corners.'}</small>:modal==='world'&&<small>If your color is taken, you’ll get another color.</small>}
 <button className="action yellow" disabled={busy||(isJoin&&code.length!==6)||(modal!=='cpu'&&offline)} onClick={()=>start(modal==='friends'?isJoin?'join':'create':modal)}>{busy?'Connecting…':modal==='friends'?isJoin?'Join room':'Create room':modal==='cpu'?'Start game':'Find players'}</button></>}
 {modal==='rules'&&<><h2>How to play</h2>{(g?snake:kind==='snake')?<ol><li>Roll to move automatically. Six gives another roll.</li><li>Climb ladders and slide down snakes. Follow the numbers in a zigzag.</li><li>Land exactly on 100. Auto-roll after 12 seconds except in Pass & Play.</li></ol>:<ol><li>Roll a six to bring a piece out. Turns go clockwise around occupied corners. Follow the track clockwise.</li><li>Land on a rival to send them back. Stars are safe.</li><li>Six, capture or home earns another roll. Three sixes in a row ends your turn.</li><li>Roll the exact number to reach the center. Get all four pieces home to win.</li><li>Single legal moves play automatically. Pass & Play has no timer. In other modes you have 12 seconds to roll and 10 to move.</li></ol>}<p>When only one player remains, the game reveals the final standings.</p><button onClick={close} className="action yellow">Got it</button></>}
 {modal==='settings'&&<Settings vibrate={vibrate} toggleHaptics={()=>{localStorage.haptic=vibrate?'off':'on';setVibrate(!vibrate)}} sound={sound} music={music&&!blocked} fx={changeFX} tune={changeMusic} open={M}/>}
 {modal==='leave'&&<><h2>Leave game?</h2><p>{cpu||pass?'This game will end.':waiting?'You will leave the waiting room.':'The computer will take your place.'}</p><button className="action yellow" onClick={close}>Keep playing</button><button className="flat" onClick={()=>act('leave')}>Leave</button></>}
 {modal==='chat'&&g&&<>
 <div className="chatTitle"><MessageCircle size={23}/><h2>Live chat</h2><button onClick={()=>{localStorage.chatMute=mute?'off':'on';H(!mute)}}>{mute?'Unmute':'Mute'}</button></div>
 <small>{mute?'Chat bubbles are hidden':g.mode==='world'?'Quick replies only · Timer stays on':'Friends room · Timer stays on'}</small>
 {!mute&&<>
 <div className="thread" role="log">{!g.chat.length&&<div className="greeting">👋<small>Send the first message</small></div>}{g.chat.map(m=>{
 const sender=g.p.find(a=>a.color===m.by),own=m.by===g.p[g.me].color
 return <div key={m.at+':'+m.by} className={'chatItem c'+m.by+(own?' outgoing':'')}><span><Token skin={sender?.skin}/></span><div><b>{own?'You':sender?.name||colors[m.by]}</b><p dir="auto">{m.text}</p>{!own&&<div className="safety"><button disabled={sending} onClick={()=>act('block',{by:m.by,at:m.at})}>Block</button><button disabled={sending} onClick={()=>act('report',{by:m.by,at:m.at})}>Report</button></div>}</div></div>
 })}<div ref={end}/></div>
 <div className="replyList">{speech.slice(0,6).map(s=><button key={s} disabled={sending} onClick={()=>act('chat',{msg:s})}>{s}</button>)}</div>
 <div className="reactions">{speech.slice(6).map(s=><button key={s} disabled={sending} onClick={()=>act('chat',{msg:s})}>{s}</button>)}</div>
 {g.mode==='friends'&&<form onSubmit={e=>{e.preventDefault();if(msg.trim()&&!sending)act('chat',{msg})}}><input aria-label="Message friends" placeholder="Message friends" value={msg} onChange={e=>D(e.target.value)} maxLength={140}/><button disabled={!msg.trim()||sending} aria-label="Send"><Send size={21}/></button></form>}
 </>}</>}
 </section></div>}
 {(busy||error)&&<div className="toast" role="status" onClick={()=>E('')}>{busy?'Connecting…':error}</div>}
 </main>
}

const StableSeats=memo(Seats,(a,b)=>a.g.seq===b.g.seq&&a.g.version===b.g.version&&a.g.cry?.join()===b.g.cry?.join()&&a.now===b.now&&a.mute===b.mute&&a.pending===b.pending)
// Keep animation frames out of the menus, network controller and chat.
function Playfield({g,now,sound,mute,rolling,dispatch,children}){
 const snake=g.kind==='snake'
 const view=useMotion(g,now,sound,tone,hiss)
 return <>
 <StableSeats mute={mute} pending={rolling} g={view} side="top" act={dispatch} now={now}/>
 {snake?<Snake g={view}/>:<Board g={view} act={dispatch}/>}
 <StableSeats mute={mute} pending={rolling} g={view} side="bottom" act={dispatch} now={now}/>
 {children}
 <div className="log">{view.log}</div>
 </>
}
