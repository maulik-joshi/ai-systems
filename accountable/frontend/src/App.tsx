import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link, Navigate, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { api } from "./api/client";

const money=(cents:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(cents/100);
const dateText=(value:string|null)=>value?new Date(value+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}):"No date";

function Shell(){
  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">a</span>Accountable</div>
      <nav className="nav" aria-label="Main navigation">
        <Link to="/dashboard">Dashboard</Link>
        <Link to="/organizations">Organizations</Link>
        <Link to="/contacts">Contacts</Link>
        <Link to="/deals">Deals</Link>
        <Link to="/pipeline">Pipeline</Link>
      </nav>
      <div className="side-note"><strong>One good next step</strong>Keep the forecast honest. Move a deal when the conversation changes.</div>
    </aside>
    <main className="main">
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/organizations" element={<Organizations />} />
        <Route path="/organizations/:id" element={<OrganizationDetail />} />
        <Route path="/contacts" element={<Contacts />} />
        <Route path="/contacts/:id" element={<ContactDetail />} />
        <Route path="/deals" element={<Deals />} />
        <Route path="/deals/:id" element={<DealDetail />} />
        <Route path="/pipeline" element={<Pipeline />} />
      </Routes>
    </main>
  </div>
}

function useLoad<T>(path:string){
  const [data,setData]=useState<T|null>(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  const load=()=>{setLoading(true);setError("");api.get(path).then((v)=>setData(v)).catch((e)=>setError(e.message)).finally(()=>setLoading(false))}
  useEffect(load,[path]);
  return {data,error,loading,reload:load};
}

function PageHead({title,subtitle,action}:{title:string;subtitle?:string;action?:ReactNode}) {
  return <header className="topline"><div>{subtitle&&<p className="eyebrow">{subtitle}</p>}<h1>{title}</h1></div>{action&&<div className="actions">{action}</div>}</header>
}

function Dashboard(){
  const {data,error,loading,reload}=useLoad<any>("/dashboard");
  if(loading)return <div className="feedback">Loading dashboard</div>;
  if(error)return <div className="feedback error">{error}</div>;
  const s=data.summary;
  const chart=data.months.map((m:any)=>({month:m.month.slice(5),revenue:m.revenue_cents/100,deals:m.deals}));
  const stages=data.pipeline;
  return <>
    <PageHead title="Sales overview" subtitle="Monday, May 19, 2025" action={<button className="primary" onClick={()=>location.href="/pipeline"}>View pipeline</button>} />
    <div className="metrics">
      <Metric label="Revenue won" value={money(s.won_revenue_cents)} note={`${s.won_count} deals closed`} />
      <Metric label="Open pipeline" value={money(s.open_gross_cents)} note="Open deals" />
      <Metric label="Expected revenue" value={money(s.open_expected_cents)} note="Value weighted by stage" dark />
      <Metric label="Follow-ups due" value={String(data.followups.length).padStart(2,"0")} note={`${data.followups.filter((x:any)=>x.overdue).length} overdue`} />
    </div>
    <div className="dashboard-grid">
      <div className="left-stack">
        <section className="panel">
          <div className="panel-head"><div><h2>Revenue won</h2><span className="sub">Monthly results</span></div></div>
          {data.months.every((m:any)=>m.revenue_cents===0)?<div className="empty-chart">No won revenue in this period</div>:<div style={{height:210}}><ResponsiveContainer><LineChart data={chart}><XAxis dataKey="month"/><YAxis/><Tooltip/><Line type="monotone" dataKey="revenue" stroke="#05694f" strokeWidth={3}/><Line type="monotone" dataKey="deals" stroke="#118ab2" strokeWidth={2}/></LineChart></ResponsiveContainer></div>}
        </section>
        <section className="panel">
          <div className="panel-head"><div><h2>Sales funnel</h2><span className="sub">Gross value narrows from New to Won</span></div></div>
          <div className="funnel-chart">
            {["New","Qualified","Proposal","Negotiation","Won"].map((name,i)=><div className={`funnel-stage ${name.toLowerCase()}`} key={name} style={{width:`${100-i*17}%`}}><span>{name}</span><strong>{money(stages[name].gross_cents)}</strong></div>)}
          </div>
          <div className="lost-outcome"><span>Lost outcome · gross value</span><strong>{money(data.lost_gross_cents)}</strong></div>
        </section>
      </div>
      <div className="right-stack">
        <section className="panel">
          <div className="panel-head"><h2>Follow-ups</h2><button className="text-button" onClick={reload}>Refresh</button></div>
          {data.followups.length?data.followups.map((x:any)=><div className="task" key={x.id}><i className="activity-mark"/><div className="task-text"><strong>{x.description}</strong><div className="task-org">Follow-up</div></div><time className={x.overdue?"task-date late":"task-date"}>{dateText(x.follow_up_date)}</time></div>):<div className="empty-state">No active follow-ups</div>}
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Recent activity</h2><span className="sub">Latest first</span></div>
          {data.recent.length?data.recent.map((x:any,i:number)=><div className="activity" key={`${x.kind}-${x.id}-${i}`}><i className="activity-mark"/><div className="activity-text">{x.description||`${x.prior_stage} to ${x.new_stage}`}</div></div>):<div className="empty-state">No recent activity</div>}
        </section>
      </div>
    </div>
  </>
}
function Metric({label,value,note,dark=false}:{label:string;value:string;note:string;dark?:boolean}){return <article className={dark?"metric expected":"metric"}><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-note">{note}</div></article>}

function Table<T extends {id:number}>({rows,columns,search,setSearch,onAdd,onDelete,onEdit}:{rows:T[];columns:{key:keyof T&string;label:string}[];search:string;setSearch:(v:string)=>void;onAdd:()=>void;onDelete:(id:number)=>void;onEdit:(row:T)=>void}){
  return <section className="panel">
    <div className="table-tools"><input aria-label="Search" placeholder="Search" value={search} onChange={(e)=>setSearch(e.target.value)} /><button className="primary" onClick={onAdd}>+ Add</button></div>
    <div className="table-wrap"><table><thead><tr>{columns.map(c=><th key={c.key}>{c.label}</th>)}<th>Actions</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}>{columns.map(c=><td key={c.key}>{c.key==="organization"?(row as any).organization?.name:String((row as any)[c.key]??"")}</td>)}<td className="row-actions"><button onClick={()=>onEdit(row)}>Edit</button><button className="danger" onClick={()=>onDelete(row.id)}>Delete</button></td></tr>)}</tbody></table></div>
  </section>
}

