import React,{useRef,useEffect,useState} from 'react'
import {View,Text,Pressable,AppState,Share,BackHandler,Alert,StyleSheet,Image} from 'react-native'
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context'
import {StatusBar} from 'expo-status-bar'
import {WebView,type WebViewMessageEvent} from 'react-native-webview'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import * as Sharing from 'expo-sharing'
import {File,Paths} from 'expo-file-system'
import {supported,login,LoginError} from './login'
import bundle from './gameBundle'

const host=process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/,'') || ''
const enabled=/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(host) || (__DEV__ && /^http:\/\/[a-z0-9.-]+(:\d+)?$/i.test(host))
const baseUrl=(enabled?host:'https://offline.invalid')+'/'
const source={baseUrl,html:bundle.replace('__NATIVE_LOGIN__',String(enabled&&supported&&host.startsWith('https:'))).replace('__LOCAL_ONLY__',String(!enabled))}
function Game(){
 const web=useRef<WebView<{}>>(null)
 const [error,fail]=useState(false)
 const [revision,reload]=useState(0)
 const inject=(js:string)=>web.current?.injectJavaScript(js+';true;')
 useEffect(()=>{
  const back=BackHandler.addEventListener('hardwareBackPress',()=>{
   if(!web.current)return false
   inject('window.backGame?.()')
   return true
  })
  const visibility=AppState.addEventListener('change',state=>inject("window.dispatchEvent(new CustomEvent('background',{detail:"+String(state!=='active')+"}))"))
  return ()=>{back.remove();visibility.remove()}
 },[])
 async function onMessage(e:WebViewMessageEvent){
  let id:number|undefined
  try{
   const m=JSON.parse(e.nativeEvent.data)
   if(!Number.isSafeInteger(m.id))return
   id=m.id
   let result:unknown=null
   switch(m.op){
    case 'tap': await Haptics.selectionAsync();break
    case 'invite':
     if(typeof m.value!=='string'||! /^[A-Z2-9]{6}$/.test(m.value))throw Error()
     await Share.share({message:'Join my Ludo Pop Friends room with code '+m.value})
     break
    case 'copy':
     if(typeof m.value!=='string'||!/^([A-Z2-9]{6}|[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})$/i.test(m.value))throw Error()
     await Clipboard.setStringAsync(m.value);break
    case 'share':{
     if(typeof m.value!=='string'||m.value.length>6000000||!m.value.startsWith('iVBORw0KGgo'))throw Error()
     if(!await Sharing.isAvailableAsync())throw Error()
     const file=new File(Paths.cache,'Ludo-Pop.png')
     file.create({overwrite:true})
     file.write(m.value,{encoding:'base64'})
     await Sharing.shareAsync(file.uri,{mimeType:'image/png',dialogTitle:'Share Ludo Pop results'})
     break
    }
    case 'google':case 'logout':case 'refresh':
     if(!enabled||!host.startsWith('https:'))throw Error()
     result=await login(m.op);break
    case 'reset': reload(x=>x+1);return
    case 'exit':Alert.alert('Exit Ludo Pop?','',[{text:'Stay'},{text:'Exit',onPress:()=>BackHandler.exitApp()}]);break
    default:throw Error()
   }
   inject('window.replyNative?.('+id+',true,'+JSON.stringify(result)+')')
  }catch(error){
   const message=error instanceof LoginError?error.message:'Action unavailable'
   if(id)inject('window.replyNative?.('+id+',false,'+JSON.stringify(message)+')')
  }
 }
 return <SafeAreaView style={styles.full}>
  <StatusBar style="light"/>
  {error?<View style={styles.center}><Text style={styles.label}>Game interrupted</Text><Pressable onPress={()=>fail(false)}><Text style={styles.label}>Reload game</Text></Pressable></View>:
   <WebView<{}> ref={web} key={revision} source={source} style={styles.full} originWhitelist={['https://*','http://*','about:blank']} mixedContentMode="never"
    onShouldStartLoadWithRequest={r=>r.url==='about:blank'||r.url===baseUrl}
    allowFileAccess={false} allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false} javaScriptCanOpenWindowsAutomatically={false} domStorageEnabled
    mediaPlaybackRequiresUserAction={false} overScrollMode="never" setSupportMultipleWindows={false}
    onError={()=>fail(true)} onRenderProcessGone={()=>fail(true)}
    onMessage={onMessage} startInLoadingState renderLoading={()=><View style={styles.center}><Image source={require('./assets/splash.png')} style={{width:170,height:170}}/></View>}/>}
 </SafeAreaView>
}
const styles=StyleSheet.create({full:{flex:1,backgroundColor:'#171633'},center:{position:"absolute",inset:0,alignItems:'center',justifyContent:'center',backgroundColor:'#171633'},label:{padding:16,color:'#fff',fontSize:18,fontWeight:'700'}})
export default function App(){return <SafeAreaProvider><Game/></SafeAreaProvider>}
