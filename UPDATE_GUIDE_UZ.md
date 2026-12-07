# Mustaqil ta’lim AI — v2.1 yangilanishi

## Eng xavfsiz o‘rnatish usuli

`mustaqil_talim_v2_1_patch.zip` ichida faqat qo‘shilgan/o‘zgargan manba fayllar bor. Arxivni vaqtinchalik papkaga oching, `frontend/` va `backend/` ichidagi fayllarni o‘zingizning ishlayotgan loyihalaringizning mos ildiz papkalariga nusxalang. Papkalarning o‘zini o‘chirib almashtirmang. `frontend_updated.zip` va `backend_updated.zip` siz yuborgan manba tarkibining yangilangan nusxalari; backend to‘liq ishga tushadigan mustaqil distributiv emas. Yuborilgan backendda `app/models` va `app/rag` manba papkalari mavjud emas. Mahalliy asl nusxangizdan ularni saqlang. `.env`, `.git`, `.venv`, yuklamalar, modellar, RAG ma'lumotlari, bazalar va storage sozlamalarini saqlang. Haqiqiy `.env` arxivdan chiqarib tashlandi; agar unda haqiqiy kalitlar bo‘lsa, tegishli provayderlarda yangilang. `.env.example` o‘zgarmagan.

1. Har ikkala loyihada `git status`, mavjud ishlarni zaxiralash va yangi branch yaratish: `git switch -c drawing-ai-v2.1-i18n`.
2. Patchni mos papkalarga qo‘llang. Frontendda mavjud `tsconfig.json` bo‘lsa, faqat zarur `resolveJsonModule` va `@/*` alias sozlamalarini birlashtiring (yuborilgan ZIPda bu fayl yo‘q edi).
3. Backend: odatdagi virtual muhitni faollashtiring, `python -m pytest -q` va quyidagi maqsadli testlarni bajaring. Frontend: `npm ci`, `node scripts/check-i18n.cjs`, `npm run build`, `npm run dev`.
4. Lokal/staging muhitda uch til, login, ikkala profil, etalon/ixtiyoriy rejimning ikki urinishi, natijalar, AI Mentor, RAG va analytics funksiyalarini tekshiring. Asl ishlayotgan production ma'lumotlariga tegmang.
5. Faqat muvaffaqiyatli sinovlardan keyin `git diff` orqali o‘zgarishlarni ko‘rib, commit/push va Vercel/Render deploy qiling. DB migratsiyasi, yangi AI API yoki yangi dependency talab qilinmaydi; backendning avvalgi `requirements.txt` saqlangan.

## O‘zgarishlar
- UZ/EN/RU til tanlash, brauzer xotirasida saqlash, 811 ta tarjima kaliti. Umumiy UI, diagnostik so‘rovnoma, bildirishnomalar va asosiy baholash yorliqlari. Noma'lum matn asl ko‘rinishda qoladi; foydalanuvchi topshiriqlari, RAG hujjatlari, generativ Mentor matni va barcha eski natijalar avtomatik tarjima qilinmaydi. Texnik JSON va raster overlay ichidagi FRONT/TOP/SIDE/3D? yozuvlari standart qisqa belgilarda qoladi. Barcha dinamik UI elementlari brauzerda qo‘lda tekshirilishi kerak.
- Etalonda ishonchli alohida ko‘rinishlarni geometrik moslashtirish, birma-bir translatsiya, shakl va o‘lchamni cho‘zmasdan taqqoslash. Asl joylashuv mezoni alohida qoladi. Qirqim yo‘qligi uchun ayrim ishonchli mos chizmalarni ortiqcha jazolash kamaytirildi.
- Ixtiyoriy rejimda kontur guruhlari, ikki yo‘nalishli uzun diagonal belgilari, o‘qlar mosligi, rol noaniqligi, o‘lcham klasterlari, shovqin va kontrast aniqlash yaxshilandi. Belgilash noaniq bo‘lsa, o‘qituvchi tekshiruvi tavsiya etiladi. Bo‘sh ramka uchun chizma mazmuni ballari berilmaydi.
- Matnli PDFda R20, Ø30, 45° kabi aniq o‘lcham yozuvlarini solishtirish diagnostikasi. Bu raster OCR yoki to‘liq CAD o‘lchash emas; har bir raqam va geometriyaga bog‘lanishini tekshirmaydi; nomoslikda qo‘lda tekshirish tavsiya qilinadi.
- Rubrika, mezonlarning maksimal ballari, autentifikatsiya, mavjud DB sxemasi va tajriba/nazorat guruhlari mantig‘i o‘zgarmadi. Engine `drawing-ai-v2.1.0`.

## Testlar va cheklovlar

Maqsadli backend testlari: `python -m pytest -q tests/test_etalon_projection_detection.py tests/test_hough_compat.py tests/test_drawing_ai_v2.py tests/test_view_evidence_v21.py` — 19 passed.
Frontend: tarjima modulining testlari o‘tdi; 63 TypeScript/TSX fayl sintaksis tekshiruvida xato topilmadi. To‘liq Next.js build va brauzer sinovi bajarilmadi: npm paketlari bu muhitda o‘rnatilmadi. Backendning to‘liq suite 12 collection error: yuborilmagan app.models/app.rag va mavjud bo‘lmagan pgvector.

`tests/fixtures/drawing_ai/baseline_results.json` eski versiyaning taqqoslash fayli sifatida o‘zgarishsiz. Yangi sinov `tests/fixtures/drawing_ai/v2_1_results.json`. Ballar real aniqlik foizi emas; bu faqat arxivdagi 5 fixture bo‘yicha ikki rejim natijasi. Real murakkab chizmalar, perspektiva, arxitektura, sxemalar, tutashmalar, standartlarga to‘liq moslik va raster raqamlar hali mustaqil etalonli datasetda baholanmagan; yangi model o‘qitilmadi. Bir xil murakkab chizma etalonga mos tushishi dizaynning o‘zi standartlarga to‘liq mosligini isbotlamaydi. Komissiyadan oldin o‘qituvchi ekspert baholari bilan alohida sinov o‘tkazing. Ilmiy tajriba davomida versiyalarni aralashtirmang: eski baholarni avtomatik qayta hisoblamang, yangi versiya uchun alohida qayd yuriting.

| Rejim | Namuna | Avval | Hozir |
|---|---|---:|---:|
| etalon | identical.png | 100.0 | 100.0 |
| etalon | shifted.png | 61.33 | 98.0 |
| etalon | missing_views.png | 38.33 | 38.33 |
| etalon | noisy.png | 76.33 | 76.33 |
| etalon | blank_frame.png | 18.0 | 4.0 |
| optional | identical.png | 88 | 88 |
| optional | shifted.png | 88 | 88 |
| optional | missing_views.png | 69 | 68 |
| optional | noisy.png | 100 | 96 |
| optional | blank_frame.png | 16 | 0 |
