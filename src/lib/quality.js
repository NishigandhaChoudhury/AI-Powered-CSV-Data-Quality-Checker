export const ISSUES = {
  missing_name: { label: 'Missing name', sev: 'high', w: 20 },
  missing_email: { label: 'Missing email', sev: 'high', w: 30 },
  missing_company: { label: 'Missing company', sev: 'high', w: 20 },
  missing_title: { label: 'Missing job title', sev: 'med', w: 10 },
  invalid_email: { label: 'Invalid email', sev: 'high', w: 25 },
  email_typo: { label: 'Email domain typo', sev: 'med', w: 10 },
  disposable_email: { label: 'Disposable email', sev: 'high', w: 20 },
  personal_email: { label: 'Personal email (B2B)', sev: 'low', w: 5 },
  duplicate: { label: 'Duplicate', sev: 'dup', w: 15 },
};

const ALIASES = {
  name: ['name', 'fullname', 'contactname', 'contact'],
  first: ['firstname', 'first', 'givenname', 'fname'],
  last: ['lastname', 'last', 'surname', 'familyname', 'lname'],
  email: ['email', 'emailaddress', 'mail', 'workemail', 'businessemail'],
  company: ['company', 'companyname', 'organization', 'organisation', 'org', 'employer', 'account'],
  title: ['jobtitle', 'title', 'position', 'role', 'designation'],
};
const TYPOS = {
  'gmial.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmai.com': 'gmail.com',
  'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com',
  'yahooo.com': 'yahoo.com', 'yaho.com': 'yahoo.com', 'outlok.com': 'outlook.com', 'outloook.com': 'outlook.com',
  'iclould.com': 'icloud.com',
};
const FREE = new Set(['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'aol.com', 'proton.me', 'protonmail.com', 'live.com', 'rediffmail.com']);
const DISPOSABLE = new Set(['mailinator.com', 'tempmail.com', '10minutemail.com', 'guerrillamail.com', 'yopmail.com', 'trashmail.com']);
const PLACEHOLDER = new Set(['n/a', 'na', 'null', 'none', '-', '--', 'unknown', 'undefined', 'tbd', '?']);
const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const val = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const blank = (v) => !v || PLACEHOLDER.has(v.toLowerCase());

export function detectColumns(headers) {
  const map = {};
  for (const [f, list] of Object.entries(ALIASES)) {
    const h = headers.find((h) => list.includes(norm(h)));
    if (h) map[f] = h;
  }
  return map;
}

const getField = (row, map, f) => {
  if (f === 'name') {
    if (map.name) return val(row[map.name]);
    return val([map.first && row[map.first], map.last && row[map.last]].filter(Boolean).join(' '));
  }
  return map[f] ? val(row[map[f]]) : '';
};

export function fixEmail(email) {
  const e = val(email).toLowerCase();
  const at = e.lastIndexOf('@');
  if (at < 0) return e;
  const d = e.slice(at + 1);
  return TYPOS[d] ? e.slice(0, at + 1) + TYPOS[d] : e;
}

export function analyze(rows, headers) {
  const map = detectColumns(headers);
  const present = {
    name: !!(map.name || map.first || map.last),
    email: !!map.email,
    company: !!map.company,
    title: !!map.title,
  };
  const fields = Object.keys(present).filter((f) => present[f]);

  const records = rows.map((row, i) => {
    const f = {};
    for (const k of ['name', 'email', 'company', 'title']) {
      const v = getField(row, map, k);
      f[k] = blank(v) ? '' : v;
    }
    const issues = [];
    for (const k of fields) if (!f[k]) issues.push(`missing_${k}`);
    let emailOk = false;
    if (present.email && f.email) {
      const lower = f.email.toLowerCase();
      const domain = lower.slice(lower.lastIndexOf('@') + 1);
      if (!EMAIL_RE.test(lower)) issues.push('invalid_email');
      else {
        emailOk = true;
        if (TYPOS[domain]) issues.push('email_typo');
        else if (DISPOSABLE.has(domain)) issues.push('disposable_email');
        else if (FREE.has(domain)) issues.push('personal_email');
      }
    }
    const filled = Object.values(row).filter((v) => !blank(val(v))).length;
    return { i, f, issues, emailOk, filled, dupOf: null, group: null, score: 100 };
  });

  // duplicates via union-find (shared email OR same name+company)
  const parent = records.map((_, i) => i);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const seen = new Map();
  const link = (key, i) => {
    if (seen.has(key)) parent[find(i)] = find(seen.get(key));
    else seen.set(key, i);
  };
  records.forEach((r) => {
    if (r.emailOk) link('e:' + fixEmail(r.f.email), r.i);
    if (r.f.name && r.f.company) link('n:' + r.f.name.toLowerCase() + '|' + r.f.company.toLowerCase(), r.i);
  });
  const buckets = new Map();
  records.forEach((r) => {
    const root = find(r.i);
    if (!buckets.has(root)) buckets.set(root, []);
    buckets.get(root).push(r.i);
  });
  const groups = [];
  for (const idxs of buckets.values()) {
    if (idxs.length < 2) continue;
    const master = idxs.reduce((a, b) => (records[b].filled > records[a].filled ? b : a), idxs[0]);
    groups.push({ master, members: idxs });
    records[master].group = idxs;
    for (const i of idxs) if (i !== master) { records[i].dupOf = master; records[i].issues.push('duplicate'); }
  }

  let sum = 0;
  records.forEach((r) => {
    let s = 100;
    for (const c of r.issues) s -= ISSUES[c].w;
    // missing + invalid email shouldn't double-penalise
    r.score = Math.max(0, s);
    sum += r.score;
  });

  const n = records.length;
  const counts = {};
  records.forEach((r) => r.issues.forEach((c) => (counts[c] = (counts[c] || 0) + 1)));
  const fill = {};
  fields.forEach((k) => (fill[k] = n ? Math.round((100 * records.filter((r) => r.f[k]).length) / n) : 0));
  const withEmail = records.filter((r) => r.f.email).length;
  const goodEmail = records.filter((r) => r.emailOk && !r.issues.includes('email_typo')).length;
  const dupRows = records.filter((r) => r.dupOf !== null).length;

  const score = n ? Math.round(sum / n) : 0;
  return {
    map, present, fields, records, groups, counts, fill, n, score,
    grade: score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F',
    completeness: fields.length ? Math.round(fields.reduce((a, k) => a + fill[k], 0) / fields.length) : 0,
    validity: withEmail ? Math.round((100 * goodEmail) / withEmail) : present.email ? 0 : 100,
    uniqueness: n ? Math.round((100 * (n - dupRows)) / n) : 100,
    dupRows,
  };
}

const titleCase = (s) =>
  s === s.toUpperCase() || s === s.toLowerCase() ? s.toLowerCase().replace(/(^|[\s\-'])([a-z])/g, (_, a, b) => a + b.toUpperCase()) : s;
const safeCell = (v) => (/^[=@]|^[+-](?![\d\s().+-]+$)/.test(v) ? "'" + v : v);

export const DEFAULT_OPTS = { dedupe: true, fixTypos: true, normalize: true, dropNoEmail: false, safeFormulas: true };

export function clean(rows, headers, an, opts = DEFAULT_OPTS) {
  const { map } = an;
  const out = [];
  const removed = { dupes: 0, noEmail: 0 };
  for (const r of an.records) {
    if (opts.dedupe && r.dupOf !== null) { removed.dupes++; continue; }
    const row = {};
    for (const h of headers) row[h] = val(rows[r.i][h]);
    if (opts.dedupe && r.group) {
      for (const j of r.group) {
        if (j === r.i) continue;
        for (const h of headers) if (blank(row[h]) && !blank(val(rows[j][h]))) row[h] = val(rows[j][h]);
      }
    }
    for (const h of headers) if (blank(row[h])) row[h] = '';
    if (map.email) {
      if (opts.normalize) row[map.email] = row[map.email].toLowerCase();
      if (opts.fixTypos) row[map.email] = fixEmail(row[map.email]);
    }
    if (opts.normalize) for (const k of ['name', 'first', 'last']) if (map[k]) row[map[k]] = titleCase(row[map[k]]);
    if (opts.dropNoEmail && map.email && !EMAIL_RE.test(row[map.email])) { removed.noEmail++; continue; }
    if (opts.safeFormulas) for (const h of headers) row[h] = safeCell(row[h]);
    out.push(row);
  }
  return { rows: out, removed };
}

export function issueReport(an) {
  return an.records
    .filter((r) => r.issues.length)
    .map((r) => ({
      row: r.i + 2,
      score: r.score,
      name: r.f.name,
      email: r.f.email,
      company: r.f.company,
      title: r.f.title,
      issues: r.issues.map((c) => ISSUES[c].label).join('; '),
      duplicate_of_row: r.dupOf !== null ? r.dupOf + 2 : '',
    }));
}
