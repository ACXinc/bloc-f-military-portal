(() => {
 const host=document.querySelector("#organization-tree"),status=document.querySelector("#organization-status"),toggle=document.querySelector("#hq-toggle");
 if(!host)return;const supabase=window.blocFSupabase;
 const setStatus=(m,k="info")=>{status.textContent=m;status.className=`org-status ${k}`;};
 const commanderText=c=>c?`${c.rank_code?c.rank_code+" · ":""}${c.full_name}`:"Waiting for Assignment";
 const logoFor=code=>({"BF-1FD":"BF-1FD.png","BF-2SOD":"BF-2SOD.png","BF-ALPHA-BN":"BF-ALPHA-BN.png","BF-BETA-BN":"BF-BETA-BN.png","BF-DELTA-BN":"BF-DELTA-BN.png"}[code]||`${code}.png`);
 const labels={division:"ACTIVE DIVISION",battalion:"BATTALION"};
 function node(unit,childrenMap){
  const children=childrenMap.get(unit.id)||[],card=document.createElement("article");card.className=`org-node org-node-${unit.unit_type}`;
  const button=document.createElement("button");button.type="button";button.className="org-node-main";button.setAttribute("aria-expanded","false");button.disabled=!children.length;
  const logo=document.createElement("span");logo.className="org-node-logo";const img=document.createElement("img");img.src=`assets/unit-logos/${encodeURIComponent(logoFor(unit.unit_code))}`;img.alt=`${unit.unit_name} insignia`;img.onerror=()=>{logo.textContent=unit.unit_name.slice(0,3).toUpperCase();};logo.append(img);
  const info=document.createElement("span");info.className="org-node-info";const name=document.createElement("strong");name.textContent=unit.unit_name;const meta=document.createElement("small");meta.textContent=labels[unit.unit_type]||unit.unit_type.toUpperCase();info.append(name,meta);
  const command=document.createElement("span");command.className="org-node-commander";const cl=document.createElement("small");cl.textContent="COMMANDER";const cn=document.createElement("strong");cn.textContent=commanderText(unit.commander);command.append(cl,cn);
  const action=document.createElement("span");action.className="org-node-action";action.textContent=children.length?`VIEW ${children.length} BATTALION${children.length===1?"":"S"} +`:"ACTIVE FORMATION";button.append(logo,info,command,action);card.append(button);
  if(unit.description){const d=document.createElement("p");d.className="org-node-description";d.textContent=unit.description;card.append(d);}
  if(children.length){const wrap=document.createElement("div");wrap.className="org-node-children";wrap.hidden=true;children.forEach(c=>wrap.append(node(c,childrenMap)));button.addEventListener("click",()=>{const open=button.getAttribute("aria-expanded")==="true";button.setAttribute("aria-expanded",String(!open));wrap.hidden=open;card.classList.toggle("is-expanded",!open);action.textContent=open?`VIEW ${children.length} BATTALION${children.length===1?"":"S"} +`:"HIDE BATTALIONS −";});card.append(wrap);}
  return card;
 }
 async function load(){
  if(!window.blocFSupabaseReady||!supabase){setStatus("Supabase connection is unavailable.","error");host.textContent="The command directory cannot connect to Supabase.";return;}
  const {data,error}=await supabase.rpc("get_blocf_organization_directory");if(error)throw error;
  const chief=data?.chief_of_staff;const name=document.querySelector("#chief-of-staff-name"),rank=document.querySelector("#chief-of-staff-rank"),warning=document.querySelector("#chief-of-staff-warning");
  if(Number(data?.chief_of_staff_count)===1&&chief){name.textContent=chief.full_name||chief.display_name||"Adem Chebbi";rank.textContent="Chief of Staff";}else{name.textContent="Adem Chebbi";rank.textContent="Chief of Staff · Assignment requires database verification";if(warning){warning.hidden=false;warning.textContent="The Chief of Staff profile could not be uniquely verified.";}}
  const all=Array.isArray(data?.units)?data.units:[],divisions=all.filter(u=>u.unit_type==="division"&&u.status==="active");const map=new Map();all.forEach(u=>{if(!map.has(u.parent_unit_id))map.set(u.parent_unit_id,[]);map.get(u.parent_unit_id).push(u);});
  divisions.sort((a,b)=>a.unit_name.localeCompare(b.unit_name));host.replaceChildren();divisions.forEach(d=>host.append(node(d,map)));
  if(!divisions.length){host.textContent="No active divisions have been configured.";setStatus("Connected · No active divisions found","warning");return;}
  setStatus(`LIVE DIRECTORY · ${divisions.length} ACTIVE DIVISIONS · ${all.filter(u=>u.unit_type==="battalion"&&u.status==="active").length} ACTIVE BATTALIONS`,"success");
 }
 toggle?.addEventListener("click",()=>{const open=toggle.getAttribute("aria-expanded")==="true";toggle.setAttribute("aria-expanded",String(!open));host.hidden=open;const label=document.querySelector("#hq-open-label");if(label)label.textContent=open?"SELECT HEADQUARTERS TO VIEW ACTIVE DIVISIONS ↓":"ACTIVE DIVISIONS · SELECT A DIVISION TO EXPAND ↑";});
 load().catch(e=>{console.error(e);setStatus(e.message||"Unexpected error loading the organization directory.","error");});
})();