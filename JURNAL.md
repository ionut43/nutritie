# Jurnal

Doar se adaugă la final. Detalii exacte: `git log`.

## Până la 31 decembrie 2026 (din git și PREDARE.md)
- 16–26 noiembrie: prima versiune; build iPhone și Android, actualizare din aplicație; prețuri zilnice din Monitorul Prețurilor (workflow lunea).
- 3–6 decembrie: temă și îmbunătățiri, iconiță, numele „Nam-nam”.
- 27 decembrie: design nou (fața de masă, trei farfurii), calorii după ecuațiile EER 2023, varietate la buget mic (17 rețete de student), foaia „Ce masă a fost?”, actualizare la vedere. Atunci: `tsc` curat, `npm test` trecea (56 de teste de logică + profiluri, parsere, fuzz).
- 28 decembrie: catalog propriu, 319 rețete în română și engleză cu poze Gemini; aplicația în engleză; recunoașterea farfuriei refăcută.
- 29 decembrie: prima pornire în 3 pași, gusturi câte șase, listă cu prețuri reale și estimate.
- 30–31 decembrie: corecturi la citirea bonurilor (test pe un bon Auchan); iconiță nouă.

## 1–2 ianuarie 2027
1. Analiza proiectului și top 5 probleme.
2. PR #1: datele salvate nu mai sunt suprascrise când nu se pot încărca (`scripts/test-save.ts`). Publicat ca `build-32`.
3. Regula de alegere a modelului; skill-uri instalate: `find-skills`, `expo-design-system`, `expo-animation`, `mobile-native`, `expo-native-ui`, `better-icons`.
4. Schițe de ecrane, alese A, E, G, H, I2.
5. PR #2: ecranele noi, verificarea tipurilor în CI, sincronizarea familiei (cămară și setări), drepturi pe coloane în `supabase/schema.sql`.
6. PR #3: glisare între zile; bucătăria desenată (`KitchenScene.tsx`, `kitchen-art.ts`).
7. `supabase/schema.sql` rulat în Supabase de utilizator (spus de el; neverificat pe server). Nu mai trebuie rulat.
8. PR #4: bug-uri reparate de agentul `greu` (plan la ora de vară, masă mâncată și lacăt față de alergii, rezumat și buget, jurnal, familie, câmpuri cu numere, scanare, backup și poze, cronometre, accesibilitate); farfurii mici la „Am mâncat altceva”; porția în cantități; masa nu mai fuge într-o parte pe web.
9. PR #5: poze pentru cele 94 de alimente uzuale (`assets/food/g/`, 11 imagini Gemini decupate). Release `build-36`.
10. Am creat CLAUDE.md, DECIZII.md și JURNAL.md.

## Probleme rămase
Nerezolvate:
- Pozele rețetelor proprii nu ajung pe telefoanele celorlalți din familie (trebuie stocare în Supabase + SQL).
- Android cu blocarea pornită: alegerea unei poze din galerie blochează aplicația și poza se poate pierde.
- Refacerea planului poate dura câteva secunde; testul de viteză din `npm test` mai pică uneori doar din cauza timpului („prea lent”), la a doua rulare trece.
- Lint: erori vechi, mai ales în codul de animații (97 probleme, 70 erori după PR #4).
- Ingredientele (nu alimentele uzuale) nu au poze, doar pictograme.
- Poză proastă la „Tartine cu unt de arahide și banană” și alte 16 din `BAD_PHOTO` (din PREDARE.md; neverificat dacă mai e valabil după pozele Gemini).
- `README.md` e parțial vechi.
- Curățenie: `eng.traineddata`, `ron.traineddata`, `scripts/__pycache__/` sunt încă în git. Istoricul git public mai conține rețetele și pozele vechi (și posibil documente șterse).
- `(tabs)/plan.tsx`, `calorii.tsx`, `eu.tsx` doar trimit mai departe; pot fi șterse (neverificat).
- Trei fișiere de probă în folder, nesalvate în git: `bucatarie-proba.html`, `modele-proba.html`, `stampe-proba.html`.
- În Downloads au rămas imaginile mari `Gemini_Generated_Image_*`.

De încercat pe telefon (neverificat):
- Farfuriile mici, porția în cantități, pozele noi, glisarea, ecranul uneltelor.
- Android: backup în Drive și restaurare; rețetă nouă cu poză; cronometru cu telefonul blocat.
- iPhone: poza rețetei rămâne; prețul scris de mână se salvează.
- Două telefoane: bifat lista cu unul fără net; cămara.
- OCR nativ pe Android; IPA pe iPhone (netestat).

## 2 ianuarie 2027, închiderea zilei
- Documentele pentru sesiuni noi sunt pe `main` (commit `1227902`, `[skip ci]`, fără construire nouă). Codul aplicației nu s-a schimbat după PR #5.
- Rămas de lămurit: regula de design față de „execută singur”; dacă versiunea cu pozele e instalată pe telefon și ce merge pe ea; timpul de gătit; dacă testul de o săptămână cu familia a început; ce se face primul data viitoare.
- `PREDARE.md` (în repo public) conține câteva detalii despre utilizator; scoaterea lor a fost propusă, fără răspuns.
