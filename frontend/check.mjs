import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const src=readFileSync('gameBundle.js','utf8')
for(const key of ['__LOCAL_ONLY__','__NATIVE_LOGIN__','data:font/woff2','data:audio/wav','data:audio/mpeg'])assert(src.includes(key))
assert(!/\/sky\.mp3|\/roll\.wav|\/round\.woff2/.test(src))
const result=await build({entryPoints:['render-test.jsx'],write:false,bundle:true,platform:'node',packages:'external',jsx:'automatic',format:'cjs'})
new Function('require',result.outputFiles[0].text)(createRequire(import.meta.url))
