import { WORKER_URL } from "@/services/storageService";
import { supabase } from "@/lib/supabase";

async function post(action:string, payload:Record<string,string>, token?:string) {
  const base=import.meta.env.DEV ? "" : WORKER_URL;
  let response: Response;
  try {
    response=await fetch(base+"/api/access/"+action,{
    method:"POST", cache:"no-store", redirect:"error", credentials:"omit",
    headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},
    body:JSON.stringify(payload), signal:AbortSignal.timeout(15000)
  });
  } catch {
    throw Error("Cannot reach the sign-in service. Check your connection and retry.");
  }
  if(response.status===429) throw Error("Too many attempts. Please wait before retrying.");
  if(response.status===403) {
    const result=await response.json().catch(()=>null);
    if(result?.code==="TURNSTILE_TEST_CONFIG")
      throw Error("Test keys require local sign-in services. Configure a Turnstile widget for this hostname to use hosted sign-in.");
    if(result?.code==="TURNSTILE_HOST" || result?.code==="ACCESS_ORIGIN")
      throw Error("This hostname is not approved for sign-in. Open the configured admin address.");
    if(result?.code==="TURNSTILE_ACTION")
      throw Error("Verification belongs to another form. Complete the new security check.");
    throw Error("Security verification failed. Complete the new check and retry.");
  }
  if(response.status>=500 || !response.headers.get("content-type")?.includes("application/json"))
    throw Error("Sign-in service unavailable. Check the admin Worker configuration.");
  return response;
}
export async function signInAdmin(email:string,password:string,challenge:string){
  const res=await post("login",{email,password,challenge});
  if(res.status===401)return {data:{session:null},error:{message:"Email or password incorrect."}};
  if(!res.ok)throw Error("Could not verify sign-in. Please retry.");
  const {access_token,refresh_token}=await res.json();
  return supabase.auth.setSession({access_token,refresh_token});
}
export async function recoverAdmin(email:string,challenge:string){
  return (await post("forgot",{email,challenge})).ok;
}
export async function checkReset(email:string,challenge:string){
  return (await post("reset",{email,challenge})).ok;
}
export async function adminEvent(action:"mfa-failed"|"confirmed"|"password-changed"|"sessions-revoked"|"logout",token:string){
  try{
    let device="";
    if(action==="confirmed"){
      try{
        device=localStorage.getItem("mpc-admin-device")||crypto.randomUUID();
        localStorage.setItem("mpc-admin-device",device);
      }catch{device=""}
    }
    return (await post(action,{device},token)).ok;
  }catch{return false}
}
