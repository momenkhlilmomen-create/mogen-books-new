import { initShell, onAuthContext, showToast } from "../ui.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import { listPurchasesByBuyer, updateOwnUserProfile } from "../db.js";
import { mapAuthError } from "../auth.js";
import { t, getLang, formatUSD, formatDate, escapeHtml } from "../i18n.js";

initShell();
const rootEl = document.getElementById("library-root");

async function render(ctx) {
  const en = getLang() === "en";
  if (!isFirebaseConfigured()) {
    rootEl.innerHTML = `<div class="alert alert-warning">${escapeHtml(t("firebaseRequiredMsg"))}</div>`;
    return;
  }
  if (!ctx.user) {
    rootEl.innerHTML = `<div class="card"><h2 style="margin-top:0;">${escapeHtml(t("authRequiredMsg"))}</h2><a href="./login.html?next=./library.html" class="btn btn-primary">${escapeHtml(t("navLogin"))}</a></div>`;
    return;
  }

  const purchases = await listPurchasesByBuyer(ctx.user.uid).catch(() => []);
  const owned = purchases.filter((p) => p.paymentStatus === "paid");

  rootEl.innerHTML = `
    <div class="grid grid-2" style="align-items:start;">
      <div class="card">
        <h2 style="margin-top:0;">${escapeHtml(en ? "My Purchased Books" : "الكتب المشتراة")} (${owned.length})</h2>
        ${owned.length ? `
          <div class="grid" style="gap:12px;">
            ${owned.map((p) => `
              <div class="card" style="background:rgba(8,13,24,0.6);">
                <strong>${escapeHtml(p.bookTitle || p.bookId)}</strong>
                <div style="color:var(--text-secondary);font-size:0.88rem;margin:4px 0 10px;">
                  ${escapeHtml(formatUSD(p.amount))} • ${escapeHtml(formatDate(p.createdAt))}
                </div>
                <a href="./book.html?id=${encodeURIComponent(p.bookId)}" class="btn btn-sm btn-outline">${escapeHtml(t("viewDetails"))}</a>
              </div>
            `).join("")}
          </div>
        ` : `<div class="empty-state"><p>${escapeHtml(t("paymentsDisabledNotice"))}</p><a href="./explore.html" class="btn btn-primary">${escapeHtml(t("navExplore"))}</a></div>`}
      </div>

      <div class="card">
        <h2 style="margin-top:0;">${escapeHtml(en ? "Account Profile" : "بيانات الحساب")}</h2>
        <p style="color:var(--text-muted);font-size:0.88rem;">UID: <code>${escapeHtml(ctx.user.uid)}</code> • ${escapeHtml(ctx.profile?.role || "reader")}</p>
        <form id="profile-update-form" class="form-stack">
          <div class="form-group">
            <label class="form-label" for="prof-name">${escapeHtml(t("fullNameLabel"))}</label>
            <input id="prof-name" class="input" required value="${escapeHtml(ctx.profile?.name || ctx.user.displayName || "")}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="prof-bio">${escapeHtml(en ? "Bio" : "النبذة")}</label>
            <textarea id="prof-bio" class="input">${escapeHtml(ctx.profile?.bio || "")}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="prof-site">${escapeHtml(t("portfolioLabel"))}</label>
            <input id="prof-site" class="input" type="url" value="${escapeHtml(ctx.profile?.website || "")}" />
          </div>
          <button type="submit" class="btn btn-primary">${escapeHtml(t("saveChanges"))}</button>
        </form>
      </div>
    </div>
  `;

  document.getElementById("profile-update-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await updateOwnUserProfile(ctx.user.uid, {
        name: document.getElementById("prof-name").value,
        bio: document.getElementById("prof-bio").value,
        website: document.getElementById("prof-site").value
      });
      showToast(en ? "Profile updated!" : "تم حفظ بيانات حسابك!", "success");
    } catch (err) {
      showToast(mapAuthError(err), "danger");
    }
  });
}

onAuthContext(render);
