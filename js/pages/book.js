import { initShell, onAuthContext, getAuthContext, renderBookCard, statusBadge, showToast } from "../ui.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import {
  getBookById,
  listApprovedBooks,
  listReviewsForBook,
  submitReview,
  deleteReview,
  isBookFavorited,
  toggleFavorite,
  hasVerifiedPurchase,
  getPlatformSettings,
  createReport
} from "../db.js";
import { startBookCheckout } from "../payments.js";
import { mapAuthError } from "../auth.js";
import { t, getLang, formatUSD, formatDate, escapeHtml } from "../i18n.js";

initShell();

const bookId = new URLSearchParams(window.location.search).get("id") || "";
const rootEl = document.getElementById("book-detail-root");
const similarEl = document.getElementById("similar-books-section");

let currentBook = null;
let currentReviews = [];
let favorited = false;
let purchased = false;
let selectedRating = 5;
let platformSettings = { requirePurchaseForReview: false };

function computeRatingStats(reviews) {
  if (!reviews.length) return { avg: Number(currentBook?.ratingAvg || 0), count: Number(currentBook?.reviewCount || 0) };
  const sum = reviews.reduce((acc, r) => acc + Number(r.rating || 0), 0);
  return { avg: sum / reviews.length, count: reviews.length };
}

