import * as SecureStore from 'expo-secure-store'
import Constants from 'expo-constants'
const client = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim()
const key = process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim()
const saved = 'ludopop.refresh'
export const supported = Boolean(client && key && Constants.executionEnvironment !== 'storeClient')

// Only these messages can cross the WebView bridge. Provider errors can contain credentials.
export class LoginError extends Error {}

async function googleToken() {
 const {GoogleSignin,statusCodes} = require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin')
 try {
  GoogleSignin.configure({webClientId:client})
  await GoogleSignin.hasPlayServices()
  const sign=await GoogleSignin.signIn()
  if(sign.type!=='success')throw new LoginError('Google sign-in was cancelled.')
  if(!sign.data.idToken)throw new LoginError('Google did not return an ID token. Check the Web client ID.')
  return sign.data.idToken
 } catch(error) {
  if(error instanceof LoginError)throw error
  const code=String((error as {code?:unknown})?.code)
  if(code==='10'||code==='DEVELOPER_ERROR')
   throw new LoginError('Google sign-in configuration error (10). Check the Android package, SHA-1 and Web client ID.')
  if(code===statusCodes.PLAY_SERVICES_NOT_AVAILABLE)
   throw new LoginError('Google Play services unavailable. Update Google Play services and retry.')
  if(code==='7')throw new LoginError('Could not reach Google. Check your connection and retry.')
  throw new LoginError('Google sign-in failed'+(/^\d{1,5}$/.test(code)?' ('+code+')':'')+'. Please retry.')
 }
}

async function firebaseRequest(url:string,options:RequestInit) {
 try {return await fetch(url,options)}
 catch {throw new LoginError('Could not reach Firebase. Check your connection and retry.')}
}

export async function login(op:string) {
 if(!supported) throw new LoginError('Google sign-in is unavailable in this build.')
 if(op==='logout'){
  const {GoogleSignin} = require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin')
  GoogleSignin.configure({webClientId:client})
  await SecureStore.deleteItemAsync(saved)
  await GoogleSignin.signOut().catch(()=>{})
  return null
 }
 let r:Response
 if(op==='refresh'){
  const token=await SecureStore.getItemAsync(saved)
  if(!token)return null
  r=await firebaseRequest('https://securetoken.googleapis.com/v1/token?key='+key,{
   method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
   body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(token)})
  if(r.status===400){await SecureStore.deleteItemAsync(saved);return null}
 }else{
  const googleId=await googleToken()
  r=await firebaseRequest('https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key='+key,{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({postBody:'id_token='+encodeURIComponent(googleId)+'&providerId=google.com',requestUri:'http://localhost',returnSecureToken:true})
  })
 }
 const data=await r.json().catch(()=>null)
 if(!r.ok){
  const code=String(data?.error?.message).split(/[ :]/)[0]
  const known=['OPERATION_NOT_ALLOWED','CONFIGURATION_NOT_FOUND','INVALID_IDP_RESPONSE','INVALID_CREDENTIAL','USER_DISABLED','TOO_MANY_ATTEMPTS_TRY_LATER','INVALID_API_KEY','PROJECT_NUMBER_MISMATCH']
  throw new LoginError('Firebase sign-in failed ('+(known.includes(code)?code:'HTTP '+r.status)+').')
 }
 const fresh=data?.refreshToken||data?.refresh_token
 const idToken=data?.idToken||data?.id_token
 if(typeof fresh!=='string'||!fresh||typeof idToken!=='string'||!idToken)throw new LoginError('Firebase did not return a valid session.')
 try {await SecureStore.setItemAsync(saved,fresh)}
 catch {throw new LoginError('Could not save your sign-in on this device.')}
 return {idToken,expiresIn:data.expiresIn||data.expires_in}
}
