# IronPulse kg

Offline-first, kilogram-only (`kg`) workout and nutrition tracker shipped as two save-compatible applications:

- **`fitness-tracker/`** — React + TypeScript + Vite Web PWA (IndexedDB via Dexie, Vanilla CSS, Three.js 3D viewer).
- **`fitness-tracker-rs/`** — Native Windows Rust desktop digital twin (`eframe`/`egui`, atomic streaming JSON save, portable mode).

Both apps start with **19 starter exercises** and let you browse and add from the **680-exercise 3D catalog** on demand. They share the same `BackupPayload` v2 JSON save format (`camelCase`, strictly `kg`).

- User Guide (Phone PWA & Windows): [`HOW_TO_USE.md`](./HOW_TO_USE.md)
- Agent / Contributor Rules: [`AGENTS.md`](./AGENTS.md)
- License: [`LICENSE`](./LICENSE) (MIT — app code only)

## Commands

```bash
# Rust desktop twin (builds release binary first for Web cross-runtime tests)
cd fitness-tracker-rs
cargo clippy --all-targets -- -D warnings
cargo clippy --target x86_64-pc-windows-gnu -- -D warnings
cargo test
cargo build --release
cargo build --release --target x86_64-pc-windows-gnu

# Web PWA (lint, strict tsc, unit + cross-runtime parity/architecture tests, build)
cd fitness-tracker
npm install
npm run lint
npm test
npm run build
VITE_BASE_PATH=/ironpulse-kg/ npm run build

# Root audit & verification
npm run audit:empirics
```

## Phone Hosting (GitHub Pages)

[`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml) builds `fitness-tracker/` with `VITE_BASE_PATH=/<repo-name>/` and deploys `fitness-tracker/dist` (including the full ~296 MB `public/talktofit-data/` directory, excluded from precache except `catalog.json`).

1. Set **Settings → Pages → Source** to **GitHub Actions** *(free GitHub Pages requires a public repo or GitHub Pro)*.
2. Run **Deploy Web PWA to GitHub Pages**.
3. Open `https://<your-username>.github.io/<repo-name>/` on your phone and add it to your Home Screen.

## Third-Party Licenses

Third-party assets in `fitness-tracker/public/talktofit-data/` remain under their respective MIT licenses:

- [cihataykas/talktofit-3d-exercises](https://github.com/cihataykas/talktofit-3d-exercises) (`TALKTOFIT-LICENSE.txt`, `PROVENANCE.md`)
- [devteamdrew/gym3d](https://github.com/devteamdrew/gym3d) (`equipment/gym3d-LICENSE.txt`)
