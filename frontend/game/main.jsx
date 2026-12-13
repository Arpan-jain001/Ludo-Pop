import {createRoot} from 'react-dom/client'
import Play from './app/page'
let key=0
const waiting=new Map()
window.nativeCall=(op,value)=>new Promise((resolve,reject)=>{
 if(!window.ReactNativeWebView){
  if(op==='invite'&&navigator.share)return navigator.share({text:'Join my Ludo Pop Friends room with code '+value}).then(resolve,reject)
  if(op==='copy'||op==='invite')return navigator.clipboard.writeText(value).then(resolve,reject)
  if(op==='share'){
   const link=document.createElement('a')
   link.download='Ludo-Pop.png'
   link.href='data:image/png;base64,'+value
   link.click()
  }
  return resolve()
 }
 const id=++key
 const timeout=setTimeout(()=>{waiting.delete(id);reject(new Error('Native request timed out'))},60000)
 waiting.set(id,(ok,data)=>{clearTimeout(timeout);waiting.delete(id);ok?resolve(data):reject(Error(data))})
 window.ReactNativeWebView.postMessage(JSON.stringify({op,value,id}))
})
window.replyNative=(id,ok,data)=>waiting.get(id)?.(ok,data)
window.backGame=()=>{
 const close=document.querySelector('.shade .x')||document.querySelector('button[aria-label="Leave match"]')
 if(close)close.click()
 else window.nativeCall('exit')
}
if(!crypto.randomUUID)crypto.randomUUID=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),(x,i)=>([4,6,8,10].includes(i)?'-':'')+(i===6?64|x&15:i===8?128|x&63:x).toString(16).padStart(2,'0')).join('')
if(!AbortSignal.timeout)AbortSignal.timeout=ms=>{let c=new AbortController();setTimeout(()=>c.abort(),ms);return c.signal}
if(!window.structuredClone)window.structuredClone=data=>JSON.parse(JSON.stringify(data))
createRoot(document.querySelector('#root')).render(<Play/>)
