'use client'
import {Music,Crown} from 'lucide-react'
import Token from './Token'
import {Dice} from './Seats'

export function Island({jungle}){
 return <div className="island" aria-hidden>
 <div className="plinth">{Array.from({length:49},(_,i)=>{
 const x=i%7,y=Math.floor(i/7)
 return <i key={i} className={jungle?'tile':x===3||y===3?'path':'c'+(y<3?x<3?0:1:x<3?3:2)}>{i===24?'★':''}</i>
 })}</div>
 {[3,0,2,1].map((c,i)=><span key={c} className={'c'+c}><Token skin={jungle?(i+1)%4:0}/></span>)}
 </div>
}
export function Loading({percent,music,blocked}){
 return <div className="loading">
 <div className="medal"><Crown size={42} fill="#ffdf65"/><Dice v={5}/></div>
 <h2>{percent===100?'Ready to roll!':percent<55?'Preparing the board':'Placing your pieces'}</h2>
 <div className="rack">{[0,1,2,3].map(k=><span key={k} className={'c'+k}><Token skin={k}/></span>)}</div>
 <div className="bar" role="progressbar" aria-label="Loading game" aria-valuenow={percent}><i style={{width:percent+'%'}}/></div>
 <p>{percent}%</p>{music&&<button><Music size={18}/>{blocked?'Tap for music':'Music on'}</button>}</div>
}
export function Privacy(){
 return <article className="policy"><h2>Privacy policy</h2><small>Ludo Pop · 12 December 2026</small>
 <h3>Profile and scores</h3>When you sign in, your provider supplies an account ID and email. We use the ID to save your public nickname, profile photo URL if supplied, token preferences, online results and World standings. We show the email only to you and do not save it in the game database. Nicknames, wins and games played may appear publicly. Use a nickname and keep personal details out of chat.
 <h3>Playing online</h3>Room codes, seat identifiers, account IDs for registered players, moves and the last 30 chat messages are held for multiplayer. Players in the room see names, moves and chat. Room snapshots expire after two hours without changes. You can block a sender in this room or report a message for review. Reports include the message and pseudonymous player references and expire after 30 days.
 <h3>On this device</h3>Pass & Play names stay in memory until you exit or close results. Sharing a result image includes the players’ names. This browser keeps audio, chat mute and token preferences, sign-in data and the current online session. Clear site data on a shared device after signing out.
 <h3>Your choices</h3>You can play as a guest. Registered profiles and results remain until deleted. To remove them, open Player profile and select Delete account. This removes your Firebase login and game profile. Your underlying Google account stays intact. Hosting and sign-in providers process connection and login data under their own policies.</article>
}
