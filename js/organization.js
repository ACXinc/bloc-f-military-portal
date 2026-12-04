(() => {
  const host = document.querySelector("#organization-tree");
  const expandButton = document.querySelector("#org-expand-all");
  if (!host) return;
  const supabase = window.blocFSupabase;
  const typeOrder = ["headquarters", "command", "division", "regiment", "battalion", "company", "platoon", "other"];
  let allExpanded = true;

  function nodeElement(unit, childrenByParent) {
    const children = childrenByParent.get(unit.id) || [];
    const item = document.createElement("li");
    item.className = `org-tree-item type-${unit.unit_type}`;
    const row = document.createElement("div");
    row.className = "org-unit-row";
    if (children.length) {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "org-unit-toggle";
      toggle.textContent = "−";
      toggle.setAttribute("aria-label", `Collapse ${unit.unit_name}`);
      toggle.setAttribute("aria-expanded", "true");
      row.append(toggle);
      toggle.addEventListener("click", () => {
        const expanded = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", String(!expanded));
        toggle.textContent = expanded ? "+" : "−";
        toggle.setAttribute("aria-label", `${expanded ? "Expand" : "Collapse"} ${unit.unit_name}`);
        const nested = item.querySelector(":scope > .org-tree-children");
        if (nested) nested.hidden = expanded;
      });
    } else {
      const spacer = document.createElement("span");
      spacer.className = "org-unit-spacer";
      row.append(spacer);
    }
    const details = document.createElement("div");
    details.className = "org-unit-details";
    const title = document.createElement("strong");
    title.textContent = unit.unit_name;
    const meta = document.createElement("span");
    meta.textContent = `${unit.unit_code} · ${unit.unit_type.replaceAll("_", " ")}`;
    details.append(title, meta);
    row.append(details);
    const status = document.createElement("span");
    status.className = `org-unit-status ${unit.status}`;
    status.textContent = unit.status;
    row.append(status);
    item.append(row);
    if (unit.description) {
      const description = document.createElement("p");
      description.className = "org-unit-description";
      description.textContent = unit.description;
      item.append(description);
    }
    if (children.length) {
      const list = document.createElement("ul");
      list.className = "org-tree-children";
      children.forEach(child => list.append(nodeElement(child, childrenByParent)));
      item.append(list);
    }
    return item;
  }

  async function loadOrganization() {
    if (!window.blocFSupabaseReady || !supabase) {
      host.textContent = "The organization directory could not connect to Supabase. Check js/supabase-config.js and reload.";
      host.classList.add("org-error");
      return;
    }
    const { data, error } = await supabase.from("units")
      .select("id,unit_code,unit_name,unit_type,parent_unit_id,description,status")
      .eq("status", "active")
      .order("unit_name", { ascending: true });
    if (error) {
      host.textContent = `Could not load the organization: ${error.message}`;
      host.classList.add("org-error");
      return;
    }
    if (!data || data.length === 0) {
      host.textContent = "No organizational units have been added yet.";
      return;
    }
    const byParent = new Map();
    data.forEach(unit => {
      const key = unit.parent_unit_id || "__root__";
      if (!byParent.has(key)) byParent.set(key, []);
      byParent.get(key).push(unit);
    });
    for (const children of byParent.values()) {
      children.sort((a, b) => {
        const typeDifference = typeOrder.indexOf(a.unit_type) - typeOrder.indexOf(b.unit_type);
        return typeDifference || a.unit_name.localeCompare(b.unit_name);
      });
    }
    const roots = byParent.get("__root__") || [];
    const tree = document.createElement("ul");
    tree.className = "org-tree-root";
    roots.forEach(root => tree.append(nodeElement(root, byParent)));
    host.replaceChildren(tree);
    host.dataset.loaded = "true";
    host.querySelectorAll(".org-tree-children").forEach(list => { list.hidden = false; });
  }

  expandButton?.addEventListener("click", () => {
    allExpanded = !allExpanded;
    host.querySelectorAll(".org-tree-item").forEach(item => {
      const nested = item.querySelector(":scope > .org-tree-children");
      const toggle = item.querySelector(":scope > .org-unit-row .org-unit-toggle");
      if (nested && toggle) {
        nested.hidden = !allExpanded;
        toggle.textContent = allExpanded ? "−" : "+";
        toggle.setAttribute("aria-expanded", String(allExpanded));
      }
    });
    expandButton.textContent = allExpanded ? "Collapse all" : "Expand all";
  });
  async function setupCommanderAppointments() {
    const panel = document.querySelector("#unit-appointments");
    if (!panel || !supabase || !window.blocFSupabaseReady) return;
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData?.user) return;

    const { data: profile, error: profileError } = await supabase
      .from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
    if (profileError || profile?.role !== "chief_of_staff") return;

    panel.hidden = false;
    const unitSelect = document.querySelector("#appointment-unit");
    const personnelSelect = document.querySelector("#appointment-personnel");
    const currentCommander = document.querySelector("#current-commander");
    const appointButton = document.querySelector("#appoint-commander");
    const message = document.querySelector("#appointment-message");

    const [unitsResult, personnelResult] = await Promise.all([
      supabase.from("units").select("id,unit_name,unit_code,commander_personnel_id")
        .eq("status", "active").order("unit_name", { ascending: true }),
      supabase.from("personnel").select("id,full_name,service_number,rank_code")
        .eq("service_status", "active").order("full_name", { ascending: true })
    ]);
    if (unitsResult.error || personnelResult.error) {
      message.textContent = `Could not load appointment data: ${(unitsResult.error || personnelResult.error).message}`;
      message.classList.add("error");
      return;
    }

    const units = unitsResult.data || [];
    const personnel = personnelResult.data || [];
    unitSelect.replaceChildren(new Option("Select a unit", ""));
    units.forEach(unit => unitSelect.add(new Option(`${unit.unit_name} (${unit.unit_code})`, unit.id)));
    personnelSelect.replaceChildren(new Option("Select personnel", ""));
    personnel.forEach(member => personnelSelect.add(new Option(
      `${member.full_name} — ${member.rank_code} — ${member.service_number}`, member.id
    )));

    function showCurrentCommander() {
      const unit = units.find(item => item.id === unitSelect.value);
      if (!unit) {
        currentCommander.textContent = "Select a unit to view its current commander.";
        return;
      }
      const commander = personnel.find(item => item.id === unit.commander_personnel_id);
      currentCommander.textContent = commander
        ? `Currently appointed: ${commander.full_name} (${commander.rank_code})`
        : "Currently appointed: No commander assigned.";
      const selected = personnel.find(item => item.id === unit.commander_personnel_id);
      personnelSelect.value = selected ? selected.id : "";
    }
    unitSelect.addEventListener("change", showCurrentCommander);

    appointButton.addEventListener("click", async () => {
      message.classList.remove("error");
      message.textContent = "";
      const unitId = unitSelect.value;
      const personnelId = personnelSelect.value;
      if (!unitId || !personnelId) {
        message.textContent = "Select both a unit and a personnel member.";
        message.classList.add("error");
        return;
      }
      appointButton.disabled = true;
      appointButton.textContent = "Saving appointment…";
      const { error } = await supabase.rpc("appoint_unit_commander", {
        target_unit_id: unitId,
        target_personnel_id: personnelId
      });
      if (error) {
        message.textContent = `Appointment failed: ${error.message}`;
        message.classList.add("error");
      } else {
        const chosen = personnel.find(item => item.id === personnelId);
        const unit = units.find(item => item.id === unitId);
        if (unit) unit.commander_personnel_id = personnelId;
        currentCommander.textContent = `Currently appointed: ${chosen.full_name} (${chosen.rank_code})`;
        message.textContent = `Commander successfully appointed to ${unit.unit_name}.`;
      }
      appointButton.disabled = false;
      appointButton.textContent = "Save commander appointment";
    });
  }


  async function setupLeadershipAppointments() {
    const panel = document.querySelector("#leadership-appointments");
    if (!panel || !supabase || !window.blocFSupabaseReady) return;
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData?.user) return;
    const { data: profile, error: profileError } = await supabase
      .from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
    if (profileError || profile?.role !== "chief_of_staff") return;

    panel.hidden = false;
    const positionSelect = document.querySelector("#leadership-position");
    const customWrap = document.querySelector("#custom-position-wrap");
    const customTitle = document.querySelector("#custom-position-title");
    const unitSelect = document.querySelector("#leadership-unit");
    const personnelSelect = document.querySelector("#leadership-personnel");
    const notes = document.querySelector("#leadership-notes");
    const saveButton = document.querySelector("#save-leadership-appointment");
    const message = document.querySelector("#leadership-appointment-message");
    const list = document.querySelector("#leadership-appointment-list");

    const [unitsResult, personnelResult] = await Promise.all([
      supabase.from("units").select("id,unit_name,unit_code").eq("status", "active").order("unit_name"),
      supabase.from("personnel").select("id,full_name,service_number,rank_code").eq("service_status", "active").order("full_name")
    ]);
    if (unitsResult.error || personnelResult.error) {
      message.textContent = `Could not load appointment options: ${(unitsResult.error || personnelResult.error).message}`;
      message.classList.add("error");
      return;
    }
    const units = unitsResult.data || [];
    const personnel = personnelResult.data || [];
    units.forEach(unit => unitSelect.add(new Option(`${unit.unit_name} (${unit.unit_code})`, unit.id)));
    personnelSelect.replaceChildren(new Option("Select personnel", ""));
    personnel.forEach(person => personnelSelect.add(new Option(`${person.full_name} — ${person.rank_code} — ${person.service_number}`, person.id)));

    positionSelect.addEventListener("change", () => {
      customWrap.hidden = !positionSelect.value.startsWith("CUSTOM_POSITION|");
    });

    async function refreshAppointments() {
      list.textContent = "Loading appointments…";
      const { data, error } = await supabase.from("leadership_appointments")
        .select("id,position_code,position_title,appointment_date,notes,personnel(full_name,rank_code,service_number),units(unit_name,unit_code)")
        .eq("status", "active").order("position_title", { ascending: true });
      if (error) {
        list.textContent = `Could not load appointments: ${error.message}`;
        return;
      }
      if (!data?.length) {
        list.textContent = "No leadership or staff appointments have been recorded yet.";
        return;
      }
      const table = document.createElement("div");
      table.className = "org-appointment-records";
      data.forEach(record => {
        const card = document.createElement("article");
        card.className = "org-appointment-record";
        const heading = document.createElement("strong");
        heading.textContent = record.position_title;
        const holder = document.createElement("span");
        const person = record.personnel;
        holder.textContent = person ? `${person.full_name} — ${person.rank_code} (${person.service_number})` : "Personnel record unavailable";
        const unit = document.createElement("small");
        unit.textContent = record.units ? `${record.units.unit_name} (${record.units.unit_code})` : "Headquarters-wide";
        const date = document.createElement("small");
        date.textContent = `Appointed: ${record.appointment_date}`;
        card.append(heading, holder, unit, date);
        if (record.notes) {
          const note = document.createElement("small");
          note.textContent = `Notes: ${record.notes}`;
          card.append(note);
        }
        table.append(card);
      });
      list.replaceChildren(table);
    }

    saveButton.addEventListener("click", async () => {
      message.classList.remove("error");
      message.textContent = "";
      const selectedPosition = positionSelect.value.split("|");
      const positionCode = selectedPosition[0];
      let positionTitle = selectedPosition[1];
      if (positionCode === "CUSTOM_POSITION") positionTitle = customTitle.value.trim();
      if (!positionTitle || !personnelSelect.value) {
        message.textContent = "Enter a position title and select personnel.";
        message.classList.add("error");
        return;
      }
      saveButton.disabled = true;
      saveButton.textContent = "Saving appointment…";
      const { error } = await supabase.rpc("appoint_leadership_position", {
        target_position_code: positionCode === "CUSTOM_POSITION" ? `CUSTOM_${positionTitle.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "")}` : positionCode,
        target_position_title: positionTitle,
        target_personnel_id: personnelSelect.value,
        target_unit_id: unitSelect.value || null,
        appointment_notes: notes.value.trim() || null
      });
      if (error) {
        message.textContent = `Appointment failed: ${error.message}`;
        message.classList.add("error");
      } else {
        message.textContent = `${positionTitle} successfully appointed.`;
        customTitle.value = "";
        notes.value = "";
        await refreshAppointments();
      }
      saveButton.disabled = false;
      saveButton.textContent = "Save leadership appointment";
    });
    await refreshAppointments();
  }

  loadOrganization();
  setupCommanderAppointments().catch(error => console.error("Commander appointment setup failed:", error));
  setupLeadershipAppointments().catch(error => console.error("Leadership appointment setup failed:", error));
})();
