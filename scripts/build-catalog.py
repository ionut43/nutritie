"""Face src/data/catalog.ts din scripts/catalog/*.txt (rețetele noastre, în română și engleză)."""
import glob, json, os, re, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EQ = {'p': ['plita'], 'c': ['cuptor'], 'ca': ['cuptor', 'airfryer'], 'g': ['grill', 'plita', 'cuptor', 'airfryer'], 'b': ['blender'],
      't': ['toaster', 'cuptor', 'plita'], 'pm': ['plita', 'microunde'], 'pf': ['plita', 'airfryer'], 'pa': ['plita', 'cuptor', 'airfryer']}
MEAL = {'P': 'principal', 'M': 'mic_dejun', 'G': 'gustare', '-': None}
TAG = {'d': 'desert', 'b': 'buget', 'h': 'greu', 'k': 'copii', 'v': 'primavara', 'g': 'garnitura', 's': 'side'}
ings = set(re.findall(r"[IS]\('([a-z_0-9]+)'", open(R + '/src/data/ingredients.ts').read()))
out, old, seen, bad = [], {}, set(), []
for f in sorted(glob.glob(R + '/scripts/catalog/*.txt')):
    for b in open(f).read().strip().split('\n\n'):
        l = b.strip().split('\n')
        if len(l) != 5: bad.append((f, l[0], len(l))); continue
        id_, olds, meal, cu, srv, prep, eq, keep, tags = l[0].split('|')
        ro, en = l[1].split('|')
        ing = [(a, float(g)) for a, g in (x.split(':') for x in l[2].split())]
        sr, se = [x.strip() for x in l[3].split(' / ')], [x.strip() for x in l[4].split(' / ')]
        if id_ in seen: bad.append(('dublura', id_))
        seen.add(id_)
        for i, _ in ing:
            if i not in ings: bad.append((id_, 'ingredient', i))
        if len({i for i, _ in ing}) != len(ing): bad.append((id_, 'ingredient de două ori'))
        if len(sr) != len(se): bad.append((id_, 'pași', len(sr), len(se)))
        for o in olds.split(','):
            if o: old.setdefault(o, id_)
        m = [MEAL[c] for c in meal if MEAL[c]]
        t = [TAG[c] for c in tags if c in TAG]
        # „casa” = intră în planul „ca acasă”; „popular” = fel străin pe care îl gătește toată lumea
        if 'principal' in m and 'x' not in tags: t.append('casa')
        if 'o' in tags: t.append('popular')
        r = {'id': id_, 'name': ro, 'en': en, 'meal': m, 'cuisine': cu, 'servings': int(srv), 'prep': int(prep),
             'equipment': [EQ[e] for e in eq.split(',') if e != 'n'], 'keepsDays': int(keep), 'ing': [[i, int(g) if g == int(g) else g] for i, g in ing],
             'steps': sr, 'stepsEn': se}
        if 'f' in tags: r['freezable'] = True
        if t: r['tags'] = t
        r['familiar'] = 1 if cu == 'ro' else 0.5 if 'x' in tags else 0.9
        out.append(r)
if bad: print(*bad, sep='\n'); sys.exit(1)
old = {k: v for k, v in old.items() if k not in seen}
with open(R + '/src/data/catalog.ts', 'w') as f:
    f.write("// Generat de scripts/build-catalog.py din scripts/catalog/*.txt. Nu edita de mână.\n// Rețetele sunt scrise de noi (cantități, pași, traducere); nimic nu e copiat din alte surse.\nimport type { Recipe } from '../logic/types';\n\nexport const CATALOG: Recipe[] = [\n")
    for r in out: f.write('  ' + json.dumps(r, ensure_ascii=False) + ',\n')
    f.write('] as Recipe[];\n\n/** id-urile de dinainte de catalog → rețeta care le-a luat locul (planuri vechi, preferințe) */\nexport const OLD_ID: Record<string, string> = ' + json.dumps(old, indent=1) + ';\n')
from collections import Counter
print(len(out), Counter('+'.join(r['meal']) or 'garnitura' for r in out), 'vechi:', len(old))