function renderBookPage() {
  const ctx = getAuthContext();
  const en = getLang() === "en";

  if (!isFirebaseConfigured()) {
    rootEl.innerHTML = `<div class="alert alert-warning">${escapeHtml(t("firebaseRequiredMsg"))}</div>`;
    return;
  }

  if (!currentBook) {
    rootEl.innerHTML = `
      <div class="empty-state">
        <h3>${escapeHtml(t("bookNotFound"))}</h3>
        <a href="./explore.html" class="btn btn-primary">${escapeHtml(t("navExplore"))}</a>
      </div>`;
    return;
  }

  const canViewUnapproved = ctx.isAdmin || (ctx.user && currentBook.authorId === ctx.user.uid);
  if (currentBook.status !== "approved" && !canViewUnapproved) {
    rootEl.innerHTML = `
      <div class="empty-state">
        <h3>${escapeHtml(t("bookNotFound"))}</h3>
        <a href="./explore.html" class="btn btn-primary">${escapeHtml(t("navExplore"))}</a>
      </div>`;
    return;
  }

  const { avg, count } = computeRatingStats(currentReviews);
  const priceLabel = formatUSD(currentBook.price);
  const isOwnBook = Boolean(ctx.user && currentBook.authorId === ctx.user.uid);
  const userAlreadyReviewed = Boolean(ctx.user && currentReviews.some((r) => r.userId === ctx.user.uid));

  const coverHtml = currentBook.coverUrl
    ? `<img src="${escapeHtml(currentBook.coverUrl)}" alt="${escapeHtml(currentBook.title)}" style="border-radius:14px;width:100%;aspect-ratio:3/4;object-fit:cover;border:1px solid var(--border-strong);" />`
    : `<div class="book-cover-fallback" style="aspect-ratio:3/4;border-radius:14px;border:1px solid var(--border-strong);">
         <span class="cover-brand">MOGEN BOOKS</span>
         <span class="cover-title" style="font-size:1.4rem;">${escapeHtml(currentBook.title)}</span>
         <span class="cover-author">${escapeHtml(currentBook.authorName || "")}</span>
       </div>`;

  rootEl.innerHTML = `
    <div class="book-detail-layout">
      <div>${coverHtml}</div>
      <div class="card-elevated">
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <span class="badge badge-blue">${escapeHtml(currentBook.category || "")}</span>
          ${currentBook.status !== "approved" ? statusBadge(currentBook.status) : ""}
          ${purchased ? `<span class="badge badge-success">${escapeHtml(t("ownedBadge"))}</span>` : ""}
        </div>
        <h1 style="margin:0 0 8px;font-size:clamp(1.5rem,3vw,2.2rem);">${escapeHtml(currentBook.title)}</h1>
        <p style="margin:0 0 16px;color:var(--text-secondary);">
          ${escapeHtml(t("byAuthor"))} <a href="./author.html?id=${encodeURIComponent(currentBook.authorId || "")}">${escapeHtml(currentBook.authorName || "")}</a>
          • ${escapeHtml(t("publishedOn"))}: ${escapeHtml(formatDate(currentBook.createdAt))}
          • ★ ${avg > 0 ? avg.toFixed(1) : "—"} (${count} ${escapeHtml(t("reviewsCountLabel"))})
        </p>
        <p style="white-space:pre-line;color:var(--text-secondary);margin-bottom:22px;">${escapeHtml(currentBook.description || "")}</p>

        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:18px;">
          <button type="button" id="buy-book-btn" class="btn btn-primary btn-lg" ${currentBook.status !== "approved" ? "disabled" : ""}>
            ${escapeHtml(t("buyNowBtn", { price: priceLabel }))}
          </button>
          <button type="button" id="fav-book-btn" class="btn btn-secondary">
            ${favorited ? "♥ " + escapeHtml(t("removeFromFavorites")) : "♡ " + escapeHtml(t("addToFavorites"))}
          </button>
        </div>

        <div id="checkout-status-box" class="alert alert-info" style="margin-bottom:12px;">
          ${escapeHtml(t("paymentsDisabledNotice"))}
        </div>
        ${!currentBook.pdfPath ? `<div class="alert alert-warning">${escapeHtml(t("storageNoticeShort"))}</div>` : ""}
      </div>
    </div>

    <section class="section" style="padding-bottom:0;">
      <div class="card">
        <div class="section-header" style="margin-bottom:16px;">
          <div>
            <h2 class="section-title">${escapeHtml(en ? "Reader Reviews" : "التقييمات والمراجعات")} (${currentReviews.length})</h2>
          </div>
        </div>

        ${renderReviewComposer({ ctx, isOwnBook, userAlreadyReviewed, en })}

        <div id="reviews-list" style="display:grid;gap:12px;margin-top:20px;">
          ${currentReviews.length
            ? currentReviews.map((r) => `
              <article class="card" style="background:rgba(8,13,24,0.6);">
                <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
                  <div>
                    <strong>${escapeHtml(r.userName || "Reader")}</strong>
                    ${r.verifiedPurchase ? `<span class="badge badge-success">${escapeHtml(en ? "Verified Purchase" : "شراء موثق")}</span>` : ""}
                  </div>
                  <span style="color:#FBBF24;font-weight:700;">${"★".repeat(Math.max(1, Math.min(5, Number(r.rating || 5))))}</span>
                </div>
                <p style="margin:0 0 10px;color:var(--text-secondary);">${escapeHtml(r.comment || "")}</p>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.82rem;color:var(--text-muted);">
                  <span>${escapeHtml(formatDate(r.createdAt))}</span>
                  <div style="display:flex;gap:8px;">
                    ${ctx.user && r.userId === ctx.user.uid ? `<button type="button" class="btn btn-sm btn-danger delete-review-btn" data-id="${escapeHtml(r.id)}">${escapeHtml(t("deleteLabel"))}</button>` : ""}
                    ${ctx.user && r.userId !== ctx.user.uid ? `<button type="button" class="btn btn-sm btn-secondary report-review-btn" data-id="${escapeHtml(r.id)}">${escapeHtml(t("reportBtn"))}</button>` : ""}
                  </div>
                </div>
              </article>
            `).join("")
            : `<p style="color:var(--text-muted);">${escapeHtml(en ? "No reviews yet for this book." : "لا توجد مراجعات لهذا الكتاب بعد.")}</p>`}
        </div>
      </div>
    </section>
  `;

  bindDetailEvents();
}

