import { readFileSync, existsSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import type { Plugin } from "vite";

// Use the actual access routes in development, even when Wrangler is not running.
// Keep server configuration out of Vite's public environment and the browser.
export function localAdminAccess(): Plugin {
  return {
    name: "local-admin-access",
    apply: "serve",
    async configureServer(server) {
      const config = (path:string) => {
        const file = resolve(server.config.root,path);
        return existsSync(file) ? parseEnv(readFileSync(file,"utf8").trim()) : {};
      };
      const local = config("cloudflare-worker/.dev.vars");
      const emails = local.MPC_ADMIN_EMAILS || config(".env").ADMIN_EMAIL;
      const values = new Map<string,{value:string;expires:number}>();
      const kv = {
        async get(key:string) {
          const item=values.get(key);
          return item && item.expires>Date.now() ? item.value : null;
        },
        async put(key:string,value:string,{expirationTtl}:{expirationTtl:number}) {
          for(const [id,item] of values) if(item.expires<=Date.now()) values.delete(id);
          values.set(key,{value,expires:Date.now()+expirationTtl*1000});
        }
      };
      const hosts = new Set(["localhost","127.0.0.1","[::1]",...Object.values(networkInterfaces())
        .flat().filter(ip=>ip?.family==="IPv4").map(ip=>ip?.address)]);
      // @ts-expect-error The Worker entry point is JavaScript.
      const {default:worker}=await import("../cloudflare-worker/worker.js");
      server.middlewares.use(async (req,res,next)=>{
        if(!req.url?.startsWith("/api/access/"))return next();
        res.setHeader("Cache-Control","no-store");
        res.setHeader("Content-Type","application/json");
        const reject=(status:number)=>{res.statusCode=status;res.end(status===403?JSON.stringify({code:"ACCESS_ORIGIN"}):"{}")};
        try {
          const origin=req.headers.origin;
          if(req.method!=="POST" || !origin || new URL(origin).host!==req.headers.host ||
             !hosts.has(new URL(origin).hostname))return reject(403);
          if(!local.SUPABASE_URL || local.SUPABASE_URL!==server.config.env.VITE_SUPABASE_URL ||
             !local.SUPABASE_ANON_KEY || !emails || !local.TURNSTILE_SECRET_KEY)return reject(503);
          const chunks:Buffer[]=[];
          let size=0;
          for await(const chunk of req){
            size+=chunk.length;
            if(size>8192)return reject(413);
            chunks.push(chunk);
          }
          const request=new Request(origin+req.url,{method:"POST",body:Buffer.concat(chunks),headers:{
            Origin:origin,"Content-Type":req.headers["content-type"]||"",
            Authorization:req.headers.authorization||"","CF-Connecting-IP":req.socket.remoteAddress||"127.0.0.1"
          }});
          const response=await worker.fetch(request,{
            ENVIRONMENT:"local",LOCAL_ADMIN_ORIGIN:origin,RATE_LIMIT_KV:kv,MPC_ADMIN_EMAILS:emails,
            SUPABASE_URL:local.SUPABASE_URL,SUPABASE_ANON_KEY:local.SUPABASE_ANON_KEY,
            TURNSTILE_SECRET_KEY:local.TURNSTILE_SECRET_KEY
          },{waitUntil:(job:Promise<unknown>)=>void job.catch(()=>{})});
          res.statusCode=response.status;
          res.end(await response.text());
        }catch{reject(503)}
      });
    }
  };
}
