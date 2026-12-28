# Nam-nam: document de predare pentru un alt AI

Citește tot fișierul înainte să modifici ceva. E scris de AI-ul care a lucrat la proiect, la 27 decembrie 2026.

## 1. Cine și ce

- Utilizator: **Ionuț**, student, fără buget mare. Scrie în română, scurt. Vrea rezultate care merg, nu explicații lungi.
- Aplicația: **Nam-nam** (cu cratimă), plan de mese, cumpărături, cămară și calorii, în română.
- Platforme: APK Android (cu actualizare din aplicație) și varianta web/PWA pentru iPhone: https://ionut43.github.io/nutritie
- Cod: https://github.com/ionut43/nutritie
- Viziune: pentru mai mulți oameni, cu gusturi diferite; ceva ce nu există pe piață; poate publicare mai târziu.

## 2. Cum vrea să lucreze

- La schimbări de design: **întâi poze cu variante**, apoi codul.
- Spune-ți părerea și ce ai face tu.
- La predarea codului prin zip: îl dezarhivează peste proiect, apoi în GitHub Desktop: Fetch origin, Pull origin, Commit to main, Push origin. **Întâi Fetch/Pull mereu**, pentru că un bot face commit-uri cu `src/data/prices_live.json`.
- Nu pune `prices_live.json` în zip.
- Fără numere de versiune în mesaje.

## 3. Ce vrea de la aplicație

- Rețete cunoscute și apetisante, pe gustul omului.
- **Varietate**: același tip de fel cel mult o dată la 2–3 săptămâni, chiar și cu buget mic (ex. paste cu pesto). S-a plâns că primea mereu aripioare și carne de porc în suc propriu.
- Bugetul respectat cu ±50 lei.
- La orice mâncare adăugată (poză sau text), aplicația întreabă ce masă a fost: mic dejun, prânz, cină, gustare, desert.
- Prima pagină aerisită, mesele separate între ele, plăcută ca sursă de informație; caloriile integrate frumos în ea.
- Gătitul separat de pagina „Azi”.
- Greutatea, caloriile și obiectivul le vede doar omul respectiv, nimeni din familie.
- Micul dejun: fiecare alege cât de diferit îl vrea.
- Nicio funcție nu se scoate; fiecare apare unde ai nevoie de ea și se găsește ușor.
- Română și engleză (engleza: butoanele și cele 250–300 de rețete din plan). Doar România.

## 4. Decizii de design

- Nume: „Nam-nam”. A respins variantele „de copii” și cele care sună ca un magazin (HomeBite „arată ca Dedeman”).
- Iconiță: biscuite (cookie), varianta 3; există și variante dark și tinted pentru iOS.
- Temă preferată: **„Tematica Alexia”** (roz-mov pe fundal închis), în `src/ui/kit.tsx`, id `alexia`.
- Micul dejun / masa următoare apare mare pe prima pagină, cu poză; îi place asta.
- **Design ales (27 decembrie): farfuria pe fața de masă sus, banii, caloriile și săptămâna jos.** Fiecare temă are fața ei de masă; jos e liniștit: un fundal simplu, fără casete colorate, cu o singură culoare de accent (prea multă culoare îl deranjează). Tema „Caiet de rețete” a fost ștearsă. Trei taburi: Săptămâna, Cumpărături, Rețete; setările într-un buton sus. Uneltele stau colorate pe raft, cele pe care nu le ai sunt gri. E în cod (vezi „Ecranele” la secțiunea 6). Macheta aprobată: planșa Claude Design a lui Ionuț, „Aplicația, de încercat”.
- Pe prima pagină: ce mănânci azi, iar separat ce gătești în avans și ce ingrediente lipsesc.
- Alegeri mai vechi din poze (înlocuite de cele de mai sus): adăugare masă varianta A, pagina Azi varianta A, gătit separat varianta B. La gătit a cerut „mai multe idei”; nu e clar dacă se referea la design sau la varietatea mâncărurilor. Întreabă-l dacă revine la subiect.

## 5. Reguli de securitate și legale (obligatorii)

