(() => {
  const supabase = window.blocFSupabase;
  const message = document.querySelector("#personnel-message");
  const tableBody = document.querySelector("#personnel-rows");
  const searchInput = document.querySelector("#personnel-search");
  const roleBadge = document.querySelector("#current-role");
  const userLabel = document.querySelector("#current-user");
  const addButton = document.querySelector("#add-personnel-button");
  const form = document.querySelector("#personnel-form");
  const dialog = document.querySelector("#personnel-dialog");
  const promotionDialog = document.querySelector("#promotion-dialog");
  const formTitle = document.querySelector("#personnel-dialog-title");
  const canManageRoles = ["chief_of_staff", "vice_chief_of_staff", "high_command", "command"];
  const broadAdminRoles = ["chief_of_staff", "vice_chief_of_staff", "high_command"];
  let currentProfile = null;
  let personnelRecords = [];
  let editingId = null;

  const ranks = [
    {code:"general_of_the_army", group:"Special grade", en:"General of the Army", abbr:"GA", grade:"Special"},
    {code:"general", group:"Commissioned officers", en:"General", abbr:"GEN", grade:"O-10"},
    {code:"lieutenant_general", group:"Commissioned officers", en:"Lieutenant General", abbr:"LTG", grade:"O-9"},
    {code:"major_general", group:"Commissioned officers", en:"Major General", abbr:"MG", grade:"O-8"},
    {code:"brigadier_general", group:"Commissioned officers", en:"Brigadier General", abbr:"BG", grade:"O-7"},
    {code:"colonel", group:"Commissioned officers", en:"Colonel", abbr:"COL", grade:"O-6"},
    {code:"lieutenant_colonel", group:"Commissioned officers", en:"Lieutenant Colonel", abbr:"LTC", grade:"O-5"},
    {code:"major", group:"Commissioned officers", en:"Major", abbr:"MAJ", grade:"O-4"},
    {code:"captain", group:"Commissioned officers", en:"Captain", abbr:"CPT", grade:"O-3"},
    {code:"first_lieutenant", group:"Commissioned officers", en:"First Lieutenant", abbr:"1LT", grade:"O-2"},
    {code:"second_lieutenant", group:"Commissioned officers", en:"Second Lieutenant", abbr:"2LT", grade:"O-1"},
    {code:"chief_warrant_officer_5", group:"Warrant officers", en:"Chief Warrant Officer 5", abbr:"CW5", grade:"W-5"},
    {code:"chief_warrant_officer_4", group:"Warrant officers", en:"Chief Warrant Officer 4", abbr:"CW4", grade:"W-4"},
    {code:"chief_warrant_officer_3", group:"Warrant officers", en:"Chief Warrant Officer 3", abbr:"CW3", grade:"W-3"},
    {code:"chief_warrant_officer_2", group:"Warrant officers", en:"Chief Warrant Officer 2", abbr:"CW2", grade:"W-2"},
    {code:"warrant_officer_1", group:"Warrant officers", en:"Warrant Officer 1", abbr:"WO1", grade:"W-1"},
    {code:"sergeant_major_of_the_army", group:"Senior enlisted leadership", en:"Sergeant Major of the Army", abbr:"SMA", grade:"E-9 (special)"},
    {code:"command_sergeant_major", group:"Senior Noncommissioned Officers", en:"Command Sergeant Major", abbr:"CSM", grade:"E-9"},
    {code:"sergeant_major", group:"Senior Noncommissioned Officers", en:"Sergeant Major", abbr:"SGM", grade:"E-9"},
    {code:"first_sergeant", group:"Senior Noncommissioned Officers", en:"First Sergeant", abbr:"1SG", grade:"E-8"},
    {code:"master_sergeant", group:"Senior Noncommissioned Officers", en:"Master Sergeant", abbr:"MSG", grade:"E-8"},
    {code:"sergeant_first_class", group:"Noncommissioned Officers", en:"Sergeant First Class", abbr:"SFC", grade:"E-7"},
    {code:"staff_sergeant", group:"Noncommissioned Officers", en:"Staff Sergeant", abbr:"SSG", grade:"E-6"},
    {code:"sergeant", group:"Noncommissioned Officers", en:"Sergeant", abbr:"SGT", grade:"E-5"},
    {code:"corporal", group:"Noncommissioned Officers", en:"Corporal", abbr:"CPL", grade:"E-4"},
    {code:"specialist", group:"Enlisted personnel", en:"Specialist", abbr:"SPC", grade:"E-4"},
    {code:"private_first_class", group:"Enlisted personnel", en:"Private First Class", abbr:"PFC", grade:"E-3"},
    {code:"private_e2", group:"Enlisted personnel", en:"Private", abbr:"PV2", grade:"E-2"},
    {code:"private_e1", group:"Enlisted personnel", en:"Private", abbr:"PV1", grade:"E-1"}
  ];
  const units = ["Headquarters", "High Command", "Command", "Staff", "Personnel", "Other"];
  const statusLabels = {active:"Active", leave:"On leave", suspended:"Suspended", discharged:"Discharged"};

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  }
  function show(messageText, kind="error") {
    if (!message) return;
    message.textContent = messageText;
    message.className = `form-message ${kind}`;
    message.hidden = false;
  }
  function rankFor(code) { return ranks.find(rank => rank.code === code); }
  function canManageAll() { return broadAdminRoles.includes(currentProfile?.role); }
  function canManageUnit() { return currentProfile?.role === "command"; }
  function canManage() { return canManageRoles.includes(currentProfile?.role); }
  function canReadAll() { return [...canManageRoles, "staff"].includes(currentProfile?.role); }

  function fillRankOptions(select, selected = "", includeSpecial = true) {
    const availableRanks = includeSpecial ? ranks : ranks.filter(rank => !["general_of_the_army", "sergeant_major_of_the_army"].includes(rank.code));
    select.innerHTML = availableRanks.map(rank => `<option value="${rank.code}" ${rank.code===selected?"selected":""}>${rank.en} (${rank.abbr}) — ${rank.grade}</option>`).join("");
  }

  function fillStaticOptions() {
    const rankSelect = form.elements.rank_code;
    fillRankOptions(rankSelect);
    form.elements.unit.innerHTML = units.map(unit => `<option value="${escapeHTML(unit)}">${escapeHTML(unit)}</option>`).join("");
    form.elements.service_status.innerHTML = Object.entries(statusLabels).map(([value,label]) => `<option value="${value}">${label}</option>`).join("");
    const promotionRank = promotionDialog.querySelector('[name="new_rank_code"]');
    fillRankOptions(promotionRank, "", false);
  }

  function canEditRecord(record) {
    if (canManageAll()) return true;
    return canManageUnit() && record.unit === currentProfile.unit;
  }

  function render(records) {
    const query = (searchInput?.value || "").trim().toLowerCase();
    const filtered = records.filter(record => {
      const haystack = [record.full_name, record.service_number, record.unit, rankFor(record.rank_code)?.en, rankFor(record.rank_code)?.fr, record.service_status].join(" ").toLowerCase();
      return haystack.includes(query);
    });
    if (!filtered.length) {
      tableBody.innerHTML = `<tr><td colspan="7" class="empty-state">No personnel records found.</td></tr>`;
      return;
    }
    tableBody.innerHTML = filtered.map(record => {
      const rank = rankFor(record.rank_code);
      const actions = canEditRecord(record)
        ? `<button class="table-action" data-edit="${record.id}">Edit</button><button class="table-action" data-promote="${record.id}">Promote</button>${canManageAll()?`<button class="table-action danger" data-delete="${record.id}">Delete</button>`:""}`
        : `<span class="muted-small">View only</span>`;
      return `<tr>
        <td><strong>${escapeHTML(record.full_name)}</strong><small>${escapeHTML(record.service_number)}</small></td>
        <td>${escapeHTML(rank?.en || record.rank_code)}<small>${escapeHTML(rank ? `${rank.abbr} · ${rank.grade}` : "Legacy rank — review required")}</small></td>
        <td>${escapeHTML(record.unit)}</td>
        <td>${escapeHTML(record.position || "—")}</td>
        <td><span class="service-status ${escapeHTML(record.service_status)}">${escapeHTML(statusLabels[record.service_status] || record.service_status)}</span></td>
        <td>${record.enlistment_date ? new Date(`${record.enlistment_date}T00:00:00`).toLocaleDateString() : "—"}</td>
        <td class="actions-cell">${actions}</td>
      </tr>`;
    }).join("");
  }

  async function loadPersonnel() {
    show("Loading personnel records…", "info");
    let query = supabase.from("personnel").select("id,service_number,full_name,rank_code,unit,position,service_status,enlistment_date,profile_id").order("full_name");
    const {data, error} = await query;
    if (error) throw error;
    personnelRecords = data || [];
    render(personnelRecords);
    show(`${personnelRecords.length} personnel record(s) loaded.`, "success");
    document.querySelector("#total-personnel").textContent = String(personnelRecords.length);
    document.querySelector("#active-personnel").textContent = String(personnelRecords.filter(p=>p.service_status==="active").length);
    document.querySelector("#unit-count").textContent = String(new Set(personnelRecords.map(p=>p.unit)).size);
  }

  function openAddDialog() {
    editingId = null;
    form.reset();
    formTitle.textContent = "Add personnel record";
    fillStaticOptions();
    dialog.showModal();
  }
  function openEditDialog(record) {
    editingId = record.id;
    formTitle.textContent = "Edit personnel record";
    form.elements.service_number.value = record.service_number;
    form.elements.full_name.value = record.full_name;
    form.elements.rank_code.value = record.rank_code;
    form.elements.unit.value = record.unit;
    form.elements.position.value = record.position || "";
    form.elements.service_status.value = record.service_status;
    form.elements.enlistment_date.value = record.enlistment_date || "";
    dialog.showModal();
  }

  async function savePersonnel(event) {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const values = Object.fromEntries(new FormData(form).entries());
      values.service_number = values.service_number.trim();
      values.full_name = values.full_name.trim();
      values.position = values.position.trim() || null;
      values.enlistment_date = values.enlistment_date || null;
      let result;
      if (editingId) {
        result = await supabase.from("personnel").update(values).eq("id", editingId);
      } else {
        result = await supabase.from("personnel").insert(values);
      }
      if (result.error) throw result.error;
      dialog.close();
      show(editingId ? "Personnel record updated." : "Personnel record added.", "success");
      await loadPersonnel();
    } catch (error) {
      show(error.message || "Could not save the personnel record.");
    } finally {
      submit.disabled = false;
    }
  }

  async function openPromotion(record) {
    promotionDialog.querySelector('[name="personnel_id"]').value = record.id;
    promotionDialog.querySelector('[name="new_rank_code"]').value = record.rank_code;
    promotionDialog.querySelector('[name="effective_date"]').value = new Date().toISOString().slice(0,10);
    promotionDialog.querySelector('[name="notes"]').value = "";
    promotionDialog.querySelector("#promotion-person-name").textContent = record.full_name;
    promotionDialog.showModal();
  }

  async function savePromotion(event) {
    event.preventDefault();
    const promotionForm = event.currentTarget;
    const submit = promotionForm.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const values = Object.fromEntries(new FormData(promotionForm).entries());
      const {error} = await supabase.rpc("record_promotion", {
        p_personnel_id: values.personnel_id,
        p_new_rank_code: values.new_rank_code,
        p_effective_date: values.effective_date,
        p_notes: values.notes || null
      });
      if (error) throw error;
      promotionDialog.close();
      show("Promotion recorded and rank updated.", "success");
      await loadPersonnel();
    } catch (error) {
      show(error.message || "Could not record promotion.");
    } finally {
      submit.disabled = false;
    }
  }

  async function handleTableClick(event) {
    const editButton = event.target.closest("[data-edit]");
    const promoteButton = event.target.closest("[data-promote]");
    const deleteButton = event.target.closest("[data-delete]");
    if (editButton) {
      const record = personnelRecords.find(item=>item.id===editButton.dataset.edit);
      if (record) openEditDialog(record);
    }
    if (promoteButton) {
      const record = personnelRecords.find(item=>item.id===promoteButton.dataset.promote);
      if (record) openPromotion(record);
    }
    if (deleteButton) {
      const record = personnelRecords.find(item=>item.id===deleteButton.dataset.delete);
      if (!record || !confirm(`Permanently delete ${record.full_name}'s personnel record? This cannot be undone.`)) return;
      const {error} = await supabase.from("personnel").delete().eq("id", record.id);
      if (error) show(error.message);
      else { show("Personnel record deleted.", "success"); await loadPersonnel(); }
    }
  }

  async function init() {
    if (!window.blocFSupabaseReady || !supabase) {
      show("Supabase is not configured. Add your project URL and publishable key in js/supabase-config.js, then reload this page.");
      return;
    }
    const {data:{session}} = await supabase.auth.getSession();
    if (!session) { window.location.replace("login.html"); return; }
    const {data:profile, error:profileError} = await supabase.from("profiles").select("id,display_name,role,unit").eq("id",session.user.id).single();
    if (profileError) {
      show(`Your account is authenticated, but its BLOC F profile could not be loaded: ${profileError.message}`);
      return;
    }
    currentProfile = profile;
    roleBadge.textContent = profile.role.replaceAll("_"," ").toUpperCase();
    userLabel.textContent = profile.display_name || session.user.email;
    addButton.hidden = !canManage();
    if (!canReadAll() && profile.role !== "personnel") {
      show("Your account does not currently have permission to view the personnel directory.");
      return;
    }
    if (profile.role === "personnel") {
      show("Personnel access is limited to your own linked service record.", "info");
    }
    try { await loadPersonnel(); }
    catch (error) { show(error.message || "Could not load personnel records."); }
  }

  if (form) {
    fillStaticOptions();
    form.addEventListener("submit", savePersonnel);
    promotionDialog.querySelector("form").addEventListener("submit", savePromotion);
    tableBody.addEventListener("click", handleTableClick);
    searchInput.addEventListener("input", ()=>render(personnelRecords));
    addButton.addEventListener("click", openAddDialog);
    document.querySelectorAll("[data-close-dialog]").forEach(button=>button.addEventListener("click",()=>button.closest("dialog").close()));
    init();
  }
})();
