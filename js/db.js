import { getFirebaseServices, fbDb } from "./firebase.js";

function requireDb() {
  const { configured, db } = getFirebaseServices();
  if (!configured || !db) {
    throw new Error("firebase_not_configured");
  }
  return db;
}

export async function listCategories() {
  const db = requireDb();
  const snap = await fbDb.getDocs(fbDb.query(fbDb.collection(db, "categories"), fbDb.orderBy("name", "asc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function saveCategory({ id = null, name, nameEn = "", slug }) {
  const db = requireDb();
  const cleanSlug = (slug || name).trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9\u0600-\u06FF-]/g, "");
  if (id) {
    await fbDb.updateDoc(fbDb.doc(db, "categories", id), {
      name: name.trim(),
      nameEn: nameEn.trim(),
      slug: cleanSlug,
      updatedAt: fbDb.serverTimestamp()
    });
    return id;
  }
  const ref = await fbDb.addDoc(fbDb.collection(db, "categories"), {
    name: name.trim(),
    nameEn: nameEn.trim(),
    slug: cleanSlug,
    createdAt: fbDb.serverTimestamp(),
    updatedAt: fbDb.serverTimestamp()
  });
  return ref.id;
}

export async function deleteCategory(id) {
  const db = requireDb();
  await fbDb.deleteDoc(fbDb.doc(db, "categories", id));
}

export async function listApprovedBooks() {
  const db = requireDb();
  const q = fbDb.query(
    fbDb.collection(db, "books"),
    fbDb.where("status", "==", "approved"),
    fbDb.orderBy("createdAt", "desc")
  );
  const snap = await fbDb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listBooksByAuthor(authorId) {
  const db = requireDb();
  const q = fbDb.query(
    fbDb.collection(db, "books"),
    fbDb.where("authorId", "==", authorId),
    fbDb.orderBy("createdAt", "desc")
  );
  const snap = await fbDb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listApprovedBooksByAuthor(authorId) {
  const db = requireDb();
  const q = fbDb.query(
    fbDb.collection(db, "books"),
    fbDb.where("authorId", "==", authorId),
    fbDb.where("status", "==", "approved"),
    fbDb.orderBy("createdAt", "desc")
  );
  const snap = await fbDb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listAllBooksAdmin() {
  const db = requireDb();
  const q = fbDb.query(fbDb.collection(db, "books"), fbDb.orderBy("createdAt", "desc"));
  const snap = await fbDb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getBookById(bookId) {
  const db = requireDb();
  const snap = await fbDb.getDoc(fbDb.doc(db, "books", bookId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function createBookSubmission({
  title,
  description,
  category,
  price,
  authorId,
  authorName,
  authorEmail,
  coverUrl = "",
  pdfPath = "",
  coverFileName = "",
  pdfFileName = "",
  filesPendingStorage = true
}) {
  const db = requireDb();
  const ref = await fbDb.addDoc(fbDb.collection(db, "books"), {
    title: title.trim(),
    description: description.trim(),
    category: category.trim(),
    price: Number(Number(price || 0).toFixed(2)),
    currency: "USD",
    authorId,
    authorName: authorName.trim(),
    authorEmail: authorEmail.trim().toLowerCase(),
    coverUrl,
    pdfPath,
    coverFileName,
    pdfFileName,
    filesPendingStorage: Boolean(filesPendingStorage),
    featured: false,
    status: "pending",
    ratingAvg: 0,
    reviewCount: 0,
    salesCount: 0,
    rejectionReason: "",
    reviewedAt: null,
    reviewedBy: null,
    createdAt: fbDb.serverTimestamp(),
    updatedAt: fbDb.serverTimestamp()
  });
  return ref.id;
}

export async function updateBookByAuthor(bookId, { title, description, category, price, resubmit = false }) {
  const db = requireDb();
  const payload = {
    title: title.trim(),
    description: description.trim(),
    category: category.trim(),
    price: Number(Number(price || 0).toFixed(2)),
    updatedAt: fbDb.serverTimestamp()
  };
  if (resubmit) {
    payload.status = "pending";
    payload.rejectionReason = "";
  }
  await fbDb.updateDoc(fbDb.doc(db, "books", bookId), payload);
}

export async function deleteBookByAuthor(bookId) {
  const db = requireDb();
  await fbDb.deleteDoc(fbDb.doc(db, "books", bookId));
}

export async function decideBookAdmin({ bookId, status, rejectionReason = "", adminUid, featured = false }) {
  const db = requireDb();
  await fbDb.updateDoc(fbDb.doc(db, "books", bookId), {
    status,
    rejectionReason: status === "rejected" ? rejectionReason.trim() : "",
    featured: status === "approved" ? Boolean(featured) : false,
    reviewedAt: fbDb.serverTimestamp(),
    reviewedBy: adminUid,
    updatedAt: fbDb.serverTimestamp()
  });
}

export async function getAuthorApplication(uid) {
  const db = requireDb();
  const snap = await fbDb.getDoc(fbDb.doc(db, "authorApplications", uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function submitAuthorApplication({ uid, name, email, bio, portfolioUrl = "" }) {
  const db = requireDb();
  await fbDb.setDoc(fbDb.doc(db, "authorApplications", uid), {
    uid,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    bio: bio.trim(),
    portfolioUrl: portfolioUrl.trim(),
    status: "pending",
    rejectionReason: "",
    reviewedAt: null,
    reviewedBy: null,
    createdAt: fbDb.serverTimestamp(),
    updatedAt: fbDb.serverTimestamp()
  });
}

export async function listAuthorApplicationsAdmin() {
  const db = requireDb();
  const q = fbDb.query(fbDb.collection(db, "authorApplications"), fbDb.orderBy("createdAt", "desc"));
  const snap = await fbDb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function decideAuthorApplicationAdmin({ uid, status, rejectionReason = "", adminUid, appData = null }) {
  const db = requireDb();
  const batch = fbDb.writeBatch(db);
  batch.update(fbDb.doc(db, "authorApplications", uid), {
    status,
    rejectionReason: status === "rejected" ? rejectionReason.trim() : "",
    reviewedAt: fbDb.serverTimestamp(),
    reviewedBy: adminUid,
    updatedAt: fbDb.serverTimestamp()
  });
  if (status === "approved") {
    batch.update(fbDb.doc(db, "users", uid), {
      role: "author",
      updatedAt: fbDb.serverTimestamp()
    });
    batch.set(fbDb.doc(db, "authors", uid), {
      uid,
      name: (appData?.name || "Author").trim(),
      bio: (appData?.bio || "").trim(),
      portfolioUrl: (appData?.portfolioUrl || "").trim(),
      approvedAt: fbDb.serverTimestamp()
    }, { merge: true });
  }
  await batch.commit();
}

export async function getUserPublicInfo(uid) {
  const db = requireDb();
  const snap = await fbDb.getDoc(fbDb.doc(db, "users", uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function updateOwnUserProfile(uid, { name, bio = "", website = "" }) {
  const db = requireDb();
  await fbDb.updateDoc(fbDb.doc(db, "users", uid), {
    name: name.trim(),
    bio: bio.trim(),
    website: website.trim(),
    updatedAt: fbDb.serverTimestamp()
  });
}

export async function listUsersAdmin() {
  const db = requireDb();
  const q = fbDb.query(fbDb.collection(db, "users"), fbDb.orderBy("createdAt", "desc"));
  const snap = await fbDb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function setUserDisabledAdmin(uid, disabled) {
  const db = requireDb();
  await fbDb.updateDoc(fbDb.doc(db, "users", uid), {
    disabled: Boolean(disabled),
    updatedAt: fbDb.serverTimestamp()
  });
}

export async function listReviewsForBook(bookId) {
  const db = requireDb();
  const q = fbDb.query(
    fbDb.collection(db, "reviews"),
    fbDb.where("bookId", "==", bookId),
    fbDb.orderBy("createdAt", "desc")
  );
  const snap = await fbDb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listReviewsByUser(uid) {
  const db = requireDb();
  const q = fbDb.query(
    fbDb.collection(db, "reviews"),
    fbDb.where("userId", "==", uid),
    fbDb.orderBy("createdAt", "desc")
  );
  const snap = await fbDb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function submitReview({ bookId, bookTitle, userId, userName, rating, comment, verifiedPurchase = false }) {
  const db = requireDb();
  const reviewId = `${bookId}_${userId}`;
  await fbDb.setDoc(fbDb.doc(db, "reviews", reviewId), {
    bookId,
    bookTitle: bookTitle || "",
    userId,
    userName: userName.trim(),
    rating: Number(rating),
    comment: comment.trim(),
    verifiedPurchase: Boolean(verifiedPurchase),
    createdAt: fbDb.serverTimestamp(),
    updatedAt: fbDb.serverTimestamp()
  });
  return reviewId;
}

export async function updateReview(reviewId, { rating, comment }) {
  const db = requireDb();
  await fbDb.updateDoc(fbDb.doc(db, "reviews", reviewId), {
    rating: Number(rating),
    comment: comment.trim(),
    updatedAt: fbDb.serverTimestamp()
  });
}

export async function deleteReview(reviewId) {
  const db = requireDb();
  await fbDb.deleteDoc(fbDb.doc(db, "reviews", reviewId));
}

export async function listFavorites(uid) {
  const db = requireDb();
  const q = fbDb.query(
    fbDb.collection(db, "favorites"),
    fbDb.where("userId", "==", uid),
    fbDb.orderBy("createdAt", "desc")
  );
  const snap = await fbDb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function isBookFavorited(uid, bookId) {
  const db = requireDb();
  const snap = await fbDb.getDoc(fbDb.doc(db, "favorites", `${uid}_${bookId}`));
  return snap.exists();
}

export async function toggleFavorite({ uid, book }) {
  const db = requireDb();
  const favRef = fbDb.doc(db, "favorites", `${uid}_${book.id}`);
  const snap = await fbDb.getDoc(favRef);
  if (snap.exists()) {
    await fbDb.deleteDoc(favRef);
    return false;
  }
  await fbDb.setDoc(favRef, {
    userId: uid,
    bookId: book.id,
    bookTitle: book.title || "",
    authorName: book.authorName || "",
    price: Number(book.price || 0),
    coverUrl: book.coverUrl || "",
    category: book.category || "",
    createdAt: fbDb.serverTimestamp()
  });
  return true;
}

export async function listPurchasesByBuyer(uid) {
  const db = requireDb();
  const q = fbDb.query(
    fbDb.collection(db, "purchases"),
    fbDb.where("buyerId", "==", uid),
    fbDb.orderBy("createdAt", "desc")
  );
  const snap = await fbDb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listPurchasesByAuthor(authorId) {
  const db = requireDb();
  const q = fbDb.query(
    fbDb.collection(db, "purchases"),
    fbDb.where("authorId", "==", authorId),
    fbDb.orderBy("createdAt", "desc")
  );
  const snap = await fbDb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function hasVerifiedPurchase(uid, bookId) {
  const db = requireDb();
  const q = fbDb.query(
    fbDb.collection(db, "purchases"),
    fbDb.where("buyerId", "==", uid),
    fbDb.where("bookId", "==", bookId),
    fbDb.where("paymentStatus", "==", "paid")
  );
  const snap = await fbDb.getDocs(q);
  return !snap.empty;
}

export async function createReport({ targetType = "review", targetId, bookId = "", reason, reporterId, reporterEmail = "" }) {
  const db = requireDb();
  const ref = await fbDb.addDoc(fbDb.collection(db, "reports"), {
    targetType,
    targetId,
    bookId,
    reason: reason.trim(),
    reporterId,
    reporterEmail: reporterEmail.trim().toLowerCase(),
    status: "open",
    resolutionNote: "",
    reviewedAt: null,
    reviewedBy: null,
    createdAt: fbDb.serverTimestamp()
  });
  return ref.id;
}

export async function listReportsAdmin() {
  const db = requireDb();
  const q = fbDb.query(fbDb.collection(db, "reports"), fbDb.orderBy("createdAt", "desc"));
  const snap = await fbDb.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function resolveReportAdmin({ reportId, status, resolutionNote = "", adminUid }) {
  const db = requireDb();
  await fbDb.updateDoc(fbDb.doc(db, "reports", reportId), {
    status,
    resolutionNote: resolutionNote.trim(),
    reviewedAt: fbDb.serverTimestamp(),
    reviewedBy: adminUid
  });
}

export async function getPlatformSettings() {
  const db = requireDb();
  const snap = await fbDb.getDoc(fbDb.doc(db, "settings", "platform"));
  return snap.exists()
    ? snap.data()
    : {
        registrationOpen: true,
        requirePurchaseForReview: false,
        platformFeePercent: 20,
        authorSharePercent: 80,
        storageEnabled: false,
        paymentsEnabled: false
      };
}

export async function savePlatformSettings(settings, adminUid) {
  const db = requireDb();
  await fbDb.setDoc(
    fbDb.doc(db, "settings", "platform"),
    {
      ...settings,
      updatedBy: adminUid,
      updatedAt: fbDb.serverTimestamp()
    },
    { merge: true }
  );
}

export async function submitContactMessage({ name, email, subject, message }) {
  const db = requireDb();
  const ref = await fbDb.addDoc(fbDb.collection(db, "contactMessages"), {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    subject: subject.trim(),
    message: message.trim(),
    status: "open",
    createdAt: fbDb.serverTimestamp()
  });
  return ref.id;
}

export async function listPublicAuthors() {
  const db = requireDb();
  const snap = await fbDb.getDocs(fbDb.query(fbDb.collection(db, "authors"), fbDb.orderBy("approvedAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getPublicAuthor(uid) {
  const db = requireDb();
  const snap = await fbDb.getDoc(fbDb.doc(db, "authors", uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}
