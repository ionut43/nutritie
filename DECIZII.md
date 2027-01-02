# Decizii, cerințe și idei respinse

Doar se adaugă la final. O decizie schimbată se scrie din nou, cu „înlocuiește: …”.
Surse: `PREDARE.md` (până la 29 decembrie 2026), sesiunea din 1–2 ianuarie 2027, istoricul git.

## Cerințe pentru aplicație (din PREDARE.md)
- Viziune: pentru mai mulți oameni, cu gusturi diferite; ceva ce nu există pe piață; poate publicare mai târziu.
- Rețete cunoscute și apetisante, pe gustul omului.
- Varietate: același tip de fel cel mult o dată la 2–3 săptămâni, chiar și cu buget mic (ex. paste cu pesto). Motiv: primea mereu aripioare și carne de porc în suc propriu.
- Bugetul respectat cu ±50 lei.
- La orice mâncare adăugată (poză sau text) aplicația întreabă ce masă a fost: mic dejun, prânz, cină, gustare, desert.
- Prima pagină aerisită, mesele separate între ele, plăcută ca sursă de informație; caloriile integrate frumos.
- Gătitul separat de pagina „Azi”.
- Greutatea, caloriile și obiectivul le vede doar omul respectiv, nimeni din familie.
- Micul dejun: fiecare alege cât de diferit îl vrea.
- Nicio funcție nu se scoate; fiecare apare unde ai nevoie de ea și se găsește ușor.
- Română și engleză (engleza: butoanele și cele 250–300 de rețete din plan). Doar România.
- Fără numere de versiune în mesaje.

## Design (până la 29 decembrie 2026)
- Numele „Nam-nam”. Respinse: variantele „de copii” și cele care sună a magazin (HomeBite „arată ca Dedeman”).
- Iconiță: biscuit, varianta 3 (cu variante dark și tinted pentru iOS).
- Iconiță nouă (31 decembrie, din git): „n-n și bol, roșu închis pe roz”; înlocuiește: biscuitul.
- Tema preferată: „Tematica Alexia” (roz-mov pe fundal închis), id `alexia` în `src/ui/kit.tsx`.
- 27 decembrie: farfuria pe fața de masă sus; banii, caloriile și săptămâna jos. Fiecare temă are fața ei de masă; jos fundal simplu, fără casete colorate, o singură culoare de accent (prea multă culoare îl deranjează). Tema „Caiet de rețete” ștearsă.
- Trei taburi: Săptămâna, Cumpărături, Rețete; setările într-un buton sus.
- Uneltele stau colorate pe raft, cele pe care nu le ai sunt gri.
- Prima pagină: trei farfurii mici ca la masă; apeși una, se mărește și celelalte ies; jos se schimbă doar ziua. Pozele de mâncare mereu rotunde.
- Pe prima pagină: ce mănânci azi; separat ce gătești în avans și ce ingrediente lipsesc.
- Alegeri mai vechi din poze (înlocuite de cele de mai sus): adăugare masă A, pagina Azi A, gătit separat B. La gătit a cerut „mai multe idei” (neverificat dacă era despre design sau varietate).

## Lansare (interviul din 29 decembrie 2026)
- Promisiunea: „Mâncarea pe o săptămână, în bugetul tău”, cu lista gata; caloriile, familia și scanarea în plan secund.
- Prima pornire: farfurii și lista, „Cine stă la masă?”, „Ce nu mâncați?”, apoi direct planul. Greutatea se cere când deschizi caloriile (până atunci `portion: 'medie'`).
- Gusturile: șase feluri după fiecare plan nou (`/gusturi?runda=1`); testul întreg rămâne în Setări.
- Lista: rânduri mari, cercul în dreapta, suma din coș mereu jos; „~” = preț estimat.
- Test de o săptămână cu familia: reușit dacă fac planul fără ajutor, bonul e la ±50 lei, 7 din 10 rețete bune și vor și a doua săptămână. Apoi Google Play (cont personal, 12 testeri, 14 zile).
- Înainte de Google Play: scoaterea actualizării prin APK, politica de confidențialitate.
- De cerut acordul Consiliului Concurenței pentru prețuri.
- Ștergerea istoricului din GitHub cere încă o confirmare.

## Securitate, legal, conținut
- `CHEI-ANDROID.txt` nu se dă niciunui AI și nu intră în git sau zip; în GitHub e ca secrete `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`. Fără aceeași cheie APK-ul nou nu se instalează peste cel vechi.
- Cheia secretă Supabase și parola bazei de date nu se cer și nu se salvează.
- Nu se schimbă `slug`, `package`, `scheme` (`nutritie`, `ro.ionut.nutritie`): s-ar strica actualizarea și site-ul.
- Jamila Cuisine interzice roboții AI în robots.txt: nu se accesează automat. Laura și e-retete permit.
- Rețetele sunt doar ale noastre (28 decembrie): scrise de la zero în `scripts/catalog/*.txt`, fără linkuri, video-uri, surse sau texte de pe alte site-uri (un test oprește orice link).
- Poze de mâncare: doar imagini generate cu Gemini (grile 3×3, privite de sus, farfurie albă rotundă pe masă de stejar, verificate cu ochiul). Fără TheMealDB, Openverse, Wikimedia, YouTube. Înlocuiește: pozele de pe Wikimedia Commons (27 decembrie) și regula veche din README („nicio imagine generată”).
- La predarea codului prin zip (din PREDARE.md): întâi Fetch/Pull, pentru că un bot face commit-uri cu `src/data/prices_live.json`; `prices_live.json` nu se pune în zip.

