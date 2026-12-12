import { initShell, renderBookCard } from "../ui.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import { listApprovedBooks, listCategories } from "../db.js";
import { t, getLang, escapeHtml } from "../i18n.js";

initShell();

const qInput = document.getElementById("filter-q");
const catSelect = document.getElementById("filter-category");
const priceSelect = document.getElementById("filter-price");
const maxPriceInput = document.getElementById("filter-max-price");
const minRatingSelect = document.getElementById("filter-min-rating");
const sortSelect = document.getElementById("filter-sort");
const resetBtn = document.getElementById("filter-reset");
const countEl = document.getElementById("explore-count");
const resultsEl = document.getElementById("explore-results");

let allBooks = [];
let categories = [];

function applyUrlInitials() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("q")) qInput.value = params.get("q");
  if (params.get("category")) catSelect.value = params.get("category");
}

function renderCategoriesSelect() {
  const current = catSelect.value || new URLSearchParams(window.location.search).get("category") || "";
  const en = getLang() === "en";
  catSelect.innerHTML = `<option value="">${escapeHtml(t("allCategories"))}</option>` +
    categories.map((c) => {
      const label = en && c.nameEn ? c.nameEn : c.name;
      return `<option value="${escapeHtml(c.name)}">${escapeHtml(label)}</option>`;
    }).join("");
  catSelect.value = current;
}

function filterAndRender() {
  const q = qInput.value.trim().toLowerCase();
  const cat = catSelect.value;
  const priceMode = priceSelect.value;
  const maxPrice = maxPriceInput.value !== "" ? Number(maxPriceInput.value) : null;
  const minRating = Number(minRatingSelect.value || 0);
  const sortBy = sortSelect.value;

  let filtered = allBooks.filter((b) => {
    if (q) {
      const hay = `${b.title || ""} ${b.authorName || ""} ${b.description || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (cat && b.category !== cat) return false;
    const p = Number(b.price || 0);
    if (priceMode === "free" && p > 0) return false;
    if (priceMode === "paid" && p <= 0) return false;
    if (maxPrice !== null && Number.isFinite(maxPrice) && p > maxPrice) return false;
    if (minRating > 0 && Number(b.ratingAvg || 0) < minRating) return false;
    return true;
  });

  if (sortBy === "rating") {
    filtered.sort((a, b) => Number(b.ratingAvg || 0) - Number(a.ratingAvg || 0));
  } else if (sortBy === "price-asc") {
    filtered.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
  } else if (sortBy === "price-desc") {
    filtered.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
  } else {
    filtered.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  }

  countEl.textContent = t("resultsCount", { count: filtered.length });
  resultsEl.innerHTML = filtered.length
    ? `<div class="books-grid">${filtered.map(renderBookCard).join("")}</div>`
    : `<div class="empty-state"><h3>${escapeHtml(t("noBooksYetTitle"))}</h3><p>${escapeHtml(t("noBooksYetDesc"))}</p></div>`;
}

[qInput, catSelect, priceSelect, maxPriceInput, minRatingSelect, sortSelect].forEach((el) => {
  el?.addEventListener("input", filterAndRender);
  el?.addEventListener("change", filterAndRender);
});

resetBtn?.addEventListener("click", () => {
  qInput.value = "";
  catSelect.value = "";
  priceSelect.value = "all";
  maxPriceInput.value = "";
  minRatingSelect.value = "0";
  sortSelect.value = "newest";
  filterAndRender();
});

async function load() {
  if (!isFirebaseConfigured()) {
    filterAndRender();
    return;
  }
  try {
    [categories, allBooks] = await Promise.all([
      listCategories().catch(() => []),
      listApprovedBooks().catch(() => [])
    ]);
  } catch {
    categories = [];
    allBooks = [];
  }
  renderCategoriesSelect();
  applyUrlInitials();
  filterAndRender();
}

window.addEventListener("mogen:langchange", () => {
  renderCategoriesSelect();
  filterAndRender();
});
load();
