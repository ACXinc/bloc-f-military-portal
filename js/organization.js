(() => {
  const host = document.querySelector("#organization-tree");
  const status = document.querySelector("#organization-status");
  if (!host) return;
  const supabase = window.blocFSupabase;
  const logoByCode = {
    "BF-1IU": "1IU", "BF-2SFU": "2SF", "BF-1IDIV": "ID", "BF-1FD": "FD",
    "BF-3SD": "3SD", "BF-MAIN-BN": "MB", "BF-ALPHA-BN": "A", "BF-BETA-BN": "B", "BF-DELTA-BN": "D"
  };
  const typeLabels = { headquarters: "Headquarters", command: "Unit", division: "Division", regiment: "Regiment", battalion: "Battalion", company: "Company", platoon: "Platoon", other: "Formation" };

  function setStatus(message, kind = "info") {
    status.textContent = message;
    status.className = `org-status ${kind}`;
  }

  function commanderText(commander) {
    if (!commander) return "Commander not yet appointed";
    const rank = commander.rank_code ? `${commander.rank_code} · ` : "";
    return `${rank}${commander.full_name}`;
  }

  function makeNode(unit, childrenByParent, depth = 0) {
    const children = childrenByParent.get(unit.id) || [];
    const card = document.createElement("article");
    card.className = `org-node org-node-${unit.unit_type}`;
    card.dataset.unitId = unit.id;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "org-node-main";
    button.setAttribute("aria-expanded", "false");
    button.disabled = children.length === 0;
    const logo = document.createElement("span");
    logo.className = "org-node-logo";
    const img = document.createElement("img");
    img.src = `assets/unit-logos/${encodeURIComponent(unit.unit_code)}.svg`;
    img.alt = `${unit.unit_name} logo`;
    img.onerror = () => { logo.textContent = logoByCode[unit.unit_code] || unit.unit_name.slice(0, 3).toUpperCase(); };
    logo.append(img);
    const info = document.createElement("span");
    info.className = "org-node-info";
    const name = document.createElement("strong");
    name.textContent = unit.unit_name;
    const meta = document.createElement("small");
    meta.textContent = `${typeLabels[unit.unit_type] || "Formation"} · ${unit.unit_code}`;
    info.append(name, meta);
    const commander = document.createElement("span");
    commander.className = "org-node-commander";
    const commanderLabel = document.createElement("small");
    commanderLabel.textContent = "COMMANDED BY";
    const commanderName = document.createElement("strong");
    commanderName.textContent = commanderText(unit.commander);
    commander.append(commanderLabel, commanderName);
    const action = document.createElement("span");
    action.className = "org-node-action";
    action.textContent = children.length ? `VIEW ${children.length} ${children.length === 1 ? "FORMATION" : "FORMATIONS"}  +` : "LOWEST LEVEL";
    button.append(logo, info, commander, action);
    card.append(button);
    if (unit.description) {
      const desc = document.createElement("p");
      desc.className = "org-node-description";
      desc.textContent = unit.description;
      card.append(desc);
    }
    if (children.length) {
      const childWrap = document.createElement("div");
      childWrap.className = "org-node-children";
      childWrap.hidden = true;
      children.forEach(child => childWrap.append(makeNode(child, childrenByParent, depth + 1)));
      button.addEventListener("click", () => {
        const expanded = button.getAttribute("aria-expanded") === "true";
        button.setAttribute("aria-expanded", String(!expanded));
        childWrap.hidden = expanded;
        action.textContent = expanded ? `VIEW ${children.length} ${children.length === 1 ? "FORMATION" : "FORMATIONS"}  +` : "HIDE FORMATIONS  −";
        card.classList.toggle("is-expanded", !expanded);
      });
      card.append(childWrap);
    }
    return card;
  }

  async function loadOrganization() {
    if (!window.blocFSupabaseReady || !supabase) {
      setStatus("The command directory cannot connect to Supabase. Check js/supabase-config.js and reload.", "error");
      host.textContent = "Supabase connection is unavailable.";
      return;
    }
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session) {
      setStatus("Sign in with an authorized BLOC F account to view the live command directory.", "warning");
      host.textContent = "Please sign in, then return to the Organization page.";
      return;
    }
    const { data, error } = await supabase.rpc("get_blocf_organization_directory");
    if (error) {
      setStatus(`Could not load the command directory: ${error.message}`, "error");
      host.textContent = "The organization directory could not be loaded.";
      return;
    }
    const chief = data?.chief_of_staff;
    const chiefCount = Number(data?.chief_of_staff_count || 0);
    const chiefName = document.querySelector("#chief-of-staff-name");
    const chiefRank = document.querySelector("#chief-of-staff-rank");
    const chiefWarning = document.querySelector("#chief-of-staff-warning");
    if (chiefCount === 1 && chief) {
      chiefName.textContent = chief.full_name || chief.display_name || "Chief of Staff";
      chiefRank.textContent = chief.rank_code ? `${chief.rank_code} · ${chief.position || "Chief of Staff"}` : (chief.position || "Chief of Staff");
    } else if (chiefCount === 0) {
      chiefName.textContent = "No Chief of Staff appointed";
      chiefRank.textContent = "Headquarters command vacancy";
      chiefWarning.hidden = false;
      chiefWarning.textContent = "The database currently has no profile assigned the Chief of Staff role.";
    } else {
      chiefName.textContent = "Command assignment needs review";
      chiefRank.textContent = "Multiple Chief of Staff profiles detected";
      chiefWarning.hidden = false;
      chiefWarning.textContent = "More than one Chief of Staff profile was returned. Contact the system administrator to review the records.";
    }

    const units = Array.isArray(data?.units) ? data.units : [];
    if (!units.length) {
      host.textContent = "No active formations are available.";
      setStatus("Connected · No active formations found", "warning");
      return;
    }
    const byParent = new Map();
    units.forEach(unit => {
      const key = unit.parent_unit_id || "__root__";
      if (!byParent.has(key)) byParent.set(key, []);
      byParent.get(key).push(unit);
    });
    const order = ["headquarters", "command", "division", "regiment", "battalion", "company", "platoon", "other"];
    for (const children of byParent.values()) {
      children.sort((a, b) => order.indexOf(a.unit_type) - order.indexOf(b.unit_type) || a.unit_name.localeCompare(b.unit_name));
    }
    const roots = byParent.get("__root__") || [];
    // Headquarters is already presented in the large crest panel above.
    // Render its direct children as the first visible formations to avoid
    // repeating the HQ card inside the hierarchy.
    const headquarters = roots.find(unit =>
      unit.unit_type === "headquarters" || unit.unit_code === "BF-HQ"
    );
    const firstLevel = headquarters
      ? (byParent.get(headquarters.id) || [])
      : roots;
    host.replaceChildren();
    firstLevel.forEach(unit => host.append(makeNode(unit, byParent)));
    setStatus(`LIVE DIRECTORY · ${units.length} ACTIVE FORMATIONS · SELECT A FORMATION TO EXPAND`, "success");
  }

  loadOrganization().catch(error => {
    console.error("Organization directory failed:", error);
    setStatus(error.message || "Unexpected error loading organization directory.", "error");
  });
})();
