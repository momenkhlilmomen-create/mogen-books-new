import { initShell, onAuthContext, showToast } from "../ui.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import { listReviewsByUser, updateReview, deleteReview } from "../db.js";
import { mapAuthError } from "../auth.js";
import { t, getLang, formatDate, escapeHtml } from "../i18n.js";

initShell();
const rootEl = document.getElementById("reviews-root");

async function render(ctx) {
  const en = getLang() === "en";
  if (!isFirebaseConfigured()) {
    rootEl.innerHTML = `<div class="alert alert-warning">${escapeHtml(t("firebaseRequiredMsg"))}</div>`;
    return;
  }
  if (!ctx.user) {
    rootEl.innerHTML = `<div class="card"><h2 style="margin-top:0;">${escapeHtml(t("authRequiredMsg"))}</h2><a href="./login.html?next=./reviews.html" class="btn btn-primary">${escapeHtml(t("navLogin"))}</a></div>`;
    return;
  }

  const reviews = await listReviewsByUser(ctx.user.uid).catch(() => []);
  if (!reviews.length) {
    rootEl.innerHTML = `<div class="empty-state"><p>${escapeHtml(en ? "You haven't written any reviews yet." : "لم تكتب أي مراجعات بعد.")}</p><a href="./explore.html" class="btn btn-primary">${escapeHtml(t("navExplore"))}</a></div>`;
    return;
  }

  rootEl.innerHTML = `<div class="grid" style="gap:14px;">${reviews.map((r) => `
    <article class="card">
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
        <a href="./book.html?id=${encodeURIComponent(r.bookId)}"><strong>${escapeHtml(r.bookTitle || r.bookId)}</strong></a>
        <span style="color:#FBBF24;">${"★".repeat(Math.max(1, Math.min(5, Number(r.rating || 5))))}</span>
      </div>
      <p style="color:var(--text-secondary);margin:0 0 10px;">${escapeHtml(r.comment || "")}</p>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <span style="color:var(--text-muted);font-size:0.84rem;">${escapeHtml(formatDate(r.createdAt))}</span>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-sm btn-secondary edit-rev-btn" data-id="${escapeHtml(r.id)}" data-rating="${Number(r.rating || 5)}" data-comment="${escapeHtml(r.comment || "")}">${escapeHtml(t("editLabel"))}</button>
          <button type="button" class="btn btn-sm btn-danger del-rev-btn" data-id="${escapeHtml(r.id)}">${escapeHtml(t("deleteLabel"))}</button>
        </div>
      </div>
    </article>
  `).join("")}</div>`;

  document.querySelectorAll(".edit-rev-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const nextComment = window.prompt(en ? "Edit review text:" : "عدّل نص المراجعة:", btn.dataset.comment);
      if (!nextComment || nextComment.trim().length < 5) return;
      try {
        await updateReview(btn.dataset.id, { rating: Number(btn.dataset.rating), comment: nextComment });
        showToast(en ? "Review updated" : "تم تحديث المراجعة", "success");
        render(ctx);
      } catch (err) {
        showToast(mapAuthError(err), "danger");
      }
    });
  });

  document.querySelectorAll(".del-rev-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await deleteReview(btn.dataset.id);
        showToast(en ? "Review deleted" : "تم حذف المراجعة", "success");
        render(ctx);
      } catch (err) {
        showToast(mapAuthError(err), "danger");
      }
    });
  });
}

onAuthContext(render);
