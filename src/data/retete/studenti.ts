import type { Recipe } from '../../logic/types';
import { C, MD, MP, P, PR, R, T } from './helpers';

/*
 * Feluri ieftine și foarte gătite de studenți și de cei cu buget mic: paste, lipii, tigaie, cuptor.
 * Pașii sunt scriși de noi; nu au poză proprie (imaginea se compune din ingrediente).
 */
const ST = (id: string, name: string, en: string, cuisine: Recipe['cuisine'], servings: number, prep: number, eq: Recipe['equipment'], keeps: number, ing: string, steps: string[], meal = PR) =>
  ({ ...R(null, `st_${id}`, name, en, meal, cuisine ?? 'eu', servings, prep, eq, keeps, ing, steps, { t: ['buget'] }), familiar: 0.9 });

export const STUDENTI: Recipe[] = [
  ST('paste_pesto', 'Paste cu pesto verde', 'pasta with green pesto', 'it', 2, 15, P, 1,
    'paste:200 pesto:90 parmezan:20 rosii:120 sare:2',
    ['Fierbe pastele în apă cu sare, cât scrie pe pachet.', 'Păstrează o cană din apa de la paste, apoi scurge-le.', 'Amestecă pastele cu pestoul și 2–3 linguri din apa păstrată, să se facă un sos cremos.', 'Pune deasupra roșiile tăiate cuburi și parmezanul ras.']),
  ST('paste_pesto_pui', 'Paste cu pesto și pui', 'pasta with pesto and chicken', 'it', 3, 25, P, 2,
    'paste:250 pui_piept:300 pesto:120 parmezan:20 ulei:10 sare:2 piper:1',
    ['Taie pieptul de pui fâșii, sare, piper, și rumenește-l în ulei 6–7 minute.', 'Fierbe pastele în apă cu sare; păstrează puțină apă înainte să le scurgi.', 'Pune pastele peste pui, adaugă pestoul și puțină apă de la paste și amestecă pe foc mic un minut.', 'Servește cu parmezan ras.']),
  ST('paste_rosii_mozzarella', 'Paste cu sos de roșii și mozzarella', 'tomato mozzarella pasta', 'it', 2, 20, P, 1,
    'paste:200 rosii_pasate:400 mozzarella:125 usturoi:8 ulei_masline:15 busuioc:1 sare:2',
    ['Călește usturoiul feliat în ulei un minut, fără să se rumenească.', 'Adaugă roșiile, sare și busuioc și fierbe sosul 10 minute.', 'Fierbe pastele și amestecă-le cu sosul.', 'Rupe mozzarella bucăți deasupra și lasă-o 1–2 minute să se topească.']),
  ST('paste_broccoli', 'Paste cu broccoli și usturoi', 'pasta with broccoli and garlic', 'it', 2, 20, P, 1,
    'paste:200 broccoli:300 usturoi:10 ulei_masline:25 parmezan:20 ardei_iute:5 sare:2',
    ['Pune broccoli bucățele în apa de paste cu 4 minute înainte de final.', 'În tigaie, încălzește uleiul cu usturoiul feliat și ardeiul iute.', 'Scurge pastele cu broccoli și trage-le în tigaie 1–2 minute.', 'Servește cu parmezan.']),
  ST('paste_ciuperci_smantana', 'Paste cu ciuperci și smântână', 'creamy mushroom pasta', 'it', 2, 20, P, 1,
    'paste:200 ciuperci:300 smantana:150 usturoi:6 unt:10 parmezan:15 patrunjel:5 sare:2 piper:1',
    ['Rumenește ciupercile feliate în unt, la foc mare, 6–7 minute.', 'Adaugă usturoiul, apoi smântâna și 3–4 linguri din apa de la paste; sare și piper.', 'Amestecă pastele fierte în sos.', 'Presară pătrunjel și parmezan.']),
  ST('salata_paste_ton', 'Salată de paste cu ton și porumb', 'tuna pasta salad with sweetcorn', 'eu', 3, 20, P, 2,
    'paste:220 ton:224 porumb:140 castraveti:150 maioneza:40 iaurt:80 sare:2',
    ['Fierbe pastele, scurge-le și clătește-le cu apă rece.', 'Amestecă maioneza cu iaurtul și puțină sare.', 'Adaugă tonul scurs, porumbul și castravetele tăiat cuburi.', 'Amestecă totul cu pastele; ține la rece, merge și a doua zi la pachet.']),
  ST('quesadilla_pui', 'Quesadilla cu pui și cașcaval', 'chicken quesadilla', 'mx', 2, 20, P, 0,
    'tortilla:248 pui_piept:200 cascaval:100 ardei:100 porumb:80 ulei:5 boia:2 sare:1',
    ['Taie puiul cuburi mici și rumenește-l cu boia și sare 6 minute; adaugă ardeiul tăiat mărunt încă 2 minute.', 'Pe jumătate din fiecare lipie pune cașcaval ras, pui, ardei și porumb, apoi împăturește.', 'Prăjește lipiile în tigaie uscată câte 2 minute pe fiecare parte, până se topește cașcavalul.', 'Taie-le triunghiuri.']),
  ST('burrito_vita', 'Burrito cu carne tocată, fasole și orez', 'beef bean and rice burritos', 'mx', 4, 35, P, 2,
    'tortilla:248 tocata_vita:300 fasole_rosie:240 orez:120 ceapa:100 rosii_pasate:200 cascaval:80 ulei:10 boia:3 chimen:1 sare:2',
    ['Fierbe orezul.', 'Călește ceapa, adaugă carnea și desfac-o cu lingura până se rumenește.', 'Pune boia, chimen, sare, roșiile și fasolea și fierbe 10 minute, până scade.', 'Pe fiecare lipie pune orez, carne cu fasole și cașcaval ras; rulează strâns, cu capetele îndoite.', 'Rumenește-le în tigaie 1–2 minute pe fiecare parte.']),
  ST('wrap_pui', 'Wrap cu pui, salată și sos de iaurt', 'chicken wrap with yogurt sauce', 'eu', 2, 20, P, 0,
    'tortilla:124 pui_piept:250 salata:60 rosii:100 castraveti:80 iaurt:80 usturoi:3 ulei:10 boia:2 sare:1',
    ['Taie puiul fâșii, condimentează cu boia și sare și prăjește-l în ulei 7 minute.', 'Amestecă iaurtul cu usturoiul pisat și puțină sare.', 'Încălzește lipiile în tigaie câteva secunde.', 'Pune salată, roșii, castraveți, pui și sos, apoi rulează.']),
  ST('pizza_lipie', 'Pizza rapidă pe lipie', 'quick tortilla pizza', 'it', 2, 15, [['cuptor', 'airfryer', 'plita']], 0,
    'tortilla:124 rosii_pasate:150 mozzarella:125 sunca:80 ciuperci:80 oregano:1 sare:1',
    ['Întinde roșiile pe lipii, cu puțină sare și oregano.', 'Pune șunca, ciupercile feliate și mozzarella.', 'Coace 8–10 minute la 220°C (sau 6 minute la air fryer, ori în tigaie acoperită la foc mic).']),
  ST('taitei_pui_legume', 'Tăiței cu pui și legume la tigaie', 'chicken noodle stir fry', 'as', 3, 25, P, 1,
    'taitei:250 pui_piept:350 legume_mix:400 sos_soia:40 usturoi:8 ghimbir:5 ulei:15',
    ['Fierbe tăițeii 1 minut mai puțin decât scrie pe pachet și scurge-i.', 'Prăjește puiul fâșii în ulei, la foc mare, 5 minute.', 'Adaugă legumele, usturoiul și ghimbirul și sotează 4–5 minute.', 'Pune tăițeii și sosul de soia și amestecă încă 2 minute.']),
  ST('crenvursti_piure', 'Crenvurști cu piure și castraveți murați', 'frankfurters with mashed potatoes', 'ro', 2, 25, P, 1,
    'crenvursti:300 cartofi:600 lapte:120 unt:20 castraveti_murati:100 mustar:20 sare:2',
    ['Fierbe cartofii curățați în apă cu sare 20 de minute.', 'Pasează-i cu untul și laptele cald.', 'Fierbe crenvurștii 3–4 minute (să nu crape).', 'Servește cu muștar și castraveți murați.']),
  ST('cartofi_ochiuri', 'Cartofi prăjiți cu ochiuri', 'fried potatoes with fried eggs', 'ro', 2, 25, P, 0,
    'cartofi:600 oua:200 ulei:40 salata:80 sare:2',
    ['Taie cartofii bețe, spală-i și usucă-i bine.', 'Prăjește-i în ulei încins până se rumenesc, apoi sare.', 'În aceeași tigaie, cu puțin ulei, fă ochiurile.', 'Servește cu salată verde.']),
  ST('cartofi_cuptor_ou', 'Cartofi la cuptor cu ou și cașcaval', 'baked potatoes with egg and cheese', 'ro', 2, 45, C, 1,
    'cartofi:600 oua:200 cascaval:80 ceapa:80 ulei:20 boia:2 sare:2',
    ['Taie cartofii felii subțiri și ceapa rondele, amestecă-le cu ulei, boia și sare.', 'Coace-i 30 de minute la 200°C.', 'Fă 4 gropițe, sparge câte un ou în fiecare și presară cașcavalul.', 'Mai coace 8–10 minute, până se întăresc albușurile.']),
  ST('orez_ou_legume', 'Orez cu ou și mazăre la tigaie', 'egg fried rice with peas', 'as', 2, 25, P, 1,
    'orez:150 oua:150 mazare:120 morcov:80 ceapa_verde:30 sos_soia:25 ulei:15',
    ['Fierbe orezul (merge cel mai bine orez de ieri, rece).', 'Sotează morcovul mărunt și mazărea 4 minute în ulei.', 'Împinge legumele pe margine, bate ouăle direct în tigaie și amestecă-le până se încheagă.', 'Pune orezul și sosul de soia, amestecă la foc mare 3 minute, apoi ceapa verde.']),
  ST('toast_sunca_cascaval', 'Sandviș cald cu șuncă și cașcaval', 'ham and cheese toastie', 'eu', 1, 10, T, 0,
    'paine:100 sunca:50 cascaval:50 unt:10',
    ['Unge feliile de pâine pe o parte cu unt.', 'Pune șunca și cașcavalul între ele, cu untul în afară.', 'Rumenește în tigaie (sau toaster) 2–3 minute pe fiecare parte, până se topește cașcavalul.'], MP),
  ST('omleta_cascaval', 'Omletă cu cașcaval și roșii', 'cheese omelette with tomatoes', 'ro', 1, 10, P, 0,
    'oua:150 cascaval:40 rosii:100 unt:8 sare:1 piper:0.5',
    ['Bate ouăle cu sare și piper.', 'Toarnă-le în tigaie cu unt topit, la foc mediu.', 'Când se încheagă marginile, pune cașcavalul ras și roșiile pe jumătate și împăturește.'], MD),
];