function Organizations(){
  const {data,error,loading,reload}=useLoad<any[]>("/organizations");
  const [search,setSearch]=useState("");
  const [editing,setEditing]=useState<any|null>(null);
  const [form,setForm]=useState({name:"",website:"",industry:"",notes:""});
  const navigate=useNavigate();
  const filtered=(data||[]).filter((r)=>r.name.toLowerCase().includes(search.toLowerCase()));
  const open=(row:any|null)=>{setEditing(row||{id:0});setForm(row?{name:row.name,website:row.website||"",industry:row.industry||"",notes:row.notes||""}:{name:"",website:"",industry:"",notes:""})};
  const save=async()=>{try{if(editing.id)await api.put(`/organizations/${editing.id}`,form);else await api.post("/organizations",form);setEditing(null);reload()}catch(e:any){alert(e.message)}};
  const remove=async(id:number)=>{if(!confirm("Delete this organization? Its contacts and deals remain stored but will be hidden.")){return}await api.delete(`/organizations/${id}`);reload()};
  if(loading)return <div className="feedback">Loading organizations</div>;
  if(error)return <div className="feedback error">{error}</div>;
  return <>
    <PageHead title="Organizations" subtitle="Companies" action={<button className="primary" onClick={()=>open(null)}>+ New organization</button>} />
    <Table rows={filtered} columns={[{key:"name",label:"Organization"},{key:"industry",label:"Industry"}]} search={search} setSearch={setSearch} onAdd={()=>open(null)} onDelete={remove} onEdit={(row)=>navigate(`/organizations/${row.id}`)} />
    {editing&&<div className="modal-backdrop"><form className="modal" onSubmit={(e)=>{e.preventDefault();save()}}><h2>{editing.id?"Edit organization":"New organization"}</h2><label>Name<input required value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})}/></label><label>Website<input value={form.website} onChange={(e)=>setForm({...form,website:e.target.value})}/></label><label>Industry<input value={form.industry} onChange={(e)=>setForm({...form,industry:e.target.value})}/></label><label>Notes<textarea value={form.notes} onChange={(e)=>setForm({...form,notes:e.target.value})}/></label><div className="form-actions"><button type="button" onClick={()=>setEditing(null)}>Cancel</button><button className="primary">Save</button></div></form></div>}
  </>
}

