import AdminUpdates from "./AdminUpdates";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BookOpen, CircleAlert, FileUp, Flag, Mail, Newspaper, Plus, ScanText, ShieldCheck } from "lucide-react";
import { ADMIN_BASE_PATH as base } from "@/config/routes";
import { useQuery } from "@/hooks/useQuery";
import { activity, jobHistory, jobs, publishingTime, queues, readQueue, step } from "./todayData";

function stamp(time?: string) {
  return time ? new Date(time).toLocaleString("en-GB", {day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}) : "No record";
}

function Attention({ refresh }: { refresh: number }) {
  const [params] = useSearchParams();
  const selected = queues.find(q=>q.key===params.get("queue"));
  const [limit, setLimit] = useState(step);
  const uploads = useQuery(()=>readQueue(queues[0],limit),[refresh,limit]);
  const issues = useQuery(()=>readQueue(queues[1],limit),[refresh,limit]);
  const messages = useQuery(()=>readQueue(queues[2],limit),[refresh,limit]);
  const sources = [uploads,issues,messages];
  const visible = sources.filter((_,i)=>!selected || queues[i]===selected);
  const rows = visible.flatMap(s=>s.data?.rows ?? []).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time)).slice(0,limit);
  const total = visible.reduce((n,s)=>n+(s.data?.count ?? 0),0);
  const loading = visible.some(s=>s.loading);
  const failed = visible.some(s=>s.error);
  const icons = { uploads:FileUp, messages:Mail, issues:Flag };
  return <section className="today-box">
    <div className="today-top"><h2>Needs attention</h2><small>Oldest first</small></div>
    <nav aria-label="Filter work">
      <Link aria-current={!selected?"page":undefined} to={base}>All</Link>
      {queues.map((q,i)=><Link key={q.key} aria-current={q===selected?"page":undefined} to={"?queue="+q.key}>
        {q.label} <b>{sources[i].data?.count ?? "?"}</b>
      </Link>)}
    </nav>
    {sources.map((s,i)=>s.error && <p key={i} role="status"><span>Could not load {queues[i].key}</span> <button onClick={s.retry}>Retry</button></p>)}
    {loading ? <p>Loading work…</p> : rows.map(row=>{
      const Icon=icons[row.queue.key];
      return <div key={row.queue.key+row.id} className="today-row">
        <span className={"today-icon "+row.queue.key}><Icon size={17}/></span>
        <div><strong>{row.title}</strong><small>{row.queue.label} · {stamp(row.time)}</small></div>
        <Link to={row.url}>{row.queue.action} <ArrowRight size={15}/></Link>
      </div>;
    })}
    {!loading && !failed && !rows.length && <p>Nothing needs attention</p>}
    {!loading && total>rows.length && <button className="today-more" onClick={()=>setLimit(n=>n+step)}>Show more</button>}
  </section>;
}

function PublishingTime({event, refresh}: {event:"attempted"|"deployed"; refresh:number}) {
  const {data,loading,error,retry}=useQuery(()=>publishingTime(event),[event,refresh]);
  const label=event==="attempted"?"Rebuild attempt":"Last deployment";
  return <div><dt>{label}</dt><dd>
    {error ? <button aria-label={"Retry "+label} onClick={retry}>Unavailable · Retry</button>
      : loading ? "Loading…" : data ? <time dateTime={data}>{stamp(data)}</time> : "Not tracked"}
  </dd></div>;
}

function Job({ index, refresh }: {index:number;refresh:number}) {
  const job=jobs[index];
  const Icon=[ScanText,BookOpen,Newspaper][index];
  const {data,error,loading,retry}=useQuery(()=>jobHistory(job),[refresh]);
  return <article className="today-box today-job">
    <h3><Icon size={18}/>{job.label}</h3>
    <dl>
      <div><dt>{job.prefix?"Last success":"Last published save"}</dt>
        <dd>{error ? <button onClick={retry}>Unavailable · Retry</button> : loading ? "Loading…" : stamp(data?.success)}</dd>
      </div>
      {job.prefix ? <div><dt>Last attempt</dt><dd>{error?"Unavailable":loading?"Loading…":stamp(data?.attempt)}</dd></div> :
        <><PublishingTime event="attempted" refresh={refresh}/><PublishingTime event="deployed" refresh={refresh}/></>}
    </dl>
    <Link to={base+job.path}>{job.action}<ArrowRight size={15}/></Link>
  </article>;
}

export default function Dashboard() {
  const [refresh, setRefresh] = useState(0);
  useEffect(()=>{
    const reload=()=>setRefresh(n=>n+1);
    window.addEventListener("mpc:admin-refresh",reload);
    return ()=>window.removeEventListener("mpc:admin-refresh",reload);
  },[]);
  const logs=useQuery(activity,[refresh]);
  return <div className="today">
    <div className="today-top"><h1>Today</h1><Link className="today-add" to={base+"/papers?upload=true"}><Plus size={18}/>Add paper</Link></div>
    <div className="today-grid">
      <Attention refresh={refresh}/>
      <section className="today-jobs"><h2>Background jobs</h2>{jobs.map((job,i)=><Job key={job.table} index={i} refresh={refresh}/>)}<AdminUpdates/></section>
      <section className="today-box today-security">
        <div className="today-top"><h2>Security activity</h2><Link to={base+"/settings?tab=security"}>Security <ArrowRight size={15}/></Link></div>
        {logs.error ? <p>Activity unavailable <button onClick={logs.retry}>Retry</button></p> : logs.loading ? <p>Loading activity…</p> :
          !logs.data?.length ? <p>No activity recorded</p> : logs.data.map(event=><div className="today-event" key={event.id}>
            {event.priority===0?<CircleAlert size={18} color="#b42318"/>:<ShieldCheck size={18}/>}
            <div><strong>{event.label}{event.count>1?" ("+event.count+")":""}</strong><small>{event.admin_email}</small></div>
            <small>{stamp(event.created_at)}</small>
          </div>)}
      </section>
    </div>
  </div>;
}
