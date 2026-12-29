# CMR by LASER — Computational Materials Resources

Static GitHub Pages site presenting tools and resources for computational materials research and AI-assisted academic teaching and research.

- **Live site:** https://sebind.github.io/cmr-tools/
- **Source data:** https://sites.google.com/psgias.ac.in/lasergroup/home

## Structure

- `index.html` — Home page with verbatim intro, 13-menu directory, and cross-site search/filter sidebar
- `<group-id>.html` (13 menu pages) — Dedicated static pages for each resource category (`artificial-intelligence.html`, `plotting-codes.html`, `castep.html`, `dft-applns.html`, `mole-dy.html`, `monte-carlo-sim.html`, `sqs.html`, `mlaims.html`, `hpc.html`, `theory.html`, `tools-for-simulations.html`, `finite-element.html`, `device-simulation.html`)
- `styles.css` — Academic light/dark/print stylesheet with top navigation and sticky left filter panel
- `app.js` — Zero-dependency ES module for page-scoped and cross-site grouping, filtering, and search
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
