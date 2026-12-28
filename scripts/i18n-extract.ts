// Scoate toate textele din aplicație (JSX, șiruri, șabloane cu {0}) care n-au traducere în src/i18n/en.ts.
//   npx tsx scripts/i18n-extract.ts [--all]
import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';
const files: string[] = [];
const walk = (d: string) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.tsx?$/.test(f.name)) files.push(p); } };
for (const d of ['src/app', 'src/ui', 'src/logic', 'src/store', 'src/sync']) walk(d);
const SKIP = /planner-debug|receiptParser|test/;
const seen = new Map<string, string>();
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
const human = (s: string) => /[a-zA-ZăâîșțĂÂÎȘȚ]{2}/.test(s.replace(/\{\d+\}/g, ''));
function put(s: string, f: string, sure = false) {
  s = norm(s);
  if (!s || !human(s)) return;
  const bare = s.replace(/\{\d+\}/g, '');
  if (!sure && !/[ăâîșțĂÂÎȘȚ„”]/.test(bare) && !(/ /.test(bare.trim()) || /^[A-Z][a-z]+/.test(bare.trim()))) return;
  if (/^(#|rgba?|https?:|[a-z]+:\/\/|\.\.?\/|@)/.test(s) || /^[\d.,% ]+$/.test(s)) return;
  if (!seen.has(s)) seen.set(s, f);
}
for (const f of files) {
  if (SKIP.test(f)) continue;
  const sf = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visit = (n: ts.Node) => {
    if (ts.isImportDeclaration(n) || ts.isTypeNode(n) || ts.isRegularExpressionLiteral(n)) return;
    if (ts.isJsxElement(n)) {
      // copiii text + expresii simple formează o singură propoziție
      let s = '', k = 0, only = true;
      for (const c of n.children) {
        if (ts.isJsxText(c)) s += c.text.replace(/\s*\n\s*/g, c.text.trim() ? ' ' : '');
        else if (ts.isJsxExpression(c)) { if (c.expression && ts.isStringLiteral(c.expression)) s += c.expression.text; else if (c.expression) s += `{${k++}}`; } else only = false;
      }
      if (only && human(s)) put(s, f, true);
      else for (const c of n.children) if (ts.isJsxText(c)) put(c.text, f, true);
    }
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const p = n.parent;
      const cmp = ts.isBinaryExpression(p) && /^(===|!==|==|!=)$/.test(p.operatorToken.getText());
      if (!cmp && !ts.isCaseClause(p) && !ts.isLiteralTypeNode(p) && !(ts.isPropertyAssignment(p) && p.name === n)) put(n.text, f);
    }
    if (ts.isTemplateExpression(n)) { let k = 0; put(n.head.text + n.templateSpans.map((x) => `{${k++}}${x.literal.text}`).join(''), f); }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}
let have: Set<string> = new Set();
try { have = new Set(Object.keys(require('../src/i18n/en').EN)); } catch { /* încă nu există */ }
const out = [...seen].filter(([s]) => process.argv.includes('--all') || !have.has(s));
let last = '';
for (const [s, f] of out) { if (f !== last) console.log(`\n## ${f}`); last = f; console.log(s); }
console.error(out.length, 'texte');
