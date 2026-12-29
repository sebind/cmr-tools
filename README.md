# CMR by LASER — Computational Materials Resources

Static GitHub Pages site presenting tools and resources for computational materials research and AI-assisted academic teaching and research.

- **Live site:** https://sebind.github.io/cmr-tools/
- **Source data:** https://sites.google.com/psgias.ac.in/lasergroup/home

## Structure

- `index.html` — Semantic page shell with search and filter controls
- `styles.css` — Academic light/dark/print stylesheet
- `app.js` — Zero-dependency ES module for client-side grouping, filtering, and search
- `data/resources.json` — Verbatim extracted tools, links, guides, and scripts
- `404.html`, `robots.txt`, `sitemap.xml`, `.nojekyll` — GitHub Pages static site metadata
- `.github/workflows/pages.yml` — Automated validation and GitHub Pages deployment workflow

## Local Preview

```bash
python3 -m http.server 8000
# or
npx serve .
```

Then open the local URL printed by the server.

## Deployment

Push to `main`. In GitHub repository **Settings → Pages**, select **GitHub Actions** (uses `.github/workflows/pages.yml`) or **Deploy from a branch** (`main` / `/ (root)`).
