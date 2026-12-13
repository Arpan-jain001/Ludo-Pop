import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
const result=await build({stdin:{contents:"import {renderToStaticMarkup as render} from 'react-dom/server';import Token from './game/app/Token';import {Snake} from './game/app/Extras';import {Modes,Fair} from './game/app/Festival';import {Garden} from './game/app/Club';module.exports={tokens:[0,1,2,3].map(skin=>render(<Token skin={skin}/>)),snake:render(<Snake g={{p:[]}}/>),modes:render(<Modes/>),fair:render(<Fair/>),garden:render(<Garden/>)}",loader:'jsx',resolveDir:process.cwd()},platform:'node',format:'cjs',packages:'external',jsx:'automatic',bundle:true,write:false})
const mod={}
new Function('require','module',result.outputFiles[0].text)(createRequire(import.meta.url),mod)
const art=mod.exports
const svg=s=>[...s.matchAll(/<svg\b.*?<\/svg>/gs)].map(m=>m[0].replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replaceAll('href="#','xlink:href="#').replace('xmlns=','xmlns:xlink="http://www.w3.org/1999/xlink" xmlns='))
const data={tokens:art.tokens.map(s=>svg(s)[0]),snake:svg(art.snake)[0].replace(/<text .*?<\/text>/gs,''),modes:svg(art.modes),fair:svg(art.fair)[0],garden:svg(art.garden)[0]}
if(data.modes.length!==4||!data.snake||data.tokens.includes(undefined))throw Error('Missing native artwork')
writeFileSync('native/art.json',JSON.stringify(data))
// Render the short synthesized Web Audio cues once, avoiding JS oscillators during moves.
function cue(name,seconds,note){
 const rate=22050,n=Math.round(seconds*rate),b=Buffer.alloc(44+n*2)
 b.write('RIFF');b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16)
 b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28)
 b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40)
 for(let i=0;i<n;i++)b.writeInt16LE(Math.round(11000*note(i/rate)),44+i*2)
 writeFileSync('native/'+name+'.wav',b)
}
const arpeggio=(notes,step)=>t=>Math.sin(2*Math.PI*notes[Math.floor(t/step)%notes.length]*(t%step))*Math.exp(-5*(t%step)/step)
cue('step',.09,arpeggio([440],.09))
cue('cheer',.72,arpeggio([523,659,784,1047],.18))
cue('climb',.7,arpeggio([350,393,441,495,556,624,700],.1))
cue('slide',.7,t=>Math.sin(t*(5000-t*3200))*Math.sin(Math.PI*t/.7))
cue('notify',.18,arpeggio([880,990],.09))
