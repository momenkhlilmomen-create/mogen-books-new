import { PAYMENT_CONFIG } from "./firebase-config.js";

export function isPaymentsEnabled() {
  return Boolean(PAYMENT_CONFIG.enabled);
}

/**
 * Calculates exact 20% platform / 80% author revenue split in USD.
 */
export function calculateRevenueSplit(priceUsd) {
  const gross = Math.max(0, Number(priceUsd) || 0);
  const platformFee = Math.round(gross * (PAYMENT_CONFIG.platformFeePercent / 100) * 100) / 100;
  const authorNet = Math.round((gross - platformFee) * 100) / 100;
  return {
    currency: PAYMENT_CONFIG.currency,
    grossAmount: Number(gross.toFixed(2)),
    platformFeePercent: PAYMENT_CONFIG.platformFeePercent,
    authorSharePercent: PAYMENT_CONFIG.authorSharePercent,
    platformFee,
    authorNet
  };
}

/**
 * Payment checkout entry point.
 * Never fabricates a successful purchase or writes a paid record from the client.
 */
export async function startBookCheckout({ book, buyer }) {
  if (!book || book.status !== "approved") {
    return { ok: false, errorCode: "book_not_available" };
  }
  if (!buyer) {
    return { ok: false, errorCode: "auth_required" };
  }
  if (!isPaymentsEnabled()) {
    return {
      ok: false,
      errorCode: "payments_not_enabled",
      split: calculateRevenueSplit(book.price)
    };
  }
  // Future server-verified payment session redirect goes here.
  return { ok: false, errorCode: "payment_provider_missing" };
}
