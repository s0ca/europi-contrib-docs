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

The preview prepares guides, images and Python pages in a temporary directory.
It reports additions, changes and local-only files. It cannot predict remote
changes that have not been fetched yet. To preview the latest upstream version,
update only the submodule with `git submodule update --remote --merge -- upstream`
and repeat the dry run.

When ready, save any local work first. Running `scripts/update.sh` updates the
submodule again and overwrites matching generated files. Review `git status`
and `git diff`, then run `npm run build` before committing.

- Overview (`home.md`) and About (`about.md`) are maintained by hand, including
  the packaged scripts list. Review sidebar entries in `astro.config.mjs` too.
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
