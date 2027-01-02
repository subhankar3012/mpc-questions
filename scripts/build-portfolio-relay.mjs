import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
export function buildRelay(){
 const source=path.resolve(root,'../Projects/Portfolio/apps-script')
 const portfolio=fs.readFileSync(path.join(source,'Code.gs'),'utf8')
 const mpc=fs.readFileSync(path.join(root,'cloudflare-worker/mpc-mail-relay.gs'),'utf8')
 const entry='function doPost(e){'
 if(portfolio.split(entry).length!==2||portfolio.includes('mpcRelay_')||!mpc.includes("'MPC_OWNER_EMAIL'"))throw Error('Review relay sources before merging')
 // Route only explicitly tagged messages. Both handlers authenticate independently.
 const router=`
  try {
    const envelope=JSON.parse(e.postData.contents)
    if(typeof envelope.body==='string' && envelope.body.length<=65000 &&
      JSON.parse(envelope.body).app==='mpc')return mpcRelay_(e)
  } catch { return result({ok:false}) }
`
 const combined=portfolio.replace(entry,entry+router)
 const extension='function mpcRelay_(request){\n'+mpc.replaceAll("'MPC_OWNER_EMAIL'","'OWNER_EMAIL'")+'\nreturn doPost(request)\n}\n'
 return {combined,extension,manifest:fs.readFileSync(path.join(source,'appsscript.json'),'utf8')}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const {combined,extension,manifest}=buildRelay()
 const dir=path.join(root,'scratch','portfolio-mpc-relay')
 fs.mkdirSync(dir,{recursive:true})
 for(const [file,data] of Object.entries({'Code.gs':combined,'MPC.gs':extension,'appsscript.json':manifest}))fs.writeFileSync(path.join(dir,file),data)
 console.log('Local review bundle in scratch/portfolio-mpc-relay. No project modified.')
}