- `CHEI-ANDROID.txt` (cheia de semnare Android) **nu se dă niciunui AI, nu se pune în git sau în zip**. Ionuț îl păstrează separat; în GitHub e ca secrete `ANDROID_KEYSTORE_BASE64` și `ANDROID_KEYSTORE_PASSWORD`. Fără aceeași cheie, APK-ul nou nu se instalează peste cel vechi.
- Excluse din zip: `*CHEI*`, `*.keystore`, `*.jks`, `.env*`.
- Supabase: URL-ul și cheia „publishable” din `src/sync/config.ts` sunt publice. **Cheia secretă (`sb_secret_…` / service_role) și parola bazei de date nu se cer și nu se salvează.**
- Nu schimba `slug`, `package`, `scheme` (`nutritie`, `ro.ionut.nutritie`): altfel se strică actualizarea și site-ul. Doar numele afișat e „Nam-nam”.
- Jamila Cuisine interzice roboții AI în robots.txt: nu o accesa automat. Laura și e-retete permit.
- Din rețete străine se iau doar nume, ingrediente, cantități, porții, timp, link și ID video. Pașii se scriu cu cuvintele tale; fără texte sau poze copiate.
- Poze: doar licențe CC fără ND, cu credit, verificate cu ochiul. Nu ocoli limitările site-urilor (Wikimedia 429, Openverse).

## 6. Tehnic

- Expo SDK 58, React Native 0.88, expo-router, TypeScript, zustand (persist `nutritie-v1`), variante `.web.tsx`. Vezi `AGENTS.md`: verifică documentația Expo a versiunii.
- `.github/workflows/build.yml`: APK la fiecare push; IPA doar pornit de mână (nu a fost testat pe Mac după redenumirea în Nam-nam).
- `web.yml`: publică site-ul pe GitHub Pages. `prices.yml`: prețurile, lunea.
- `src/app/`: ecranele. `src/logic/`: logica. `src/data/`: ingrediente și rețete (`retete/`). `src/sync/` + `supabase/schema.sql`: familie și rețete publice.
- Planificator: `src/logic/planner.ts` (dishFamily, istoric, isHomely, houseTaste, scor pe masă).
- Rețete populare: `POPULAR` în `src/data/curation.ts`; rețete de student: `src/data/retete/studenti.ts`.
- OCR bonuri: web cu tesseract.js (~15 MB la prima folosire), nativ cu `modules/nutri-ocr`.
- Recunoaștere în poze (CLIP): orice rețetă nouă (nu garnitură) cere refacerea vectorilor: `npx tsx scripts/dump_data.ts > data.json && python3 scripts/build_vision.py data.json <folder CLIP>` (scriptul are nevoie de modelul text CLIP, care nu e în repo).
- `README.md` e parțial vechi (spune 211 rețete; acum sunt 1526).

### Ecranele

