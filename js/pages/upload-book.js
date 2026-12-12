import { initShell, onAuthContext, showToast } from "../ui.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import { listCategories, createBookSubmission } from "../db.js";
import { isStorageEnabled, validateCoverFile, validatePdfFile } from "../storage.js";
import { calculateRevenueSplit } from "../payments.js";
import { mapAuthError } from "../auth.js";
import { t, getLang, formatUSD, escapeHtml } from "../i18n.js";

initShell();

const rootEl = document.getElementById("upload-book-root");

async function renderUpload(ctx) {
  const en = getLang() === "en";
  if (!isFirebaseConfigured()) {
    rootEl.innerHTML = `<div class="alert alert-warning">${escapeHtml(t("firebaseRequiredMsg"))}</div>`;
    return;
  }
  if (!ctx.user) {
    rootEl.innerHTML = `<div class="card"><h2 style="margin-top:0;">${escapeHtml(t("authRequiredMsg"))}</h2><a href="./login.html?next=./upload-book.html" class="btn btn-primary">${escapeHtml(t("navLogin"))}</a></div>`;
    return;
  }
  if (!ctx.isAuthor) {
    rootEl.innerHTML = `<div class="card-elevated"><h2>${escapeHtml(en ? "Author Account Required" : "تحتاج حساب مؤلف أولًا")}</h2><a href="./apply-author.html" class="btn btn-primary">${escapeHtml(t("ctaAuthorBtn"))}</a></div>`;
    return;
  }

  const categories = await listCategories().catch(() => []);
  const storageOn = isStorageEnabled();

  rootEl.innerHTML = `
    <div class="alert ${storageOn ? "alert-success" : "alert-warning"}" style="margin-bottom:20px;">
      ${escapeHtml(storageOn
        ? (en ? "File storage is active." : "خدمة رفع الملفات مفعّلة.")
        : (en
            ? "File storage is not enabled yet (requires storage provisioning without forced paid upgrade). Selected cover/PDF files are strictly validated for type & size, and metadata can be queued for review with an honest pending-storage flag."
            : "خدمة تخزين الملفات غير مفعّلة بعد (تتطلب تفعيل خدمة التخزين دون ترقية مدفوعة تلقائية). سيتم التحقق الحقيقي من نوع وحجم الغلاف وملف PDF، ولن يدّعي النظام رفع الملفات حتى تُفعّل الخدمة."))}
    </div>

    <div class="grid grid-2" style="align-items:start;">
      <div class="card-elevated">
        <form id="upload-book-form" class="form-stack">
          <div class="form-group">
            <label class="form-label" for="book-title">${escapeHtml(t("bookTitleLabel"))}</label>
            <input id="book-title" class="input" required minlength="2" maxlength="140" />
          </div>

          <div class="grid grid-2">
            <div class="form-group">
              <label class="form-label" for="book-category">${escapeHtml(t("categoryLabel"))}</label>
              ${categories.length
                ? `<select id="book-category" class="input" required>${categories.map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(en && c.nameEn ? c.nameEn : c.name)}</option>`).join("")}</select>`
                : `<input id="book-category" class="input" required placeholder="${escapeHtml(en ? "e.g. Technology" : "مثال: التقنية")}" />`}
            </div>
            <div class="form-group">
              <label class="form-label" for="book-price">${escapeHtml(t("bookPriceLabel"))}</label>
              <input id="book-price" class="input" type="number" min="0" max="1000" step="0.01" value="0" required />
              <span class="form-hint" id="split-hint"></span>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="book-desc">${escapeHtml(t("bookDescLabel"))}</label>
            <textarea id="book-desc" class="input" required minlength="20" maxlength="4000"></textarea>
          </div>

          <div class="form-group">
            <label class="form-label" for="book-cover">${escapeHtml(t("coverFileLabel"))}</label>
            <input id="book-cover" class="input" type="file" accept="image/jpeg,image/png,image/webp" />
            <span class="form-hint" id="cover-status"></span>
          </div>

          <div class="form-group">
            <label class="form-label" for="book-pdf">${escapeHtml(t("pdfFileLabel"))}</label>
            <input id="book-pdf" class="input" type="file" accept="application/pdf,.pdf" />
            <span class="form-hint" id="pdf-status"></span>
          </div>

          <div id="upload-feedback" class="alert" hidden></div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" id="preview-book-btn" class="btn btn-secondary">${escapeHtml(t("previewBookBtn"))}</button>
            <button type="submit" id="submit-book-btn" class="btn btn-primary">${escapeHtml(t("submitBookBtn"))}</button>
          </div>
        </form>
      </div>

      <div class="card" id="book-preview-card">
        <h3 style="margin-top:0;">${escapeHtml(en ? "Live Submission Preview" : "معاينة بطاقة الكتاب")}</h3>
        <div id="book-preview-body" style="color:var(--text-secondary);">
          ${escapeHtml(en ? "Fill the form and click Preview to check your details before submitting." : "املأ البيانات واضغط معاينة لمراجعة شكل الكتاب قبل إرساله.")}
        </div>
      </div>
    </div>
  `;

  let coverValidName = "";
  let pdfValidName = "";

  const updateSplit = () => {
    const split = calculateRevenueSplit(document.getElementById("book-price").value);
    document.getElementById("split-hint").textContent = en
      ? `Author 80%: $${split.authorNet.toFixed(2)} | Platform 20%: $${split.platformFee.toFixed(2)}`
      : `حصة المؤلف 80%: $${split.authorNet.toFixed(2)} | المنصة 20%: $${split.platformFee.toFixed(2)}`;
  };
  document.getElementById("book-price").addEventListener("input", updateSplit);
  updateSplit();

  document.getElementById("book-cover").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    const hint = document.getElementById("cover-status");
    if (!file) { coverValidName = ""; hint.textContent = ""; return; }
    const check = validateCoverFile(file);
    if (!check.valid) {
      coverValidName = "";
      hint.style.color = "#FCA5A5";
      hint.textContent = en ? `Rejected (${check.code}). Use JPG/PNG/WebP up to 5MB.` : "ملف مرفوض: يجب أن يكون صورة JPG أو PNG أو WebP بحجم أقصاه 5MB.";
      e.target.value = "";
    } else {
      coverValidName = file.name;
      hint.style.color = "#86EFAC";
      hint.textContent = en ? `Validated locally: ${file.name} (${storageOn ? "ready to upload" : "awaiting storage activation"})` : `تم التحقق من الملف: ${file.name} (${storageOn ? "جاهز للرفع" : "بانتظار تفعيل التخزين"})`;
    }
  });

  document.getElementById("book-pdf").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    const hint = document.getElementById("pdf-status");
    if (!file) { pdfValidName = ""; hint.textContent = ""; return; }
    const check = await validatePdfFile(file);
    if (!check.valid) {
      pdfValidName = "";
      hint.style.color = "#FCA5A5";
      hint.textContent = en ? `Rejected (${check.code}). Must be a real PDF <= 50MB.` : "ملف مرفوض: يجب أن يكون PDF حقيقيًا بحجم أقصاه 50MB.";
      e.target.value = "";
    } else {
      pdfValidName = file.name;
      hint.style.color = "#86EFAC";
      hint.textContent = en ? `Validated PDF header: ${file.name}` : `تم التحقق من سلامة PDF: ${file.name}`;
    }
  });

  document.getElementById("preview-book-btn").addEventListener("click", () => {
    const title = document.getElementById("book-title").value.trim() || "—";
    const cat = document.getElementById("book-category").value.trim() || "—";
    const price = formatUSD(document.getElementById("book-price").value);
    const desc = document.getElementById("book-desc").value.trim() || "—";
    document.getElementById("book-preview-body").innerHTML = `
      <div class="badge badge-blue" style="margin-bottom:8px;">${escapeHtml(cat)}</div>
      <h4 style="margin:0 0 6px;color:#fff;font-size:1.15rem;">${escapeHtml(title)}</h4>
      <div style="color:var(--blue-light);font-weight:700;margin-bottom:10px;">${escapeHtml(price)}</div>
      <p style="font-size:0.92rem;white-space:pre-line;">${escapeHtml(desc)}</p>
      <div style="font-size:0.84rem;color:var(--text-muted);margin-top:12px;">
        Cover: ${escapeHtml(coverValidName || (en ? "None (Storage off)" : "لم يُرفع (التخزين غير مفعّل)"))}<br/>
        PDF: ${escapeHtml(pdfValidName || (en ? "None (Storage off)" : "لم يُرفع (التخزين غير مفعّل)"))}
      </div>
    `;
  });

  document.getElementById("upload-book-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fb = document.getElementById("upload-feedback");
    const btn = document.getElementById("submit-book-btn");
    const title = document.getElementById("book-title").value.trim();
    const category = document.getElementById("book-category").value.trim();
    const price = Number(document.getElementById("book-price").value);
    const description = document.getElementById("book-desc").value.trim();

    if (title.length < 2 || description.length < 20 || !category || price < 0) {
      fb.className = "alert alert-warning";
      fb.textContent = en ? "Complete all fields (description at least 20 characters)." : "أكمل الحقول المطلوبة (الوصف 20 حرفًا على الأقل).";
      fb.hidden = false;
      return;
    }

    btn.disabled = true;
    try {
      await createBookSubmission({
        title,
        description,
        category,
        price,
        authorId: ctx.user.uid,
        authorName: ctx.profile?.name || ctx.user.displayName || ctx.user.email,
        authorEmail: ctx.user.email || "",
        coverUrl: "",
        pdfPath: "",
        coverFileName: coverValidName,
        pdfFileName: pdfValidName,
        filesPendingStorage: !storageOn
      });
      showToast(en ? "Book submitted for admin review!" : "تم إرسال الكتاب لمراجعة الإدارة!", "success");
      window.location.href = "./dashboard.html";
    } catch (err) {
      fb.className = "alert alert-danger";
      fb.textContent = mapAuthError(err);
      fb.hidden = false;
    } finally {
      btn.disabled = false;
    }
  });
}

onAuthContext((ctx) => renderUpload(ctx));
