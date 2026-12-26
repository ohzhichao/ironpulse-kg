# IronPulse kg

An offline-first, kilogram-only (`kg`) fitness and nutrition tracker built as two feature-parity applications that share the same JSON save format:

- **[`fitness-tracker/`](./fitness-tracker)** — React + TypeScript + Vite **Web PWA** (IndexedDB via Dexie, Vanilla CSS modules).
- **[`fitness-tracker-rs/`](./fitness-tracker-rs)** — Native **Windows Rust Digital Twin** (`eframe`/`egui`, atomic JSON save, portable mode, cross-compiles to `ironpulse-kg.exe`).

See **[`HOW_TO_USE.md`](./HOW_TO_USE.md)** for the full user guide (Phone PWA & Windows), **[`FEATURE_COMPARISON.md`](./FEATURE_COMPARISON.md)** for the side-by-side feature matrix, **[`fitness-tracker-rs/PARITY_AND_SAVE_TRANSFER.md`](./fitness-tracker-rs/PARITY_AND_SAVE_TRANSFER.md)** for architecture & schema details, and **[`LICENSE`](./LICENSE)** for the MIT License covering the app code.

---

## Why a Single Monorepo?

1. **Shared Media & 3D Catalog Assets**: `fitness-tracker-rs` embeds the 4 exercise JPG/GIF pairs from `../fitness-tracker/src/assets/exercises/` and the 680-exercise TalktoFit catalog from `../fitness-tracker/public/talktofit-data/catalog.json`.
2. **Cross-Runtime Save Verification**: `fitness-tracker/src/core/backup.test.ts` runs bidirectional JSON save round-trip tests directly against `../fitness-tracker-rs/target/release/ironpulse-kg`.

---

## Repository Structure

```text
ironpulse-kg/
├── .github/workflows/deploy-pages.yml # GitHub Pages build & deploy workflow for Web PWA
├── FEATURE_COMPARISON.md            # Complete feature set list & parity comparison
├── HOW_TO_USE.md                    # Step-by-step user guide for Web PWA & Windows .exe
├── LICENSE                          # MIT License for IronPulse kg application code
├── README.md                        # Monorepo overview & build instructions
├── fitness-tracker/                 # Web PWA (React, TypeScript, Vite, Dexie, Three.js)
│   ├── public/talktofit-data/       # Full ~296 MB 680 TalktoFit 3D clips, rigs, skins, equipment & MIT licenses
│   └── src/
│       ├── components/              # App chrome (BottomNavBar, RestTimerBar, WorkoutConflictModal)
│       ├── core/                    # IndexedDB (19 starters + metadata backfill), JSON v1/v2 backup & CSV
│       ├── modules/workouts/        # Routines, on-demand 680 catalog, Three.js 3D player, progression, PRs, charts
│       ├── modules/nutrition/       # Macros, hydration, meal presets, 7-day consistency
│       └── styles/                  # Modular Vanilla CSS (tokens, layout, components, workouts, nutrition)
└── fitness-tracker-rs/              # Windows Rust Digital Twin (eframe/egui)
    ├── PARITY_AND_SAVE_TRANSFER.md  # Parity matrix, module guide & save transfer instructions
    └── src/
        ├── app/                     # Modular UI state, cache & 6 views + on-demand 680 catalog picker
        ├── media/                   # Texture/GIF cache, 12 diagrams, muscle shares & mistakes
        ├── seed/                    # 19 enriched starters, cached 680-ex TalktoFit catalog & food presets
        └── {models,progression,records,nutrition,storage,theme}.rs
```

---

## On-Demand 680 3D Catalog

Both apps keep your active library focused at **19 starter exercises** by default. Click **Browse 680 3D Catalog** in the **Exercises** tab (or switch to the **680 Catalog** pill inside the active workout picker) to search and add movements on demand. On the Web PWA, adding an exercise also prefetches its male/female 3D clips, rig, skin, and equipment meshes into the `talktofit-3d-data` offline cache — the full ~296 MB asset set is available in `public/talktofit-data/` without bloating the ~1.88 MB app-shell precache.

---

## Third-Party Licenses & Attribution

The root [`LICENSE`](./LICENSE) (MIT) covers the IronPulse kg application code. Third-party 3D exercise and gym equipment assets under `fitness-tracker/public/talktofit-data/` remain covered by their respective MIT licenses:

- **3D Exercises, Rigs, Skins & Web Player**: [cihataykas/talktofit-3d-exercises](https://github.com/cihataykas/talktofit-3d-exercises) (MIT License — see `fitness-tracker/public/talktofit-data/TALKTOFIT-LICENSE.txt` and `PROVENANCE.md`).
- **Gym Machine Meshes (`equipment/gym-*`)**: [devteamdrew/gym3d](https://github.com/devteamdrew/gym3d) (MIT License — see `fitness-tracker/public/talktofit-data/equipment/gym3d-LICENSE.txt`).

---

## Development & Build Commands

### Rust Digital Twin (`fitness-tracker-rs/`)

Build the release binary first if you want to run the Web cross-runtime backup test:

```bash
cd fitness-tracker-rs
cargo clippy --all-targets -- -D warnings
cargo test
cargo build --release

# Cross-compile 64-bit Windows GUI executable
cargo build --release --target x86_64-pc-windows-gnu
# Output: target/x86_64-pc-windows-gnu/release/ironpulse-kg.exe
```

Headless save CLI flags:

```bash
ironpulse-kg --export-default-save <output.json>
ironpulse-kg --verify-import <backup.json>
ironpulse-kg --save-path <custom-save.json>
```

### Web PWA (`fitness-tracker/`)

```bash
cd fitness-tracker
npm install
npm test        # Vitest unit tests + Web <-> Rust backup round-trip test
npm run lint    # oxlint
npm run build   # tsc -b && vite build (root '/')

# Subpath build matching GitHub Pages deployment
VITE_BASE_PATH=/ironpulse-kg/ npm run build
```

---

## Running the Web PWA on Your Phone (GitHub Pages)

The repository includes [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml), which builds `fitness-tracker/` with `VITE_BASE_PATH=/<repo-name>/` (including the full ~296 MB `public/talktofit-data/` directory) and deploys `fitness-tracker/dist` to GitHub Pages.

1. On GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**.
   > Note: GitHub Pages on a free GitHub account requires the repository to be **Public** (or **GitHub Pro** to serve a private repo).
2. Run the **Deploy Web PWA to GitHub Pages** workflow (or push any update under `fitness-tracker/`).
3. Open `https://<your-username>.github.io/ironpulse-kg/` on your phone:
   - **iPhone (Safari)**: Tap **Share → Add to Home Screen → Add**.
   - **Android (Chrome)**: Tap **⋮ → Install app** (or **Add to Home screen**).

---

## Bidirectional Save Transfer (Web PWA ↔ Windows `.exe`)

Both apps read and write `BackupPayload` (`version: 2`, `unit: "kg"`, `camelCase` JSON; backward-compatible with v1 workout-only backups):

- **Export**: Open **History** → **Export Save JSON** (`ironpulse-kg-backup-YYYY-MM-DD.json`).
- **Import**: Open **History** → **Import Save (Replace)** or **Merge Save JSON**.
- **Portable Windows Mode**: Place `ironpulse-kg-save.json` in the same folder as `ironpulse-kg.exe` to store saves next to the executable instead of `%APPDATA%\IronPulseKg\ironpulse-kg-save.json`.
