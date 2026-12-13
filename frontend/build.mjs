import {build} from 'esbuild'
import './native/build-art.mjs'
import {readFileSync as read,writeFileSync} from 'node:fs'
const asset=(file,type)=>'data:'+type+';base64,'+read('assets/'+file).toString('base64')
const css=['globals','festival','account'].map(x=>read('game/app/'+x+'.css','utf8')).join('\n').replaceAll('/round.woff2',asset('round.woff2','font/woff2'))
const {outputFiles}=await build({entryPoints:['game/main.jsx'],jsx:'automatic',bundle:true,minify:true,write:false,target:'chrome100',define:{'process.env.NODE_ENV':'"production"'}})
const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>'+css+'</style></head><body><div id="root"></div><script>window.localOnly=__LOCAL_ONLY__;window.popGoogle=__NATIVE_LOGIN__;window.rollSoundFile="'+asset('roll.wav','audio/wav')+'";window.songFile="'+asset('sky.mp3','audio/mpeg')+'";'+outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script></body></html>'
writeFileSync('gameBundle.js','export default '+JSON.stringify(html)+';\n')
console.log('Offline game HTML',Buffer.byteLength(html),'bytes')
if(process.argv.includes('--preview'))writeFileSync('preview.html',html.replace('__LOCAL_ONLY__','false').replace('__NATIVE_LOGIN__','false'))
