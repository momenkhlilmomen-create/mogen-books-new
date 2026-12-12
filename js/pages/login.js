import { initShell, onAuthContext, showToast } from "../ui.js";
import { loginUser, resetPassword, mapAuthError } from "../auth.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import { t, getLang } from "../i18n.js";

initShell();

const form = document.getElementById("login-form");
const emailInput = document.getElementById("login-email");
const passwordInput = document.getElementById("login-password");
const rememberInput = document.getElementById("login-remember");
const submitBtn = document.getElementById("login-submit");
const feedback = document.getElementById("login-feedback");

const resetToggle = document.getElementById("toggle-reset-btn");
const resetBox = document.getElementById("reset-box");
const resetEmailInput = document.getElementById("reset-email");
const resetSubmitBtn = document.getElementById("reset-submit-btn");

function safeNextUrl() {
  const raw = new URLSearchParams(window.location.search).get("next") || "";
  if (raw.startsWith("./") || (/^[a-z0-9-]+\.html/i.test(raw) && !raw.includes("://"))) {
    return raw.startsWith("./") ? raw : `./${raw}`;
  }
  return "./index.html";
}

function showMsg(msg, kind = "danger") {
  feedback.className = `alert alert-${kind}`;
  feedback.textContent = msg;
  feedback.hidden = false;
}

onAuthContext((ctx) => {
  if (ctx.user && !ctx.isDisabled) {
    window.location.href = safeNextUrl();
  }
});

resetToggle?.addEventListener("click", () => {
  resetBox.hidden = !resetBox.hidden;
  if (!resetBox.hidden && emailInput.value.trim()) {
    resetEmailInput.value = emailInput.value.trim();
  }
});

resetSubmitBtn?.addEventListener("click", async () => {
  const email = resetEmailInput.value.trim();
  if (!email) {
    showMsg(getLang() === "en" ? "Enter your email first." : "أدخل بريدك الإلكتروني أولًا.", "warning");
    return;
  }
  if (!isFirebaseConfigured()) {
    showMsg(t("firebaseRequiredMsg"), "warning");
    return;
  }
  resetSubmitBtn.disabled = true;
  try {
    await resetPassword(email);
    showMsg(t("resetSentMsg"), "success");
  } catch (err) {
    showMsg(mapAuthError(err), "danger");
  } finally {
    resetSubmitBtn.disabled = false;
  }
});

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  feedback.hidden = true;

  if (!isFirebaseConfigured()) {
    showMsg(t("firebaseRequiredMsg"), "warning");
    return;
  }

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password) {
    showMsg(getLang() === "en" ? "Email and password are required." : "البريد الإلكتروني وكلمة المرور مطلوبان.", "warning");
    return;
  }

  submitBtn.disabled = true;
  try {
    const ctx = await loginUser({ email, password, remember: Boolean(rememberInput.checked) });
    if (ctx.isDisabled) {
      showMsg(t("disabledAccountMsg"), "danger");
      return;
    }
    showToast(getLang() === "en" ? "Welcome back!" : "أهلًا بعودتك!", "success");
    window.location.href = safeNextUrl();
  } catch (err) {
    showMsg(mapAuthError(err), "danger");
  } finally {
    submitBtn.disabled = false;
  }
});
