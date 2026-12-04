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
  loadOrganization();
})();
