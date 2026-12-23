# DocVault
বাংলা PDF বইয়ের অনলাইন দোকান ও লাইব্রেরি।

## লোকালে চালানো
1. `npm i`
2. `.env.example` কপি করে `.env` বানাও এবং নিজের মান বসাও
3. `npm start` -> http://localhost:3000

Admin login = `.env`-এর ADMIN_EMAIL / ADMIN_PASSWORD (প্রথমবার চালু হলে অ্যাকাউন্ট তৈরি হয়ে যায়)।

## গঠন
- `server.js` — Express সার্ভার ও সব API
- `schema.js` — PostgreSQL টেবিল (users, files, books, orders, authors)
- `public/` — ওয়েবসাইটের পেজগুলো
- বইয়ের PDF ও কভার ছবি ডেটাবেসের `files` টেবিলে থাকে; অ্যাডমিন প্যানেলে Storage-এ মোট আকার দেখা যায়
