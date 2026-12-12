import { STORAGE_CONFIG } from "./firebase-config.js";

export function isStorageEnabled() {
  return Boolean(STORAGE_CONFIG.enabled);
}

/**
 * Validates a cover image file (MIME type, extension, size).
 */
export function validateCoverFile(file) {
  if (!file) {
    return { valid: false, code: "no_file" };
  }
  const maxBytes = STORAGE_CONFIG.maxCoverMB * 1024 * 1024;
  const extOk = /\.(jpe?g|png|webp)$/i.test(file.name || "");
  if (!STORAGE_CONFIG.allowedCoverTypes.includes(file.type) && !extOk) {
    return { valid: false, code: "invalid_cover_type" };
  }
  if (file.size <= 0 || file.size > maxBytes) {
    return { valid: false, code: "invalid_cover_size", maxMB: STORAGE_CONFIG.maxCoverMB };
  }
  return { valid: true };
}

/**
 * Validates a PDF manuscript file (MIME/extension, size, and %PDF- magic header).
 */
export async function validatePdfFile(file) {
  if (!file) {
    return { valid: false, code: "no_file" };
  }
  const maxBytes = STORAGE_CONFIG.maxPdfMB * 1024 * 1024;
  const extOk = /\.pdf$/i.test(file.name || "");
  if (!STORAGE_CONFIG.allowedPdfTypes.includes(file.type) && !extOk) {
    return { valid: false, code: "invalid_pdf_type" };
  }
  if (file.size <= 0 || file.size > maxBytes) {
    return { valid: false, code: "invalid_pdf_size", maxMB: STORAGE_CONFIG.maxPdfMB };
  }
  try {
    const headerBuf = await file.slice(0, 5).arrayBuffer();
    const header = new TextDecoder().decode(headerBuf);
    if (header !== "%PDF-") {
      return { valid: false, code: "invalid_pdf_signature" };
    }
  } catch {
    return { valid: false, code: "invalid_pdf_signature" };
  }
  return { valid: true };
}

/**
 * Storage adapter entry point.
 * Does NOT fake uploads. Returns STORAGE_NOT_ENABLED unless storage is genuinely configured.
 */
export async function uploadBookAsset({ kind, file, authorId, bookId }) {
  const check = kind === "cover" ? validateCoverFile(file) : await validatePdfFile(file);
  if (!check.valid) {
    return { ok: false, errorCode: check.code, details: check };
  }
  if (!isStorageEnabled()) {
    return {
      ok: false,
      errorCode: "storage_not_enabled",
      metadata: {
        kind,
        fileName: file.name,
        fileSize: file.size,
        contentType: file.type || (kind === "pdf" ? "application/pdf" : "image/jpeg"),
        targetPath: `books/${authorId}/${bookId}/${kind}/${file.name}`
      }
    };
  }
  // Future provider integration hook (Firebase Storage / signed URL endpoint) goes here.
  return { ok: false, errorCode: "storage_provider_missing" };
}
