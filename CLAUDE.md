# 🧰 প্রতিটি কাজের শুরুতে স্কিল (মালিকের নির্দেশ, ২০২৬-১২-২৬, বাধ্যতামূলক)
কাজ শুরুর আগে একবার:
```bash
git clone -q https://x-access-token:$GH_TOKEN@github.com/alamgirabdullahgh/claude-skills.git /home/claude/claude-skills
git -C /home/claude/claude-skills remote set-url origin https://github.com/alamgirabdullahgh/claude-skills.git
bash /home/claude/claude-skills/install.sh core   # ভিডিও/অডিও/3D/অটোমেশন হলে গ্রুপের নামও যোগ করো
```
সেখানে মেলা স্কিল না পেলে: `bash /home/claude/claude-skills/library.sh <ইংরেজি শব্দ>` (৪,২০০+ স্কিল; ব্যবহারের আগে SKILL.md ও স্ক্রিপ্ট পড়ে যাচাই)।
তারপর `/home/claude/skills-lib/INDEX.md` দেখে কাজের সাথে মেলা `SKILL.md` পুরো পড়ে তবেই শুরু। কাজ শেষ বলার আগে `verification-before-completion` মানো। স্কিলের কথা মালিকের নির্দেশের সাথে না মিললে মালিকের নির্দেশই চলবে।

# Daily OCR (নিয়ম)
- টোকেন/পাসওয়ার্ড/সাইনিং কী কোনো ফাইল, কমিট, লগ বা remote URL-এ লিখবে না (রিপো পাবলিক)।
- পাতার চেহারা বদলালে ব্রাউজারে (playwright) মোবাইল মাপে স্ক্রিনশট নিয়ে দেখে যাচাই করবে।
- নোট/PDF OCR-এর কোড (`note.js`, `pdfocr.js`, `*.css`) আগে Daily Ruqyah-র সাথে হুবহু ছিল; বদলালে এখানেই বদলাও।
- আপডেট ও মেনুর কোড Daily Ruqyah-র মতোই রাখো।
- বিজ্ঞাপন (AdMob) সরানো হয়েছে (অ্যাপ প্লে স্টোরে নেই, বিজ্ঞাপন আসত না)। আবার লাগলে গিট-ইতিহাস থেকে `ads.js` ও বিল্ডের অংশ ফেরত আনো।
- Note-এর সাইডবারে (ড্রয়ার) "Text to speech" আছে: `tts.js` ও `ttstok.enc.js` Daily Ruqyah থেকে হুবহু কপি; পাতা `#tts` (`#drTts`)। টোকেন মালিকের লগইন-চাবি (`drBk`) ছাড়া খোলে না।
- "AI assistant" এখন চ্যাট-এজেন্ট (`note.js`-এর `agPanel`): চ্যাট বক্স, API key বোতাম চ্যাটের ভেতরেই; নোট পড়া/লেখা/এডিট/নতুন/ট্র্যাশ ও অনলাইন সার্চ-ফেচ (r.jina.ai, ব্যর্থ হলে Wikipedia)। এডিটে "Undo edit" আছে।
- "AI assistant"-এর চেহারা Daily Browser-এর `agent-hub.html` (Daily Agent) থেকে নেওয়া: হেডারে "🧭 Daily Agent" ও "🗑 চ্যাট সাফ"; নিচে "Give instructions" বক্স, ＋ (টেক্সট ফাইল সংযুক্ত), এজেন্ট বাছাই বোতাম (মেনুতে "＋ API key দিয়ে এজেন্ট যোগ করুন") ও পাঠানোর তীর। মালিক হুবহু কপি চান: Daily Browser/Daily Ruqyah-র কোনো অংশ আনতে বললে নিজে নতুন করে বানিও না, আগে মূল কোড কপি করো।
- APK-তে R8 কোড ও রিসোর্স ছাঁটাই চালু (build-apk.yml)। নতুন নেটিভ লাইব্রেরি বা reflection যোগ করলে proguard-rules অংশে keep নিয়ম দাও ও ফোনে পরীক্ষা করাও।
