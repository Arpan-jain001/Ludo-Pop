import mongoose from 'mongoose'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { settings } from '../config/database.js'
import { startupHint } from '../utils/startup.js'
async function measure(label,fn,count=100){
 const samples=[]
 for(let i=0;i<count+5;i++){
  const t=performance.now()
  await fn()
  if(i>=5)samples.push(performance.now()-t)
 }
 samples.sort((a,b)=>a-b)
 console.log(label,count,'samples, p50/p95/p99 ms',...[.50,.95,.99].map(q=>samples[Math.ceil(count*q)-1].toFixed(2)))
}
async function reads(db){
 await measure('ping',()=>db.command({ping:1}))
 await measure('top 30',()=>db.collection('users').find({'global.games':{$gt:0}},{projection:{name:1,global:1,_id:0}}).sort({'global.wins':-1,'global.games':1,nameKey:1}).limit(30).toArray())
}
if(process.argv.includes('--read-only')){
 let client
 try{
  client=new mongoose.mongo.MongoClient(settings().uri,{maxPoolSize:2,serverSelectionTimeoutMS:8000})
  await client.connect()
  await reads(client.db())
 }catch(err){console.error(startupHint(err));process.exitCode=1}
 finally{await client?.close()}
}else{
 const {MongoMemoryReplSet}=await import('mongodb-memory-server')
 const {start}=await import('../server.js')
 const db=await MongoMemoryReplSet.create({replSet:{count:1}})
 let app,ws
 try{
  app=await start({uri:db.getUri('perf_test'),host:'127.0.0.1',port:0,origins:[]})
  const {User}=await import('../models/index.js')
  await User.insertMany(Array.from({length:500},(_,i)=>({uid:'test'+i,name:'Name'+i,nameKey:'name'+i,global:{games:500,wins:i}})))
  await reads(mongoose.connection.db)
  ws=new WebSocket('ws://127.0.0.1:'+app.server.address().port+'/live')
  await once(ws,'open')
  let key=0
  async function call(payload){
   const packet=++key
   const reply=new Promise(resolve=>{
    function read(raw){const r=JSON.parse(raw);if(r.key===packet){ws.off('message',read);resolve(r)}}
    ws.on('message',read)
   })
   ws.send(JSON.stringify({key:packet,body:JSON.stringify(payload)}))
   const response=await reply
   if(response.status!==200)throw Error('Unexpected status '+response.status)
   return response.data
  }
  const id=crypto.randomUUID()
  const {room,version}=await call({op:'create',id,n:2})
  await measure('WS unchanged',()=>call({op:'poll',id,room,ifVersion:version}))
  await measure('WS snapshot',()=>call({op:'poll',id,room}))
  await measure('WS create + leave',async()=>{const seat=crypto.randomUUID();const lobby=await call({op:'create',id:seat,n:2});await call({op:'leave',id:seat,room:lobby.room})},8)
 }finally{ws?.terminate();await app?.close();await db.stop()}
}
