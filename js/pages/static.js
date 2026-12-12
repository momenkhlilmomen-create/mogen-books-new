import { initShell } from "../ui.js";
import { getLang } from "../i18n.js";

initShell();

function syncLangBlocks() {
  const lang = getLang();
  document.querySelectorAll("[data-lang-block]").forEach((el) => {
    el.hidden = el.getAttribute("data-lang-block") !== lang;
  });
}

window.addEventListener("mogen:langchange", syncLangBlocks);
syncLangBlocks();
