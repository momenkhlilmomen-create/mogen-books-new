/**
 * MOGEN Books — Firebase & Platform Configuration
 */

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAzEsgwlensctjJ7wFwEFW2gJFBCM4A1NM",
  authDomain: "mogen-books-new.firebaseapp.com",
  projectId: "mogen-books-new",
  storageBucket: "mogen-books-new.firebasestorage.app",
  messagingSenderId: "210480887870",
  appId: "1:210480887870:web:4a5cdaab4c08227f19796f"
};

export const PLATFORM_DEFAULTS = {
  name: "MOGEN Books",
  tagline: "Think Beyond. Create More.",
  currency: "USD",
  platformFeePercent: 20,
  authorSharePercent: 80
};

export const STORAGE_CONFIG = {
  enabled: false,
  provider: "unconfigured",
  maxCoverMB: 5,
  maxPdfMB: 50,
  allowedCoverTypes: ["image/jpeg", "image/png", "image/webp"],
  allowedPdfTypes: ["application/pdf"]
};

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
