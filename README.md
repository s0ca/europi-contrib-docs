# EuroPi Documentation Site

This repository contains the source code for the **EuroPi documentation website**,
built with **Astro** and **Starlight**.

🔗 **Live website:** https://s0ca.github.io/europi-contrib-docs/

---

## Purpose

This repository is **not** the EuroPi firmware itself.

It is a documentation website that:
- consumes Markdown documentation from the upstream EuroPi project
- renders it as a fast, readable static site
- is deployed automatically via GitHub Pages

---

## Development

### Requirements
- Node.js 22 (tested with 22.18.0)
- npm

### Run locally
```bash
npm ci
npm run dev
```

Then open:
http://localhost:4321/europi-contrib-docs/

---

## Build

```bash
npm run build
npm run preview
```

The static output is generated in the `dist/` directory.

---

## Updating documentation content

The site builds from committed files under `src/content/docs/`. GitHub Actions
runs `npm ci` and `npm run build` on pushes to `main` or manual dispatch, then
publishes `dist/`. It does not update the EuroPi submodule.

Use Bash, Git, rsync and Node.js from the project root. On a fresh checkout,
initialize the pinned source once with `git submodule update --init -- upstream`.

```bash
bash scripts/test-update.sh    # isolated fixtures, no network
scripts/update.sh --dry-run   # compare against the local submodule only
```

The preview prepares guides, images, Python pages and Overview in a temporary directory.
It shows sidebar changes and a diff of the packaged scripts list.
It reports additions, changes and local-only files. It cannot predict remote
changes that have not been fetched yet. To preview the latest upstream version,
update only the submodule with `git submodule update --remote --merge -- upstream`
and repeat the dry run.

When ready, save any local work first. Running `scripts/update.sh` updates the
submodule again and overwrites matching generated files. Review `git status`
and `git diff`, then run `npm run build` before committing.

- Edit About freely. In Overview (`home.md`), keep custom content outside
  `<!-- BEGIN AUTO-GENERATED SCRIPTS -->` and `<!-- END AUTO-GENERATED SCRIPTS -->`.
  Only the block between these markers is generated from the packaged scripts
  section of the upstream README. Keep each marker once, on its own line.
  Missing or ambiguous markers, invalid entries and missing page targets stop
  generation before the site is updated.
- At build time, `scripts/sidebar.mjs` reads top-level Markdown guide titles and
  filenames in `code/`. It sorts each group alphabetically and keeps local-only
  pages visible. Start here stays in `astro.config.mjs`. A script absent from
  the README (such as `menu.py`) can appear in the sidebar without an Overview entry.
- Upstream README, root index, reserved pages, code directories and Markdown
  under `*-docs/` are excluded. Images in those asset folders are included.
- Only top-level Python scripts generate pages under `code/`. Files removed
  upstream are kept locally for manual review.
- The legacy copy in `scripts/src/` is unused. Link fixes run during the build.

---

## Tech stack

- Astro
- Starlight
- GitHub Pages
- GitHub Actions

---
