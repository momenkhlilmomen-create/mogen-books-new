import { isFirebaseConfigured } from "./firebase-config.js";
import { watchAuth, logoutUser } from "./auth.js";
import { t, getLang, setLang, applyTranslations, formatUSD, escapeHtml } from "./i18n.js";

let currentAuthState = {
  configured: isFirebaseConfigured(),
  user: null,
  profile: null,
  isAdmin: false,
  isAuthor: false,
  isDisabled: false
};

const authListeners = new Set();

export function onAuthContext(fn) {
  authListeners.add(fn);
  fn(currentAuthState);
  return () => authListeners.delete(fn);
}

export function getAuthContext() {
  return currentAuthState;
}

export function showToast(message, type = "info") {
  let container = document.getElementById("mogen-toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "mogen-toast-container";
    container.className = "toast-container";
    container.setAttribute("aria-live", "polite");
    document.body.appendChild(container);
  }
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 4200);
}

function getCurrentPageName() {
  const path = window.location.pathname.split("/").pop();
  return path || "index.html";
}

function navLink(href, i18nKey, activePage) {
  const isActive = activePage === href ? "active" : "";
  return `<a href="./${href}" class="${isActive}" data-i18n="${i18nKey}">${escapeHtml(t(i18nKey))}</a>`;
}

