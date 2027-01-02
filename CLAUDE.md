# Nam-nam

Plan de mese pe săptămână, listă de cumpărături, cămară și calorii, în română (și engleză). APK Android (cu actualizare din aplicație) și varianta web/PWA pentru iPhone, din același cod. Utilizatorul scrie în română, scurt: răspunde în română, scurt, cu părerea ta.

@AGENTS.md

## Făcut cu
Expo SDK 58, React Native 0.88, expo-router, TypeScript, zustand (persist `nutritie-v1`), react-native-svg, Supabase (familie, rețete publice), variante `.web.tsx`.

## Unde e codul
- `src/app/` ecranele; `(tabs)/index.tsx` Săptămâna (prima pagină), `adauga.tsx` „Ce ai mâncat?”, `scanare.tsx`, `tu.tsx`, `unelte.tsx`
- `src/logic/` logica (`planner.ts`, `energy.ts`, `foods.ts`, `nutrition.ts`); `src/store/useStore.ts` starea
- `src/ui/` componente (`MealTable.tsx`, `table.tsx`, `kit.tsx` teme, `KitchenScene.tsx` + `kitchen-art.ts`)
- `src/data/` ingrediente, `catalog.ts` (319 rețete, generat din `scripts/catalog/*.txt`), `photos.ts`, `generic_photos.ts` (94 de alimente uzuale)
- `src/i18n/` engleza; `src/sync/` + `supabase/schema.sql` familia; `scripts/` teste și generatoare

## Comenzi
`npm test`, `npx tsc --noEmit`, `npx expo lint` (are erori vechi), `npx expo start --web`.
- În Bash, `node` nu e în PATH: `export PATH="/c/Program Files/nodejs:$PATH"`.
- `expo start --web` modifică `tsconfig.json`: `git checkout -- tsconfig.json`.
- `git push` din terminal dă 403: push din GitHub Desktop; PR și merge din Chrome (`gh` nu e instalat).
- Push pe `main` construiește APK-ul și site-ul. Doar documente: pune `[skip ci]` în mesajul commitului.

## Starea de acum (2 ianuarie 2027)
`main` are PR #1–#5 unite; release `build-36` e publicat (codul neschimbat de atunci). Totul recent e verificat doar în browser și teste, nu pe telefon (neverificat).

## Ce urmează
- Încercat pe telefon (lista e în JURNAL.md, „Probleme rămase”).
- De întrebat: prioritatea; dacă versiunea cu poze merge pe telefon; dacă la design mai vrea întâi variante.
- Fără răspuns încă: timpul de gătit („În ce zile ai mai mult timp?”).
- Înainte de Google Play: vezi DECIZII.md, „Lansare”.

## Reguli
- Citește DECIZII.md sau JURNAL.md doar când ai nevoie, căutând partea relevantă.
- Deschide numai fișierele necesare pentru sarcina curentă.
- Când scriu „gata pe azi”: adaugă în JURNAL.md ce am făcut, adaugă deciziile noi în DECIZII.md, actualizează CLAUDE.md, apoi fă commit și push.
- În DECIZII.md și JURNAL.md doar adaugi, nu ștergi și nu rescrii.
- Când se schimbă o decizie, notează decizia nouă și că o înlocuiește pe cea veche.
- Fișierele acestea (CLAUDE.md, DECIZII.md, JURNAL.md) trebuie păstrate chiar dacă se șterge istoricul git.
- Securitate: nu pune în git, zip sau la un AI `CHEI-ANDROID.txt`, `*.keystore`, `*.jks`, `.env*`, cheia secretă Supabase sau parola bazei. Nu schimba `slug`, `package`, `scheme` (`nutritie`, `ro.ionut.nutritie`). Repo-ul e public: fără date personale.
- `PREDARE.md` (27 decembrie 2026) are detalii tehnice mai vechi; unde diferă, DECIZII.md mai nou are prioritate. `README.md` e parțial vechi.
