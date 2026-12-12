import { getFirebaseServices, fbAuth, fbDb } from "./firebase.js";
import { getLang } from "./i18n.js";

export function mapAuthError(err) {
  const code = err?.code || err?.message || "";
  const en = getLang() === "en";
  if (code.includes("firebase_not_configured")) {
    return en
      ? "Firebase is not configured yet. Add your new project keys in js/firebase-config.js."
      : "لم يتم ربط مشروع Firebase الجديد بعد. أضف إعداداته في ملف js/firebase-config.js.";
  }
  if (code.includes("auth/email-already-in-use")) {
    return en ? "This email is already registered." : "هذا البريد الإلكتروني مسجّل بالفعل.";
  }
  if (code.includes("auth/invalid-email")) {
    return en ? "Please enter a valid email address." : "يرجى إدخال بريد إلكتروني صحيح.";
  }
  if (code.includes("auth/weak-password")) {
    return en ? "Password must be at least 6 characters." : "كلمة المرور يجب أن تكون 6 أحرف على الأقل.";
  }
  if (
    code.includes("auth/invalid-credential") ||
    code.includes("auth/wrong-password") ||
    code.includes("auth/user-not-found")
  ) {
    return en ? "Invalid email or password." : "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
  }
  if (code.includes("auth/too-many-requests")) {
    return en ? "Too many attempts. Please wait and try again." : "محاولات كثيرة متتالية. انتظر قليلًا ثم حاول مجددًا.";
  }
  if (code.includes("auth/user-disabled")) {
    return en ? "This account is disabled." : "تم تعطيل هذا الحساب.";
  }
  if (code.includes("permission-denied")) {
    return en ? "Permission denied by security rules." : "ليست لديك صلاحية لتنفيذ هذه العملية.";
  }
  return en ? `Unexpected error: ${code}` : `حدث خطأ غير متوقع: ${code}`;
}

export async function fetchUserContext(user) {
  const { configured, db } = getFirebaseServices();
  if (!configured || !user) {
    return { user: null, profile: null, isAdmin: false, isAuthor: false, isDisabled: false };
  }

  let profile = null;
  let isAdmin = false;

  try {
    const userSnap = await fbDb.getDoc(fbDb.doc(db, "users", user.uid));
    if (userSnap.exists()) {
      profile = { id: userSnap.id, ...userSnap.data() };
    }
  } catch {
    profile = null;
  }

  try {
    const adminSnap = await fbDb.getDoc(fbDb.doc(db, "admins", user.uid));
    isAdmin = adminSnap.exists() && adminSnap.data()?.active !== false;
  } catch {
    isAdmin = false;
  }

  const isDisabled = Boolean(profile?.disabled);
  const effectiveAdmin = isAdmin && !isDisabled;
  const isAuthor = !isDisabled && (profile?.role === "author" || effectiveAdmin);

  return {
    user,
    profile,
    isAdmin: effectiveAdmin,
    isAuthor,
    isDisabled
  };
}

export async function registerReader({ name, email, password }) {
  const { configured, auth, db } = getFirebaseServices();
  if (!configured) throw new Error("firebase_not_configured");

  const cred = await fbAuth.createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = name.trim();
  try {
    await fbAuth.updateProfile(cred.user, { displayName: cleanName });
  } catch {
    // Non-fatal if profile displayName update fails
  }

  await fbDb.setDoc(fbDb.doc(db, "users", cred.user.uid), {
    name: cleanName,
    email: (cred.user.email || email).trim().toLowerCase(),
    role: "reader",
    disabled: false,
    bio: "",
    website: "",
    createdAt: fbDb.serverTimestamp(),
    updatedAt: fbDb.serverTimestamp()
  });

  return cred.user;
}

export async function loginUser({ email, password, remember = true }) {
  const { configured, auth } = getFirebaseServices();
  if (!configured) throw new Error("firebase_not_configured");

  await fbAuth.setPersistence(
    auth,
    remember ? fbAuth.browserLocalPersistence : fbAuth.browserSessionPersistence
  );
  const cred = await fbAuth.signInWithEmailAndPassword(auth, email.trim(), password);
  return fetchUserContext(cred.user);
}

export async function resetPassword(email) {
  const { configured, auth } = getFirebaseServices();
  if (!configured) throw new Error("firebase_not_configured");
  await fbAuth.sendPasswordResetEmail(auth, email.trim());
}

export async function logoutUser() {
  const { configured, auth } = getFirebaseServices();
  if (!configured || !auth) return;
  await fbAuth.signOut(auth);
}

export function watchAuth(callback) {
  const { configured, auth } = getFirebaseServices();
  if (!configured || !auth) {
    callback({
      configured: false,
      user: null,
      profile: null,
      isAdmin: false,
      isAuthor: false,
      isDisabled: false
    });
    return () => {};
  }

  return fbAuth.onAuthStateChanged(auth, async (user) => {
    if (!user) {
      callback({
        configured: true,
        user: null,
        profile: null,
        isAdmin: false,
        isAuthor: false,
        isDisabled: false
      });
      return;
    }
    const ctx = await fetchUserContext(user);
    callback({ configured: true, ...ctx });
  });
}
