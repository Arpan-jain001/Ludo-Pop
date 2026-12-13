// Tests only. Not imported by server.js.
export {config} from './lib/identity.js'
export async function identity(req){
 return {uid:req.headers.get('test-uid'),email:req.headers.get('test-email')||'',provider:'Test'}
}