- `(tabs)/index.tsx`: Săptămâna (fața de masă, farfuria, butonul mesei, bani și calorii, „Ce ai mâncat?”, ce e de gătit cu ce lipsește, zilele). `saptamana.tsx`: toată săptămâna, planul nou. `tu.tsx`: „Doar pentru tine” (calorii, greutate). `(tabs)/lista.tsx` + `src/ui/ShoppingView.tsx`: lista cu sursa fiecărui preț, comparația între magazine, „Actualizează prețurile”; cămara. `(tabs)/retete.tsx`. `profil.tsx`: setările. `unelte.tsx`: raftul.
- `(tabs)/plan.tsx`, `calorii.tsx`, `eu.tsx` sunt goale, doar trimit mai departe; pot fi șterse. În taburi, `href: null` face ruta de neatins, deci paginile noi se pun în `src/app/`, nu în `(tabs)`.
- Prima pagină (27 dec., aleasă de Ionuț din machetă, varianta 1): trei farfurii MICI așezate ca la masă (`src/ui/MealTable.tsx`); apeși una, se mărește și celelalte ies de pe masă; jos se schimbă doar ziua. Mișcarea e doar din `transform`/`opacity`, pe firul nativ. Pozele de mâncare sunt mereu rotunde (`Dish`). Vrea să vadă design-ul ÎNAINTE de cod.
- Caloriile (`src/logic/energy.ts`): ecuațiile EER 2023 (National Academies, măsurate cu apă dublu marcată), nu Mifflin × factor; factorul vechi de 1,25 la birou era prea mic.
- Masa ține toate cele 7 zile desenate dinainte și ziua aleasă în ea (`WeekTable`), ca schimbarea zilei să pornească imediat; nu muta ziua aleasă înapoi în pagină.
- Planul alege feluri cu poză (`src/logic/picture.ts`); la buget foarte strâns (`anyPhoto`) intră și câteva fără. Pozele noi de pe Wikimedia Commons: `photos_commons.ts` + `photos_commons_credit.ts` (autor, licență, pagina); Ionuț vrea poze care seamănă cu felul ȘI sunt apetisante, altfel mai bine lipsă. 140 de feluri au imagini generate cu Gemini (grile 3×3, decupate din capturi; descărcarea din Gemini nu merge pe PC-ul lui) (`photos_ai.ts`, marcate „Imagine generată”), acceptate de Ionuț; de înlocuit cu poze reale.
- `src/ui/table.tsx`: pânza (din `View`-uri, nu din model SVG), farfuria, rândurile simple.
- Bara de taburi proprie (`(tabs)/_layout.tsx`) schimbă taburile cu `navigateToTab(route.key)`; `navigation.navigate` nu există în expo-router 58. După orice schimbare la navigare, apasă efectiv butoanele, nu deschide doar adresele. `src/ui/ToolArt.tsx`: desenele uneltelor.
- `src/data/photo_focus.ts`: unde e mâncarea în fiecare poză `[x, y, latura, 1 = farfurie rotundă]` și `BAD_PHOTO`, 16 poze care nu arată felul (nu se afișează). O rețetă nouă cu poză fără intrare aici se taie pe centru.
- „De gătit azi” folosește `cookNext` din `planner.ts` peste tot, ca să fie același număr în ambele pagini.

### Comenzi

```
npm ci
npm test
npx tsc --noEmit
npx tsx scripts/audit-budget.ts
npx tsx scripts/audit-variety.ts 250
WEB_BASE=/nutritie npx expo export --platform web --output-dir dist && python3 scripts/web_pwa.py dist /nutritie
```

`npx expo lint` are multe erori vechi (peste 100).

## 7. Stare la 27 decembrie 2026

Verificat azi: `tsc` curat, `npm test` trece (56 de teste de logică + testele de profiluri, parsere și fuzz).

Ultimele lucruri făcute (sunt în GitHub):
- varietate la buget mic: 17 rețete de student, rețete populare favorizate, penalizare mai mare pentru repetare;
- foaia „Ce masă a fost?” (`src/ui/SlotAsk.tsx`);
- date private, mic dejun la alegere, buget respectat;
- designul nou în toate ecranele, prima pornire în 3 pași, uneltele pe raft, pozele centrate;
- bonuri: corectare de preț citit greșit și completare din total; cămara testată.

Designul nou a fost verificat pe varianta web (5 teme, zi și noapte, ecran de 360 și 390); pachetele Android și iOS se construiesc, dar n-a fost deschis pe un telefon adevărat.

Netestat: sincronizarea între două telefoane adevărate, OCR-ul nativ pe Android și un iPhone real (bonurile au fost testate doar pe web, cu un bon fabricat pentru test).

## 8. Ordinea stabilită

1. Date private, mic dejun, buget (făcut)
2. Designul nou, cele 3 taburi, prima pornire, iconițele (făcut)
3. 250–300 de feluri principale verificate pentru plan, cel mult 5 de același tip, cu poze pe care avem voie să le folosim; restul rămân în căutare
4. Engleza, apoi testul cu cele două familii și Google Play

## 9. De făcut

- Poze pentru circa 230 de rețete de bază fără poză reală, plus rețetele noi `st_*`.
- Poza proastă de la „Tartine cu unt de arahide și banană” și alte 16 din `BAD_PHOTO`.
- Înainte de Google Play: drepturile pozelor (TheMealDB cere cont de susținător, miniaturile YouTube, câteva CC BY-NC) și scoaterea actualizării prin APK.
- Curățenie în repo: CV-urile PDF din `.github/workflows/`, `eng.traineddata`, `ron.traineddata`, `scripts/__pycache__/`.
- Feedback de la Ionuț despre ultimele schimbări.
