(() => {
 const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
 const db=window.blocFSupabase, status=$("#bureau-status");
 let people=[], units=[], ranks=[], profiles=[], appointments=[];
 const say=(m,k="info")=>{status.textContent=m;status.className=`form-message ${k}`;};
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const activePeople=()=>people.filter(p=>p.service_status==="active");
 const unitById=id=>units.find(u=>u.id===id);
 const rankByCode=code=>ranks.find(r=>r.code===code);
 const rankLabel=p=>{const r=rankByCode(p.rank_code);return r?`${r.abbreviation||r.code} · ${r.english_name}`:(p.rank_code||"Unranked");};
 const sortPeople=list=>[...list].sort((a,b)=>(rankByCode(a.rank_code)?.sort_order??999)-(rankByCode(b.rank_code)?.sort_order??999)||a.full_name.localeCompare(b.full_name));
 const opt=(select,items,placeholder)=>{select.innerHTML=`<option value="">${placeholder}</option>`;items.forEach(item=>{const o=document.createElement("option");o.value=item.id??item.value;o.textContent=item.label??item.unit_name??item.full_name;select.append(o);});};
 const divisionsFor=hqId=>units.filter(u=>u.unit_type==="division"&&u.parent_unit_id===hqId);
 const battalionsFor=divId=>units.filter(u=>u.unit_type==="battalion"&&u.parent_unit_id===divId);
 function setupHierarchySelect(hqSel,divSel,batSel){
  opt(hqSel,units.filter(u=>u.unit_type==="headquarters"&&u.status==="active"),"Select Headquarters");
  const hq=units.find(u=>u.unit_type==="headquarters"&&u.status==="active"); if(hq) hqSel.value=hq.id;
  const updateDiv=()=>{const ds=divisionsFor(hqSel.value);opt(divSel,ds,"Select Division");divSel.disabled=!ds.length;updateBat();};
  const updateBat=()=>{const bs=battalionsFor(divSel.value);opt(batSel,bs,"Select Battalion");batSel.disabled=!bs.length;};
  hqSel.addEventListener("change",updateDiv);divSel.addEventListener("change",updateBat);updateDiv();
 }
 function refreshPeople(){
  const list=activePeople().map(p=>({id:p.id,label:`${rankLabel(p)} — ${p.full_name} (${p.service_number})`}));
  $$(".personnel-select").forEach(s=>{const old=s.value;opt(s,list,"Select active member");if(list.some(x=>x.id===old))s.value=old;});
 }
 function memberRow(p,extra="") {return `<tr><td>${esc(p.full_name)}</td><td>${esc(rankLabel(p))}</td><td>${esc(extra)}</td><td>${esc(unitById(p.division_unit_id)?.unit_name||"—")}</td><td>${esc(unitById(p.battalion_unit_id)?.unit_name||"—")}</td></tr>`;}
 function renderRosters(){
  const active=sortPeople(activePeople());
  const hqMembers=active.filter(p=>{const pr=profiles.find(x=>x.id===p.profile_id);const rk=rankByCode(p.rank_code);return ["chief_of_staff","vice_chief_of_staff","high_command"].includes(pr?.role)||p.rank_code==="general_of_the_army"||["O-9","O-10"].includes(rk?.pay_grade);});
  const hqRows=hqMembers.map(p=>{const pr=profiles.find(x=>x.id===p.profile_id);let role=pr?.role==="chief_of_staff"?"Chief of Staff":pr?.role==="vice_chief_of_staff"?"Vice Chief of Staff":(p.rank_code==="general_of_the_army"||["O-9","O-10"].includes(rankByCode(p.rank_code)?.pay_grade))?"Joint Chief of Staff / High Command":"Headquarters";return `<tr><td>${esc(p.full_name)}</td><td>${esc(rankLabel(p))}</td><td>${esc(role)}</td><td>${esc(unitById(p.division_unit_id)?.unit_name||"—")}</td><td>${esc(unitById(p.battalion_unit_id)?.unit_name||"—")}</td></tr>`;}).join("");
  $("#hq-roster").innerHTML=hqRows||'<tr><td colspan="5">No active Headquarters members are currently linked.</td></tr>';
  const divs=units.filter(u=>u.unit_type==="division"&&u.status==="active");
  $("#division-rosters").innerHTML=divs.map(d=>{const rows=active.filter(p=>p.division_unit_id===d.id);return `<div class="roster-subgroup"><h4>${esc(d.unit_name)} · ${rows.length} active members</h4><div class="table-scroll"><table class="personnel-table"><thead><tr><th>MEMBER</th><th>RANK</th><th>HEADQUARTERS ROLE</th><th>DIVISION</th><th>BATTALION</th></tr></thead><tbody>${rows.map(p=>memberRow(p,profiles.find(x=>x.id===p.profile_id)?.role||"Member")).join("")||'<tr><td colspan="5">No active members assigned.</td></tr>'}</tbody></table></div></div>`;}).join("");
  const bats=units.filter(u=>u.unit_type==="battalion"&&u.status==="active");
  $("#battalion-rosters").innerHTML=bats.map(b=>{const rows=active.filter(p=>p.battalion_unit_id===b.id);return `<div class="roster-subgroup"><h4>${esc(b.unit_name)} · ${rows.length} active members</h4><div class="table-scroll"><table class="personnel-table"><thead><tr><th>MEMBER</th><th>RANK</th><th>HEADQUARTERS ROLE</th><th>DIVISION</th><th>BATTALION</th></tr></thead><tbody>${rows.map(p=>memberRow(p,profiles.find(x=>x.id===p.profile_id)?.role||"Member")).join("")||'<tr><td colspan="5">No active members assigned.</td></tr>'}</tbody></table></div></div>`;}).join("");
  $("#all-roster").innerHTML=active.map(p=>`<tr><td>${esc(p.service_number)}</td><td>${esc(p.full_name)}</td><td>${esc(rankLabel(p))}</td><td>${esc(unitById(p.division_unit_id)?.unit_name||"—")}</td><td>${esc(unitById(p.battalion_unit_id)?.unit_name||"—")}</td><td>ACTIVE</td></tr>`).join("")||'<tr><td colspan="6">No active personnel records.</td></tr>';
 }
 async function reloadData(){
  const [pr,ur,rr,prof,ap]=await Promise.all([
   db.from("personnel").select("id,profile_id,service_number,full_name,rank_code,unit,position,service_status,unit_id,headquarters_unit_id,division_unit_id,battalion_unit_id").order("full_name"),
   db.from("units").select("id,unit_code,unit_name,unit_type,parent_unit_id,description,status,commander_personnel_id").eq("status","active").order("unit_name"),
   db.from("rank_catalog").select("code,english_name,abbreviation,sort_order,pay_grade").order("sort_order"),
   db.from("profiles").select("id,display_name,role"),
   db.from("leadership_appointments").select("position_title,personnel_id,unit_id,status").eq("status","active")
  ]);
  for(const r of [pr,ur,rr,prof])if(r.error)throw r.error;
  if(ap.error && !String(ap.error.message||"").includes("position_code")) throw ap.error;
  people=pr.data||[];units=ur.data||[];ranks=rr.data||[];profiles=prof.data||[];appointments=ap.data||[];
  refreshPeople();renderRosters();renderCommanders();renderAppointments();
 }
 function renderCommanders(){
  const forms=units.filter(u=>["division","battalion"].includes(u.unit_type));
  opt($("#commander-unit"),forms,"Select Division or Battalion");
  opt($("#staff-unit"),units.filter(u=>u.unit_type!=="battalion"),"Headquarters-wide");
  $("#commander-rows").innerHTML=forms.map(u=>{const p=people.find(x=>x.id===u.commander_personnel_id);return `<tr><td>${esc(u.unit_name)}</td><td>${esc(u.unit_type)}</td><td>${esc(p?`${rankLabel(p)} · ${p.full_name}`:"Waiting for Assignment")}</td></tr>`;}).join("")||'<tr><td colspan="3">No active formations found.</td></tr>';
 }
 function renderAppointments(){
  const rows=appointments.map(a=>{const person=people.find(p=>p.id===a.personnel_id);const unit=unitById(a.unit_id);return `<tr><td>${esc(a.position_title)}</td><td>${esc(person?.full_name||"—")}</td><td>${esc(unit?.unit_name||"Headquarters-wide")}</td><td>ACTIVE</td></tr>`;}).join("");
  $("#appointment-rows").innerHTML=rows||'<tr><td colspan="4">No active staff appointments.</td></tr>';
 }
 async function init(){
  if(!window.blocFSupabaseReady||!db)throw Error("Supabase is not configured.");
  const {data:{user}}=await db.auth.getUser();if(!user){location.href="login.html";return;}
  const {data:profile,error}=await db.from("profiles").select("role,display_name").eq("id",user.id).single();if(error)throw error;
  if(profile.role!=="chief_of_staff"){say("Access denied. The Chief of Staff role is required.","error");$("main").hidden=true;return;}
  $("#current-user").textContent=profile.display_name||user.email;$("#current-role").textContent="CHIEF OF STAFF";
  await reloadData();
  setupHierarchySelect($("#recruit-hq"),$("#recruit-division"),$("#recruit-battalion"));
  setupHierarchySelect($("#assign-hq"),$("#assign-division"),$("#assign-battalion"));
  const rankOpts=ranks.map(r=>({id:r.code,label:`${r.abbreviation||r.code} — ${r.english_name}`}));opt($("#promotion-rank"),rankOpts,"Select new rank");
  say("Access verified · Chief of Staff Bureau ready","success");
 }
 async function handle(form,fn){form.addEventListener("submit",async e=>{e.preventDefault();const b=form.querySelector('[type="submit"]');b.disabled=true;try{await fn(Object.fromEntries(new FormData(form).entries()));await reloadData();say("Action completed successfully.","success");}catch(err){say(err.message||"The action could not be completed.","error");}finally{b.disabled=false;}});}
 handle($("#recruit-form"),async v=>{const {error}=await db.rpc("blocf_recruit_personnel",{p_service_number:v.service_number.trim(),p_full_name:v.full_name.trim(),p_headquarters_unit_id:v.headquarters_unit_id,p_division_unit_id:v.division_unit_id,p_battalion_unit_id:v.battalion_unit_id,p_enlistment_date:v.enlistment_date||null});if(error)throw error;$("#recruit-form").reset();});
 handle($("#assignment-form"),async v=>{const {error}=await db.rpc("blocf_assign_personnel_formation",{p_personnel_id:v.personnel_id,p_headquarters_unit_id:v.headquarters_unit_id,p_division_unit_id:v.division_unit_id,p_battalion_unit_id:v.battalion_unit_id});if(error)throw error;});
 handle($("#commander-form"),async v=>{const {error}=await db.rpc("appoint_unit_commander",{target_unit_id:v.unit_id,target_personnel_id:v.personnel_id});if(error)throw error;});
 handle($("#leadership-form"),async v=>{const {error}=await db.rpc("appoint_leadership_position",{target_position_code:v.position_code.trim().toUpperCase().replace(/\s+/g,"_"),target_position_title:v.position_title.trim(),target_personnel_id:v.personnel_id,target_unit_id:v.unit_id||null,appointment_notes:v.appointment_notes||null});if(error)throw error;$("#leadership-form").reset();});
 handle($("#medal-form"),async v=>{const {error}=await db.rpc("award_blocf_medal",{target_personnel_id:v.personnel_id,target_medal_name:v.medal_name,award_reason:v.award_reason||null});if(error)throw error;$("#medal-form").reset();});
 handle($("#promotion-form"),async v=>{const {error}=await db.rpc("record_promotion",{p_personnel_id:v.personnel_id,p_new_rank_code:v.new_rank_code,p_effective_date:v.effective_date,p_notes:v.notes||null});if(error)throw error;$("#promotion-form").reset();});
 handle($("#discharge-form"),async v=>{const person=people.find(p=>p.id===v.personnel_id);if(!person)throw Error("Select an active member.");if(!confirm(`Discharge ${person.full_name} from BLOC F service? Their record and service history will be preserved.`))return;const {error}=await db.rpc("blocf_discharge_personnel",{p_personnel_id:v.personnel_id,p_reason:v.reason||null});if(error)throw error;$("#discharge-form").reset();});
 init().catch(e=>say(e.message||"Could not initialize the Bureau.","error"));
})();