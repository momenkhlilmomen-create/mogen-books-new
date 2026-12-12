import { initShell, showToast } from "../ui.js";
import { isFirebaseConfigured } from "../firebase-config.js";
import { submitContactMessage } from "../db.js";
import { mapAuthError } from "../auth.js";
import { t, getLang } from "../i18n.js";

initShell();

const form = document.getElementById("contact-form");
const fb = document.getElementById("contact-feedback");

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  fb.hidden = true;
  const en = getLang() === "en";

  if (!isFirebaseConfigured()) {
    fb.className = "alert alert-warning";
    fb.textContent = t("firebaseRequiredMsg");
    fb.hidden = false;
    return;
  }

  const name = document.getElementById("contact-name").value.trim();
  const email = document.getElementById("contact-email").value.trim();
  const subject = document.getElementById("contact-subject").value.trim();
  const message = document.getElementById("contact-message").value.trim();

  if (name.length < 2 || !email.includes("@") || message.length < 10) {
    fb.className = "alert alert-warning";
    fb.textContent = en ? "Please enter valid contact details and a message of at least 10 characters." : "يرجى إدخال بيانات صحيحة ورسالة لا تقل عن 10 أحرف.";
    fb.hidden = false;
    return;
  }

  const btn = document.getElementById("contact-submit");
  btn.disabled = true;
  try {
    await submitContactMessage({ name, email, subject, message });
    form.reset();
    fb.className = "alert alert-success";
    fb.textContent = en ? "Your message has been received." : "تم استلام رسالتك بنجاح.";
    fb.hidden = false;
    showToast(fb.textContent, "success");
  } catch (err) {
    fb.className = "alert alert-danger";
    fb.textContent = mapAuthError(err);
    fb.hidden = false;
  } finally {
    btn.disabled = false;
  }
});
