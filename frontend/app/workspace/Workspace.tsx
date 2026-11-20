"use client";
import Link from "next/link";
import {FormEvent,useCallback,useEffect,useRef,useState} from "react";

type Member={id:number;name:string;role:string;subject?:string};
type Job={has_photo:boolean;paid:boolean;id:string;service:string;state:string;issue:string;address:string;lat:number;lon:number;technician_name:string|null;quote:number|null;quote_note:string|null;rating:number|null;preferred:string|null;price:number|null;tube_price:number|null;tyre:string};
type SkillItem={id:number;service:string;wheels:number;tube:boolean;status:string;technician_name?:string;technician_id?:number};
type Board={user:Member;jobs:Job[];members:Member[];services:string[];csrf:string;online:boolean;escalationsCount?:number;skills?:SkillItem[];pendingSkills?:SkillItem[]};
const api="/api/v1/work";
const labels:Record<string,string>={SCHEDULED:"Slot confirmed",REQUESTED:"Awaiting review",OFFERED:"Finding a technician",ASSIGNED:"Technician assigned",ARRIVED:"Technician arrived",QUOTED:"Quote awaiting approval",WORKING:"Work in progress",COMPLETED:"Completed",CANCELLED:"Cancelled",UNAVAILABLE:"No technician available"};
const vehicle=["Two-wheeler","Three-wheeler","Four-wheeler"];
export default function Workspace({initialService}:{initialService:string}){
  const [board,setBoard]=useState<Board|null>(null),[login,setLogin]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [service,setService]=useState(initialService),[wheels,setWheels]=useState(2),[tyre,setTyre]=useState("Unknown");
  const [lat,setLat]=useState(""),[lon,setLon]=useState("");
  const [slots,setSlots]=useState<{id:string;starts:string}[]>([]);
  const slotKey=JSON.stringify([service,wheels,lat,lon]);
  const [loadedKey,setLoadedKey]=useState("");
  async function findSlots(){
    try{
      const query=new URLSearchParams({service,wheels:String(wheels),lat,lon});
      const response=await fetch(api+"/slots?"+query,{cache:"no-store"});
      if(!response.ok)throw Error();
      setSlots(await response.json());setLoadedKey(slotKey);
    }catch{setError("Could not load nearby slots.");}
  }
  const requestId=useRef(""), sequence=useRef(0);
  const load=useCallback(async(signal?:AbortSignal)=>{
    const version=++sequence.current;
    try{const res=await fetch(api+"/dashboard",{cache:"no-store",signal});
      if(version!==sequence.current)return;
      if(res.status===401){setLogin(true);setBoard(null);return;}
      if(!res.ok)throw Error();
      const data:Board=await res.json();if(version===sequence.current){setBoard(data);setLogin(false);}
    }catch{if(!signal?.aborted)setError("The booking service is unavailable. Please retry.");}
  },[]);
  useEffect(()=>{const ac=new AbortController();
    const initial=setTimeout(()=>void load(ac.signal),0);const t=setInterval(()=>void load(ac.signal),6000);return()=>{ac.abort();clearTimeout(initial);clearInterval(t);};},[load]);
  useEffect(()=>{
    if(board?.user.role!=="TECHNICIAN"||!board?.online)return;
    const sendHeartbeat=()=>{
      if(!navigator.geolocation)return;
      navigator.geolocation.getCurrentPosition(
        p=>{void send("/presence/location",{lat:p.coords.latitude,lon:p.coords.longitude});},
        ()=>{},{timeout:10000}
      );
    };
    sendHeartbeat();
    const timer=setInterval(sendHeartbeat,60000);
    return()=>clearInterval(timer);
  },[board?.user.role,board?.online]);
  async function send(path:string,body?:object,method="POST"){
    if(!board||busy)return false;
    setBusy(true);setError("");
    try{const res=await fetch(api+path,{method,headers:{"Content-Type":"application/json","X-CSRF-TOKEN":board.csrf},body:body?JSON.stringify(body):undefined});
      if(!res.ok)throw Error(res.status===409?"That booking changed. Check its latest status.":"Could not save. Check your inputs and sign-in.");
      await load();return true;
    }catch(e){setError(e instanceof Error?e.message:"Connection lost. Retry to confirm.");await load();return false;}
    finally{setBusy(false);}
  }
  async function attach(e:FormEvent<HTMLFormElement>,id:string){
    e.preventDefault();if(!board)return;
    const data=new FormData(e.currentTarget);
    const file=data.get("file");
    if(!(file instanceof File)||file.size>2097152){setError("Choose a JPG or PNG up to 2 MB.");return;}
    setBusy(true);setError("");
    try{
      const response=await fetch(api+"/bookings/"+id+"/photo",{method:"POST",headers:{"X-CSRF-TOKEN":board.csrf},body:data});
      if(!response.ok)throw Error();
      await load();
    }catch{setError("Photo upload failed. Try a smaller JPG or PNG.");}
    finally{setBusy(false);}
  }
  function locate(){if(!navigator.geolocation){setError("Enter your coordinates manually.");return;}
    navigator.geolocation.getCurrentPosition(p=>{setLat(String(p.coords.latitude));setLon(String(p.coords.longitude));},()=>setError("Location unavailable. Enter your coordinates manually."),{timeout:12000});}
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const form=e.currentTarget,f=new FormData(form);
    const common={service,wheels,lat:Number(lat),lon:Number(lon)};
    if(board?.user.role==="TECHNICIAN" && f.get("publish")){
      await send("/slots",{...common,starts:new Date(String(f.get("publish"))).toISOString()});return;
    }
    if(board?.user.role==="TECHNICIAN"){await send("/availability",{...common,tube:f.has("tube")},"PUT");return;}
    requestId.current ||= crypto.randomUUID();
    const isDispatch = f.get("dispatch") === "true" || roadside;
    const ok=await send("/bookings",{...common,id:requestId.current,tyre,slot:f.get("slot")||null,address:f.get("address"),issue:f.get("issue"),
      preferred:f.get("preferred")?new Date(String(f.get("preferred"))).toISOString():null,dispatch:isDispatch});
    if(ok){requestId.current="";form.reset();}
  }
  const role=board?.user.role,roadside=service==="Puncture assistance",base=50+wheels*50;
  const act=(job:Job,action:string,extra:object={})=>send("/bookings/"+job.id,{action,...extra});
  return <main className="site"><nav><Link className="wordmark" href="/">fixmate<span>✳</span></Link>{board&&<button disabled={busy} onClick={()=>send("/logout")}>Sign out</button>}</nav>
    <header className="workhead"><small>{role??"CUSTOMER ACCESS"}</small><h1>{role==="TECHNICIAN"?"Technician desk":role==="ADMIN"?"Operations":"My bookings"}</h1>{board&&<p>{board.user.name}</p>}</header>
    {error&&<p className="notice" role="alert">{error} <button onClick={()=>{setError("");void load();}}>Refresh</button></p>}
    {login&&<section className="panel"><h2>Sign in to Fixmate</h2><p>Use your account to book a visit and track its progress.</p><a className="primary" href="/oauth2/authorization/fixmate">Continue to sign in</a></section>}
    {!login&&!board&&!error&&<p>Loading your workspace…</p>}
    {board&&<div className="desk">
      {role!=="ADMIN"?<form className="panel" onSubmit={submit}><h2>{role==="TECHNICIAN"?"Your availability":"Request a service"}</h2>
      {role==="TECHNICIAN"&&<p>{board.online?"Available for new jobs":"Offline"} · Update every 30 minutes while on duty.</p>}
      {role==="TECHNICIAN"&&board.skills&&board.skills.length>0&&<p><small>Qualifications: {board.skills.filter(s=>s.status==="APPROVED").map(s=>s.service).join(", ")||"No approved skills yet"}</small></p>}
      <label>Service<select value={service} onChange={e=>setService(e.target.value)}>{board.services.map(s=><option key={s}>{s}</option>)}</select></label>
      {(roadside||service==="Vehicle repair")&&<label>{role==="TECHNICIAN"?"Largest vehicle supported":"Vehicle"}<select value={wheels} onChange={e=>setWheels(+e.target.value)}>{vehicle.map((v,i)=><option key={v} value={2+i}>{v}</option>)}</select></label>}
      {roadside&&(role==="TECHNICIAN"?<label><input type="checkbox" name="tube"/> Equipped for tube-type and tubeless repairs</label>:<label>Tyre type<select value={tyre} onChange={e=>setTyre(e.target.value)}>{["Unknown","Tube-type","Tubeless"].map(t=><option key={t}>{t}</option>)}</select></label>)}
      <button type="button" onClick={locate}>Use my current location</button>
      <div className="coords"><label>Latitude<input required type="number" step="any" min="-90" max="90" value={lat} onChange={e=>setLat(e.target.value)}/></label>
      <label>Longitude<input required type="number" step="any" min="-180" max="180" value={lon} onChange={e=>setLon(e.target.value)}/></label></div>
      {!roadside&&role==="TECHNICIAN"&&<label>Publish a one-hour appointment (optional)<input name="publish" type="datetime-local"/><small>Leave blank to update current availability.</small></label>}
      {!roadside&&role==="CUSTOMER"&&<><button disabled={!lat||!lon} type="button" onClick={findSlots}>Find nearby time slots</button>
      {loadedKey===slotKey&&(slots.length?<label>Available appointment<select name="slot"><option value="">Request admin scheduling</option>{slots.map(s=><option key={s.id} value={s.id}>{new Date(s.starts).toLocaleString()}</option>)}</select></label>:<p>No slots nearby. You can request a preferred visit.</p>)}</>}
      {role==="CUSTOMER"&&<><label>Address or landmark<input required name="address" maxLength={200}/></label>
      <label>What needs fixing?<textarea required name="issue" maxLength={1200}/></label>
      {!roadside&&<label>Preferred visit (optional)<input name="preferred" type="datetime-local"/></label>}
      {!roadside&&role==="CUSTOMER"&&<label><input type="checkbox" name="dispatch" value="true"/> Book now (urgent technician dispatch)</label>}
      <p>{roadside?("Standard repair including travel · "+[tyre!=="Tube-type"&&("Tubeless ₹"+base),tyre!=="Tubeless"&&("Tube-type ₹"+(base+50))].filter(Boolean).join(" / ")):"Review the technician’s quote before work begins."}</p></>}
      <button className="primary" disabled={busy}>{role==="TECHNICIAN"?"Save availability":"Request technician"}</button>
      {role==="TECHNICIAN"&&board.online&&<button type="button" disabled={busy} onClick={()=>send("/availability",undefined,"DELETE")}>Go offline</button>}
      {role==="TECHNICIAN"&&<section><h3>My qualifications</h3>
        {board.skills&&board.skills.length>0?<p>{board.skills.map(s=><span key={s.id}>{s.service} ({s.wheels}W{s.tube?", Tube":""}) · <strong>{s.status}</strong> </span>)}</p>:<p>No qualifications recorded yet.</p>}
        <div><label>Request skill<select name="skillService" id="skillService">{board.services.map(s=><option key={s}>{s}</option>)}</select></label>
        <label>Wheels<select name="skillWheels" id="skillWheels">{vehicle.map((v,i)=><option key={v} value={2+i}>{v}</option>)}</select></label>
        <label><input type="checkbox" name="skillTube" id="skillTube"/> Tube repairs</label>
        <button type="button" disabled={busy} onClick={()=>{
          const sel=(id:string)=>(document.getElementById(id) as HTMLSelectElement|HTMLInputElement);
          void send("/skills",{service:sel("skillService").value,wheels:Number(sel("skillWheels").value),tube:(sel("skillTube") as HTMLInputElement).checked});
        }}>Submit qualification request</button></div>
      </section>}</form>:
      <section className="panel"><h2>Team access</h2>{Boolean(board.escalationsCount&&board.escalationsCount>0)&&<p className="notice">⚠️ {board.escalationsCount} unallocated booking(s) require operational attention.</p>}
      {board.pendingSkills&&board.pendingSkills.length>0&&<div><h3>Pending qualification requests</h3>{board.pendingSkills.map(ps=><p key={ps.id}>{ps.technician_name} · {ps.service} ({ps.wheels}W{ps.tube?", Tube":""}) <button disabled={busy} onClick={()=>send("/admin/skills/"+ps.id+"/review",{action:"approve"})}>Approve</button> <button disabled={busy} onClick={()=>send("/admin/skills/"+ps.id+"/review",{action:"reject"})}>Reject</button></p>)}</div>}
      {board.members.filter(m=>m.role!=="ADMIN").map(m=><p key={m.id}>{m.name} · #{m.id} · {m.subject} <button disabled={busy} onClick={()=>send("/technicians/"+m.id,undefined,m.role==="CUSTOMER"?"POST":"DELETE")}>{m.role==="CUSTOMER"?"Make technician":"Remove staff access"}</button></p>)}</section>}
      <section><h2>{role==="TECHNICIAN"?"Assigned work":"Bookings"}</h2>{!board.jobs.length&&<p className="empty">No bookings yet.</p>}
      {board.jobs.map(j=><article className="panel booking" key={j.id}><small>{labels[j.state]}</small><h3>{j.service}</h3><p>{j.issue}</p><p>{j.address} · {j.lat}, {j.lon}</p>
      {j.has_photo&&<a href={api+"/bookings/"+j.id+"/photo"} target="_blank" rel="noreferrer">View attached photo</a>}
      {role==="CUSTOMER"&&["REQUESTED","OFFERED","ASSIGNED","SCHEDULED","ARRIVED"].includes(j.state)&&<details><summary>{j.has_photo?"Replace photo":"Attach a photo"}</summary><form onSubmit={e=>attach(e,j.id)}><label>JPG or PNG · up to 2 MB<input required type="file" name="file" accept="image/jpeg,image/png"/></label><button disabled={busy}>Upload photo</button></form></details>}
      {j.preferred&&<p>Preferred visit · {new Date(j.preferred).toLocaleString()}</p>}
      {j.technician_name&&j.state!=="OFFERED"&&<p>Technician · {j.technician_name}</p>}
      {j.price!==null&&<p>Standard · {j.tyre!=="Tube-type"&&"Tubeless ₹"+j.price+" "}{j.tyre!=="Tubeless"&&"Tube-type ₹"+j.tube_price}</p>}
      {j.quote!==null&&<p>Quoted total · ₹{j.quote} · {j.quote_note}</p>}
            {j.state==="COMPLETED"&&<p>{j.paid?"Payment recorded":"Payment pending"} · ₹{j.quote}</p>}
      {role==="ADMIN"&&j.state==="COMPLETED"&&!j.paid&&<button disabled={busy} onClick={()=>act(j,"paid")}>Record at-location payment</button>}
      {role==="CUSTOMER"&&j.service!=="Puncture assistance"&&["SCHEDULED","ASSIGNED","REQUESTED"].includes(j.state)&&<form onSubmit={e=>{e.preventDefault();const date=new FormData(e.currentTarget).get("visit");void send("/bookings/"+j.id+"/visit",{preferred:new Date(String(date)).toISOString()},"PUT");}}><label>New preferred visit<input required type="datetime-local" name="visit"/></label><button disabled={busy}>Request new time</button></form>}
      {role==="CUSTOMER"&&<>{j.state==="QUOTED"&&<button disabled={busy} onClick={()=>act(j,"approve",{amount:j.quote,note:j.quote_note})}>Approve ₹{j.quote}</button>}
      {["SCHEDULED","REQUESTED","OFFERED","ASSIGNED","ARRIVED","QUOTED"].includes(j.state)&&<button disabled={busy} onClick={()=>act(j,"cancel")}>Cancel request</button>}
      {j.state==="COMPLETED"&&<label>Rating<select disabled={busy||j.rating!==null} value={j.rating??""} onChange={e=>act(j,"rate",{amount:+e.target.value})}><option value="">Rate this repair</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>}</>}
      {role==="TECHNICIAN"&&<>{(j.state==="OFFERED"?["accept","decline"]:["SCHEDULED","ASSIGNED"].includes(j.state)?["arrive"]:j.state==="WORKING"?["complete"]:[]).map(a=><button key={a} disabled={busy} onClick={()=>act(j,a)}>{a}</button>)}
      {["ARRIVED","QUOTED","WORKING"].includes(j.state)&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void act(j,"quote",{amount:Number(f.get("amount")),note:f.get("note")});}}>
      <label>Total price (₹)<input required name="amount" type="number" min="1" max="1000000"/></label><label>Work and parts included<input required maxLength={500} name="note"/></label><button disabled={busy}>Send quote for approval</button></form>}</>}
      {role==="ADMIN"&&j.state==="REQUESTED"&&<form onSubmit={e=>{e.preventDefault();void act(j,"assign",{technician:Number(new FormData(e.currentTarget).get("tech"))});}}><label>Technician<select required name="tech" defaultValue=""><option value="">Select technician</option>{board.members.filter(m=>m.role==="TECHNICIAN").map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label><button disabled={busy}>Confirm assignment</button></form>}
      {role==="ADMIN"&&j.state==="UNAVAILABLE"&&<button disabled={busy} onClick={()=>send("/admin/bookings/"+j.id+"/redispatch")}>Retry auto-dispatch</button>}
      </article>)}</section></div>}</main>;
}
