(() => {
 const $=s=>document.querySelector(s), db=window.blocFSupabase;
 const say=m=>{$("#profile-status").textContent=m;};
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 async function init(){
  if(!db)throw Error("Supabase is not configured.");
  const {data:{user}}=await db.auth.getUser();if(!user){location.href="login.html";return;}
  const {data:pr,error:pe}=await db.from("profiles").select("role,display_name,unit_id,unit").eq("id",user.id).single();if(pe)throw pe;
  $("#current-user").textContent=pr.display_name||user.email;if(pr.role==="chief_of_staff")$("#bureau-link").hidden=false;
  const {data:p,error}=await db.from("personnel").select("id,full_name,rank_code,service_number,position,unit,unit_id,service_status").eq("profile_id",user.id).maybeSingle();if(error)throw error;
  if(!p){$("#profile-name").textContent=pr.display_name||user.email;say("Your account is active, but no linked personnel record was found. Ask the Chief of Staff to link your service record.");return;}
  $("#profile-name").textContent=p.full_name;$("#profile-rank").textContent=p.rank_code||"Rank not assigned";$("#profile-number").textContent=p.service_number||"Service number not assigned";$("#profile-position").textContent=p.position||"Position not assigned";
  let assignment=p.unit||"Assignment not assigned";
  if(p.unit_id){const {data:u}=await db.from("units").select("unit_name,parent_unit_id").eq("id",p.unit_id).maybeSingle();if(u){assignment=u.unit_name;let id=u.parent_unit_id,chain=[];while(id){const {data:par}=await db.from("units").select("unit_name,parent_unit_id").eq("id",id).maybeSingle();if(!par)break;chain.unshift(par.unit_name);id=par.parent_unit_id;}assignment=[...chain,assignment].join(" / ");}}
  $("#profile-assignment").textContent=assignment;
  const {data:medals,error:me}=await db.from("medal_awards").select("medal_name,reason,awarded_at").eq("personnel_id",p.id).order("awarded_at",{ascending:false});if(me)throw me;
  $("#profile-medals").innerHTML=(medals||[]).map(m=>`<article class="medal-item"><strong>✦ ${esc(m.medal_name)}</strong><small>${new Date(m.awarded_at).toLocaleDateString()}</small>${m.reason?`<p>${esc(m.reason)}</p>`:""}</article>`).join("")||"<p>No medals awarded yet.</p>";
  say("Profile loaded from your BLOC F service record.");
 }
 init().catch(e=>say(e.message||"Could not load your profile."));
})();