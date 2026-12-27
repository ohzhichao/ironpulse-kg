# Agent Rules — IronPulse kg

Only non-inferable hazards, couplings, contract pointers, and non-goals live here; everything else is enforced by types, lints, and tests.

## Search Hazard & Attribution
- Exclude `fitness-tracker/public/talktofit-data/**` (296 MB, 2,986 files) from recursive searches, directory scans, and precache globs (`catalog.json` is precached; `.bin` clips use runtime `CacheFirst` `talktofit-3d-data`).
- Keep `TALKTOFIT-LICENSE.txt`, `PROVENANCE.md`, and `equipment/gym3d-LICENSE.txt` inside `public/talktofit-data/`.

## Cross-Directory Compile-Time Coupling
- `fitness-tracker-rs` embeds `../fitness-tracker/public/talktofit-data/catalog.json` (`src/seed/talktofit.rs`, `include_str!`) and 8 assets under `../fitness-tracker/src/assets/exercises/*.{jpg,gif}` (`src/media/mod.rs`, `include_bytes!`).

## Verification Gates
- Rust (`fitness-tracker-rs/`): `cargo clippy --all-targets -- -D warnings`, `cargo clippy --target x86_64-pc-windows-gnu -- -D warnings`, `cargo test`.
- Web (`fitness-tracker/`): `npm run lint`, `npm test` (`rustBridge.ts` auto-rebuilds `ironpulse-kg` for `--dump-contracts`), `VITE_BASE_PATH=/ironpulse-kg/ npm run build`.
- Root: `npm run audit:empirics`. Stop any background dev servers after verification.

## Executable Contracts
- `fitness-tracker/src/core/parityContracts.ts`: `INTENTIONAL_PLATFORM_DIFFERENCES` (5 intentional divergences: storage engine, 3D viewer, remote media URL vs local picker, routine deletion / empty freestyle preload, haptics vs CLI flags) — do not "fix" those; `verifyCrossRuntimeParity` enforces 1:1 parity on everything else.
- `fitness-tracker/src/architectureContracts.ts` & `fitness-tracker/.oxlintrc.json`: Vanilla CSS tokens, no `@tailwind`/purple hexes, import boundaries, no `?inline`/duplicate catalog, `"no-alert": "error"` (use inline 2-tap confirms).

## Product Non-Goals
- Strictly `kg` (`WeightUnit::Kg` / `unit: 'kg'`); never add `lb`/`lbs` UI.
- Default library stays 19 starters; 680-exercise 3D catalog is on-demand only.
- Never generate new synthetic exercise images, GIFs, or SVGs.
