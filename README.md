# ⚽ FIFA World Cup 2026 — বাংলা পোর্টাল

ফিফা বিশ্বকাপ ২০২৬-এর জন্য সম্পূর্ণ বাংলা পোর্টাল।  
**Real-time live score · গোলদাতা · কার্ড · লাইনআপ · বাংলাদেশ সময়**

![React](https://img.shields.io/badge/React-18-blue?style=flat-square&logo=react)
![Vite](https://img.shields.io/badge/Vite-5-purple?style=flat-square&logo=vite)
![API](https://img.shields.io/badge/football--data.org-Free%20API-green?style=flat-square)

---

## ✨ ফিচারসমূহ

| ফিচার | বিবরণ |
|-------|-------|
| 🔴 লাইভ স্কোর | প্রতি ৩০ সেকেন্ডে আপডেট |
| ⚽ গোলদাতা | কে গোল দিল, কত মিনিটে, কীভাবে (পেনাল্টি/ফ্রিকিক/সাধারণ) |
| 🟨🟥 কার্ড | হলুদ ও লাল কার্ড, কোন মিনিটে |
| 🔄 খেলোয়াড় পরিবর্তন | কে ঢুকল, কে বের হল |
| 📋 লাইনআপ | শুরুর একাদশ ও গঠন |
| 📅 সূচি | বিশ্বকাপ ২০২৬-এর সব ম্যাচ BST সময়ে |
| 🗂️ গ্রুপ | ৪৮ দলের গ্রুপ বিন্যাস |
| 📖 ইতিহাস | ১৯৮৬–২০২২ বিশ্বকাপের তথ্য |
| 📱 Responsive | মোবাইল ও ডেস্কটপ উভয়েই সুন্দর |
| 🇧🇩 বাংলা | সম্পূর্ণ বাংলায় |

**লিগ সাপোর্ট:** প্রিমিয়ার লিগ · লা লিগা · সিরি আ · বুন্দেসলিগা · লিগ ১ · চ্যাম্পিয়নস লিগ · পর্তুগাল লিগ · Championship · বিশ্বকাপ

---

## 🚀 GitHub থেকে চালু করার নিয়ম

### ধাপ ১ — Clone করুন
```bash
git clone https://github.com/YOUR_USERNAME/fifa-world-cup-2026.git
cd fifa-world-cup-2026
```

### ধাপ ২ — Dependencies install করুন
```bash
npm install
```

### ধাপ ৩ — API Key সেট করুন
`.env.example` ফাইলটি copy করে `.env.local` নাম দিন:
```bash
cp .env.example .env.local
```
তারপর `.env.local` ফাইল খুলে key বসান:
```
VITE_FD_API_KEY=আপনার_key_এখানে
```

### ধাপ ৪ — চালু করুন
```bash
npm run dev
```
Browser-এ যান: **http://localhost:3000**

---

## 🔑 API Key কীভাবে পাবেন (সম্পূর্ণ ফ্রি)

1. যান → **https://www.football-data.org/client/register**
2. নাম, Email দিয়ে Register করুন
3. Email-এ Confirmation link আসবে — click করুন
4. Login করুন → উপরে আপনার নামে click করুন → **My Account**
5. **API Key** কপি করুন (এরকম দেখতে: `a1b2c3d4e5f6...`)
6. `.env.local` ফাইলে বসান

**ফ্রি tier সুবিধা:**
- ✅ প্রতি মিনিটে ১০টি request
- ✅ প্রিমিয়ার লিগ, লা লিগা, সিরি আ, বুন্দেসলিগা, লিগ ১, চ্যাম্পিয়নস লিগ
- ✅ বিশ্বকাপ ২০২৬
- ✅ সম্পূর্ণ বিনামূল্যে, কোনো credit card লাগবে না

---

## 🌐 Vercel-এ Deploy (ফ্রি)

### পদ্ধতি ১ — GitHub দিয়ে (সহজ)
1. [vercel.com](https://vercel.com) → GitHub দিয়ে Login
2. **"New Project"** → আপনার repo বেছে নিন → **Import**
3. **Environment Variables** সেকশনে:
   - Name: `VITE_FD_API_KEY`
   - Value: আপনার API key
4. **Deploy** চাপুন — ৩০ সেকেন্ডে live!

### পদ্ধতি ২ — Vercel CLI
```bash
npm install -g vercel
vercel
# প্রশ্নের উত্তর দিন
# তারপর Dashboard-এ গিয়ে Environment Variable যোগ করুন
```

---

## 🗂️ ফাইল কাঠামো

```
fifa-world-cup-2026/
├── index.html          ← মূল HTML entry point
├── vite.config.js      ← Vite build configuration
├── package.json        ← Project dependencies
├── .gitignore          ← Git ignore rules
├── .env.example        ← API key template (এটা GitHub-এ যাবে)
├── .env.local          ← আপনার actual key (GitHub-এ যাবে না ✅)
├── README.md           ← এই ফাইল
└── src/
    ├── main.jsx        ← React entry point
    └── App.jsx         ← সম্পূর্ণ অ্যাপ (সব component এখানে)
```

---

## ⚠️ গুরুত্বপূর্ণ নোট

- `.env.local` ফাইল **কখনো GitHub-এ push করবেন না** — `.gitignore`-এ আছে তাই automatically বাদ যাবে ✅
- Vercel-এ deploy করলে সেখানে **আলাদাভাবে** Environment Variable দিতে হবে
- API rate limit: ফ্রি tier-এ প্রতি মিনিটে ১০টি request। অনেক user হলে paid plan নিতে হবে

---

## 🛠️ Tech Stack

| টেকনোলজি | কাজ |
|-----------|-----|
| React 18 | UI Framework |
| Vite 5 | Build Tool |
| football-data.org | Live Score API (ফ্রি) |
| Google Fonts | Noto Sans Bengali, Bebas Neue, Orbitron |

---

**তৈরি করেছেন Claude AI দ্বারা 🤖 | 🇧🇩 বাংলাদেশের ফুটবলপ্রেমীদের জন্য**
