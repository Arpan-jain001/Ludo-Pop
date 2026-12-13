import {memo} from 'react'
import {perspective} from '../lib/perspective'
import {LockKeyhole,Crown} from 'lucide-react'
import {places,colors} from '../lib/rules'
import Token from './Token'
export const Dice=memo(function Dice({v=5}){
 return <span aria-hidden className="dice">{[1,2,3,4,5,6,7,8,9].map(j=><i key={j} style={{opacity:[[],[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]][v].includes(j)?1:0}}/>)}</span>
})
function Cube({value}){
 const faces=['rotateY(0deg)','rotateY(90deg)','rotateX(90deg)','rotateX(-90deg)','rotateY(-90deg)','rotateY(180deg)']
 const [x,y]=[[0,0],[0,-90],[-90,0],[90,0],[0,90],[0,180]][value-1]
 return <span className="cubeFrame" aria-hidden><span className="rollCube" style={{'--rx':x+'deg','--ry':y+'deg'}}>{faces.map((r,i)=><span key={i} style={{transform:r+' translateZ(.5em)'}}><Dice v={i+1}/></span>)}</span></span>
}
export function Seats({g,side,act,now,pending,mute}){
 const row=perspective(g)[side]
 if(!g.p.some(p=>row.includes(p.color)))return null
 return <div className={'playerRow '+side}>{row.map(color=>{
  const i=g.p.findIndex(p=>p.color===color)
  if(i<0)return <div key={color}/>
  const a=g.p[i],active=i===g.turn,rank=g.ranks.indexOf(i),you=i===g.me,rolling=active&&you&&pending,can=active&&you&&!pending&&g.phase==='roll'&&now<g.until
  const sms=!mute&&g.chat.slice().reverse().find(m=>m.by===color&&now-m.at<3600)
  const showing=active&&g.phase!=='roll'
  const home=g.kind==='snake'?a.t[0]+'/100':a.t.filter(v=>v===56).length+'/4 home'
  const label=rolling?'Rolling…':rank!==-1?places[rank]+' place':active?(g.phase==='roll'?(can?'Tap to roll':a.bot?'Rolling':'To roll'):g.phase==='move'?'Pick · '+g.die:g.phase==='skip'?'Pass · '+g.die:'Rolled '+g.die):home
  return <div key={color} className={'playerCard c'+color+(active?' onTurn':'')+(you&&g.mode!=='pass'?' ownSeat':'')}>
    {sms&&<div key={sms.at} role="status" className={'speechPop'+(/^\p{Extended_Pictographic}/u.test(sms.text)&&sms.text.length<=5?' emojiPop':'')}><span dir="auto">{sms.text}</span></div>}
    {g.cry?.includes(i)&&<span className="cry">😭</span>}<span className="portrait"><Token skin={a.skin}/></span>
    <div className="playerInfo"><strong title={a.name}>{a.name}</strong>
    <small>{rank===0&&<Crown size={13} fill="gold"/>}{you&&g.mode!=='pass'&& !active?'You · ':''}{label}</small></div>
    <button key={showing?g.rollNo||g.seq:'idle'} className={'playerDie '+(rolling?'pending':showing?'landed':can?'ready':'')} aria-label={(you&&g.mode!=='pass'?'You':a.name)+' · '+colors[color]+(rolling?' · Rolling':can?' · Roll dice':showing?' · Rolled '+g.die:' · Dice locked')} disabled={!can} onClick={()=>act('roll')}>
    {showing||rolling?<Cube value={showing?g.die:1}/>:active?<Dice v={a.lastDie||5}/>:<><Dice v={a.lastDie||6}/><LockKeyhole size={18}/></>}</button>
    {active&&['roll','move'].includes(g.phase)&&g.mode!=='pass'&&<span className="timeLeft" style={{width:Math.max(0,Math.min(90,90*(g.until-now)/(g.until-g.since)))+'%'}}/>}
  </div>
 })}</div>
}
