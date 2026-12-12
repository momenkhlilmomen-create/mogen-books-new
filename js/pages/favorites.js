import { initShell, onAuthContext, showToast } from "../ui.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import { listFavorites, toggleFavorite } from "../db.js";
import { mapAuthError } from "../auth.js";
import { t, getLang, formatUSD, escapeHtml } from "../i18n.js";

initShell();
const rootEl = document.getElementById("favorites-root");

async function render(ctx) {
  const en = getLang() === "en";
  if (!isFirebaseConfigured()) {
    rootEl.innerHTML = `<div class="alert alert-warning">${escapeHtml(t("firebaseRequiredMsg"))}</div>`;
    return;
  }
  if (!ctx.user) {
    rootEl.innerHTML = `<div class="card"><h2 style="margin-top:0;">${escapeHtml(t("authRequiredMsg"))}</h2><a href="./login.html?next=./favorites.html" class="btn btn-primary">${escapeHtml(t("navLogin"))}</a></div>`;
    return;
  }

  const favs = await listFavorites(ctx.user.uid).catch(() => []);
  if (!favs.length) {
    rootEl.innerHTML = `<div class="empty-state"><p>${escapeHtml(en ? "You haven't added any books to favorites yet." : "لا توجد كتب في المفضلة بعد.")}</p><a href="./explore.html" class="btn btn-primary">${escapeHtml(t("navExplore"))}</a></div>`;
    return;
  }

  rootEl.innerHTML = `<div class="grid grid-3">${favs.map((f) => `
    <article class="card">
      <div class="badge badge-blue" style="margin-bottom:8px;">${escapeHtml(f.category || "")}</div>
      <h3 style="margin:0 0 6px;"><a href="./book.html?id=${encodeURIComponent(f.bookId)}">${escapeHtml(f.bookTitle || f.bookId)}</a></h3>
      <p style="color:var(--text-secondary);margin:0 0 12px;">${escapeHtml(f.authorName || "")} • ${escapeHtml(formatUSD(f.price))}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a href="./book.html?id=${encodeURIComponent(f.bookId)}" class="btn btn-sm btn-outline">${escapeHtml(t("viewDetails"))}</a>
        <button type="button" class="btn btn-sm btn-danger remove-fav-btn" data-book-id="${escapeHtml(f.bookId)}">${escapeHtml(t("removeFromFavorites"))}</button>
      </div>
    </article>
  `).join("")}</div>`;

  document.querySelectorAll(".remove-fav-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await toggleFavorite({ uid: ctx.user.uid, book: { id: btn.dataset.bookId } });
        showToast(en ? "Removed from favorites" : "تمت الإزالة من المفضلة", "success");
        render(ctx);
      } catch (err) {
        showToast(mapAuthError(err), "danger");
      }
    });
  });
}

onAuthContext(render);
