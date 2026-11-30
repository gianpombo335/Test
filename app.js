(() => {
  "use strict";

  const STORAGE_KEY = "stockroom-inventory-v1";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const now = Date.now();

  const seedItems = [
    { id: "p-001", name: "Everyday notebook", sku: "NOTE-001", category: "Stationery", unit: "pcs", cost: 8.5, reorder: 12, reserved: 2, locations: { "Main warehouse": 28, "Showroom": 7 }, swatch: "lavender" },
    { id: "p-002", name: "Arc desk lamp", sku: "LAMP-014", category: "Lighting", unit: "pcs", cost: 64, reorder: 8, reserved: 1, locations: { "Main warehouse": 14, "Showroom": 3 }, swatch: "peach" },
    { id: "p-003", name: "Studio headphones", sku: "AUD-032", category: "Electronics", unit: "pcs", cost: 89, reorder: 6, reserved: 0, locations: { "Main warehouse": 4, "Showroom": 1 }, swatch: "blue" },
    { id: "p-004", name: "Canvas tote", sku: "BAG-008", category: "Accessories", unit: "pcs", cost: 18, reorder: 10, reserved: 3, locations: { "Main warehouse": 3, "Showroom": 2 }, swatch: "mint" },
    { id: "p-005", name: "Oak monitor stand", sku: "DSK-021", category: "Furniture", unit: "pcs", cost: 42, reorder: 5, reserved: 0, locations: { "Main warehouse": 11, "Showroom": 2 }, swatch: "sand" },
    { id: "p-006", name: "Cable organizer set", sku: "ORG-006", category: "Accessories", unit: "sets", cost: 12, reorder: 8, reserved: 0, locations: { "Main warehouse": 0, "Showroom": 0 }, swatch: "rose" },
    { id: "p-007", name: "Mechanical keyboard", sku: "KEY-019", category: "Electronics", unit: "pcs", cost: 112, reorder: 4, reserved: 1, locations: { "Main warehouse": 19, "Showroom": 2 }, swatch: "blue" },
    { id: "p-008", name: "Eames task chair", sku: "CHR-003", category: "Furniture", unit: "pcs", cost: 235, reorder: 3, reserved: 1, locations: { "Main warehouse": 8, "Showroom": 1 }, swatch: "sand" },
  ];

  const seedMovements = [
    { id: "m-1", itemId: "p-002", type: "Received", quantity: 12, location: "Main warehouse", user: "AM", userName: "Alex Morgan", note: "Purchase order #PO-1048", time: now - 18 * 60_000 },
    { id: "m-2", itemId: "p-001", type: "Removed", quantity: 3, location: "Showroom", user: "JD", userName: "Jordan Davis", note: "Customer order", time: now - 54 * 60_000 },
    { id: "m-3", itemId: "p-007", type: "Transferred", quantity: 4, location: "Main warehouse → Showroom", user: "SL", userName: "Sam Lee", note: "Restock display", time: now - 2.1 * 60 * 60_000 },
    { id: "m-4", itemId: "p-005", type: "Adjusted", quantity: 13, location: "Main warehouse", user: "JD", userName: "Jordan Davis", note: "Cycle count", time: now - 4.5 * 60 * 60_000 },
    { id: "m-5", itemId: "p-004", type: "Removed", quantity: 2, location: "Main warehouse", user: "AM", userName: "Alex Morgan", note: "Online order", time: now - 1.2 * 24 * 60 * 60_000 },
  ];

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && Array.isArray(saved.items) && Array.isArray(saved.movements) && Array.isArray(saved.locations)) return saved;
    } catch { /* Start fresh if saved data is malformed. */ }
    return { items: seedItems, movements: seedMovements, locations: ["Main warehouse", "Showroom"] };
  }

  const state = loadState();
  let currentView = "overview";
  let activeLocation = "all";
  let searchTerm = "";

  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
  const totalFor = (item) => Object.values(item.locations || {}).reduce((sum, quantity) => sum + (Number(quantity) || 0), 0);
  const availableFor = (item) => Math.max(0, totalFor(item) - (Number(item.reserved) || 0));
  const statusFor = (item) => {
    const quantity = availableFor(item);
    if (quantity <= 0) return "Out of stock";
    if (quantity <= Number(item.reorder || 0)) return "Low stock";
    return "In stock";
  };
  const money = (amount) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount || 0);
  const number = (amount) => new Intl.NumberFormat("en-US").format(amount || 0);
  const initials = (name) => String(name || "?").split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const swatches = {
    lavender: "background:#f0edf8;color:#8276a8",
    peach: "background:#fbf0e7;color:#c0875f",
    blue: "background:#eaf0f7;color:#718bab",
    mint: "background:#eaf4ee;color:#639276",
    sand: "background:#f4efe8;color:#a18461",
    rose: "background:#f8ecee;color:#b87f87",
  };
  const swatchFor = (item) => swatches[item.swatch] || swatches.mint;
  const itemSwatch = (item, className = "product-swatch") => `<span class="${className}" style="${swatchFor(item)}">${escapeHTML(initials(item.name))}</span>`;
  const findItem = (id) => state.items.find((item) => item.id === id);

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      toast("This browser couldn’t save changes locally.");
    }
    renderAll();
  }

  function toast(message) {
    const region = $("#toast-region");
    const node = document.createElement("div");
    node.className = "toast";
    node.innerHTML = `<span class="toast-icon">✓</span><span>${escapeHTML(message)}</span>`;
    region.append(node);
    window.setTimeout(() => node.remove(), 3300);
  }

  function activityLabel(movement) {
    if (movement.type === "Received") return `<span class="change-in">+${number(movement.quantity)}</span> received`;
    if (movement.type === "Removed") return `<span class="change-out">−${number(movement.quantity)}</span> removed`;
    if (movement.type === "Transferred") return `<span class="change-in">${number(movement.quantity)} moved</span>`;
    if (movement.type === "Reserved") return `<span class="change-out">−${number(movement.quantity)}</span> reserved`;
    if (movement.type === "Released") return `<span class="change-in">+${number(movement.quantity)}</span> reservation released`;
    if (movement.type === "Updated") return "Product details updated";
    return `Count set to <strong>${number(movement.quantity)}</strong>`;
  }

  function relativeTime(timestamp) {
    const elapsed = Math.max(0, Date.now() - timestamp);
    if (elapsed < 60 * 60_000) return `${Math.max(1, Math.floor(elapsed / 60_000))} min ago`;
    if (elapsed < 24 * 60 * 60_000) return `${Math.floor(elapsed / (60 * 60_000))} hr${Math.floor(elapsed / (60 * 60_000)) === 1 ? "" : "s"} ago`;
    if (elapsed < 7 * 24 * 60 * 60_000) return `${Math.floor(elapsed / (24 * 60 * 60_000))} day${Math.floor(elapsed / (24 * 60 * 60_000)) === 1 ? "" : "s"} ago`;
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(timestamp);
  }

  function renderLocations() {
    $("#location-list").innerHTML = state.locations.map((location) =>
      `<button class="location-link" data-location="${escapeHTML(location)}"><i class="location-dot"></i><span>${escapeHTML(location)}</span></button>`
    ).join("");
    const options = state.locations.map((location) => `<option value="${escapeHTML(location)}">${escapeHTML(location)}</option>`).join("");
    $("#item-location").innerHTML = options;
    $("#movement-location").innerHTML = options;
    $("#transfer-destination").innerHTML = options;
    $("#location-filter").innerHTML = `<option value="all">All locations</option>${options}`;
    $("#location-filter").value = activeLocation;
  }

  function renderCategories() {
    const categories = [...new Set(state.items.map((item) => item.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const selectedCategory = $("#category-filter").value;
    $("#category-filter").innerHTML = `<option value="all">All categories</option>${categories.map((category) => `<option value="${escapeHTML(category)}">${escapeHTML(category)}</option>`).join("")}`;
    $("#category-filter").value = categories.includes(selectedCategory) ? selectedCategory : "all";
    $("#category-options").innerHTML = categories.map((category) => `<option value="${escapeHTML(category)}"></option>`).join("");
  }

  function renderStats() {
    const totalUnits = state.items.reduce((sum, item) => sum + totalFor(item), 0);
    const stockValue = state.items.reduce((sum, item) => sum + totalFor(item) * Number(item.cost || 0), 0);
    const alerts = state.items.filter((item) => statusFor(item) !== "In stock").length;
    $("#stat-products").textContent = number(state.items.length);
    $("#stat-units").textContent = number(totalUnits);
    $("#stat-value").textContent = money(stockValue);
    $("#stat-alerts").textContent = number(alerts);
    $("#nav-count").textContent = number(state.items.length);
    $("#attention-count").textContent = number(state.items.filter((item) => statusFor(item) !== "In stock").length);
    $("#report-value").textContent = money(stockValue);
    $("#report-average").textContent = money(state.items.length ? stockValue / state.items.length : 0);
    $("#report-low").textContent = number(state.items.filter((item) => statusFor(item) !== "In stock").length);
  }

  function renderAttention() {
    const low = state.items.filter((item) => statusFor(item) !== "In stock").sort((a, b) => availableFor(a) - availableFor(b));
    const list = $("#attention-list");
    if (!low.length) {
      list.innerHTML = `<div class="attention-empty">Everything looks healthy.<span>No products need a restock right now.</span></div>`;
      return;
    }
    list.innerHTML = low.slice(0, 3).map((item) => `<div class="attention-item">
      ${itemSwatch(item)}
      <div class="attention-copy"><strong>${escapeHTML(item.name)}</strong><small>${escapeHTML(item.sku)} · Reorder at ${number(item.reorder)}</small></div>
      <span class="stock-pill">${number(availableFor(item))} left</span>
    </div>`).join("");
  }

  function renderChart() {
    const incoming = [56, 80, 62, 94, 73, 46, 58];
    const outgoing = [40, 54, 45, 68, 51, 35, 42];
    $("#chart-columns").innerHTML = incoming.map((value, index) => `<div class="chart-day" aria-label="${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][index]}: ${value} units in, ${outgoing[index]} out"><i class="chart-bar previous" style="height:${Math.max(5, outgoing[index] / 120 * 100)}%"></i><i class="chart-bar" style="height:${Math.max(5, value / 120 * 100)}%"></i></div>`).join("");
  }

  function activityRow(movement) {
    const item = findItem(movement.itemId);
    if (!item) return "";
    return `<tr>
      <td><div class="item-cell">${itemSwatch(item)}<span class="item-copy"><strong>${escapeHTML(item.name)}</strong><small>${escapeHTML(item.sku)}</small></span></div></td>
      <td class="activity-change">${activityLabel(movement)}${movement.note ? `<small class="activity-note"> · ${escapeHTML(movement.note)}</small>` : ""}</td>
      <td>${escapeHTML(movement.location)}</td>
      <td><span class="person-cell"><i class="mini-avatar">${escapeHTML(movement.user || "JD")}</i>${escapeHTML(movement.userName || "Jordan Davis")}</span></td>
      <td>${relativeTime(movement.time)}</td>
    </tr>`;
  }

  function renderActivity() {
    const sorted = [...state.movements].sort((a, b) => b.time - a.time);
    $("#recent-activity").innerHTML = sorted.slice(0, 4).map(activityRow).join("") || `<tr><td colspan="5" class="empty-cell">No stock activity yet.</td></tr>`;
    $("#all-activity").innerHTML = sorted.map(activityRow).join("");
    $("#activity-total").textContent = `${number(sorted.length)} event${sorted.length === 1 ? "" : "s"}`;
    $("#empty-activity").classList.toggle("hidden", sorted.length > 0);
    $(".full-activity-table").classList.toggle("hidden", sorted.length === 0);
  }

  function renderInventory() {
    const query = `${$("#inventory-search").value || ""} ${searchTerm}`.trim().toLowerCase();
    const category = $("#category-filter").value;
    const location = $("#location-filter").value;
    const status = $("#status-filter").value;
    const filtered = state.items.filter((item) => {
      const matchesQuery = !query || [item.name, item.sku, item.category].some((value) => String(value || "").toLowerCase().includes(query));
      const matchesCategory = category === "all" || item.category === category;
      const matchesLocation = location === "all" || (Number(item.locations?.[location]) || 0) > 0;
      const matchesStatus = status === "all" || statusFor(item) === status;
      return matchesQuery && matchesCategory && matchesLocation && matchesStatus;
    }).sort((a, b) => a.name.localeCompare(b.name));
    $("#inventory-result-count").textContent = `${filtered.length} product${filtered.length === 1 ? "" : "s"}`;
    $("#pagination-copy").textContent = filtered.length ? `Showing ${filtered.length} of ${state.items.length} products` : "Showing 0 products";
    $("#inventory-rows").innerHTML = filtered.map((item) => {
      const locations = Object.entries(item.locations || {}).filter(([, quantity]) => Number(quantity) > 0);
      const locationLabel = locations.length ? locations.map(([name]) => name).join(", ") : "—";
      const statusClass = statusFor(item).toLowerCase().replaceAll(" ", "-");
      return `<tr>
        <td class="checkbox-cell"><input type="checkbox" class="row-checkbox" data-item-id="${escapeHTML(item.id)}" aria-label="Select ${escapeHTML(item.name)}" /></td>
        <td><div class="product-main-cell">${itemSwatch(item)}<span><strong>${escapeHTML(item.name)}</strong><small>${number(item.reserved || 0)} reserved</small></span></div></td>
        <td class="sku-cell">${escapeHTML(item.sku)}</td>
        <td><span class="category-chip">${escapeHTML(item.category || "Uncategorized")}</span></td>
        <td>${escapeHTML(locationLabel)}</td>
        <td class="quantity-cell">${number(availableFor(item))} <small>${escapeHTML(item.unit || "pcs")}</small></td>
        <td><span class="status-badge status-${statusClass}">${escapeHTML(statusFor(item))}</span></td>
        <td><button class="row-action" data-edit-item="${escapeHTML(item.id)}" aria-label="Edit ${escapeHTML(item.name)}"><svg viewBox="0 0 24 24"><path d="m15 5 4 4M4 20l4-.8L19 8a2.8 2.8 0 0 0-4-4L4 15l-1 5Z"/></svg></button></td>
      </tr>`;
    }).join("");
    const empty = filtered.length === 0;
    $("#empty-inventory").classList.toggle("hidden", !empty);
    $(".inventory-table").classList.toggle("hidden", empty);
    $(".table-pagination").classList.toggle("hidden", empty);
    $("#select-all").checked = false;
    $("#bulk-actions").classList.add("hidden");
  }

  function renderReports() {
    const totals = new Map();
    state.items.forEach((item) => totals.set(item.category || "Uncategorized", (totals.get(item.category || "Uncategorized") || 0) + availableFor(item)));
    const rows = [...totals.entries()].sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...rows.map(([, value]) => value));
    $("#category-report").innerHTML = rows.length ? rows.map(([category, quantity]) => `<div class="category-row"><span>${escapeHTML(category)}</span><div class="category-track"><div class="category-fill" style="width:${quantity / max * 100}%"></div></div><span class="category-count">${number(quantity)} units</span></div>`).join("") : `<span class="empty-report">Add products to see your category breakdown.</span>`;
    const counts = {
      "In stock": state.items.filter((item) => statusFor(item) === "In stock").length,
      "Low stock": state.items.filter((item) => statusFor(item) === "Low stock").length,
      "Out of stock": state.items.filter((item) => statusFor(item) === "Out of stock").length,
    };
    $("#health-breakdown").innerHTML = `<div class="health-item"><i></i><div><strong>${number(counts["In stock"])}</strong><span>Healthy stock</span></div></div><div class="health-item low"><i></i><div><strong>${number(counts["Low stock"])}</strong><span>Low stock</span></div></div><div class="health-item out"><i></i><div><strong>${number(counts["Out of stock"])}</strong><span>Out of stock</span></div></div>`;
  }

  function renderAll() {
    renderLocations();
    renderCategories();
    renderStats();
    renderAttention();
    renderChart();
    renderActivity();
    renderInventory();
    renderReports();
  }

  function navigate(view) {
    if (!$("#view-" + view)) return;
    currentView = view;
    $$(".view").forEach((node) => node.classList.toggle("active", node.id === `view-${view}`));
    $$(".nav-item").forEach((node) => node.classList.toggle("active", node.dataset.view === view));
    $("#breadcrumb-current").textContent = ({ overview: "Overview", inventory: "Inventory", activity: "Activity", reports: "Reports" })[view] || "Overview";
    if (view === "inventory") renderInventory();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openItemDialog(item = null) {
    const form = $("#item-form");
    form.reset();
    $("#item-id").value = item?.id || "";
    $("#item-dialog-title").textContent = item ? "Edit product" : "Add a product";
    $("#save-item-button").textContent = item ? "Save changes" : "Add product";
    $("#item-name").value = item?.name || "";
    $("#item-sku").value = item?.sku || "";
    $("#item-category").value = item?.category || "";
    $("#item-quantity").value = item ? totalFor(item) : 0;
    $("#item-reorder").value = item?.reorder ?? 5;
    $("#item-cost").value = item?.cost ?? 0;
    $("#item-location").value = item ? (Object.keys(item.locations || {}).find((key) => Number(item.locations[key]) > 0) || state.locations[0]) : state.locations[0];
    $("#item-quantity-wrap")?.classList.toggle("hidden", Boolean(item));
    $("#item-location-wrap")?.classList.toggle("hidden", Boolean(item));
    $("#item-dialog").showModal();
    $("#item-name").focus();
  }

  function syncMovementForm() {
    const type = $("#movement-type").value;
    const quantityLabels = {
      Adjusted: "New quantity",
      Transferred: "Quantity to move",
      Reserved: "Quantity to reserve",
      Released: "Quantity to release",
      Removed: "Quantity to remove",
      Received: "Quantity to receive",
    };
    $("#movement-quantity-label").textContent = quantityLabels[type];
    $("#movement-location-label").textContent = type === "Transferred" ? "Move from" : (type === "Reserved" || type === "Released") ? "Reservation scope" : "Location";
    $("#transfer-destination-wrap").classList.toggle("hidden", type !== "Transferred");
    $("#movement-quantity").min = type === "Adjusted" ? "0" : "1";
    $("#movement-location").disabled = type === "Reserved" || type === "Released";
    const item = findItem($("#movement-item").value);
    if (item) {
      const source = $("#movement-location").value;
      const destination = $("#transfer-destination");
      if (type === "Transferred" && destination.value === source) {
        destination.value = state.locations.find((location) => location !== source) || source;
      }
    }
  }

  function openMovementDialog() {
    if (!state.items.length) {
      toast("Add a product before recording stock.");
      openItemDialog();
      return;
    }
    $("#movement-form").reset();
    $("#movement-item").innerHTML = state.items.slice().sort((a, b) => a.name.localeCompare(b.name)).map((item) => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)} · ${escapeHTML(item.sku)}</option>`).join("");
    $("#movement-quantity").value = "";
    $("#movement-location").value = state.locations[0];
    $("#movement-type").value = "Received";
    const selectedItem = findItem($("#movement-item").value);
    const firstStockLocation = Object.keys(selectedItem?.locations || {}).find((key) => Number(selectedItem.locations[key]) > 0);
    if (firstStockLocation) $("#movement-location").value = firstStockLocation;
    syncMovementForm();
    $("#movement-dialog").showModal();
    $("#movement-item").focus();
  }

  function dateText(timestamp) {
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(timestamp);
  }

  function exportCSV(sourceItems = state.items) {
    const rows = [["Product", "SKU", "Category", "Location", "On hand", "Reserved", "Available", "Reorder point", "Unit cost", "Stock value", "Status"]];
    sourceItems.forEach((item) => {
      const locations = Object.keys(item.locations || {});
      if (!locations.length) locations.push("");
      let reservedRemaining = Number(item.reserved) || 0;
      locations.forEach((location) => {
        const onHand = Number(item.locations?.[location]) || 0;
        const reserved = Math.min(onHand, reservedRemaining);
        reservedRemaining -= reserved;
        rows.push([item.name, item.sku, item.category, location, onHand, reserved, onHand - reserved, item.reorder, Number(item.cost || 0).toFixed(2), (onHand * Number(item.cost || 0)).toFixed(2), statusFor(item)]);
      });
    });
    const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    const exportKind = sourceItems.length === state.items.length ? "inventory" : "selected-products";
    link.download = `stockroom-${exportKind}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast("Your inventory CSV is ready.");
  }

  function bindEvents() {
    $$(".nav-item").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.view)));
    $$("[data-view-link]").forEach((button) => button.addEventListener("click", (event) => {
      event.preventDefault();
      navigate(button.dataset.viewLink);
    }));
    $("#new-item").addEventListener("click", () => openItemDialog());
    $$("[data-open-movement]").forEach((button) => button.addEventListener("click", openMovementDialog));
    $$("[data-close-dialog]").forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));
    $("#item-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const id = $("#item-id").value;
      const name = $("#item-name").value.trim();
      const sku = $("#item-sku").value.trim();
      if (state.items.some((item) => item.sku.toLowerCase() === sku.toLowerCase() && item.id !== id)) {
        $("#item-sku").setCustomValidity("That SKU is already in use.");
        $("#item-sku").reportValidity();
        $("#item-sku").setCustomValidity("");
        return;
      }
      const item = id ? findItem(id) : null;
      if (item) {
        Object.assign(item, {
          name,
          sku,
          category: $("#item-category").value.trim() || "Uncategorized",
          reorder: Number($("#item-reorder").value) || 0,
          cost: Number($("#item-cost").value) || 0,
        });
        state.movements.unshift({ id: crypto.randomUUID(), itemId: item.id, type: "Updated", quantity: totalFor(item), location: "Product details", user: "JD", userName: "Jordan Davis", note: "Product information edited", time: Date.now() });
        toast("Product details updated.");
      } else {
        const category = $("#item-category").value.trim() || "Uncategorized";
        const quantity = Math.max(0, Number($("#item-quantity").value) || 0);
        const location = $("#item-location").value || state.locations[0];
        const created = {
          id: crypto.randomUUID(), name, sku, category, unit: "pcs",
          cost: Number($("#item-cost").value) || 0,
          reorder: Number($("#item-reorder").value) || 0,
          reserved: 0, locations: { [location]: quantity }, swatch: "mint",
        };
        state.items.push(created);
        if (quantity > 0) state.movements.unshift({ id: crypto.randomUUID(), itemId: created.id, type: "Received", quantity, location, user: "JD", userName: "Jordan Davis", note: "Opening stock", time: Date.now() });
        toast("Product added to your inventory.");
      }
      $("#item-dialog").close();
      persist();
    });
    $("#item-sku").addEventListener("input", () => $("#item-sku").setCustomValidity(""));

    $("#movement-item").addEventListener("change", () => {
      const item = findItem($("#movement-item").value);
      const firstStockLocation = Object.keys(item?.locations || {}).find((key) => Number(item.locations[key]) > 0);
      $("#movement-location").value = firstStockLocation || state.locations[0];
      syncMovementForm();
    });
    $("#movement-type").addEventListener("change", syncMovementForm);
    $("#movement-location").addEventListener("change", syncMovementForm);
    $("#movement-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const item = findItem($("#movement-item").value);
      const type = $("#movement-type").value;
      const quantity = Number($("#movement-quantity").value);
      const location = $("#movement-location").value;
      const destination = $("#transfer-destination").value;
      if (!item || !Number.isFinite(quantity) || quantity < 0 || (type !== "Adjusted" && quantity < 1)) return;
      item.locations ||= {};
      const current = Number(item.locations[location]) || 0;
      if ((type === "Removed" && quantity > availableFor(item)) || (type === "Transferred" && quantity > current)) {
        const available = type === "Removed" ? availableFor(item) : current;
        $("#movement-quantity").setCustomValidity(`Only ${available} ${item.unit || "units"} ${type === "Removed" ? "are available to remove" : `are available at ${location}`}.`);
        $("#movement-quantity").reportValidity();
        $("#movement-quantity").setCustomValidity("");
        return;
      }
      if (type === "Reserved" && quantity > availableFor(item)) {
        $("#movement-quantity").setCustomValidity(`Only ${availableFor(item)} ${item.unit || "units"} are available to reserve.`);
        $("#movement-quantity").reportValidity();
        $("#movement-quantity").setCustomValidity("");
        return;
      }
      if (type === "Released" && quantity > Number(item.reserved || 0)) {
        $("#movement-quantity").setCustomValidity(`Only ${Number(item.reserved || 0)} ${item.unit || "units"} are currently reserved.`);
        $("#movement-quantity").reportValidity();
        $("#movement-quantity").setCustomValidity("");
        return;
      }
      if (type === "Adjusted" && totalFor(item) - current + quantity < Number(item.reserved || 0)) {
        $("#movement-quantity").setCustomValidity(`On-hand stock can’t be set below the ${Number(item.reserved || 0)} reserved units.`);
        $("#movement-quantity").reportValidity();
        $("#movement-quantity").setCustomValidity("");
        return;
      }
      if (type === "Received") item.locations[location] = current + quantity;
      if (type === "Removed") item.locations[location] = current - quantity;
      if (type === "Adjusted") item.locations[location] = quantity;
      if (type === "Reserved") item.reserved = Number(item.reserved || 0) + quantity;
      if (type === "Released") item.reserved = Number(item.reserved || 0) - quantity;
      if (type === "Transferred") {
        if (destination === location) {
          toast("Choose a different destination for the transfer.");
          return;
        }
        item.locations[location] = current - quantity;
        item.locations[destination] = (Number(item.locations[destination]) || 0) + quantity;
      }
      const displayLocation = type === "Transferred" ? `${location} → ${destination}` : (type === "Reserved" || type === "Released") ? "All locations" : location;
      state.movements.unshift({
        id: crypto.randomUUID(), itemId: item.id, type, quantity, location: displayLocation,
        user: "JD", userName: "Jordan Davis", note: $("#movement-note").value.trim(), time: Date.now(),
      });
      $("#movement-dialog").close();
      persist();
      toast("Stock movement recorded.");
    });

    $("#location-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const name = $("#location-name").value.trim();
      if (state.locations.some((location) => location.toLowerCase() === name.toLowerCase())) {
        $("#location-name").setCustomValidity("That location already exists.");
        $("#location-name").reportValidity();
        $("#location-name").setCustomValidity("");
        return;
      }
      state.locations.push(name);
      $("#location-dialog").close();
      persist();
      toast(`${name} added as a location.`);
    });
    $("#add-location").addEventListener("click", () => {
      $("#location-form").reset();
      $("#location-dialog").showModal();
      $("#location-name").focus();
    });
    $("#location-name").addEventListener("input", () => $("#location-name").setCustomValidity(""));

    $("#inventory-search").addEventListener("input", renderInventory);
    $("#category-filter").addEventListener("change", renderInventory);
    $("#location-filter").addEventListener("change", () => {
      activeLocation = $("#location-filter").value;
      renderInventory();
    });
    $("#status-filter").addEventListener("change", renderInventory);
    $("#clear-filters").addEventListener("click", () => {
      $("#inventory-search").value = "";
      $("#category-filter").value = "all";
      $("#location-filter").value = "all";
      $("#status-filter").value = "all";
      $("#global-search").value = "";
      activeLocation = "all";
      searchTerm = "";
      renderInventory();
    });
    $("#empty-reset").addEventListener("click", () => $("#clear-filters").click());
    $("#inventory-rows").addEventListener("click", (event) => {
      const editButton = event.target.closest("[data-edit-item]");
      if (editButton) openItemDialog(findItem(editButton.dataset.editItem));
    });
    $("#select-all").addEventListener("change", (event) => $$(".row-checkbox").forEach((checkbox) => { checkbox.checked = event.target.checked; }));
    $("#select-all").addEventListener("change", updateSelectionControls);
    $("#inventory-rows").addEventListener("change", (event) => {
      if (event.target.matches(".row-checkbox")) updateSelectionControls();
    });
    $("#clear-selection").addEventListener("click", () => {
      $$(".row-checkbox").forEach((checkbox) => { checkbox.checked = false; });
      $("#select-all").checked = false;
      updateSelectionControls();
    });
    $("#export-selected").addEventListener("click", () => {
      const selectedIds = new Set($$(".row-checkbox:checked").map((checkbox) => checkbox.dataset.itemId));
      exportCSV(state.items.filter((item) => selectedIds.has(item.id)));
    });
    $("#inventory-export").addEventListener("click", exportCSV);
    $("#overview-export").addEventListener("click", exportCSV);
    $("#reports-export").addEventListener("click", exportCSV);
    $("#global-search").addEventListener("input", (event) => {
      searchTerm = event.target.value.trim();
      navigate("inventory");
      $("#inventory-search").value = "";
      renderInventory();
    });
    $("#global-search").addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.target.value = "";
        searchTerm = "";
        renderInventory();
        event.target.blur();
      }
      if (event.key === "Enter") {
        navigate("inventory");
        $("#inventory-search").value = searchTerm;
        event.target.blur();
      }
    });
    document.addEventListener("keydown", (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        $("#global-search").focus();
      }
    });
    $("#location-list").addEventListener("click", (event) => {
      const button = event.target.closest("[data-location]");
      if (!button) return;
      activeLocation = button.dataset.location;
      navigate("inventory");
      $("#location-filter").value = activeLocation;
      renderInventory();
    });
    $("#notifications-button").addEventListener("click", () => {
      const low = state.items.filter((item) => statusFor(item) !== "In stock");
      const popup = $("#tooltip-popup");
      popup.innerHTML = `<strong>${low.length ? `${low.length} item${low.length === 1 ? "" : "s"} need attention` : "You’re all caught up"}</strong>${low.length ? `${escapeHTML(low.slice(0, 3).map((item) => item.name).join(", "))}${low.length > 3 ? " and more" : ""} ${low.length === 1 ? "is" : "are"} at or below the reorder point.` : "There are no low-stock items to review right now."}`;
      popup.classList.toggle("hidden");
      window.setTimeout(() => popup.classList.add("hidden"), 4500);
    });
    $("#help-button").addEventListener("click", () => toast("Help center is coming soon."));
    $("#profile-button").addEventListener("click", () => toast("You’re signed in as Jordan Davis."));
    $("#chart-period").addEventListener("click", () => toast("Showing the last 7 days."));
    document.addEventListener("click", (event) => {
      if (!event.target.closest("#notifications-button") && !event.target.closest("#tooltip-popup")) $("#tooltip-popup").classList.add("hidden");
    });
  }

  function updateSelectionControls() {
    const selectedCount = $$(".row-checkbox:checked").length;
    $("#bulk-actions").classList.toggle("hidden", selectedCount === 0);
    $("#selected-count").textContent = `${selectedCount} selected`;
  }

  const date = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
  $(".page-heading .eyebrow").innerHTML = `<span class="live-dot"></span> ${escapeHTML(date.toUpperCase())}`;
  renderAll();
  bindEvents();
})();
