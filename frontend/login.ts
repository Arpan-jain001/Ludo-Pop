import * as SecureStore from 'expo-secure-store'
import Constants from 'expo-constants'
const client = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
const key = process.env.EXPO_PUBLIC_FIREBASE_API_KEY
const saved = 'ludopop.refresh'
export const supported = Boolean(client && key && Constants.executionEnvironment !== 'storeClient')
export async function login(op:string) {
 if(!supported) throw Error('Google login unavailable')
 const {GoogleSignin} = require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin')
 GoogleSignin.configure({webClientId:client})
 if(op==='logout'){
  await SecureStore.deleteItemAsync(saved)
  await GoogleSignin.signOut().catch(()=>{})
  return null
 }
 let r:Response
 if(op==='refresh'){
  const token=await SecureStore.getItemAsync(saved)
  if(!token)return null
  r=await fetch('https://securetoken.googleapis.com/v1/token?key='+key,{
   method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
   body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(token)})
  if(r.status===400){await SecureStore.deleteItemAsync(saved);return null}
 }else{
  await GoogleSignin.hasPlayServices()
  const sign=await GoogleSignin.signIn()
  if(sign.type!=='success'||!sign.data.idToken)throw Error('Sign-in cancelled')
  r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key='+key,{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({postBody:'id_token='+encodeURIComponent(sign.data.idToken)+'&providerId=google.com',requestUri:'http://localhost',returnSecureToken:true})
  })
 }
 if(!r.ok)throw Error('Firebase sign-in failed')
 const data=await r.json()
 const fresh=data.refreshToken||data.refresh_token
 const idToken=data.idToken||data.id_token
 if(typeof fresh!=='string'||typeof idToken!=='string')throw Error('Invalid Firebase response')
 await SecureStore.setItemAsync(saved,fresh)
 return {idToken,expiresIn:data.expiresIn||data.expires_in}
}
