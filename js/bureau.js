(() => {
 const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
 const db=window.blocFSupabase, status=$("#bureau-status");
 let people=[], units=[];
 const ranks=["E-1","E-2","E-3","E-4","E-5","E-6","E-7","E-8","E-9","W-1","W-2","W-3","W-4","W-5","O-1","O-2","O-3","O-4","O-5","O-6","O-7","O-8","O-9","O-10"];
 const say=(m,k="info")=>{status.textContent=m;status.className=`form-message ${k}`;};
 const opts=(sel,items,first)=>{sel.innerHTML=first||"";items.forEach(x=>{const o=document.createElement("option");o.value=x.value;o.textContent=x.label;sel.append(o);});};
 async function init(){
  if(!window.blocFSupabaseReady||!db) throw Error("Supabase is not configured.");
  const {data:{user}}=await db.auth.getUser(); if(!user) {location.href="login.html";return;}
  const {data:profile,error:pe}=await db.from("profiles").select("role,display_name").eq("id",user.id).single();
  if(pe) throw pe; if(profile.role!=="chief_of_staff") {say("Access denied. The Chief of Staff role is required.","error");$$("form").forEach(f=>f.hidden=true);return;}
  $("#current-user").textContent=profile.display_name||user.email;$("#current-role").textContent="CHIEF OF STAFF";
  const [pr,ur,rr]=await Promise.all([
   db.from("personnel").select("id,service_number,full_name,rank_code,unit,position,service_status,unit_id").order("full_name"),
   db.from("units").select("id,unit_code,unit_name,unit_type").eq("status","active").order("unit_name"),
   db.from("rank_catalog").select("code,english_name,abbreviation,sort_order").order("sort_order")
  ]);
  if(pr.error) throw pr.error; if(ur.error) throw ur.error; if(rr.error) throw rr.error;
  people=pr.data||[];units=ur.data||[];
  const rankItems=(rr.data||[]).map(r=>({value:r.code,label:`${r.abbreviation||r.code} — ${r.english_name}`}));
  opts($("#recruit-rank"),rankItems);opts($("#promotion-rank"),rankItems);
  $$(".unit-select").forEach(s=>opts(s,units.map(u=>({value:u.id,label:u.unit_name})),s.id==="x"?"":'<option value="">Headquarters-wide / select formation</option>'));
  opts($("#recruit-unit"),units.map(u=>({value:u.id,label:u.unit_name})),'<option value="">Select unit</option>');
  refreshPeople();
  await loadAppointments();
  say("Access verified · Chief of Staff Bureau ready","success");
 }
 function refreshPeople(){
  const items=people.map(p=>({value:p.id,label:`${p.rank_code||"Unranked"} · ${p.full_name} (${p.service_number})`}));
  $$(".personnel-select").forEach(s=>opts(s,items,'<option value="">Select personnel</option>'));
  $("#bureau-personnel-rows").innerHTML=people.map(p=>`<tr><td>${esc(p.full_name)}</td><td>${esc(p.service_number)}</td><td>${esc(p.rank_code||"—")}</td><td>${esc(units.find(u=>u.id===p.unit_id)?.unit_name||p.unit||"—")}</td><td>${esc(p.service_status||"—")}</td></tr>`).join("")||'<tr><td colspan="5">No personnel records.</td></tr>';
 }
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 async function loadAppointments(){
  const [a,u]=await Promise.all([db.from("leadership_appointments").select("position_title,personnel_id,unit_id,status").eq("status","active"),db.from("units").select("id,unit_name").eq("status","active")]);
  if(a.error) throw a.error;
  $("#appointment-rows").innerHTML=(a.data||[]).map(x=>`<tr><td>${esc(x.position_title)}</td><td>${esc(people.find(p=>p.id===x.personnel_id)?.full_name||"—")}</td><td>${esc(u.data?.find(v=>v.id===x.unit_id)?.unit_name||"Headquarters-wide")}</td><td>ACTIVE</td></tr>`).join("")||'<tr><td colspan="4">No active staff appointments.</td></tr>';
 }
 async function submit(form,fn){form.addEventListener("submit",async e=>{e.preventDefault();const b=form.querySelector('[type="submit"]');b.disabled=true;try{await fn(Object.fromEntries(new FormData(form)));say("Action completed successfully.","success");}catch(err){say(err.message||"The action could not be completed.","error");}finally{b.disabled=false;}});}
 submit($("#recruit-form"),async v=>{
  const {error}=await db.from("personnel").insert({service_number:v.service_number.trim(),full_name:v.full_name.trim(),rank_code:v.rank_code,unit:v.unit||units.find(u=>u.id===v.unit_id)?.unit_name||"Headquarters",unit_id:v.unit_id||null,position:v.position||null,enlistment_date:v.enlistment_date||null,service_status:"active"});
  if(error)throw error; const {data,error:e}=await db.from("personnel").select("id,service_number,full_name,rank_code,unit,position,service_status,unit_id").order("full_name");if(e)throw e;people=data||[];refreshPeople();$("#recruit-form").reset();
 });
 submit($("#leadership-form"),async v=>{
  const {error}=await db.rpc("appoint_leadership_position",{target_position_code:v.position_code.trim().toUpperCase().replace(/\s+/g,"_"),target_position_title:v.position_title.trim(),target_personnel_id:v.personnel_id,target_unit_id:v.unit_id||null,appointment_notes:v.appointment_notes||null});
  if(error)throw error;await loadAppointments();$("#leadership-form").reset();
 });
 submit($("#commander-form"),async v=>{
  const {error}=await db.rpc("appoint_unit_commander",{target_unit_id:v.unit_id,target_personnel_id:v.personnel_id});if(error)throw error;$("#commander-form").reset();
 });
 submit($("#promotion-form"),async v=>{
  const {error}=await db.rpc("record_promotion",{p_personnel_id:v.personnel_id,p_new_rank_code:v.new_rank_code,p_effective_date:v.effective_date,p_notes:v.notes||null});if(error)throw error;$("#promotion-form").reset();
 });
 submit($("#medal-form"),async v=>{
  const {error}=await db.rpc("award_blocf_medal",{target_personnel_id:v.personnel_id,target_medal_name:v.medal_name,award_reason:v.award_reason||null});if(error)throw error;$("#medal-form").reset();
 });
 init().catch(e=>say(e.message||"Could not initialize the Bureau.","error"));
})();