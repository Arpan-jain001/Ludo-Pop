import {chromium} from 'playwright-core'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {once} from 'node:events'

const remote=process.env.TEST_ORIGIN
if(remote&&!/^http:\/\/127\.0\.0\.1:\d+$/.test(remote))throw Error('Loopback tests only')
const offline=readFileSync(process.argv[2]||'gameBundle.js','utf8')
const html=JSON.parse(offline.slice(15).trim().replace(/;$/,'')).replace('__NATIVE_LOGIN__','false').replace('__LOCAL_ONLY__','true')
const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(html)}).listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
async function open(url,width,height){
 const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
 page.setDefaultTimeout(8500)
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url)
 await page.locator('.choices').waitFor()
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 return page
}
const tap=(p,text)=>p.getByRole('button',{name:text}).first().tap()
try{
 if(remote){
  const [a,b]=await Promise.all([open(remote,360,740),open(remote,393,850)])
  for(const page of [a,b])await tap(page,'Play with Friends')
  await tap(a,'Create room')
  const code=(await a.locator('.code').innerText()).trim()
  await tap(b,'Join by code')
  await b.locator('.roomInput').fill(code)
  await tap(b,'Join room')
  await a.locator('.quickRoll').waitFor()
  await tap(b,'Live chat')
  await b.locator('.chatPanel input').fill('Great!')
  await tap(b,'Send')
  await a.locator('.speechPop').waitFor()
  await tap(a,'Live chat')
  await a.locator('.safety').waitFor()
  if(process.env.TEST_SCREENSHOTS)await a.screenshot({path:process.env.TEST_SCREENSHOTS+'/chat.png'})
  await tap(a,'Block')
  await a.locator('.safety').waitFor({state:'detached'})
  await a.locator('.quickRoll').tap()
  await b.reload()
  await b.locator('.board').waitFor()
  assert.equal(await b.evaluate(()=>localStorage.room),code)
  console.log('Browser Friends creation, join, live chat, roll and reload recovery passed')
 }else{
  for(const [w,h,mode] of [[320,568,'Pass & Play'],[412,915,'Computer'],[768,1024,'Pass & Play']]){
   const page=await open(origin,w,h)
   await page.context().setOffline(true)
   if(mode==='Computer')await tap(page,'Snakes & Ladders')
   await tap(page,mode)
   await tap(page,'4 Players')
   if(mode!=='Computer')await page.getByLabel('Guest 1').fill('TemporaryName')
   await tap(page,mode==='Computer'?'Start game':'Start Ludo')
   await page.locator('.playerDie.ready').waitFor()
   if(process.env.TEST_SCREENSHOTS)await page.screenshot({path:process.env.TEST_SCREENSHOTS+'/'+w+'.png'})
   const measurements=await page.evaluate(async()=>{
    const board=document.querySelector('.board').getBoundingClientRect()
    const die=document.querySelector('.playerDie.ready')
    const start=performance.now()
    die.click()
    die.click()
    let cube
    do{
     await new Promise(requestAnimationFrame)
     cube=document.querySelector('.rollCube')
    }while(!cube&&performance.now()-start<1500)
    if(!cube)throw Error('Dice animation missing')
    const delay=performance.now()-start
    const duration=getComputedStyle(cube).animationDuration
    const times=[]
    for(let i=0;i<25;i++)times.push(await new Promise(requestAnimationFrame))
    return {delay,duration,fps:24000/(times.at(-1)-times[0]),board:board.width,right:board.right}
   })
   assert(measurements.right<=w+1)
   assert(measurements.board>220)
   console.log(w,h,mode,JSON.stringify(measurements))
   assert(!(await page.evaluate(()=>JSON.stringify(localStorage))).includes('TemporaryName'))
   await tap(page,'Leave match')
   await page.getByRole('button',{name:'Leave',exact:true}).tap()
   await page.locator('.choices').waitFor()
   await page.close()
  }
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
