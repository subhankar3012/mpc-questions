import {useEffect,useState} from "react";
import {supabase} from "@/lib/supabase";

type Delivery={kind:string;created_at:string;state:string;attempts:number;metrics:Record<string,string|number|null>;history:{at:string;state:string}[]};
function csv(row:Delivery){
  const rows=Object.entries(row.metrics).map(([k,v])=>[k,v??"Unavailable"].map(v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"').join(","));
  return "data:text/csv;charset=utf-8,"+encodeURIComponent(["Metric,Value",...rows].join("\r\n"));
}

export default function AdminUpdates(){
  const [items,setItems]=useState<Delivery[]>([]);
  const [daily,setDaily]=useState<Delivery>();
  const [live,setLive]=useState(false);
  const [error,setError]=useState(false);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    let active=true,version=0;
    const read=async()=>{
      const seq=++version;
      const latest=()=>supabase.from("admin_deliveries").select("kind,created_at,metrics,state,attempts,history").order("created_at",{ascending:false});
      try{
        const [alerts,report]=await Promise.all([latest().neq("kind","daily.digest").limit(5),latest().eq("kind","daily.digest").limit(1)]);
        if(!active||seq!==version)return;
        if(alerts.error||report.error)throw Error();
        setItems(alerts.data??[]);setDaily(report.data?.[0]);setError(false);
      }catch{if(active&&seq===version)setError(true)}
    };
    void read();
    const channel=supabase.channel("admin-updates").on("postgres_changes",
      {event:"*",schema:"public",table:"admin_deliveries"},()=>void read()).subscribe(status=>{
        if(!active)return;
        setLive(status==="SUBSCRIBED");
        if(status==="SUBSCRIBED")void read();
      });
    const timer=window.setInterval(read,60000);
    return ()=>{active=false;window.clearInterval(timer);void supabase.removeChannel(channel)};
  },[retry]);
  return <section className="today-box text-xs">
    <div className="today-top"><h2>Email updates</h2><span>{live?"Live":"Refresh every minute"}</span></div>
    {error?<p role="status">Updates unavailable. <button className="workspace-filter" onClick={()=>setRetry(v=>v+1)}>Retry</button></p>:<>
      <p>Daily report · 9 pm IST</p>
      {daily?<details><summary className="cursor-pointer py-3">{String(daily.metrics.end).slice(0,10)} · {daily.state} · {daily.attempts} attempts</summary>
        {Object.entries(daily.metrics).map(([k,v])=><div className="flex flex-wrap justify-between gap-1 py-1" key={k}><span>{k}</span><span>{v??"Unavailable"}</span></div>)}
        {daily.history.map(h=><p key={h.at}>{h.at} · {h.state}</p>)}
        <a className="inline-block py-3 underline" href={csv(daily)} download="mpc-daily.csv">Download CSV</a>
      </details>:<p>No report available</p>}
      {items.map(item=><details key={item.kind+item.created_at}>
        <summary className="cursor-pointer py-2">{item.kind.replace(/^admin\./,"").replace(/[._]/g," ")} · {item.state}</summary>
        <p>{new Date(item.created_at).toLocaleString("en-IN")} · {item.attempts} attempts</p>
        {item.history.map(h=><p key={h.at}>{h.at} · {h.state}</p>)}
      </details>)}
    </>}
  </section>
}
