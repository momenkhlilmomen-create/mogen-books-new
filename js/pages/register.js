import { initShell, onAuthContext, showToast } from "../ui.js";
import { registerReader, mapAuthError } from "../auth.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import { t, getLang } from "../i18n.js";

initShell();

const form = document.getElementById("register-form");
const nameInput = document.getElementById("reg-name");
const emailInput = document.getElementById("reg-email");
const passwordInput = document.getElementById("reg-password");
const confirmInput = document.getElementById("reg-confirm");
const termsInput = document.getElementById("reg-terms");
const submitBtn = document.getElementById("reg-submit");
const feedback = document.getElementById("reg-feedback");

function showMsg(msg, kind = "danger") {
  feedback.className = `alert alert-${kind}`;
  feedback.textContent = msg;
  feedback.hidden = false;
}

onAuthContext((ctx) => {
  if (ctx.user) {
    window.location.href = "./index.html";
  }
});

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  feedback.hidden = true;

  if (!isFirebaseConfigured()) {
    showMsg(t("firebaseRequiredMsg"), "warning");
    return;
  }

  const en = getLang() === "en";
  const name = nameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const confirm = confirmInput.value;

  if (name.length < 2) {
    showMsg(en ? "Please enter your full name (at least 2 characters)." : "يرجى إدخال اسمك الكامل (حرفان على الأقل).", "warning");
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showMsg(en ? "Please enter a valid email address." : "يرجى إدخال بريد إلكتروني صحيح.", "warning");
    return;
  }
  if (password.length < 6) {
    showMsg(en ? "Password must be at least 6 characters." : "كلمة المرور يجب أن تكون 6 أحرف على الأقل.", "warning");
    return;
  }
  if (password !== confirm) {
    showMsg(en ? "Passwords do not match." : "كلمتا المرور غير متطابقتين.", "warning");
    return;
  }
  if (!termsInput.checked) {
    showMsg(en ? "You must agree to the Terms and Privacy Policy." : "يجب الموافقة على الشروط والأحكام وسياسة الخصوصية.", "warning");
    return;
  }

  submitBtn.disabled = true;
  try {
    await registerReader({ name, email, password });
    showToast(en ? "Account created successfully!" : "تم إنشاء حسابك بنجاح!", "success");
    window.location.href = "./index.html";
  } catch (err) {
    showMsg(mapAuthError(err), "danger");
  } finally {
    submitBtn.disabled = false;
  }
});
