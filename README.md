# CMR by LASER — Computational Materials Resources

Static GitHub Pages site presenting tools and resources for computational materials research and AI-assisted academic teaching and research.

- **Live site:** https://sebind.github.io/cmr-tools/
- **Source data:** https://sites.google.com/psgias.ac.in/lasergroup/home

## Structure

- `index.html` — Home page with editorial verbatim header, 8-menu directory, and cross-site search/filter sidebar
- `<group-id>.html` (8 menu pages) — Dedicated static pages for each resource category:
  - `dft-electronic-structure.html` — DFT & Electronic Structure
  - `atomistic-multiscale.html` — Atomistic & Multiscale
  - `ml-for-materials.html` — ML for Materials
  - `databases-tools.html` — Databases & Tools
  - `hpc-courses.html` — HPC & Courses
  - `ai-research.html` — AI for Research
  - `ai-tools-media.html` — AI Tools & Media
  - `ai-ml-learning.html` — AI & ML Learning
- `styles.css` — Academic light/dark/print stylesheet with single-row navigation, collapsible left filter panel, and Grid/List views
- `app.js` — Zero-dependency ES module for page-scoped and cross-site grouping, filtering, search highlighting, sorting, view/theme persistence, and safe DOM rendering
- `data/resources.json` — Verbatim extracted tools, links, guides, and scripts organized into 8 domain groups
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
