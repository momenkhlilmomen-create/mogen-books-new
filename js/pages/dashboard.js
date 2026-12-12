import { initShell, onAuthContext, statusBadge, showToast } from "../ui.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import {
  listBooksByAuthor,
  listPurchasesByAuthor,
  listCategories,
  updateBookByAuthor,
  deleteBookByAuthor
} from "../db.js";
import { calculateRevenueSplit, isPaymentsEnabled } from "../payments.js";
import { mapAuthError } from "../auth.js";
import { t, getLang, formatUSD, formatDate, escapeHtml } from "../i18n.js";

initShell();

const rootEl = document.getElementById("dashboard-root");

async function renderDashboard(ctx) {
  const en = getLang() === "en";
  if (!isFirebaseConfigured()) {
    rootEl.innerHTML = `<div class="alert alert-warning">${escapeHtml(t("firebaseRequiredMsg"))}</div>`;
    return;
  }
  if (!ctx.user) {
    rootEl.innerHTML = `
      <div class="card">
        <h2 style="margin-top:0;">${escapeHtml(t("authRequiredMsg"))}</h2>
        <a href="./login.html?next=./dashboard.html" class="btn btn-primary">${escapeHtml(t("navLogin"))}</a>
      </div>`;
    return;
  }
  if (ctx.isDisabled) {
    rootEl.innerHTML = `<div class="alert alert-danger">${escapeHtml(t("disabledAccountMsg"))}</div>`;
    return;
  }
  if (!ctx.isAuthor) {
    rootEl.innerHTML = `
      <div class="card-elevated">
        <h2>${escapeHtml(en ? "Author Account Required" : "هذه الصفحة مخصصة للمؤلفين")}</h2>
        <p style="color:var(--text-secondary);">${escapeHtml(en ? "Apply for an author account first to unlock publishing and analytics." : "قدّم طلب انضمام كمؤلف أولًا لتتمكن من نشر الكتب وإدارتها.")}</p>
        <a href="./apply-author.html" class="btn btn-primary">${escapeHtml(t("ctaAuthorBtn"))}</a>
      </div>`;
    return;
  }

  const [books, purchases, categories] = await Promise.all([
    listBooksByAuthor(ctx.user.uid).catch(() => []),
    listPurchasesByAuthor(ctx.user.uid).catch(() => []),
    listCategories().catch(() => [])
  ]);

  const paidPurchases = purchases.filter((p) => p.paymentStatus === "paid");
  const grossSales = paidPurchases.reduce((s, p) => s + Number(p.amount || 0), 0);
  const netEarnings = paidPurchases.reduce((s, p) => s + calculateRevenueSplit(p.amount).authorNet, 0);

  const approvedCount = books.filter((b) => b.status === "approved").length;
  const pendingCount = books.filter((b) => b.status === "pending").length;
  const rejectedCount = books.filter((b) => b.status === "rejected").length;

  rootEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:22px;">
      <div>
        <h1 class="section-title">${escapeHtml(t("dashboardTitle"))}</h1>
        <p class="section-subtitle">${escapeHtml(t("dashboardSub"))}</p>
      </div>
      <a href="./upload-book.html" class="btn btn-primary">+ ${escapeHtml(t("navUploadBook"))}</a>
    </div>

    <div class="stats-grid">
      <div class="stat-card"><div class="stat-label">${escapeHtml(en ? "Total Books" : "إجمالي الكتب")}</div><div class="stat-value">${books.length}</div></div>
      <div class="stat-card"><div class="stat-label">${escapeHtml(t("statusApproved"))}</div><div class="stat-value" style="color:var(--success);">${approvedCount}</div></div>
      <div class="stat-card"><div class="stat-label">${escapeHtml(t("statusPending"))}</div><div class="stat-value" style="color:var(--warning);">${pendingCount}</div></div>
      <div class="stat-card"><div class="stat-label">${escapeHtml(t("statusRejected"))}</div><div class="stat-value" style="color:var(--danger);">${rejectedCount}</div></div>
      <div class="stat-card"><div class="stat-label">${escapeHtml(en ? "Confirmed Sales" : "المبيعات المؤكدة")}</div><div class="stat-value">${paidPurchases.length}</div></div>
      <div class="stat-card"><div class="stat-label">${escapeHtml(en ? "Author Net (80%)" : "صافي أرباحك (80%)")}</div><div class="stat-value">$${netEarnings.toFixed(2)}</div></div>
    </div>

    <div class="card" style="margin-bottom:24px;">
      <h2 style="margin-top:0;font-size:1.2rem;">${escapeHtml(en ? "My Books" : "كتبي")}</h2>
      ${books.length ? `
        <div class="table-wrap" tabindex="0" aria-label="Author books table">
          <table class="data-table">
            <thead>
              <tr>
                <th>${escapeHtml(t("bookTitleLabel"))}</th>
                <th>${escapeHtml(t("categoryLabel"))}</th>
                <th>${escapeHtml(t("priceFilterLabel"))}</th>
                <th>${escapeHtml(en ? "Status" : "الحالة")}</th>
                <th>${escapeHtml(en ? "Actions" : "إجراءات")}</th>
              </tr>
            </thead>
            <tbody>
              ${books.map((b) => `
                <tr>
                  <td>
                    <a href="./book.html?id=${encodeURIComponent(b.id)}"><strong>${escapeHtml(b.title)}</strong></a>
                    ${b.status === "rejected" && b.rejectionReason ? `<div style="color:#FCA5A5;font-size:0.84rem;margin-top:4px;">${escapeHtml(b.rejectionReason)}</div>` : ""}
                  </td>
                  <td>${escapeHtml(b.category || "—")}</td>
                  <td>${escapeHtml(formatUSD(b.price))}</td>
                  <td>${statusBadge(b.status)}</td>
                  <td>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                      <button type="button" class="btn btn-sm btn-secondary edit-book-btn" data-id="${escapeHtml(b.id)}">${escapeHtml(t("editLabel"))}</button>
                      ${b.status === "rejected" ? `<button type="button" class="btn btn-sm btn-outline resubmit-book-btn" data-id="${escapeHtml(b.id)}">${escapeHtml(en ? "Resubmit" : "إعادة إرسال")}</button>` : ""}
                      ${b.status !== "approved" ? `<button type="button" class="btn btn-sm btn-danger delete-book-btn" data-id="${escapeHtml(b.id)}">${escapeHtml(t("deleteLabel"))}</button>` : ""}
                    </div>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      ` : `<div class="empty-state"><p>${escapeHtml(en ? "You haven't submitted any books yet." : "لم ترسل أي كتب بعد.")}</p><a href="./upload-book.html" class="btn btn-primary">${escapeHtml(t("navUploadBook"))}</a></div>`}
    </div>

    <div id="edit-book-panel" class="card" hidden style="margin-bottom:24px;">
      <h3 style="margin-top:0;">${escapeHtml(en ? "Edit Book Details" : "تعديل بيانات الكتاب")}</h3>
      <form id="edit-book-form" class="form-stack">
        <input type="hidden" id="edit-book-id" />
        <div class="form-group">
          <label class="form-label" for="edit-book-title">${escapeHtml(t("bookTitleLabel"))}</label>
          <input id="edit-book-title" class="input" required />
        </div>
        <div class="grid grid-2">
          <div class="form-group">
            <label class="form-label" for="edit-book-category">${escapeHtml(t("categoryLabel"))}</label>
            <input id="edit-book-category" class="input" list="edit-cat-list" required />
            <datalist id="edit-cat-list">
              ${categories.map((c) => `<option value="${escapeHtml(c.name)}"></option>`).join("")}
            </datalist>
          </div>
          <div class="form-group">
            <label class="form-label" for="edit-book-price">${escapeHtml(t("bookPriceLabel"))}</label>
            <input id="edit-book-price" class="input" type="number" min="0" step="0.01" required />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="edit-book-desc">${escapeHtml(t("bookDescLabel"))}</label>
          <textarea id="edit-book-desc" class="input" required minlength="20"></textarea>
        </div>
        <div style="display:flex;gap:10px;">
          <button type="submit" class="btn btn-primary">${escapeHtml(t("saveChanges"))}</button>
          <button type="button" id="cancel-edit-btn" class="btn btn-secondary">${escapeHtml(t("cancelLabel"))}</button>
        </div>
      </form>
    </div>

    <div class="card">
      <h2 style="margin-top:0;font-size:1.2rem;">${escapeHtml(en ? "Earnings & Payouts (80% Author / 20% Platform)" : "الأرباح والمستحقات (80% للمؤلف / 20% للمنصة)")}</h2>
      <div class="alert ${isPaymentsEnabled() ? "alert-success" : "alert-info"}" style="margin-bottom:16px;">
        ${escapeHtml(isPaymentsEnabled()
          ? (en ? `Gross confirmed sales: $${grossSales.toFixed(2)} USD | Net author share: $${netEarnings.toFixed(2)} USD` : `إجمالي المبيعات المؤكدة: $${grossSales.toFixed(2)} | صافي المؤلف: $${netEarnings.toFixed(2)}`)
          : t("paymentsDisabledNotice"))}
      </div>
      ${paidPurchases.length ? `
        <div class="table-wrap" tabindex="0" aria-label="Confirmed sales table">
          <table class="data-table">
            <thead>
              <tr>
                <th>${escapeHtml(en ? "Date" : "التاريخ")}</th>
                <th>${escapeHtml(en ? "Reference" : "المرجع")}</th>
                <th>${escapeHtml(en ? "Gross" : "الإجمالي")}</th>
                <th>${escapeHtml(en ? "Platform (20%)" : "المنصة (20%)")}</th>
                <th>${escapeHtml(en ? "Author Net (80%)" : "صافي المؤلف (80%)")}</th>
              </tr>
            </thead>
            <tbody>
              ${paidPurchases.map((p) => {
                const split = calculateRevenueSplit(p.amount);
                return `<tr>
                  <td>${escapeHtml(formatDate(p.createdAt))}</td>
                  <td><code>${escapeHtml(p.paymentReference || p.id)}</code></td>
                  <td>$${split.grossAmount.toFixed(2)}</td>
                  <td>$${split.platformFee.toFixed(2)}</td>
                  <td>$${split.authorNet.toFixed(2)}</td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      ` : `<p style="color:var(--text-muted);margin:0;">${escapeHtml(en ? "No confirmed transactions recorded yet." : "لا توجد عمليات بيع مؤكدة مسجلة حتى الآن.")}</p>`}
    </div>
  `;

  const bookMap = new Map(books.map((b) => [b.id, b]));
  const editPanel = document.getElementById("edit-book-panel");

  document.querySelectorAll(".edit-book-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const b = bookMap.get(btn.dataset.id);
      if (!b) return;
      document.getElementById("edit-book-id").value = b.id;
      document.getElementById("edit-book-title").value = b.title || "";
      document.getElementById("edit-book-category").value = b.category || "";
      document.getElementById("edit-book-price").value = Number(b.price || 0);
      document.getElementById("edit-book-desc").value = b.description || "";
      editPanel.hidden = false;
      editPanel.scrollIntoView({ behavior: "smooth" });
    });
  });

  document.getElementById("cancel-edit-btn")?.addEventListener("click", () => {
    editPanel.hidden = true;
  });

  document.getElementById("edit-book-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await updateBookByAuthor(document.getElementById("edit-book-id").value, {
        title: document.getElementById("edit-book-title").value,
        category: document.getElementById("edit-book-category").value,
        price: document.getElementById("edit-book-price").value,
        description: document.getElementById("edit-book-desc").value
      });
      showToast(en ? "Book updated!" : "تم تحديث بيانات الكتاب!", "success");
      renderDashboard(ctx);
    } catch (err) {
      showToast(mapAuthError(err), "danger");
    }
  });

  document.querySelectorAll(".resubmit-book-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const b = bookMap.get(btn.dataset.id);
      if (!b) return;
      try {
        await updateBookByAuthor(b.id, {
          title: b.title,
          category: b.category,
          price: b.price,
          description: b.description,
          resubmit: true
        });
        showToast(en ? "Resubmitted for review!" : "تمت إعادة إرسال الكتاب للمراجعة!", "success");
        renderDashboard(ctx);
      } catch (err) {
        showToast(mapAuthError(err), "danger");
      }
    });
  });

  document.querySelectorAll(".delete-book-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!window.confirm(en ? "Delete this book draft?" : "هل تريد حذف هذا الكتاب؟")) return;
      try {
        await deleteBookByAuthor(btn.dataset.id);
        showToast(en ? "Book deleted." : "تم حذف الكتاب.", "success");
        renderDashboard(ctx);
      } catch (err) {
        showToast(mapAuthError(err), "danger");
      }
    });
  });
}

onAuthContext((ctx) => renderDashboard(ctx));
