# Sift — CSV Data Quality Checker

Private, in-browser quality checker for B2B contact CSVs. No uploads, no backend.

- Detects missing names / emails / companies / titles (aliases + first/last name supported)
- Invalid, typo'd, disposable and personal emails
- Duplicate clusters (shared email or same name+company) with merge
- Quality score, grade, per-dimension bars, per-contact heatmap
- Cleaned CSV + issue report download, CSV-formula-injection protection
- Strict CSP in production build

## Run
```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```

## Deploy
Push to `main`; enable **Settings → Pages → Source: GitHub Actions**.

MIT
