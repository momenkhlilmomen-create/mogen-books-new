# MOGEN Books — Think Beyond. Create More.

منصة عالمية لاكتشاف وشراء ونشر الكتب الإلكترونية (العربية RTL + الإنجليزية LTR) بالعملة الأساسية USD، متوافقة مع GitHub Pages وFirebase (Authentication + Cloud Firestore).

## الصفحات (18 صفحة)
- `index.html` — الصفحة الرئيسية
- `login.html` / `register.html` — تسجيل الدخول وإنشاء الحساب واستعادة كلمة المرور
- `explore.html` — البحث والتصفية والترتيب
- `book.html` — تفاصيل الكتاب والتقييمات والمفضلة والبلاغات
- `author.html` — دليل وصفحة المؤلف العامة
- `apply-author.html` — التقديم للحصول على حساب مؤلف
- `dashboard.html` — لوحة المؤلف (الكتب والأرباح الحقيقية 80% / 20%)
- `upload-book.html` — إرسال كتاب والتحقق من الغلاف وملف PDF
- `library.html` — مكتبة القارئ وبيانات الحساب
- `favorites.html` — الكتب المفضلة
- `reviews.html` — مراجعاتي
- `admin.html` — لوحة الإدارة المحمية بـ UID
- `about.html`, `contact.html`, `terms.html`, `privacy.html`, `404.html`

## خطوات التفعيل بعد النشر
1. أنشئ مشروعًا جديدًا في Firebase Console وفعّل Authentication (Email/Password) وCloud Firestore.
2. انسخ إعدادات الويب (Firebase Web Config) إلى `js/firebase-config.js`.
3. انسخ محتوى `firestore.rules` إلى Firestore Rules واضغط Publish.
4. أضف نطاق GitHub Pages (`momenkhlilmomen-create.github.io`) في Authentication → Settings → Authorized domains.
5. أنشئ حسابك من `register.html`، ثم أضف مستندًا في Firestore داخل مجموعة `admins` بمعرّفك `UID` ويحتوي `{ "active": true }`.
6. فعّل GitHub Pages من Settings → Pages → فرع `main`.