function OrganizationDetail(){
  const {id}=useParams();const {data,error}=useLoad<any>(`/organizations/${id}`);
  if(error)return <div className="feedback error">{error}</div>;if(!data)return <div className="feedback">Loading</div>;
  return <><PageHead title={data.organization.name} subtitle="Organization" /><div className="detail-grid"><section className="panel"><h2>Contacts</h2>{data.contacts.map((x:any)=><Link className="detail-row" key={x.id} to={`/contacts/${x.id}`}>{x.name}</Link>)}</section><section className="panel"><h2>Deals</h2>{data.deals.map((x:any)=><Link className="detail-row" key={x.id} to={`/deals/${x.id}`}>{x.name}</Link>)}</section></div></>
}

function Contacts(){
  const {data,error,loading,reload}=useLoad<any[]>("/contacts");
  const [search,setSearch]=useState("");const [status,setStatus]=useState("");
  const [editing,setEditing]=useState<any|null>(null);
  const [orgs,setOrgs]=useState<any[]>([]);
  const [form,setForm]=useState({name:"",email:"",phone:"",job_title:"",organization_id:1,status:"lead"});
  const navigate=useNavigate();
  useEffect(()=>{api.get("/organizations").then(setOrgs)},[]);
  const open=(row:any|null)=>{setEditing(row||{id:0});setForm(row?{name:row.name,email:row.email||"",phone:row.phone||"",job_title:row.job_title||"",organization_id:row.organization_id,status:row.status}:{name:"",email:"",phone:"",job_title:"",organization_id:orgs[0]?.id||1,status:"lead"})};
  const save=async()=>{try{if(editing.id)await api.put(`/contacts/${editing.id}`,form);else await api.post("/contacts",form);setEditing(null);reload()}catch(e:any){alert(e.message)}};
  const remove=async(id:number)=>{if(confirm("Delete this contact? Its deals will remain, but contact-linked activities will be hidden.")){await api.delete(`/contacts/${id}`);reload()}};
  const filtered=(data||[]).filter((r)=>r.name.toLowerCase().includes(search.toLowerCase())&&(!status||r.status===status));
  if(loading)return <div className="feedback">Loading contacts</div>;if(error)return <div className="feedback error">{error}</div>;
  return <>
    <PageHead title="Contacts" subtitle="People" action={<button className="primary" onClick={()=>open(null)}>+ New contact</button>} />
    <section className="panel filter-panel"><label>Status<select value={status} onChange={(e)=>setStatus(e.target.value)}><option value="">All statuses</option><option value="lead">Lead</option><option value="qualified">Qualified</option><option value="customer">Customer</option></select></label></section>
    <Table rows={filtered} columns={[{key:"name",label:"Name"},{key:"organization",label:"Organization"},{key:"status",label:"Status"}]} search={search} setSearch={setSearch} onAdd={()=>open(null)} onDelete={remove} onEdit={(row)=>navigate(`/contacts/${row.id}`)} />
    {editing&&<div className="modal-backdrop"><form className="modal" onSubmit={(e)=>{e.preventDefault();save()}}><h2>{editing.id?"Edit contact":"New contact"}</h2><label>Name<input required value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})}/></label><label>Email<input value={form.email} onChange={(e)=>setForm({...form,email:e.target.value})}/></label><label>Phone<input value={form.phone} onChange={(e)=>setForm({...form,phone:e.target.value})}/></label><label>Job title<input value={form.job_title} onChange={(e)=>setForm({...form,job_title:e.target.value})}/></label><label>Organization<select value={form.organization_id} onChange={(e)=>setForm({...form,organization_id:Number(e.target.value)})}>{orgs.map((o)=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label><label>Status<select value={form.status} onChange={(e)=>setForm({...form,status:e.target.value})}><option value="lead">Lead</option><option value="qualified">Qualified</option><option value="customer">Customer</option></select></label><div className="form-actions"><button type="button" onClick={()=>setEditing(null)}>Cancel</button><button className="primary">Save</button></div></form></div>}
  </>
}
function ContactDetail(){
  const {id}=useParams();const {data,error}=useLoad<any>(`/contacts/${id}`);
  if(error)return <div className="feedback error">{error}</div>;if(!data)return <div className="feedback">Loading</div>;
  return <><PageHead title={data.contact.name} subtitle="Contact" /><div className="detail-grid"><section className="panel"><h2>Details</h2><p>{data.contact.email||"No email"}</p><Link to={`/organizations/${data.contact.organization_id}`}>{data.contact.organization.name}</Link></section><section className="panel"><h2>Timeline</h2><Timeline entity="contact" id={Number(id)} /></section></div></>
}

