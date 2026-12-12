/**
 * MOGEN Books — Firebase & Platform Configuration
 *
 * IMPORTANT:
 * Create a brand-new Firebase project in Firebase Console (https://console.firebase.google.com)
 * and paste its Web App configuration below. Do NOT reuse keys from any older project,
 * and NEVER place Service Account JSON or private API secrets in client files.
 */

export const FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

export const PLATFORM_DEFAULTS = {
  name: "MOGEN Books",
  tagline: "Think Beyond. Create More.",
  currency: "USD",
  platformFeePercent: 20,
  authorSharePercent: 80
};

/**
 * File storage configuration.
 * Keep enabled: false until a real storage service (e.g., Firebase Storage on Blaze plan
 * or another configured object storage provider) is provisioned and verified.
 */
export const STORAGE_CONFIG = {
  enabled: false,
  provider: "unconfigured",
  maxCoverMB: 5,
  maxPdfMB: 50,
  allowedCoverTypes: ["image/jpeg", "image/png", "image/webp"],
  allowedPdfTypes: ["application/pdf"]
};

/**
 * Payment gateway configuration.
 * Keep enabled: false until a real payment provider + server-side webhook verification
 * are integrated and tested.
 */
export const PAYMENT_CONFIG = {
  enabled: false,
  provider: "unconfigured",
  currency: "USD",
  platformFeePercent: 20,
  authorSharePercent: 80
};

export function isFirebaseConfigured() {
  const { apiKey, authDomain, projectId, appId } = FIREBASE_CONFIG;
  return Boolean(
    apiKey && authDomain && projectId && appId &&
    !String(apiKey).startsWith("REPLACE_") &&
    !String(projectId).startsWith("REPLACE_")
  );
}