function renderReviewComposer({ ctx, isOwnBook, userAlreadyReviewed, en }) {
  if (currentBook.status !== "approved") return "";
  if (!ctx.user) {
    return `<div class="alert alert-info"><a href="./login.html?next=${encodeURIComponent(`./book.html?id=${bookId}`)}">${escapeHtml(t("navLogin"))}</a> ${escapeHtml(en ? "to write a review." : "لكتابة تقييمك.")}</div>`;
  }
  if (isOwnBook) {
    return `<div class="alert alert-info">${escapeHtml(en ? "Authors cannot review their own books." : "لا يمكن للمؤلف تقييم كتابه الخاص.")}</div>`;
  }
  if (userAlreadyReviewed) {
    return `<div class="alert alert-success">${escapeHtml(en ? "You have already reviewed this book (duplicate reviews are prevented)." : "لقد قيّمت هذا الكتاب بالفعل (يُمنع تكرار التقييم لنفس الكتاب).")}</div>`;
  }
  if (platformSettings.requirePurchaseForReview && !purchased) {
    return `<div class="alert alert-warning">${escapeHtml(en ? "Only verified buyers can review this book right now." : "التقييم متاح فقط لمن أتمّوا شراء الكتاب فعليًا.")}</div>`;
  }

  return `
    <form id="review-form" class="form-stack" style="border-top:1px solid var(--border);padding-top:16px;">
      <h3 style="margin:0;font-size:1.05rem;">${escapeHtml(t("writeReviewTitle"))}</h3>
      <div class="form-group">
        <span class="form-label">${escapeHtml(t("ratingLabel"))}</span>
        <div class="star-picker" id="star-picker">
          ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-btn ${n <= selectedRating ? "active" : ""}" data-star="${n}">${n} ★</button>`).join("")}
        </div>
      </div>
      <div class="form-group">
        <label class="form-label" for="review-comment">${escapeHtml(t("commentLabel"))}</label>
        <textarea id="review-comment" class="input" required minlength="5" maxlength="1200"></textarea>
      </div>
      <div>
        <button type="submit" class="btn btn-primary" id="review-submit-btn">${escapeHtml(t("submitReviewBtn"))}</button>
      </div>
    </form>
  `;
}

function bindDetailEvents() {
  const ctx = getAuthContext();
  const en = getLang() === "en";

  document.getElementById("buy-book-btn")?.addEventListener("click", async () => {
    const res = await startBookCheckout({ book: currentBook, buyer: ctx.user });
    const box = document.getElementById("checkout-status-box");
    if (!res.ok && res.errorCode === "auth_required") {
      window.location.href = `./login.html?next=${encodeURIComponent(`./book.html?id=${bookId}`)}`;
      return;
    }
    if (!res.ok && res.errorCode === "payments_not_enabled") {
      box.className = "alert alert-warning";
      box.textContent = en
        ? `Payment gateway not enabled yet. Configured split for $${res.split.grossAmount.toFixed(2)}: $${res.split.authorNet.toFixed(2)} (80% author) / $${res.split.platformFee.toFixed(2)} (20% platform).`
        : `بوابة الدفع غير مفعّلة بعد. التقسيم المجهّز لسعر $${res.split.grossAmount.toFixed(2)}: $${res.split.authorNet.toFixed(2)} للمؤلف (80%) و$${res.split.platformFee.toFixed(2)} للمنصة (20%).`;
      showToast(t("paymentsDisabledNotice"), "warning");
    }
  });

  document.getElementById("fav-book-btn")?.addEventListener("click", async () => {
    if (!ctx.user) {
      window.location.href = `./login.html?next=${encodeURIComponent(`./book.html?id=${bookId}`)}`;
      return;
    }
    try {
      favorited = await toggleFavorite({ uid: ctx.user.uid, book: currentBook });
      showToast(favorited ? (en ? "Added to favorites" : "تمت الإضافة للمفضلة") : (en ? "Removed from favorites" : "تمت الإزالة من المفضلة"), "success");
      renderBookPage();
    } catch (err) {
      showToast(mapAuthError(err), "danger");
    }
  });

  document.querySelectorAll("#star-picker .star-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedRating = Number(btn.dataset.star);
      document.querySelectorAll("#star-picker .star-btn").forEach((b) => {
        b.classList.toggle("active", Number(b.dataset.star) <= selectedRating);
      });
    });
  });

  document.getElementById("review-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const comment = document.getElementById("review-comment").value.trim();
    if (comment.length < 5) {
      showToast(en ? "Review must be at least 5 characters." : "اكتب مراجعة من 5 أحرف على الأقل.", "warning");
      return;
    }
    const btn = document.getElementById("review-submit-btn");
    btn.disabled = true;
    try {
      await submitReview({
        bookId: currentBook.id,
        bookTitle: currentBook.title,
        userId: ctx.user.uid,
        userName: ctx.profile?.name || ctx.user.displayName || ctx.user.email,
        rating: selectedRating,
        comment,
        verifiedPurchase: purchased
      });
      showToast(en ? "Review published!" : "تم نشر مراجعتك!", "success");
      currentReviews = await listReviewsForBook(currentBook.id);
      renderBookPage();
    } catch (err) {
      showToast(mapAuthError(err), "danger");
    } finally {
      btn.disabled = false;
    }
  });

  document.querySelectorAll(".delete-review-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await deleteReview(btn.dataset.id);
        currentReviews = await listReviewsForBook(currentBook.id);
        showToast(en ? "Review deleted." : "تم حذف المراجعة.", "success");
        renderBookPage();
      } catch (err) {
        showToast(mapAuthError(err), "danger");
      }
    });
  });

  document.querySelectorAll(".report-review-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const reason = window.prompt(t("reportPrompt"));
      if (!reason || reason.trim().length < 3) return;
      try {
        await createReport({
          targetType: "review",
          targetId: btn.dataset.id,
          bookId: currentBook.id,
          reason,
          reporterId: ctx.user.uid,
          reporterEmail: ctx.user.email || ""
        });
        showToast(en ? "Report submitted for admin review." : "تم إرسال البلاغ لمراجعة الإدارة.", "success");
      } catch (err) {
        showToast(mapAuthError(err), "danger");
      }
    });
  });
}

async function loadData() {
  if (!isFirebaseConfigured()) {
    renderBookPage();
    return;
  }
  if (!bookId) {
    renderBookPage();
    return;
  }
  try {
    [currentBook, currentReviews, platformSettings] = await Promise.all([
      getBookById(bookId).catch(() => null),
      listReviewsForBook(bookId).catch(() => []),
      getPlatformSettings().catch(() => ({ requirePurchaseForReview: false }))
    ]);
    const allApproved = await listApprovedBooks().catch(() => []);
    const similar = allApproved.filter((b) => b.id !== bookId && (!currentBook?.category || b.category === currentBook.category)).slice(0, 4);
    if (similarEl && similar.length) {
      similarEl.innerHTML = `
        <div class="section-header"><h2 class="section-title">${escapeHtml(t("similarBooksTitle"))}</h2></div>
        <div class="books-grid">${similar.map(renderBookCard).join("")}</div>`;
    }
  } catch {
    currentBook = null;
  }
  renderBookPage();
}

onAuthContext(async (ctx) => {
  if (ctx.configured && ctx.user && currentBook) {
    [favorited, purchased] = await Promise.all([
      isBookFavorited(ctx.user.uid, currentBook.id).catch(() => false),
      hasVerifiedPurchase(ctx.user.uid, currentBook.id).catch(() => false)
    ]);
    renderBookPage();
  }
});

window.addEventListener("mogen:langchange", renderBookPage);
loadData();