function Deals(){
  const {data,error,loading,reload}=useLoad<any[]>("/deals");
  const [search,setSearch]=useState("");const [editing,setEditing]=useState<any|null>(null);
  const [orgs,setOrgs]=useState<any[]>([]);const [contacts,setContacts]=useState<any[]>([]);
  const [form,setForm]=useState({name:"",organization_id:1,primary_contact_id:1,stage:"New",value_cents:0,probability:10,expected_close_date:""});
  const navigate=useNavigate();
  useEffect(()=>{api.get("/organizations").then(setOrgs);api.get("/contacts").then(setContacts)},[]);
  const open=(row:any|null)=>{setEditing(row||{id:0});setForm(row?{name:row.name,organization_id:row.organization_id,primary_contact_id:row.primary_contact?.id||1,stage:row.stage,value_cents:row.value_cents,probability:row.probability,expected_close_date:row.expected_close_date||""}:{name:"",organization_id:orgs[0]?.id||1,primary_contact_id:contacts[0]?.id||1,stage:"New",value_cents:0,probability:10,expected_close_date:""})};
  const save=async()=>{try{const payload={...form,probability:Number(form.probability),value_cents:Number(form.value_cents)};if(editing.id)await api.put(`/deals/${editing.id}`,payload);else await api.post("/deals",payload);setEditing(null);reload()}catch(e:any){alert(e.message)}};
  const remove=async(id:number)=>{if(confirm("Delete this deal? Its activities and stage events will be hidden, but its organization and contacts remain visible.")){await api.delete(`/deals/${id}`);reload()}};
  const filtered=(data||[]).filter((r)=>r.name.toLowerCase().includes(search.toLowerCase()));
  if(loading)return <div className="feedback">Loading deals</div>;if(error)return <div className="feedback error">{error}</div>;
  return <>
    <PageHead title="Deals" subtitle="Opportunities" action={<button className="primary" onClick={()=>open(null)}>+ New deal</button>} />
    <Table rows={filtered} columns={[{key:"name",label:"Deal"},{key:"stage",label:"Stage"},{key:"organization",label:"Organization"},{key:"probability",label:"Probability"}]} search={search} setSearch={setSearch} onAdd={()=>open(null)} onDelete={remove} onEdit={(row)=>navigate(`/deals/${row.id}`)} />
    {editing&&<div className="modal-backdrop"><form className="modal" onSubmit={(e)=>{e.preventDefault();save()}}><h2>{editing.id?"Edit deal":"New deal"}</h2><label>Name<input required value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})}/></label><label>Organization<select value={form.organization_id} onChange={(e)=>setForm({...form,organization_id:Number(e.target.value)})}>{orgs.map((o)=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label><label>Primary contact<select value={form.primary_contact_id} onChange={(e)=>setForm({...form,primary_contact_id:Number(e.target.value)})}>{contacts.filter((c)=>c.organization_id===form.organization_id).map((c)=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Stage<select value={form.stage} onChange={(e)=>setForm({...form,stage:e.target.value})}>{"New,Qualified,Proposal,Negotiation,Won,Lost".split(",").map((s)=><option key={s}>{s}</option>)}</select></label><label>Value in cents<input type="number" min="0" value={form.value_cents} onChange={(e)=>setForm({...form,value_cents:Number(e.target.value)})}/></label><label>Probability<input type="number" min="0" max="100" value={form.probability} onChange={(e)=>setForm({...form,probability:Number(e.target.value)})}/></label><label>Close date<input type="date" value={form.expected_close_date} onChange={(e)=>setForm({...form,expected_close_date:e.target.value})}/></label><div className="form-actions"><button type="button" onClick={()=>setEditing(null)}>Cancel</button><button className="primary">Save</button></div></form></div>}
  </>
}
function DealDetail(){
  const {id}=useParams();const {data,error}=useLoad<any>(`/deals/${id}`);
  if(error)return <div className="feedback error">{error}</div>;if(!data)return <div className="feedback">Loading</div>;
  const d=data.deal;
  return <><PageHead title={d.name} subtitle="Deal" /><div className="detail-grid"><section className="panel"><h2>Details</h2><p><strong>Stage:</strong> {d.stage}</p><p><strong>Value:</strong> {money(d.value_cents)}</p><p><strong>Probability:</strong> {d.probability}%</p><p><strong>Organization:</strong> {d.organization?.name}</p><p><strong>Primary contact:</strong> {d.primary_contact?.name||"Contact unavailable"}</p></section><section className="panel"><h2>Timeline</h2><Timeline entity="deal" id={Number(id)} /></section></div></>
}

function Pipeline(){
  const {data,error,loading,reload}=useLoad<any>("/pipeline");
  const [dragId,setDragId]=useState<number|null>(null);
  const navigate=useNavigate();
  const move=async(stage:string,position:number,explicitId?:number)=>{
    const id=explicitId??dragId;
    if(id===null)return;
    try{await api.put(`/pipeline/deals/${id}/placement`,{stage,position});setDragId(null);reload()}catch(e:any){setDragId(null);alert(e.message)}
  };
  if(loading)return <div className="feedback">Loading pipeline</div>;if(error)return <div className="feedback error">{error}</div>;
  return <>
    <PageHead title="Pipeline" subtitle="Sales workspace" action={<button className="primary" onClick={()=>navigate("/deals")}>+ New deal</button>} />
    <div className="board-summary"><div><span>Open value</span><strong>{money(data.open_gross_cents)}</strong></div><div><span>Expected revenue</span><strong>{money(data.open_expected_cents)}</strong></div></div>
    <div className="board-wrap"><div className="board">
      {["New","Qualified","Proposal","Negotiation","Won","Lost"].map((stage)=><section className={`column ${stage.toLowerCase()}`} key={stage} onDragOver={(e)=>e.preventDefault()} onDrop={(e)=>{e.preventDefault();move(stage,data.stages[stage].deals.length)}}><div className="column-head"><div className="column-title">{stage}<span>{data.stages[stage].count}</span></div><div className="column-meta"><span>{money(data.stages[stage].gross_cents)}</span><span>{stage==="Won"||stage==="Lost"?"Closed":`${data.stages[stage].expected_cents?money(data.stages[stage].expected_cents):"$0"} expected`}</span></div></div>{data.stages[stage].deals.map((deal:any,index:number)=><article className="deal-card" draggable key={deal.id} onDragStart={()=>setDragId(deal.id)} onDrop={(e)=>{e.preventDefault();move(stage,index)}}><Link to={`/deals/${deal.id}`}><h3>{deal.name}</h3></Link><p>{deal.organization?.name}</p><div className="deal-line"><b>{money(deal.value_cents)}</b><span>{deal.probability}%</span></div><div className="deal-foot"><span>{deal.expected_close_date?dateText(deal.expected_close_date):deal.actual_close_date?dateText(deal.actual_close_date):"No date"}</span></div><select aria-label={`Stage for ${deal.name}`} value={deal.stage} onChange={(e)=>move(e.target.value,index,deal.id)}><option>New</option><option>Qualified</option><option>Proposal</option><option>Negotiation</option><option>Won</option><option>Lost</option></select></article>)}</section>)}
    </div></div>
  </>
}

function Timeline({entity,id}:{entity:"contact"|"deal";id:number}){
  const [items,setItems]=useState<any[]>([]);
  const [error,setError]=useState("");
  const [form,setForm]=useState({type:"note",description:"",event_time:new Date().toISOString(),follow_up_date:""});
  const load=()=>api.get(`/activities?${entity}_id=${id}`).then(setItems).catch((e)=>setError(e.message));
  useEffect(()=>{load()},[entity,id]);
  const submit=async(e:any)=>{
    e.preventDefault();
    try{await api.post("/activities",{...form,follow_up_date:form.follow_up_date||null,[entity+"_id"]:id});setForm({type:"note",description:"",event_time:new Date().toISOString(),follow_up_date:""});load()}catch(e:any){setError(e.message)}
  };
  const remove=async(aid:number)=>{if(confirm("Delete this activity?")){await api.delete(`/activities/${aid}`);load()}};
  return <div>
    {error&&<div className="feedback error">{error}</div>}
    <form className="activity-form" onSubmit={submit}>
      <label>Type<select value={form.type} onChange={(e)=>setForm({...form,type:e.target.value})}><option value="note">Note</option><option value="call">Call</option><option value="email">Email</option></select></label>
      <label>Description<input required value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})}/></label>
      <label>Follow-up date<input type="date" value={form.follow_up_date} onChange={(e)=>setForm({...form,follow_up_date:e.target.value})}/></label>
      <button className="primary">Add activity</button>
    </form>
    <div className="timeline">
      {items.map((x,i)=><div className="timeline-item" key={`${x.kind}-${x.id}-${i}`}><strong>{x.kind==="stage"?`Moved ${x.prior_stage} to ${x.new_stage}`:x.description}</strong>{x.kind==="activity"&&<button className="text-button" onClick={()=>remove(x.id)}>Delete</button>}</div>)}
      {!items.length&&<div className="empty-state">No activity yet</div>}
    </div>
  </div>
}

export default function App(){return <Shell/>}
