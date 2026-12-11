import { useEffect, useRef, useState } from 'react';

export const tone = (r) =>
  r.dupOf !== null ? '#a78bfa' : r.score >= 90 ? '#c6ff3d' : r.score >= 70 ? '#4de3c1' : r.score >= 50 ? '#ffb020' : '#ff5470';

export default function Heatmap({ records, selected, onPick }) {
  const wrap = useRef(null);
  const cvs = useRef(null);
  const geo = useRef({ cell: 8, cols: 1 });
  const [w, setW] = useState(600);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.floor(e.contentRect.width))));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const n = Math.max(records.length, 1);
    const cell = Math.max(4, Math.min(16, Math.floor(Math.sqrt((w * 240) / n))));
    const cols = Math.max(1, Math.floor(w / cell));
    const h = Math.ceil(n / cols) * cell;
    const c = cvs.current, dpr = window.devicePixelRatio || 1;
    c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px';
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const gap = cell > 6 ? 1.5 : 0.5;
    records.forEach((r, i) => {
      g.fillStyle = tone(r);
      g.globalAlpha = selected === null || selected === i ? 1 : 0.55;
      g.fillRect((i % cols) * cell, Math.floor(i / cols) * cell, cell - gap, cell - gap);
    });
    if (selected !== null) {
      g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.strokeRect((selected % cols) * cell, Math.floor(selected / cols) * cell, cell - 1, cell - 1);
    }
    geo.current = { cell, cols };
  }, [records, w, selected]);

  const at = (e) => {
    const b = cvs.current.getBoundingClientRect();
    const { cell, cols } = geo.current;
    const i = Math.floor((e.clientY - b.top) / cell) * cols + Math.floor((e.clientX - b.left) / cell);
    return i >= 0 && i < records.length ? i : null;
  };
  const hr = hover !== null ? records[hover] : null;

  return (
    <div ref={wrap} className="heat">
      <canvas ref={cvs} role="img" aria-label="Heatmap of every row coloured by quality" onMouseMove={(e) => setHover(at(e))} onMouseLeave={() => setHover(null)} onClick={(e) => { const i = at(e); if (i !== null) onPick(i); }} />
      <div className="heat-tip">{hr ? `Row ${hr.i + 2} · score ${hr.score}${hr.issues.length ? ' · ' + hr.issues.length + ' issue(s)' : ''}` : 'Each square = one contact. Click to inspect.'}</div>
    </div>
  );
}
