import { initShell, onAuthContext, statusBadge, showToast } from "../ui.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import {
  listUsersAdmin,
  setUserDisabledAdmin,
  listAuthorApplicationsAdmin,
  decideAuthorApplicationAdmin,
  listAllBooksAdmin,
  decideBookAdmin,
  listCategories,
  saveCategory,
  deleteCategory,
  listReportsAdmin,
  resolveReportAdmin,
  deleteReview,
  getPlatformSettings,
  savePlatformSettings
} from "../db.js";
import { mapAuthError } from "../auth.js";
import { t, getLang, formatUSD, formatDate, escapeHtml } from "../i18n.js";

initShell();

const rootEl = document.getElementById("admin-root");
let activeTab = "applications";

async function renderAdmin(ctx) {
  const en = getLang() === "en";
  if (!isFirebaseConfigured()) {
    rootEl.innerHTML = `<div class="alert alert-warning">${escapeHtml(t("firebaseRequiredMsg"))}</div>`;
    return;
  }
  if (!ctx.user) {
    rootEl.innerHTML = `<div class="card"><h2 style="margin-top:0;">${escapeHtml(t("authRequiredMsg"))}</h2><a href="./login.html?next=./admin.html" class="btn btn-primary">${escapeHtml(t("navLogin"))}</a></div>`;
    return;
  }
  if (!ctx.isAdmin) {
    rootEl.innerHTML = `
      <div class="card-elevated">
        <span class="badge badge-danger" style="margin-bottom:10px;">403</span>
        <h2 style="margin:0 0 8px;">${escapeHtml(t("adminDeniedTitle"))}</h2>
        <p style="color:var(--text-secondary);">${escapeHtml(t("adminDeniedDesc"))}</p>
        <p style="color:var(--text-muted);font-size:0.88rem;">${escapeHtml(en ? "Your current UID:" : "معرّف حسابك الحالي (UID):")} <code>${escapeHtml(ctx.user.uid)}</code></p>
        <a href="./index.html" class="btn btn-secondary">${escapeHtml(t("backHome"))}</a>
      </div>`;
    return;
  }

  const [users, apps, books, categories, reports, settings] = await Promise.all([
    listUsersAdmin().catch(() => []),
    listAuthorApplicationsAdmin().catch(() => []),
    listAllBooksAdmin().catch(() => []),
    listCategories().catch(() => []),
    listReportsAdmin().catch(() => []),
    getPlatformSettings().catch(() => ({}))
  ]);

  const authorsCount = users.filter((u) => u.role === "author").length;
  const pendingApps = apps.filter((a) => a.status === "pending").length;
  const pendingBooks = books.filter((b) => b.status === "pending").length;
  const approvedBooks = books.filter((b) => b.status === "approved").length;
  const openReports = reports.filter((r) => r.status === "open").length;

  rootEl.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-label">${escapeHtml(en ? "Users" : "المستخدمون")}</div><div class="stat-value">${users.length}</div></div>
      <div class="stat-card"><div class="stat-label">${escapeHtml(en ? "Authors" : "المؤلفون")}</div><div class="stat-value">${authorsCount}</div></div>
      <div class="stat-card"><div class="stat-label">${escapeHtml(en ? "Pending Authors" : "طلبات المؤلفين")}</div><div class="stat-value" style="color:var(--warning);">${pendingApps}</div></div>
      <div class="stat-card"><div class="stat-label">${escapeHtml(en ? "Pending Books" : "كتب قيد المراجعة")}</div><div class="stat-value" style="color:var(--warning);">${pendingBooks}</div></div>
      <div class="stat-card"><div class="stat-label">${escapeHtml(en ? "Approved Books" : "كتب معتمدة")}</div><div class="stat-value" style="color:var(--success);">${approvedBooks}</div></div>
      <div class="stat-card"><div class="stat-label">${escapeHtml(en ? "Open Reports" : "بلاغات مفتوحة")}</div><div class="stat-value" style="color:var(--danger);">${openReports}</div></div>
    </div>

    <div class="tabs">
      ${[
        ["applications", en ? "Author Applications" : "طلبات المؤلفين"],
        ["books", en ? "Book Reviews" : "مراجعة الكتب"],
        ["categories", en ? "Categories" : "التصنيفات"],
        ["users", en ? "Users" : "المستخدمون"],
        ["reports", en ? "Reports" : "البلاغات"],
        ["settings", en ? "Settings" : "إعدادات المنصة"]
      ].map(([id, label]) => `<button type="button" class="tab-btn ${activeTab === id ? "active" : ""}" data-tab="${id}">${escapeHtml(label)}</button>`).join("")}
    </div>

    <div id="admin-tab-body"></div>
  `;

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.tab;
      renderAdmin(ctx);
    });
  });

  const body = document.getElementById("admin-tab-body");

  if (activeTab === "applications") {
    body.innerHTML = apps.length ? `
      <div class="grid" style="gap:12px;">
        ${apps.map((a) => `
          <article class="card">
            <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
              <div><strong>${escapeHtml(a.name)}</strong> (${escapeHtml(a.email)})</div>
              ${statusBadge(a.status)}
            </div>
            <p style="color:var(--text-secondary);margin:0 0 10px;">${escapeHtml(a.bio)}</p>
            ${a.portfolioUrl ? `<p style="margin:0 0 10px;"><a href="${escapeHtml(a.portfolioUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(a.portfolioUrl)}</a></p>` : ""}
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${a.status !== "approved" ? `<button type="button" class="btn btn-sm btn-success app-approve-btn" data-uid="${escapeHtml(a.uid)}">${escapeHtml(t("approveLabel"))}</button>` : ""}
              ${a.status !== "rejected" ? `<button type="button" class="btn btn-sm btn-danger app-reject-btn" data-uid="${escapeHtml(a.uid)}">${escapeHtml(t("rejectLabel"))}</button>` : ""}
            </div>
          </article>
        `).join("")}
      </div>
    ` : `<div class="empty-state"><p>${escapeHtml(en ? "No author applications yet." : "لا توجد طلبات مؤلفين حاليًا.")}</p></div>`;

    const appMap = new Map(apps.map((a) => [a.uid, a]));
    body.querySelectorAll(".app-approve-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await decideAuthorApplicationAdmin({
            uid: btn.dataset.uid,
            status: "approved",
            adminUid: ctx.user.uid,
            appData: appMap.get(btn.dataset.uid)
          });
          showToast(en ? "Author approved!" : "تم قبول المؤلف!", "success");
          renderAdmin(ctx);
        } catch (err) {
          showToast(mapAuthError(err), "danger");
        }
      });
    });
    body.querySelectorAll(".app-reject-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const reason = window.prompt(en ? "Rejection reason:" : "سبب الرفض:") || "";
        try {
          await decideAuthorApplicationAdmin({ uid: btn.dataset.uid, status: "rejected", rejectionReason: reason, adminUid: ctx.user.uid });
          showToast(en ? "Application rejected." : "تم رفض الطلب.", "success");
          renderAdmin(ctx);
        } catch (err) {
          showToast(mapAuthError(err), "danger");
        }
      });
    });
  } else if (activeTab === "books") {
    body.innerHTML = books.length ? `
      <div class="grid" style="gap:12px;">
        ${books.map((b) => `
          <article class="card">
            <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
              <div><strong>${escapeHtml(b.title)}</strong> — ${escapeHtml(b.authorName)} (${escapeHtml(formatUSD(b.price))})</div>
              <div style="display:flex;gap:6px;">
                <span class="badge badge-blue">${escapeHtml(b.category)}</span>
                ${statusBadge(b.status)}
              </div>
            </div>
            <p style="color:var(--text-secondary);margin:0 0 10px;">${escapeHtml(b.description)}</p>
            <div style="color:var(--text-muted);font-size:0.84rem;margin-bottom:10px;">
              Cover: ${escapeHtml(b.coverUrl ? "Uploaded" : (b.coverFileName || "Missing (Storage off)"))} |
              PDF: ${escapeHtml(b.pdfPath ? "Uploaded" : (b.pdfFileName || "Missing (Storage off)"))}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-success book-approve-btn" data-id="${escapeHtml(b.id)}">${escapeHtml(t("approveLabel"))}</button>
              <button type="button" class="btn btn-sm btn-outline book-feature-btn" data-id="${escapeHtml(b.id)}">${escapeHtml(en ? "Approve & Feature" : "قبول وتمييز")}</button>
              <button type="button" class="btn btn-sm btn-danger book-reject-btn" data-id="${escapeHtml(b.id)}">${escapeHtml(t("rejectLabel"))}</button>
            </div>
          </article>
        `).join("")}
      </div>
    ` : `<div class="empty-state"><p>${escapeHtml(en ? "No book submissions yet." : "لا توجد كتب مرسلة للمراجعة بعد.")}</p></div>`;

    body.querySelectorAll(".book-approve-btn, .book-feature-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await decideBookAdmin({
            bookId: btn.dataset.id,
            status: "approved",
            adminUid: ctx.user.uid,
            featured: btn.classList.contains("book-feature-btn")
          });
          showToast(en ? "Book approved!" : "تم اعتماد الكتاب!", "success");
          renderAdmin(ctx);
        } catch (err) {
          showToast(mapAuthError(err), "danger");
        }
      });
    });
    body.querySelectorAll(".book-reject-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const reason = window.prompt(en ? "Rejection reason:" : "اكتب سبب الرفض للمؤلف:") || "";
        try {
          await decideBookAdmin({ bookId: btn.dataset.id, status: "rejected", rejectionReason: reason, adminUid: ctx.user.uid });
          showToast(en ? "Book rejected." : "تم رفض الكتاب.", "success");
          renderAdmin(ctx);
        } catch (err) {
          showToast(mapAuthError(err), "danger");
        }
      });
    });
  } else if (activeTab === "categories") {
    body.innerHTML = `
      <div class="card" style="margin-bottom:18px;">
        <h3 style="margin-top:0;">${escapeHtml(en ? "Add Category" : "إضافة تصنيف")}</h3>
        <form id="cat-add-form" class="grid grid-3" style="align-items:end;">
          <div class="form-group">
            <label class="form-label" for="cat-ar">${escapeHtml(en ? "Arabic Name" : "الاسم بالعربية")}</label>
            <input id="cat-ar" class="input" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="cat-en">${escapeHtml(en ? "English Name" : "الاسم بالإنجليزية")}</label>
            <input id="cat-en" class="input" />
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary">${escapeHtml(en ? "Add" : "إضافة")}</button>
            <button type="button" id="seed-cats-btn" class="btn btn-secondary">${escapeHtml(en ? "Seed Defaults" : "إضافة تصنيفات أساسية")}</button>
          </div>
        </form>
      </div>
      <div class="grid grid-3">
        ${categories.map((c) => `
          <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div><strong>${escapeHtml(c.name)}</strong><div style="color:var(--text-muted);font-size:0.84rem;">${escapeHtml(c.nameEn || "")}</div></div>
            <button type="button" class="btn btn-sm btn-danger cat-del-btn" data-id="${escapeHtml(c.id)}">${escapeHtml(t("deleteLabel"))}</button>
          </div>
        `).join("")}
      </div>
    `;

    body.querySelector("#cat-add-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await saveCategory({ name: document.getElementById("cat-ar").value, nameEn: document.getElementById("cat-en").value });
        showToast(en ? "Category added" : "تمت إضافة التصنيف", "success");
        renderAdmin(ctx);
      } catch (err) {
        showToast(mapAuthError(err), "danger");
      }
    });

    body.querySelector("#seed-cats-btn")?.addEventListener("click", async () => {
      const defaults = [
        ["التقنية والبرمجة", "Technology & Programming"],
        ["الأعمال والريادة", "Business & Entrepreneurship"],
        ["تطوير الذات", "Self Development"],
        ["الأدب والروايات", "Literature & Fiction"],
        ["التصميم والفنون", "Design & Arts"]
      ];
      try {
        for (const [ar, eng] of defaults) {
          if (!categories.some((c) => c.name === ar)) {
            await saveCategory({ name: ar, nameEn: eng });
          }
        }
        showToast(en ? "Categories added" : "تمت إضافة التصنيفات الأساسية", "success");
        renderAdmin(ctx);
      } catch (err) {
        showToast(mapAuthError(err), "danger");
      }
    });

    body.querySelectorAll(".cat-del-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await deleteCategory(btn.dataset.id);
          renderAdmin(ctx);
        } catch (err) {
          showToast(mapAuthError(err), "danger");
        }
      });
    });
  } else if (activeTab === "users") {
    body.innerHTML = `
      <div class="form-group" style="margin-bottom:14px;max-width:360px;">
        <input id="user-search-input" class="input" placeholder="${escapeHtml(en ? "Search users by name or email..." : "ابحث بالاسم أو البريد...")}" />
      </div>
      <div class="table-wrap" tabindex="0" aria-label="Users table">
        <table class="data-table">
          <thead>
            <tr>
              <th>${escapeHtml(t("fullNameLabel"))}</th>
              <th>${escapeHtml(t("emailLabel"))}</th>
              <th>${escapeHtml(en ? "Role" : "الدور")}</th>
              <th>${escapeHtml(en ? "Status" : "الحالة")}</th>
              <th>${escapeHtml(en ? "Action" : "إجراء")}</th>
            </tr>
          </thead>
          <tbody id="admin-users-tbody"></tbody>
        </table>
      </div>
    `;

    const drawUsers = (q = "") => {
      const term = q.trim().toLowerCase();
      const filtered = users.filter((u) => !term || `${u.name || ""} ${u.email || ""} ${u.id}`.toLowerCase().includes(term));
      body.querySelector("#admin-users-tbody").innerHTML = filtered.map((u) => `
        <tr>
          <td><strong>${escapeHtml(u.name || "—")}</strong><div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(u.id)}</div></td>
          <td>${escapeHtml(u.email || "—")}</td>
          <td><span class="badge badge-blue">${escapeHtml(u.role || "reader")}</span></td>
          <td>${u.disabled ? `<span class="badge badge-danger">${escapeHtml(en ? "Disabled" : "معطّل")}</span>` : `<span class="badge badge-success">${escapeHtml(en ? "Active" : "نشط")}</span>`}</td>
          <td>
            ${u.id !== ctx.user.uid
              ? `<button type="button" class="btn btn-sm ${u.disabled ? "btn-success" : "btn-danger"} toggle-user-btn" data-uid="${escapeHtml(u.id)}" data-next="${!u.disabled}">${escapeHtml(u.disabled ? (en ? "Enable" : "تفعيل") : (en ? "Disable" : "تعطيل"))}</button>`
              : "—"}
          </td>
        </tr>
      `).join("");

      body.querySelectorAll(".toggle-user-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          try {
            await setUserDisabledAdmin(btn.dataset.uid, btn.dataset.next === "true");
            showToast(en ? "Account status updated" : "تم تحديث حالة الحساب", "success");
            renderAdmin(ctx);
          } catch (err) {
            showToast(mapAuthError(err), "danger");
          }
        });
      });
    };

    drawUsers();
    body.querySelector("#user-search-input").addEventListener("input", (e) => drawUsers(e.target.value));
  } else if (activeTab === "reports") {
    body.innerHTML = reports.length ? `
      <div class="grid" style="gap:12px;">
        ${reports.map((r) => `
          <article class="card">
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>${escapeHtml(r.targetType)}: <code>${escapeHtml(r.targetId)}</code></strong>
              ${statusBadge(r.status)}
            </div>
            <p style="color:var(--text-secondary);margin:0 0 8px;">${escapeHtml(r.reason)}</p>
            <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:10px;">${escapeHtml(formatDate(r.createdAt))} • ${escapeHtml(r.reporterEmail || r.reporterId)}</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${r.targetType === "review" && r.status === "open" ? `<button type="button" class="btn btn-sm btn-danger del-reported-rev" data-report="${escapeHtml(r.id)}" data-target="${escapeHtml(r.targetId)}">${escapeHtml(en ? "Delete Review & Resolve" : "حذف المراجعة وإغلاق البلاغ")}</button>` : ""}
              ${r.status === "open" ? `<button type="button" class="btn btn-sm btn-secondary dismiss-report-btn" data-report="${escapeHtml(r.id)}">${escapeHtml(en ? "Dismiss" : "إغلاق بدون حذف")}</button>` : ""}
            </div>
          </article>
        `).join("")}
      </div>
    ` : `<div class="empty-state"><p>${escapeHtml(en ? "No reports submitted." : "لا توجد بلاغات حاليًا.")}</p></div>`;

    body.querySelectorAll(".del-reported-rev").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await deleteReview(btn.dataset.target);
          await resolveReportAdmin({ reportId: btn.dataset.report, status: "resolved", resolutionNote: "Review removed by admin", adminUid: ctx.user.uid });
          showToast(en ? "Review removed" : "تم حذف المراجعة ومعالجة البلاغ", "success");
          renderAdmin(ctx);
        } catch (err) {
          showToast(mapAuthError(err), "danger");
        }
      });
    });

    body.querySelectorAll(".dismiss-report-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await resolveReportAdmin({ reportId: btn.dataset.report, status: "dismissed", adminUid: ctx.user.uid });
          renderAdmin(ctx);
        } catch (err) {
          showToast(mapAuthError(err), "danger");
        }
      });
    });
  } else if (activeTab === "settings") {
    body.innerHTML = `
      <div class="card" style="max-width:620px;">
        <h3 style="margin-top:0;">${escapeHtml(en ? "Platform Settings" : "إعدادات المنصة")}</h3>
        <form id="settings-form" class="form-stack">
          <label class="checkbox-row">
            <input type="checkbox" id="set-reg-open" ${settings.registrationOpen !== false ? "checked" : ""} />
            <span>${escapeHtml(en ? "Allow new reader registrations" : "السماح بتسجيل الحسابات الجديدة")}</span>
          </label>
          <label class="checkbox-row">
            <input type="checkbox" id="set-req-purchase" ${settings.requirePurchaseForReview ? "checked" : ""} />
            <span>${escapeHtml(en ? "Require verified purchase before reviewing a book" : "اشتراط الشراء المؤكد قبل كتابة تقييم للكتاب")}</span>
          </label>
          <div class="alert alert-info">
            ${escapeHtml(en ? "Commission Split: 20% Platform / 80% Author (USD). Storage & Payments remain disabled until external services are provisioned." : "نسبة العمولة: 20% للمنصة و80% للمؤلف (USD). تفعيل الدفع والتخزين يتم من الإعدادات بعد ربط الخدمات الخارجية.")}
          </div>
          <div><button type="submit" class="btn btn-primary">${escapeHtml(t("saveChanges"))}</button></div>
        </form>
      </div>
    `;

    body.querySelector("#settings-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await savePlatformSettings({
          registrationOpen: document.getElementById("set-reg-open").checked,
          requirePurchaseForReview: document.getElementById("set-req-purchase").checked,
          platformFeePercent: 20,
          authorSharePercent: 80
        }, ctx.user.uid);
        showToast(en ? "Settings saved" : "تم حفظ الإعدادات", "success");
      } catch (err) {
        showToast(mapAuthError(err), "danger");
      }
    });
  }
}

onAuthContext((ctx) => renderAdmin(ctx));
