# প্রজেক্ট রিভাইভিং দারুল হিকমা — ওয়েবসাইট

স্ক্যান করা বাংলা বইয়ের ডিজিটাল লাইব্রেরির পাবলিক স্ট্যাটিক ওয়েবসাইট। কোনো বিল্ড স্টেপ নেই — plain HTML/CSS/JS, GitHub Pages-এ সরাসরি চলবে।

আধুনিকায়নে: **সায়েম ইসতিয়াক**

## কাঠামো

- `index.html` — হোমপেজ (বইয়ের গ্রিড, খোঁজ, বিষয়-ছাঁকনি, ডার্ক/লাইট থিম)
- `search.json` — সব বইয়ের মেটাডেটা; হোমপেজের গ্রিড/খোঁজ এটি থেকেই চলে
- `books/<slug>/index.html` — প্রতিটি বইয়ের নিজস্ব পৃষ্ঠা (শেয়ারযোগ্য লিংক, OG মেটা)
- `books/<slug>.epub` / `books/<slug>.pdf` — ডাউনলোডযোগ্য ফাইল
- `img/cover-<slug>.jpg` — প্রচ্ছদ
- `reader.html` — epub.js দিয়ে ব্রাউজারেই অনলাইন পাঠক (`?file=<slug>.epub&title=...`)
- `assets/css/style.css`, `assets/js/theme.js` — স্টাইল ও থিম
- `.nojekyll` — GitHub Pages যেন ফাইলগুলো হুবহু পরিবেশন করে

## GitHub Pages-এ প্রকাশ

1. GitHub-এ একটি নতুন পাবলিক রিপো তৈরি করুন (যেমন `darul-hikma`)।
2. এই ফোল্ডারের সব ফাইল রিপোতে পুশ করুন:
   ```bash
   git init
   git add .
   git commit -m "Project Reviving Darul Hikma library site"
   git branch -M main
   git remote add origin https://github.com/<username>/darul-hikma.git
   git push -u origin main
   ```
3. রিপোর **Settings → Pages**-এ গিয়ে Source: *Deploy from a branch*, Branch: `main` / `(root)` সিলেক্ট করুন।
4. কয়েক মিনিট পর সাইট লাইভ হবে: `https://<username>.github.io/darul-hikma/`

সব লিংক আপেক্ষিক (relative), তাই সাবপাথে বা নিজস্ব ডোমেইনেও চলবে।

## নতুন বই যোগ করা

1. EPUB ও PDF রাখুন `books/<slug>.epub` ও `books/<slug>.pdf` নামে (slug: ছোট হাতের ইংরেজি, হাইফেন দিয়ে)।
2. প্রচ্ছদ রাখুন `img/cover-<slug>.jpg` নামে।
3. `search.json`-এ বইটির এন্ট্রি যোগ করুন (আগের এন্ট্রির কাঠামো অনুসরণ করে)।
4. `books/<slug>/index.html` তৈরি করুন — যেকোনো বিদ্যমান বইয়ের পৃষ্ঠা কপি করে শিরোনাম, লেখক, মেটা টেবিল ও ফাইলের নাম বদলে দিন।
5. হোমপেজের পরিসংখ্যান (বই/পৃষ্ঠা/শব্দ/টীকা) হালনাগাদ করুন।
6. কমিট ও পুশ করুন — GitHub Pages নিজে থেকেই আপডেট হবে।

## লগইন ও পড়ার অগ্রগতি (Firebase)

সাইটে ইমেইল/পাসওয়ার্ড ও Google লগইন এবং পড়ার অগ্রগতি সংরক্ষণের ব্যবস্থা আছে
(`assets/js/auth.js`)। ব্যাকএন্ড হিসেবে Firebase-এর ফ্রি টিয়ার ব্যবহার হয় —
GitHub Pages স্ট্যাটিক হোস্টিংয়েই চলবে, কোনো সার্ভার লাগবে না।
`assets/js/firebase-config.js`-এ আসল কনফিগ বসানোর আগ পর্যন্ত লগইন বন্ধ থাকবে
(সাইটে "সেটআপ করা হচ্ছে" বার্তা দেখাবে) এবং অগ্রগতি শুধু ব্রাউজারের
localStorage-এ সংরক্ষিত হবে।

### সেটআপের ধাপ (একবারই)

1. https://console.firebase.google.com -এ গিয়ে **Add project** দিয়ে নতুন
   প্রজেক্ট তৈরি করুন (নাম যেমন `darul-hikma`)। Google Analytics লাগবে না।
2. প্রজেক্টের হোমে **Web** আইকন (`</>`) দিয়ে একটি ওয়েব অ্যাপ যোগ করুন
   (নাম যেমন `darul-hikma-site`)। Firebase একটি `firebaseConfig` অবজেক্ট দেখাবে।
3. সেই কনফিগের মানগুলো `assets/js/firebase-config.js`-এর
   `DH_FIREBASE_CONFIG`-এ বসান (`REPLACE_ME` গুলো বদলে দিন), তারপর কমিট/পুশ করুন।
   এই কনফিগ পাবলিক হলেও সমস্যা নেই — নিরাপত্তা আসে নিচের Firestore rules থেকে।
4. বাম মেনুতে **Build → Authentication → Get started**, তারপর
   **Sign-in method** ট্যাবে দুটি প্রোভাইডার চালু করুন:
   - **Email/Password** → Enable
   - **Google** → Enable (সাপোর্ট ইমেইল হিসেবে নিজের ইমেইল দিন)
5. **Authentication → Settings → Authorized domains**-এ
   `darulhikma-ui.github.io` ডোমেইনটি যোগ করুন (নাহলে Google লগইন কাজ করবে না)।
6. বাম মেনুতে **Build → Firestore Database → Create database** —
   Production mode সিলেক্ট করে কাছের একটি লোকেশন (যেমন `asia-south1`) বেছে নিন।
7. Firestore-এর **Rules** ট্যাবে নিচের rules বসিয়ে **Publish** করুন:

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{userId}/progress/{bookId} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
     }
   }
   ```

   এতে প্রতিটি পাঠক শুধু নিজের অগ্রগতিই পড়তে/লিখতে পারবে।

### কীভাবে কাজ করে

- লগইন করা পাঠকের অগ্রগতি Firestore-এ
  `users/{uid}/progress/{bookSlug}` ডকুমেন্টে (`cfi`, `percent`, `title`,
  `updatedAt`) সংরক্ষিত হয়; বই আবার খুললে সেখান থেকেই পড়া শুরু হয়।
- লগইন ছাড়া অগ্রগতি ব্রাউজারের localStorage-এ থাকে।
- হোমপেজে "আমার পড়া" অংশে চলমান বইগুলো অগ্রগতিসহ দেখায়; বইয়ের পৃষ্ঠায়
  "পড়া চালিয়ে যান" বোতাম আসে।
