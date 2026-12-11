<div align="center">

# 🧪 Sift — CSV Data Quality Checker

**Find the rot in your B2B contact list before it finds your pipeline.**

[**🔗 Live App**](https://nishigandhachoudhury.github.io/AI-Powered-CSV-Data-Quality-Checker/) · React · Vite · 100% client-side

</div>

---

## ✨ Features

- **Missing-data detection:** names, emails, companies and job titles (understands `First Name` + `Last Name` columns and common header aliases)
- **Email checks:** invalid format, domain typos (`gmial.com`), disposable domains, personal emails in B2B lists
- **Duplicate clusters:** matched by shared email or same name + company, merged into the most complete record
- **Quality score and grade (A–F):** completeness, email validity and uniqueness
- **Contact heatmap:** one square per contact, coloured by quality; click to inspect the row
- **Live before → after score** as you toggle cleaning options
- **Export:** cleaned CSV and a separate issue report
- **Responsive** and keyboard accessible

## 🔒 Privacy

Files are parsed in your browser. **Nothing is uploaded**: there is no backend, and the production build ships a strict Content-Security-Policy that blocks outside network requests. Exports neutralise CSV formula injection (`=`, `@`, etc.).

## 📊 How the score works

Each contact starts at 100 and loses points per issue:

| Issue | Penalty |
|---|---|
| Missing email | −30 |
| Invalid email | −25 |
| Missing name / company | −20 each |
| Disposable email | −20 |
| Duplicate | −15 |
| Missing job title / email typo | −10 each |
| Personal email | −5 |

The file score is the average across all contacts.

## 📄 Expected CSV

A header row is required. Recognised columns (case-insensitive):

`name` / `first name` + `last name` · `email` · `company` / `organization` · `job title` / `title` / `role`

Other columns are preserved untouched. Try the **sample data** button in the app.

## 🚀 Run locally

```bash
git clone https://github.com/NishigandhaChoudhury/AI-Powered-CSV-Data-Quality-Checker.git
cd AI-Powered-CSV-Data-Quality-Checker
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npm run build    # production build in /dist
```

## 🌐 Deploy

Push to `main`. GitHub Actions runs the tests, builds and deploys to GitHub Pages
(**Settings → Pages → Source: GitHub Actions**).

## 🗂 Structure

```
src/lib/quality.js        analysis + cleaning engine (pure functions, tested)
src/components/Heatmap.jsx canvas heatmap
src/App.jsx / App.css     UI
public/sample.csv         demo data
```

## 📜 License

MIT
