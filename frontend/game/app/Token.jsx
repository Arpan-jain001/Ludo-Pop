import {memo,useId} from 'react'
export const styles=['Classic','Royal','Rocket','Crystal']
function Token({skin=0}){
 const id='t'+useId().replace(/[^a-zA-Z0-9]/g,'')
 const fill='url(#'+id+')',gold='url(#'+id+'g)',orb='url(#'+id+'b)'
 return <svg className="token" viewBox="0 0 64 72" aria-hidden="true">
 <defs>
 <linearGradient id={id} x1="0" x2="1"><stop stopColor="var(--deep)"/><stop offset=".18" stopColor="var(--c)"/><stop offset=".36" stopColor="var(--light)"/><stop offset=".57" stopColor="var(--c)"/><stop offset="1" stopColor="var(--deep)"/></linearGradient>
 <linearGradient id={id+'g'} x2=".2" y2="1"><stop stopColor="#fffbd2"/><stop offset=".5" stopColor="#ffd35a"/><stop offset="1" stopColor="#fa8513"/></linearGradient>
 <radialGradient id={id+'b'} cx=".32" cy=".2" r=".85"><stop stopColor="var(--light)"/><stop offset=".52" stopColor="var(--c)"/><stop offset="1" stopColor="var(--deep)"/></radialGradient>
 </defs>
 <g stroke="#231541" strokeWidth="2.8" strokeLinejoin="round">
 <path d="M7 55q1-8 25-8t25 8v5c0 11-50 11-50 0Z" fill={fill}/>
 <ellipse cx="32" cy="55" rx="25" ry="8" fill={skin===1?gold:fill}/>
 {skin===0?<><path fill={fill} d="M22 26h20q-5 14 7 25c4 9-38 9-34 0q12-11 7-25Z"/><ellipse fill={gold} cx="32" cy="33" rx="13" ry="4"/><circle cx="32" cy="19" r="16" fill={orb}/><ellipse cx="26" cy="12" rx="6" ry="3" transform="rotate(-32 26 12)" stroke="none" fill="white" opacity=".84"/></>:
 skin===1?<><path fill={fill} d="M20 24h24l5 27c1 7-35 7-34 0Z"/><path fill={gold} d="M15 32 7 9l14 9L32 4l11 14 14-9-8 23Q32 37 15 32Z"/><path d="m32 13 6 9-6 7-6-7Z" fill={orb}/><path d="M17 42q14 5 30 0" fill="none" stroke="#ffde79" strokeWidth="5"/></>:
 skin===2?<><path d="M19 32Q6 38 7 56l18-8h14l18 8Q58 38 45 32" fill={fill}/><path d="M24 43q-1 14 8 19 9-7 8-19" fill={gold}/><path fill={fill} d="M32 3Q10 21 21 47h22Q54 20 32 3Z"/><circle cx="32" cy="27" r="8.5" fill="#dcfcff"/><circle cx="33" cy="28" r="4" fill="#444191" stroke="none"/><path d="M22 16Q32 2 32 3l10 13Z" fill={gold}/></>:
 <><path d="m32 3 24 19-9 25-15 11-15-11-9-25Z" fill={orb}/><path d="M8 22h48L32 58Z" stroke="none" fill={fill}/><path d="M32 3 20 22l12 36 12-36Z" fill="var(--c)" stroke="var(--deep)" strokeWidth="1.5"/><path d="m32 5-10 16h20Z" stroke="none" fill="var(--light)"/><path d="m19 9 2 9 9 2-9 3-2 10-3-10-9-3 9-2Z" stroke="none" fill="white"/></>}
 </g></svg>
}

export default memo(Token)
