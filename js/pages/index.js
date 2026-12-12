import { initShell, renderBookCard } from "../ui.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import { listApprovedBooks, listCategories, listPublicAuthors } from "../db.js";
import { t, getLang, escapeHtml } from "../i18n.js";

initShell();

const searchForm = document.getElementById("hero-search-form");
const searchInput = document.getElementById("hero-search-input");
const categoriesEl = document.getElementById("home-categories");
const latestEl = document.getElementById("home-latest-books");
const featuredEl = document.getElementById("home-featured-books");
const topSellingEl = document.getElementById("home-top-selling");
const authorsEl = document.getElementById("home-authors");

searchForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = searchInput?.value.trim() || "";
  window.location.href = q ? `./explore.html?q=${encodeURIComponent(q)}` : "./explore.html";
});

let cachedData = { categories: [], books: [], authors: [] };

function renderHome() {
  const en = getLang() === "en";

  if (categoriesEl) {
    if (!cachedData.categories.length) {
      categoriesEl.innerHTML = `<p class="section-subtitle">${escapeHtml(t("noCategoriesYet"))}</p>`;
    } else {
      categoriesEl.innerHTML = `<div class="chips-row">${cachedData.categories
        .map((c) => {
          const label = en && c.nameEn ? c.nameEn : c.name;
          return `<a class="chip" href="./explore.html?category=${encodeURIComponent(c.name)}">${escapeHtml(label)}</a>`;
        })
        .join("")}</div>`;
    }
  }

  const emptyBooksHtml = `
    <div class="empty-state">
      <h3>${escapeHtml(t("noBooksYetTitle"))}</h3>
      <p>${escapeHtml(t("noBooksYetDesc"))}</p>
      <a href="./apply-author.html" class="btn btn-primary">${escapeHtml(t("ctaAuthorBtn"))}</a>
    </div>`;

  if (latestEl) {
    latestEl.innerHTML = cachedData.books.length
      ? `<div class="books-grid">${cachedData.books.slice(0, 8).map(renderBookCard).join("")}</div>`
      : emptyBooksHtml;
  }

  if (featuredEl) {
    const featured = [...cachedData.books]
      .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || Number(b.ratingAvg || 0) - Number(a.ratingAvg || 0))
      .slice(0, 4);
    featuredEl.innerHTML = featured.length
      ? `<div class="books-grid">${featured.map(renderBookCard).join("")}</div>`
      : `<div class="empty-state"><p>${escapeHtml(t("noBooksYetDesc"))}</p></div>`;
  }

  if (topSellingEl) {
    const soldBooks = cachedData.books.filter((b) => Number(b.salesCount || 0) > 0)
      .sort((a, b) => Number(b.salesCount || 0) - Number(a.salesCount || 0))
      .slice(0, 4);
    topSellingEl.innerHTML = soldBooks.length
      ? `<div class="books-grid">${soldBooks.map(renderBookCard).join("")}</div>`
      : `<div class="alert alert-info">${escapeHtml(t("secTopSellingEmpty"))}</div>`;
  }

  if (authorsEl) {
    if (!cachedData.authors.length) {
      authorsEl.innerHTML = `<div class="empty-state"><p>${escapeHtml(t("noAuthorsYet"))}</p></div>`;
    } else {
      authorsEl.innerHTML = `<div class="grid grid-3">${cachedData.authors.slice(0, 6).map((a) => `
        <article class="card">
          <h3 style="margin:0 0 6px;">${escapeHtml(a.name || "Author")}</h3>
          <p style="color:var(--text-secondary);font-size:0.9rem;margin:0 0 14px;">${escapeHtml((a.bio || "").slice(0, 130))}${(a.bio || "").length > 130 ? "..." : ""}</p>
          <a href="./author.html?id=${encodeURIComponent(a.uid || a.id)}" class="btn btn-sm btn-outline">${escapeHtml(t("viewDetails"))}</a>
        </article>
      `).join("")}</div>`;
    }
  }
}

async function loadHome() {
  if (!isFirebaseConfigured()) {
    renderHome();
    return;
  }
  try {
    const [categories, books, authors] = await Promise.all([
      listCategories().catch(() => []),
      listApprovedBooks().catch(() => []),
      listPublicAuthors().catch(() => [])
    ]);
    cachedData = { categories, books, authors };
  } catch {
    cachedData = { categories: [], books: [], authors: [] };
  }
  renderHome();
}

window.addEventListener("mogen:langchange", renderHome);
loadHome();
