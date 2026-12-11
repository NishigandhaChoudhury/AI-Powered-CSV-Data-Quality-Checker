import { describe, it, expect } from 'vitest';
import { analyze, clean, fixEmail, detectColumns, DEFAULT_OPTS } from './quality';

const headers = ['First Name', 'Last Name', 'Work Email', 'Company', 'Job Title'];
const rows = [
  { 'First Name': 'ANA', 'Last Name': 'LEE', 'Work Email': 'Ana@Acme.com', Company: 'Acme', 'Job Title': 'CTO' },
  { 'First Name': 'Ana', 'Last Name': 'Lee', 'Work Email': 'ana@acme.com', Company: '', 'Job Title': '' },
  { 'First Name': '', 'Last Name': '', 'Work Email': 'bob@gmial.com', Company: 'N/A', 'Job Title': 'Dev' },
  { 'First Name': 'Cy', 'Last Name': 'Ng', 'Work Email': 'not-an-email', Company: 'Zed', 'Job Title': 'PM' },
  { 'First Name': 'Di', 'Last Name': 'Roy', 'Work Email': '', Company: 'Zed', 'Job Title': '=HYPERLINK("x")' },
];

describe('quality', () => {
  const an = analyze(rows, headers);
  it('detects columns incl. first/last', () => {
    const m = detectColumns(headers);
    expect(m.email).toBe('Work Email');
    expect(an.present.name).toBe(true);
  });
  it('flags missing + invalid + typo', () => {
    expect(an.records[2].issues).toEqual(expect.arrayContaining(['missing_name', 'missing_company', 'email_typo']));
    expect(an.records[3].issues).toContain('invalid_email');
    expect(an.records[4].issues).toContain('missing_email');
  });
  it('finds duplicates and keeps the fullest row', () => {
    expect(an.groups.length).toBe(1);
    expect(an.records[0].dupOf).toBeNull();
    expect(an.records[1].dupOf).toBe(0);
    expect(an.uniqueness).toBe(80);
  });
  it('scores are bounded', () => {
    an.records.forEach((r) => expect(r.score >= 0 && r.score <= 100).toBe(true));
  });
  it('cleans', () => {
    const { rows: out, removed } = clean(rows, headers, an, DEFAULT_OPTS);
    expect(out.length).toBe(4);
    expect(removed.dupes).toBe(1);
    expect(out[0]['First Name']).toBe('Ana');
    expect(out[0]['Work Email']).toBe('ana@acme.com');
    expect(out[1]['Work Email']).toBe('bob@gmail.com');
    expect(out[3]['Job Title']).toBe("'=HYPERLINK(\"x\")");
    expect(clean(rows, headers, an, { ...DEFAULT_OPTS, dropNoEmail: true }).rows.length).toBe(2);
  });
  it('handles empty input', () => {
    const e = analyze([], headers);
    expect(e.n).toBe(0);
    expect(e.score).toBe(0);
  });
  it('fixEmail', () => expect(fixEmail(' X@Gmail.CO ')).toBe('x@gmail.com'));
});
