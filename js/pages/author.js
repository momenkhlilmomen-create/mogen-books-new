import { initShell, renderBookCard } from "../ui.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import { getPublicAuthor, listPublicAuthors, listApprovedBooksByAuthor } from "../db.js";
import { t, getLang, escapeHtml } from "../i18n.js";

initShell();

const authorId = new URLSearchParams(window.location.search).get("id") || "";
const rootEl = document.getElementById("author-page-root");

async function loadAuthorPage() {
  const en = getLang() === "en";
  if (!isFirebaseConfigured()) {
    rootEl.innerHTML = `<div class="alert alert-warning">${escapeHtml(t("firebaseRequiredMsg"))}</div>`;
    return;
  }

  if (!authorId) {
    const authors = await listPublicAuthors().catch(() => []);
    if (!authors.length) {
      rootEl.innerHTML = `
        <div class="empty-state">
          <h3>${escapeHtml(t("secAuthors"))}</h3>
          <p>${escapeHtml(t("noAuthorsYet"))}</p>
          <a href="./apply-author.html" class="btn btn-primary">${escapeHtml(t("ctaAuthorBtn"))}</a>
        </div>`;
      return;
    }
    rootEl.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title">${escapeHtml(t("secAuthors"))}</h1>
          <p class="section-subtitle">${escapeHtml(t("secAuthorsSub"))}</p>
        </div>
      </div>
      <div class="grid grid-3">
        ${authors.map((a) => `
          <article class="card">
            <h3 style="margin:0 0 8px;">${escapeHtml(a.name || "Author")}</h3>
            <p style="color:var(--text-secondary);font-size:0.92rem;margin:0 0 14px;">${escapeHtml(a.bio || "")}</p>
            <a href="./author.html?id=${encodeURIComponent(a.uid || a.id)}" class="btn btn-sm btn-outline">${escapeHtml(t("viewDetails"))}</a>
          </article>
        `).join("")}
      </div>`;
    return;
  }

  const [author, books] = await Promise.all([
    getPublicAuthor(authorId).catch(() => null),
    listApprovedBooksByAuthor(authorId).catch(() => [])
  ]);

  if (!author && !books.length) {
    rootEl.innerHTML = `
      <div class="empty-state">
        <h3>${escapeHtml(en ? "Author profile not found" : "ملف المؤلف غير موجود")}</h3>
        <a href="./author.html" class="btn btn-primary">${escapeHtml(t("navAuthors"))}</a>
      </div>`;
    return;
  }

  const name = author?.name || books[0]?.authorName || "MOGEN Author";
  const bio = author?.bio || "";
  const portfolio = author?.portfolioUrl || "";

  rootEl.innerHTML = `
    <div class="card-elevated" style="margin-bottom:28px;">
      <span class="badge badge-blue" style="margin-bottom:10px;">${escapeHtml(t("roleAuthor"))}</span>
      <h1 style="margin:0 0 10px;">${escapeHtml(name)}</h1>
      ${bio ? `<p style="color:var(--text-secondary);max-width:70ch;">${escapeHtml(bio)}</p>` : ""}
      ${portfolio ? `<p><a href="${escapeHtml(portfolio)}" target="_blank" rel="noopener noreferrer">${escapeHtml(portfolio)}</a></p>` : ""}
      <div style="margin-top:12px;color:var(--text-muted);font-size:0.9rem;">
        ${escapeHtml(en ? `Approved books: ${books.length}` : `الكتب المعتمدة: ${books.length}`)}
      </div>
    </div>
    <h2 class="section-title" style="margin-bottom:18px;">${escapeHtml(en ? "Published Books" : "الكتب المنشورة")}</h2>
    ${books.length
      ? `<div class="books-grid">${books.map(renderBookCard).join("")}</div>`
      : `<div class="empty-state"><p>${escapeHtml(t("noBooksYetDesc"))}</p></div>`}
  `;
}

window.addEventListener("mogen:langchange", loadAuthorPage);
loadAuthorPage();
