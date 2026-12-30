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
