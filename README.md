# IronPulse kg

An offline-first, kilogram-only (`kg`) fitness and nutrition tracker built as two feature-parity applications that share the same JSON save format:

- **[`fitness-tracker/`](./fitness-tracker)** — React + TypeScript + Vite **Web PWA** (IndexedDB via Dexie, Vanilla CSS modules).
- **[`fitness-tracker-rs/`](./fitness-tracker-rs)** — Native **Windows Rust Digital Twin** (`eframe`/`egui`, atomic JSON save, portable mode, cross-compiles to `ironpulse-kg.exe`).

See **[`FEATURE_COMPARISON.md`](./FEATURE_COMPARISON.md)** for the full side-by-side feature matrix and **[`fitness-tracker-rs/PARITY_AND_SAVE_TRANSFER.md`](./fitness-tracker-rs/PARITY_AND_SAVE_TRANSFER.md)** for architecture details and the `BackupPayload` v2 schema.

---

## Why a Single Monorepo?

1. **Shared Media Assets**: `fitness-tracker-rs/src/media/mod.rs` embeds the 4 exercise JPG/GIF pairs directly from `../fitness-tracker/src/assets/exercises/` via `include_bytes!`.
2. **Cross-Runtime Save Verification**: `fitness-tracker/src/core/backup.test.ts` runs bidirectional JSON save round-trip tests directly against `../fitness-tracker-rs/target/release/ironpulse-kg`.

---

## Repository Structure

```text
ironpulse-kg/
├── FEATURE_COMPARISON.md            # Complete feature set list & parity comparison
├── README.md                        # Monorepo overview & build instructions
├── fitness-tracker/                 # Web PWA (React, TypeScript, Vite, Dexie)
│   └── src/
│       ├── components/              # App chrome (BottomNavBar, RestTimerBar, WorkoutConflictModal)
│       ├── core/                    # IndexedDB, date helpers, JSON v1/v2 backup & CSV export
│       ├── modules/workouts/        # Routines, active workout logger, progression, PRs, charts
│       ├── modules/nutrition/       # Macros, hydration, meal presets, 7-day consistency
│       └── styles/                  # Modular Vanilla CSS (tokens, layout, components, workouts, nutrition)
└── fitness-tracker-rs/              # Windows Rust Digital Twin (eframe/egui)
    ├── PARITY_AND_SAVE_TRANSFER.md  # Parity matrix, module guide & save transfer instructions
    └── src/
        ├── app/                     # Modular UI state, cache & 6 view modules
        ├── media/                   # Texture/GIF cache & 12 egui::Painter diagrams
        ├── seed/                    # Starter workouts, exercises & food presets
        └── {models,progression,records,nutrition,storage,theme}.rs
```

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
npm run build   # tsc -b && vite build
```

---

## Bidirectional Save Transfer (Web PWA ↔ Windows `.exe`)

Both apps read and write `BackupPayload` (`version: 2`, `unit: "kg"`, `camelCase` JSON; backward-compatible with v1 workout-only backups):

- **Export**: Open **History** → **Export Save JSON** (`ironpulse-kg-backup-YYYY-MM-DD.json`).
- **Import**: Open **History** → **Import Save (Replace)** or **Merge Save JSON**.
- **Portable Windows Mode**: Place `ironpulse-kg-save.json` in the same folder as `ironpulse-kg.exe` to store saves next to the executable instead of `%APPDATA%\IronPulseKg\ironpulse-kg-save.json`.
