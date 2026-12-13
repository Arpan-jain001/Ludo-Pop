import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const src=readFileSync('gameBundle.js','utf8')
for(const key of ['__LOCAL_ONLY__','__NATIVE_LOGIN__','data:font/woff2','data:audio/wav','data:audio/mpeg'])assert(src.includes(key))
assert(!/\/sky\.mp3|\/roll\.wav|\/round\.woff2/.test(src))
const result=await build({entryPoints:['render-test.jsx'],write:false,bundle:true,platform:'node',packages:'external',jsx:'automatic',format:'cjs'})
new Function('require',result.outputFiles[0].text)(createRequire(import.meta.url))

// Exercise the Android login flow without a device, real credentials or a live account.
const native=await build({entryPoints:['login.ts'],write:false,bundle:true,platform:'node',packages:'external',format:'cjs',define:{
 'process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID':'"test-web-client"',
 'process.env.EXPO_PUBLIC_FIREBASE_API_KEY':'"test-key"',
}})
let signIn,exchange,saved
const mocks={
 'expo-constants':{executionEnvironment:'standalone'},
 'expo-secure-store':{setItemAsync:async(_,value)=>{saved=value},getItemAsync:async()=>saved},
 '@react-native-google-signin/google-signin':{
  GoogleSignin:{configure:({webClientId})=>assert.equal(webClientId,'test-web-client'),hasPlayServices:async()=>true,signIn:()=>signIn()},
  statusCodes:{PLAY_SERVICES_NOT_AVAILABLE:'unavailable'},
 },
}
const module={exports:{}}
new Function('module','require','fetch',native.outputFiles[0].text)(module,name=>mocks[name],(...args)=>exchange(...args))
const {login,LoginError}=module.exports
const failure=pattern=>assert.rejects(login('google'),error=>error instanceof LoginError&&pattern.test(error.message)&&!error.message.includes('private'))
signIn=async()=>{throw Object.assign(Error('private'),{code:'10'})}
await failure(/SHA-1/)
signIn=async()=>({type:'cancelled'})
await failure(/cancelled/)
signIn=async()=>({type:'success',data:{idToken:'test-google-id'}})
exchange=async()=>Response.json({error:{message:'INVALID_IDP_RESPONSE : private'}},{status:400})
await failure(/INVALID_IDP_RESPONSE/)
exchange=async()=>{throw Error('private')}
await failure(/reach Firebase/)
exchange=async(url,options)=>{
 assert.match(url,/accounts:signInWithIdp/)
 assert.equal(JSON.parse(options.body).postBody,'id_token=test-google-id&providerId=google.com')
 return Response.json({idToken:'firebase-id',refreshToken:'private',expiresIn:'3600'})
}
assert.deepEqual(await login('google'),{idToken:'firebase-id',expiresIn:'3600'})
assert.equal(saved,'private')
exchange=async(url,options)=>{
 assert.match(url,/securetoken.googleapis.com/)
 assert.match(options.body,/refresh_token=private/)
 return Response.json({id_token:'renewed',refresh_token:'rotated',expires_in:'3600'})
}
assert.deepEqual(await login('refresh'),{idToken:'renewed',expiresIn:'3600'})
assert.equal(saved,'rotated')
console.log('Google errors, Firebase exchange, session storage and refresh passed')
