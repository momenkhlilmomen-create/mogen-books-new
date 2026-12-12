import { initShell, onAuthContext, statusBadge, showToast } from "../ui.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import { getAuthorApplication, submitAuthorApplication } from "../db.js";
import { mapAuthError } from "../auth.js";
import { t, getLang, formatDate, escapeHtml } from "../i18n.js";

initShell();

const rootEl = document.getElementById("apply-author-root");

async function render(ctx) {
  const en = getLang() === "en";
  if (!isFirebaseConfigured()) {
    rootEl.innerHTML = `<div class="alert alert-warning">${escapeHtml(t("firebaseRequiredMsg"))}</div>`;
    return;
  }
  if (!ctx.user) {
    rootEl.innerHTML = `
      <div class="card">
        <h2 style="margin-top:0;">${escapeHtml(t("authRequiredMsg"))}</h2>
        <a href="./login.html?next=./apply-author.html" class="btn btn-primary">${escapeHtml(t("navLogin"))}</a>
      </div>`;
    return;
  }
  if (ctx.isDisabled) {
    rootEl.innerHTML = `<div class="alert alert-danger">${escapeHtml(t("disabledAccountMsg"))}</div>`;
    return;
  }

  const app = await getAuthorApplication(ctx.user.uid).catch(() => null);

  if (ctx.isAuthor || app?.status === "approved") {
    rootEl.innerHTML = `
      <div class="card-elevated">
        ${statusBadge("approved")}
        <h2>${escapeHtml(en ? "Your author account is active!" : "حساب المؤلف الخاص بك مفعّل!")}</h2>
        <p style="color:var(--text-secondary);">${escapeHtml(en ? "You can now manage and submit books from your Author Dashboard." : "يمكنك الآن إدارة كتبك وإرسال كتب جديدة من لوحة المؤلف.")}</p>
        <a href="./dashboard.html" class="btn btn-primary">${escapeHtml(t("navDashboard"))}</a>
      </div>`;
    return;
  }

  if (app && app.status === "pending") {
    rootEl.innerHTML = `
      <div class="card-elevated">
        <div style="margin-bottom:12px;">${statusBadge("pending")}</div>
        <h2 style="margin:0 0 8px;">${escapeHtml(en ? "Application Under Review" : "طلبك قيد المراجعة")}</h2>
        <p style="color:var(--text-secondary);">${escapeHtml(en ? "We received your application and prevented duplicate submissions while it is pending." : "استلمنا طلبك وهو قيد المراجعة من الإدارة (يُمنع إرسال طلبات مكررة أثناء الانتظار).")}</p>
        <p style="color:var(--text-muted);font-size:0.9rem;">${escapeHtml(en ? "Submitted:" : "تاريخ الإرسال:")} ${escapeHtml(formatDate(app.createdAt))}</p>
      </div>`;
    return;
  }

  const rejectedNotice = app?.status === "rejected"
    ? `<div class="alert alert-danger" style="margin-bottom:18px;">
         <strong>${escapeHtml(t("statusRejected"))}</strong>
         ${app.rejectionReason ? ` — ${escapeHtml(app.rejectionReason)}` : ""}
       </div>`
    : "";

  rootEl.innerHTML = `
    <div class="card-elevated">
      ${rejectedNotice}
      <form id="apply-author-form" class="form-stack">
        <div class="form-group">
          <label class="form-label" for="apply-name">${escapeHtml(t("fullNameLabel"))}</label>
          <input id="apply-name" class="input" required value="${escapeHtml(app?.name || ctx.profile?.name || ctx.user.displayName || "")}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="apply-email">${escapeHtml(t("emailLabel"))}</label>
          <input id="apply-email" class="input" type="email" readonly value="${escapeHtml(ctx.user.email || "")}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="apply-bio">${escapeHtml(t("bioLabel"))}</label>
          <textarea id="apply-bio" class="input" required minlength="20" maxlength="1500">${escapeHtml(app?.bio || "")}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label" for="apply-portfolio">${escapeHtml(t("portfolioLabel"))}</label>
          <input id="apply-portfolio" class="input" type="url" placeholder="https://..." value="${escapeHtml(app?.portfolioUrl || "")}" />
        </div>
        <div id="apply-feedback" class="alert" hidden></div>
        <button type="submit" class="btn btn-primary" id="apply-submit-btn">${escapeHtml(t("submitApplicationBtn"))}</button>
      </form>
    </div>`;

  document.getElementById("apply-author-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fb = document.getElementById("apply-feedback");
    const btn = document.getElementById("apply-submit-btn");
    const name = document.getElementById("apply-name").value.trim();
    const bio = document.getElementById("apply-bio").value.trim();
    const portfolioUrl = document.getElementById("apply-portfolio").value.trim();

    if (name.length < 2 || bio.length < 20) {
      fb.className = "alert alert-warning";
      fb.textContent = en ? "Please enter your name and a bio of at least 20 characters." : "أدخل اسمك ونبذة لا تقل عن 20 حرفًا.";
      fb.hidden = false;
      return;
    }

    btn.disabled = true;
    try {
      await submitAuthorApplication({
        uid: ctx.user.uid,
        name,
        email: ctx.user.email || "",
        bio,
        portfolioUrl
      });
      showToast(en ? "Application submitted!" : "تم إرسال طلبك بنجاح!", "success");
      render(ctx);
    } catch (err) {
      fb.className = "alert alert-danger";
      fb.textContent = mapAuthError(err);
      fb.hidden = false;
    } finally {
      btn.disabled = false;
    }
  });
}

onAuthContext((ctx) => render(ctx));
window.addEventListener("mogen:langchange", () => {
  // Re-triggered cleanly by reload or auth listener
});
