import { useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import { analyze, clean, issueReport, ISSUES, DEFAULT_OPTS } from './lib/quality';
import Heatmap, { tone } from './components/Heatmap';

const MAX_MB = 50;
const PAGE = 15;
const FIELD_LABEL = { name: 'Names', email: 'Emails', company: 'Companies', title: 'Job titles' };

const save = (text, name) => {
  const u = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: u, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
};

function Ring({ score, grade }) {
  const hue = score >= 90 ? '#c6ff3d' : score >= 70 ? '#4de3c1' : score >= 50 ? '#ffb020' : '#ff5470';
  return (
    <div className="ring" style={{ '--pct': score, '--c': hue }} role="img" aria-label={`Quality score ${score} out of 100, grade ${grade}`}>
      <div><b>{score}</b><span>Grade {grade}</span></div>
    </div>
  );
}

const Bar = ({ label, pct }) => (
  <div className="bar">
    <span>{label}</span>
    <i><u style={{ width: pct + '%' }} /></i>
    <b>{pct}%</b>
  </div>
);

export default function App() {
  const [data, setData] = useState(null); // {rows, headers, fileName}
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [opts, setOpts] = useState(DEFAULT_OPTS);
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [sel, setSel] = useState(null);
  const [drag, setDrag] = useState(false);
  const input = useRef(null);

  const an = useMemo(() => (data ? analyze(data.rows, data.headers) : null), [data]);
  const cleaned = useMemo(() => (an ? clean(data.rows, data.headers, an, opts) : null), [an, data, opts]);
  const after = useMemo(() => (cleaned && cleaned.rows.length ? analyze(cleaned.rows, data.headers) : null), [cleaned, data]);

  const load = (file) => {
    setErr('');
    if (!file) return;
    if (!/\.(csv|tsv|txt)$/i.test(file.name) && !file.type.includes('csv')) return setErr('Please choose a .csv file.');
    if (file.size > MAX_MB * 1048576) return setErr(`File is over ${MAX_MB} MB.`);
    setBusy(true);
    Papa.parse(file, {
      header: true, skipEmptyLines: 'greedy', transformHeader: (h) => h.trim(),
      complete: (res) => {
        setBusy(false);
        const headers = res.meta.fields || [];
        if (!headers.length || !res.data.length) return setErr('No rows found. Is the first row a header?');
        setData({ rows: res.data, headers, fileName: file.name });
        setFilter('all'); setPage(0); setSel(null);
      },
      error: (e) => { setBusy(false); setErr('Could not read file: ' + e.message); },
    });
  };

  const sample = async () => {
    try {
      const t = await (await fetch(import.meta.env.BASE_URL + 'sample.csv')).text();
      load(new File([t], 'sample-contacts.csv', { type: 'text/csv' }));
    } catch { setErr('Could not load sample.'); }
  };

  const list = useMemo(() => (an ? an.records.filter((r) => filter === 'all' || r.issues.includes(filter)) : []), [an, filter]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const view = list.slice(page * PAGE, page * PAGE + PAGE);

  const pick = (i) => {
    setSel(i); setFilter('all');
    setPage(Math.floor(i / PAGE));
    setTimeout(() => document.getElementById('tbl')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };
  const base = data?.fileName.replace(/\.[^.]+$/, '') || 'contacts';
  const toggle = (k) => setOpts((o) => ({ ...o, [k]: !o[k] }));

  return (
    <>
      <header className="top">
        <div className="brand"><svg width="26" height="26" viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="8" fill="#12151d" /><path d="M7 9h18L18 17v7l-4-2v-5z" fill="#c6ff3d" /></svg><b>Sift</b><em>contact data lab</em></div>
        <div className="lock" title="Parsing happens in your browser. Nothing is uploaded.">● 100% local · 0 bytes uploaded</div>
      </header>

      <main>
        {!an ? (
          <section className="hero">
            <h1>Find the rot in your <mark>contact list</mark> before it finds your pipeline.</h1>
            <p>Drop a CSV. Get a quality score, a heatmap of every contact, duplicate clusters and a cleaned file. Your data never leaves this tab.</p>
            <div
              className={'drop' + (drag ? ' on' : '')} role="button" tabIndex={0}
              onClick={() => input.current.click()}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current.click()}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); load(e.dataTransfer.files[0]); }}
            >
              <div className="scan" />
              <b>{busy ? 'Analysing…' : 'Drop CSV here or click to browse'}</b>
              <span>Up to {MAX_MB} MB · needs a header row</span>
              <input ref={input} type="file" accept=".csv,.tsv,.txt,text/csv" hidden onChange={(e) => { load(e.target.files[0]); e.target.value = ''; }} />
            </div>
            <button className="ghost" onClick={sample}>Try sample data</button>
            {err && <p className="err" role="alert">{err}</p>}
          </section>
        ) : (
          <>
            <section className="grid top-grid">
              <div className="card center">
                <Ring score={an.score} grade={an.grade} />
                <p className="fname">{data.fileName} · {an.n.toLocaleString()} rows</p>
                {after && <p className="delta">After cleaning → <b style={{ color: '#c6ff3d' }}>{after.score}</b> ({after.grade})</p>}
              </div>
              <div className="card">
                <h3>Dimensions</h3>
                <Bar label="Completeness" pct={an.completeness} />
                <Bar label="Email validity" pct={an.validity} />
                <Bar label="Uniqueness" pct={an.uniqueness} />
                <h3>Field fill</h3>
                {an.fields.map((k) => <Bar key={k} label={FIELD_LABEL[k]} pct={an.fill[k]} />)}
                {Object.entries(an.present).filter(([, v]) => !v).map(([k]) => <p key={k} className="warn">⚠ No {FIELD_LABEL[k].toLowerCase()} column detected — skipped.</p>)}
              </div>
              <div className="card">
                <h3>Clean &amp; export</h3>
                {[['dedupe', 'Merge & remove duplicates'], ['fixTypos', 'Fix email domain typos'], ['normalize', 'Normalise casing & emails'], ['dropNoEmail', 'Drop rows without valid email'], ['safeFormulas', 'Neutralise formula injection']].map(([k, l]) => (
                  <label key={k} className="sw"><input type="checkbox" checked={opts[k]} onChange={() => toggle(k)} /><span>{l}</span></label>
                ))}
                <p className="muted">{cleaned.rows.length.toLocaleString()} rows out · {cleaned.removed.dupes} dupes · {cleaned.removed.noEmail} no-email removed</p>
                <div className="btns">
                  <button className="primary" disabled={!cleaned.rows.length} onClick={() => save(Papa.unparse({ fields: data.headers, data: cleaned.rows }), `${base}-cleaned.csv`)}>Download cleaned CSV</button>
                  <button className="ghost" onClick={() => save(Papa.unparse(issueReport(an)), `${base}-issues.csv`)}>Issue report</button>
                  <button className="ghost" onClick={() => { setData(null); setErr(''); }}>New file</button>
                </div>
              </div>
            </section>

            <section className="card">
              <h3>Contact heatmap</h3>
              <Heatmap records={an.records} selected={sel} onPick={pick} />
              <div className="legend">
                {[['#c6ff3d', '90+'], ['#4de3c1', '70–89'], ['#ffb020', '50–69'], ['#ff5470', '<50'], ['#a78bfa', 'duplicate']].map(([c, l]) => <span key={l}><i style={{ background: c }} />{l}</span>)}
              </div>
            </section>

            <section className="card" id="tbl">
              <h3>Issues</h3>
              <div className="chips">
                <button className={filter === 'all' ? 'on' : ''} onClick={() => { setFilter('all'); setPage(0); }}>All {an.n}</button>
                {Object.keys(ISSUES).filter((c) => an.counts[c]).map((c) => (
                  <button key={c} className={(filter === c ? 'on ' : '') + ISSUES[c].sev} onClick={() => { setFilter(c); setPage(0); }}>{ISSUES[c].label} {an.counts[c]}</button>
                ))}
              </div>
              <div className="tw">
                <table>
                  <thead><tr><th>#</th><th>Name</th><th>Email</th><th>Company</th><th>Title</th><th>Score</th><th>Issues</th></tr></thead>
                  <tbody>
                    {view.map((r) => (
                      <tr key={r.i} className={sel === r.i ? 'sel' : ''} onClick={() => setSel(r.i)}>
                        <td>{r.i + 2}</td>
                        <td>{r.f.name || <s>—</s>}</td><td>{r.f.email || <s>—</s>}</td><td>{r.f.company || <s>—</s>}</td><td>{r.f.title || <s>—</s>}</td>
                        <td><b style={{ color: tone(r) }}>{r.score}</b></td>
                        <td>{r.issues.map((c) => <span key={c} className={'tag ' + ISSUES[c].sev}>{ISSUES[c].label}{c === 'duplicate' ? ` of #${r.dupOf + 2}` : ''}</span>)}</td>
                      </tr>
                    ))}
                    {!view.length && <tr><td colSpan="7" className="muted">Nothing here 🎉</td></tr>}
                  </tbody>
                </table>
              </div>
              <div className="pager">
                <button className="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>← Prev</button>
                <span>{page + 1} / {pages}</span>
                <button className="ghost" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next →</button>
              </div>
            </section>
          </>
        )}
      </main>
      <footer>Sift runs entirely in your browser · MIT licensed</footer>
    </>
  );
}