export function renderHeaderAndFooter() {
  const activePage = getCurrentPageName();
  const configured = isFirebaseConfigured();

  const existingBanner = document.getElementById("mogen-setup-banner");
  if (existingBanner) existingBanner.remove();
  if (!configured) {
    const banner = document.createElement("div");
    banner.id = "mogen-setup-banner";
    banner.className = "setup-banner";
    banner.innerHTML = `
      <div class="container">
        <div>
          <strong data-i18n="setupBannerTitle">${escapeHtml(t("setupBannerTitle"))}</strong>
          <span data-i18n="setupBannerBody">${escapeHtml(t("setupBannerBody"))}</span>
        </div>
        <a href="./about.html#setup" class="btn btn-sm btn-secondary">${getLang() === "en" ? "Setup Guide" : "دليل الربط"}</a>
      </div>
    `;
    document.body.prepend(banner);
  }

  const headerMount = document.getElementById("site-header");
  if (headerMount) {
    const { user, profile, isAdmin, isAuthor } = currentAuthState;
    const displayName = profile?.name || user?.displayName || user?.email?.split("@")[0] || "User";
    const initial = escapeHtml(displayName.trim().charAt(0).toUpperCase() || "M");

    const authDesktop = user
      ? `
        <div class="user-menu-wrap">
          <button type="button" class="user-pill" id="user-menu-trigger" aria-expanded="false">
            <span class="user-avatar-dot">${initial}</span>
            <span>${escapeHtml(displayName)}</span>
            <span aria-hidden="true">▾</span>
          </button>
          <div class="user-dropdown" id="user-menu-dropdown" role="menu">
            <a href="./library.html" data-i18n="navLibrary">${escapeHtml(t("navLibrary"))}</a>
            <a href="./favorites.html" data-i18n="navFavorites">${escapeHtml(t("navFavorites"))}</a>
            <a href="./reviews.html" data-i18n="navReviews">${escapeHtml(t("navReviews"))}</a>
            <a href="./apply-author.html" data-i18n="navApplyAuthor">${escapeHtml(t("navApplyAuthor"))}</a>
            ${isAuthor ? `<div class="divider"></div>
              <a href="./dashboard.html" data-i18n="navDashboard">${escapeHtml(t("navDashboard"))}</a>
              <a href="./upload-book.html" data-i18n="navUploadBook">${escapeHtml(t("navUploadBook"))}</a>` : ""}
            ${isAdmin ? `<div class="divider"></div>
              <a href="./admin.html" data-i18n="navAdmin">${escapeHtml(t("navAdmin"))}</a>` : ""}
            <div class="divider"></div>
            <button type="button" id="logout-btn-desktop" data-i18n="navLogout">${escapeHtml(t("navLogout"))}</button>
          </div>
        </div>
      `
      : `
        <a href="./login.html" class="btn btn-secondary btn-sm hide-sm" data-i18n="navLogin">${escapeHtml(t("navLogin"))}</a>
        <a href="./register.html" class="btn btn-primary btn-sm" data-i18n="navRegister">${escapeHtml(t("navRegister"))}</a>
      `;

    const authMobile = user
      ? `
        <a href="./library.html" data-i18n="navLibrary">${escapeHtml(t("navLibrary"))}</a>
        <a href="./favorites.html" data-i18n="navFavorites">${escapeHtml(t("navFavorites"))}</a>
        <a href="./reviews.html" data-i18n="navReviews">${escapeHtml(t("navReviews"))}</a>
        ${isAuthor ? `<a href="./dashboard.html" data-i18n="navDashboard">${escapeHtml(t("navDashboard"))}</a>
          <a href="./upload-book.html" data-i18n="navUploadBook">${escapeHtml(t("navUploadBook"))}</a>` : ""}
        ${isAdmin ? `<a href="./admin.html" data-i18n="navAdmin">${escapeHtml(t("navAdmin"))}</a>` : ""}
        <button type="button" id="logout-btn-mobile" data-i18n="navLogout">${escapeHtml(t("navLogout"))}</button>
      `
      : `
        <a href="./login.html" data-i18n="navLogin">${escapeHtml(t("navLogin"))}</a>
        <a href="./register.html" data-i18n="navRegister">${escapeHtml(t("navRegister"))}</a>
      `;

    headerMount.className = "site-header";
    headerMount.innerHTML = `
      <div class="container nav-bar">
        <a href="./index.html" class="brand-logo">
          <span class="brand-mark" aria-hidden="true">M</span>
          <span class="brand-text">
            <span class="brand-name">MOGEN Books</span>
            <span class="brand-tagline">Think Beyond. Create More.</span>
          </span>
        </a>
        <ul class="nav-links" aria-label="Primary">
          <li>${navLink("index.html", "navHome", activePage)}</li>
          <li>${navLink("explore.html", "navExplore", activePage)}</li>
          <li>${navLink("author.html", "navAuthors", activePage)}</li>
          <li>${navLink("apply-author.html", "navApplyAuthor", activePage)}</li>
          <li>${navLink("about.html", "navAbout", activePage)}</li>
          <li>${navLink("contact.html", "navContact", activePage)}</li>
        </ul>
        <div class="nav-actions">
          <button type="button" class="lang-switch" id="lang-switch-btn" aria-label="${escapeHtml(t("switchLangLabel"))}">
            ${escapeHtml(t("switchLang"))}
          </button>
          ${authDesktop}
          <button type="button" class="mobile-menu-btn" id="mobile-menu-toggle" aria-expanded="false" aria-label="${escapeHtml(t("menuOpen"))}">☰</button>
        </div>
      </div>
      <div class="mobile-drawer" id="mobile-drawer">
        <div class="container mobile-drawer-links">
          ${navLink("index.html", "navHome", activePage)}
          ${navLink("explore.html", "navExplore", activePage)}
          ${navLink("author.html", "navAuthors", activePage)}
          ${navLink("apply-author.html", "navApplyAuthor", activePage)}
          ${navLink("about.html", "navAbout", activePage)}
          ${navLink("contact.html", "navContact", activePage)}
          ${authMobile}
        </div>
      </div>
    `;

    document.getElementById("lang-switch-btn")?.addEventListener("click", () => {
      const next = getLang() === "ar" ? "en" : "ar";
      setLang(next);
      renderHeaderAndFooter();
      applyTranslations();
      window.dispatchEvent(new CustomEvent("mogen:langchange", { detail: { lang: next } }));
    });

    const menuBtn = document.getElementById("mobile-menu-toggle");
    const drawer = document.getElementById("mobile-drawer");
    menuBtn?.addEventListener("click", () => {
      const open = drawer.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });

    const userTrigger = document.getElementById("user-menu-trigger");
    const userDropdown = document.getElementById("user-menu-dropdown");
    userTrigger?.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = userDropdown.classList.toggle("open");
      userTrigger.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", () => {
      userDropdown?.classList.remove("open");
      userTrigger?.setAttribute("aria-expanded", "false");
    }, { once: true });

    const doLogout = async () => {
      await logoutUser();
      showToast(getLang() === "en" ? "Signed out successfully." : "تم تسجيل الخروج بنجاح.", "success");
      window.location.href = "./index.html";
    };
    document.getElementById("logout-btn-desktop")?.addEventListener("click", doLogout);
    document.getElementById("logout-btn-mobile")?.addEventListener("click", doLogout);
  }

  const footerMount = document.getElementById("site-footer");
  if (footerMount) {
    footerMount.className = "site-footer";
    footerMount.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div class="footer-col">
            <a href="./index.html" class="brand-logo" style="margin-bottom: 12px;">
              <span class="brand-mark" aria-hidden="true">M</span>
              <span class="brand-text">
                <span class="brand-name">MOGEN Books</span>
                <span class="brand-tagline">Think Beyond. Create More.</span>
              </span>
            </a>
            <p style="color: var(--text-secondary); font-size: 0.9rem; margin: 0;" data-i18n="footerDesc">${escapeHtml(t("footerDesc"))}</p>
          </div>
          <div class="footer-col">
            <h4 data-i18n="footerPlatform">${escapeHtml(t("footerPlatform"))}</h4>
            <ul>
              <li><a href="./index.html" data-i18n="navHome">${escapeHtml(t("navHome"))}</a></li>
              <li><a href="./explore.html" data-i18n="navExplore">${escapeHtml(t("navExplore"))}</a></li>
              <li><a href="./author.html" data-i18n="navAuthors">${escapeHtml(t("navAuthors"))}</a></li>
              <li><a href="./apply-author.html" data-i18n="navApplyAuthor">${escapeHtml(t("navApplyAuthor"))}</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h4 data-i18n="footerAccount">${escapeHtml(t("footerAccount"))}</h4>
            <ul>
              <li><a href="./login.html" data-i18n="navLogin">${escapeHtml(t("navLogin"))}</a></li>
              <li><a href="./register.html" data-i18n="navRegister">${escapeHtml(t("navRegister"))}</a></li>
              <li><a href="./library.html" data-i18n="navLibrary">${escapeHtml(t("navLibrary"))}</a></li>
              <li><a href="./favorites.html" data-i18n="navFavorites">${escapeHtml(t("navFavorites"))}</a></li>
              <li><a href="./dashboard.html" data-i18n="navDashboard">${escapeHtml(t("navDashboard"))}</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h4 data-i18n="footerLegal">${escapeHtml(t("footerLegal"))}</h4>
            <ul>
              <li><a href="./about.html" data-i18n="navAbout">${escapeHtml(t("navAbout"))}</a></li>
              <li><a href="./contact.html" data-i18n="navContact">${escapeHtml(t("navContact"))}</a></li>
              <li><a href="./terms.html" data-i18n="footerTerms">${escapeHtml(t("footerTerms"))}</a></li>
              <li><a href="./privacy.html" data-i18n="footerPrivacy">${escapeHtml(t("footerPrivacy"))}</a></li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© ${new Date().getFullYear()} MOGEN Books — <span data-i18n="footerRights">${escapeHtml(t("footerRights"))}</span></span>
          <span>USD • 80% Author / 20% Platform</span>
        </div>
      </div>
    `;
  }
}

export function renderBookCard(book) {
  const title = escapeHtml(book.title || "Untitled");
  const author = escapeHtml(book.authorName || "MOGEN Author");
  const category = escapeHtml(book.category || "");
  const rating = Number(book.ratingAvg || 0);
  const reviewCount = Number(book.reviewCount || 0);
  const priceText = escapeHtml(formatUSD(book.price));
  const bookHref = `./book.html?id=${encodeURIComponent(book.id)}`;

  const coverInner = book.coverUrl
    ? `<img src="${escapeHtml(book.coverUrl)}" alt="${title}" loading="lazy" />`
    : `<div class="book-cover-fallback">
         <span class="cover-brand">MOGEN BOOKS</span>
         <span class="cover-title">${title}</span>
         <span class="cover-author">${author}</span>
       </div>`;

  return `
    <article class="book-card">
      <a href="${bookHref}" class="book-cover-wrap">
        ${coverInner}
        <span class="book-price-tag">${priceText}</span>
      </a>
      <div class="book-body">
        ${category ? `<span class="book-category">${category}</span>` : ""}
        <h3 class="book-title"><a href="${bookHref}">${title}</a></h3>
        <div class="book-author">${escapeHtml(t("byAuthor"))} <a href="./author.html?id=${encodeURIComponent(book.authorId || "")}">${author}</a></div>
        <div class="book-meta">
          <span>★ ${rating > 0 ? rating.toFixed(1) : "—"} (${reviewCount})</span>
          <a href="${bookHref}" class="btn btn-sm btn-outline">${escapeHtml(t("viewDetails"))}</a>
        </div>
      </div>
    </article>
  `;
}

export function statusBadge(status) {
  const map = {
    pending: ["badge-warning", t("statusPending")],
    approved: ["badge-success", t("statusApproved")],
    rejected: ["badge-danger", t("statusRejected")],
    open: ["badge-warning", t("statusOpen")],
    resolved: ["badge-success", t("statusResolved")],
    dismissed: ["badge-muted", t("statusDismissed")]
  };
  const [cls, label] = map[status] || ["badge-muted", status || "—"];
  return `<span class="badge ${cls}">${escapeHtml(label)}</span>`;
}

export function initShell() {
  applyTranslations();
  renderHeaderAndFooter();
  watchAuth((ctx) => {
    currentAuthState = ctx;
    renderHeaderAndFooter();
    applyTranslations();
    authListeners.forEach((fn) => fn(ctx));
  });
}
