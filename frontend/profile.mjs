import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
const html=JSON.parse(readFileSync(process.argv[2]||'gameBundle.js','utf8').slice(15).trim().replace(/;$/,'')).replace('__LOCAL_ONLY__','true').replace('__NATIVE_LOGIN__','false')
const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(html)}).listen(0,'127.0.0.1')
await once(server,'listening')
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const game of ['ludo','snake']){
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const c=await p.context().newCDPSession(p)
  await c.send('Performance.enable')
  const metrics=async()=>Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]))
  await p.addInitScript(()=>{
   localStorage.tune='off'
   const original=crypto.getRandomValues.bind(crypto)
   let r=0
   crypto.getRandomValues=a=>{if(a.length===1){a[0]=[5,4,5,4,5,4,5,4][r++%8];return a}return original(a)}
  })
  await p.goto('http://127.0.0.1:'+server.address().port)
  await p.locator('.choices').waitFor()
  const startup=await p.evaluate(()=>performance.now())
  const tap=t=>p.getByRole('button',{name:t}).first().tap()
  if(game==='snake')await tap('Snakes & Ladders')
  await tap('Pass & Play');await tap('4 Players');await tap(game==='snake'?'Start Snakes':'Start Ludo')
  await p.locator('.playerDie.ready').waitFor()
  await c.send('HeapProfiler.collectGarbage')
  const a=await metrics()
  const data=await p.evaluate(async()=>{
   const frames=[],feedback=[]
   let rolls=0,pressed=0,mutations=0,waiting=false
   const observer=new MutationObserver(list=>mutations+=list.length)
   observer.observe(document.querySelector('.board'),{attributes:true,subtree:true,childList:true})
   const start=performance.now()
   while(performance.now()-start<20000){
    await new Promise(requestAnimationFrame)
    const t=performance.now()
    frames.push(t)
    if(waiting&&document.querySelector('.rollCube')){feedback.push(t-pressed);waiting=false}
    const die=document.querySelector('.playerDie.ready')
    if(die&&!waiting){
      if(rolls===8)break
      pressed=t;waiting=true;die.click();rolls++
    }
    document.querySelector('.pawn.legal')?.click()
   }
   observer.disconnect()
   const gaps=frames.slice(1).map((v,i)=>v-frames[i])
   return {rolls,mutations,svg:document.querySelectorAll('.board svg *').length,feedback,elapsed:performance.now()-start,fps:gaps.length*1000/(frames.at(-1)-frames[0]),over25:gaps.filter(t=>t>25).length,intervals:gaps.length}
  })
  const b=await metrics()
  await c.send('HeapProfiler.collectGarbage')
  const after=await metrics()
  const delta=k=>Math.round(1000*(b[k]-a[k]))
  console.log(JSON.stringify({game,startup,...data,scriptMs:delta('ScriptDuration'),layoutMs:delta('LayoutDuration'),styleMs:delta('RecalcStyleDuration'),taskMs:delta('TaskDuration'),heapMiB:b.JSHeapUsedSize/1048576,afterGCDeltaKiB:(after.JSHeapUsedSize-a.JSHeapUsedSize)/1024}))
  await p.close()
 }
}finally{await browser.close();server.close()}