## 1–2 ianuarie 2027: cum se lucrează
- Modelul se alege la fiecare mesaj, după cât de greu e, nu pe roluri fixe: `usor` (Haiku), `mediu` (Sonnet), `greu` (Opus). La delegare se spune într-o propoziție ce model și de ce. Înlocuiește: împărțirea fixă pe tipuri de sarcini. Motiv: costul și eficiența.
- Ce se rezolvă cu o singură comandă se face direct (pornirea unui agent costă mai mult).
- Consum mic de tokeni: sesiuni noi pentru treburi mari.
- La bug-uri: folosit modelul `greu`.
- „Vreau doar de acum să îți zic ce să faci și să execuți, îmi dai doar dacă vrei să accesezi ceva în laptop.” Execută singur pașii, inclusiv generarea în Gemini. Neverificat dacă înlocuiește și regula „la schimbări de design întâi poze cu variante, apoi codul” (PREDARE.md); până se lămurește, la design arată variante.

## 1–2 ianuarie 2027: ecrane alese (puse în cod, PR #2)
Planșa: https://claude.ai/artifact/BVBwuCse6mhweLBpqHjVa3 (privată).
- Prima pagină: **A** „liniștită” (jos doar banii, caloriile, ce ai de gătit). Respinse: B (masa următoare mare), C (ziua pe rânduri).
- Rețeta: **E**, butoane „ingrediente sau pași”. Respinse: D, F.
- Săptămâna: **G**, toate cele trei mese pe fiecare zi, cu „de gătit” (roz) / „gătit duminică” (verde). Motiv: prima schiță arăta o singură farfurie pe zi.
- Gătit: **H** (pas mare, farfuria sus, cronometru jos).
- Setări: **I2** (grupe; fețele de masă jos; „Cine stă la masă” sus cu cercuri și „+”; „Rețete de la alții” mutat la Rețete). Respinsă: I (lăsa pe dinafară setări reale).
- Abateri la implementare: cronometrul e un buton („Pornește 35 min”); numele felurilor de gătit pe un rând cu „…”; păstrată legătura „Toată săptămâna”; în setări au rămas familia pe mai multe telefoane și prețurile ingredientelor.
- Glisare cu degetul între zile pe prima pagină (cerută: nu doar apăsare pe litere).

## 1–2 ianuarie 2027: desenele uneltelor
- Ales: **o singură bucătărie desenată**, seara, cu toate cele zece aparate, cu volum și reflexe, și un prosop în carourile temei; ce lipsește e trasat punctat (PR #3). Înlocuiește: pătrățelele cu iconițe / uneltele pe raft.
- Respinse ca generice: pictogramele (inclusiv cele din `better-icons`, set IconOven), variantele din linie B1–B3, „cusute în gherghef”, „stampe sculptate”, machete în volum, personaje, hârtie decupată.
- La plită trebuie să se vadă plita (cele patru ochiuri), nu o oală.
- Poză Gemini pentru unelte: încercată, apoi „renunțăm la poze generate” (pentru unelte; pozele de mâncare rămân Gemini).
- La „rețetă nouă” uneltele se aleg din etichete simple; desenele vechi au fost șterse.

## 2 ianuarie 2027: mese și poze
- „Am mâncat altceva”: în locul mesei apar **2 farfurii mai mici** cu ce a mâncat (nu o farfurie gri). Peste două: „+N”.
- Porția unei rețete trebuie spusă pe înțeles: sub butoanele de porție apar cantitățile (cântărite înainte de gătit). Motiv: „nu știu cât de mare e rețeta”.
- Toate mâncărurile uzuale trebuie să aibă poze. Alese: Gemini. Respinsă: poze libere de pe net. Niciun skill nou instalat pentru asta.

## Idei fără decizie
- Timpul de gătit: omul nu știe mereu cât gătește pe săptămână; aplicația să presupună că în unele zile mănâncă ce a gătit înainte și că în anumite zile are mai mult timp. Propunerea „În ce zile ai mai mult timp?” nu are răspuns.

## 2 ianuarie 2027: sesiuni noi fără pierderi
- Informația se ține în `CLAUDE.md` (maximum o pagină), `DECIZII.md` și `JURNAL.md`, în folderul principal. Motiv: sesiuni noi fără să se piardă informații și fără consum mare.
- La „gata pe azi”: se completează cele trei fișiere, apoi commit și push. În `DECIZII.md` și `JURNAL.md` doar se adaugă. Fișierele se păstrează chiar dacă se șterge istoricul git.
- Ce nu se știe sigur se marchează „neverificat”; fără parole, chei sau date personale.
