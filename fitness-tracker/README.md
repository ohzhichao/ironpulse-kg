# IronPulse kg — Web PWA

The offline-first, kilogram-only (`kg`) workout and nutrition tracker Progressive Web App built with React, TypeScript, Vite, Dexie (IndexedDB), Vanilla CSS modules, and Three.js.

- Starts with a focused **19-exercise starter library** and lets you browse and add from the full **680-exercise 3D catalog** on demand (automatically prefetching each added exercise's 3D assets into the `talktofit-3d-data` offline cache).
- Built with `base` controlled by `VITE_BASE_PATH` so it works identically at `/` or on a GitHub Pages subpath (`/ironpulse-kg/`).

## Documentation

- **User Guide (Phone PWA & Windows)**: [`../HOW_TO_USE.md`](../HOW_TO_USE.md)
- **Monorepo Overview & Deployment**: [`../README.md`](../README.md)
- **Feature Parity Matrix**: [`../FEATURE_COMPARISON.md`](../FEATURE_COMPARISON.md)

## Development & Build Commands

```bash
npm install
npm run dev     # Start local Vite dev server
npm test        # Vitest unit tests + Web <-> Rust backup round-trip test
npm run lint    # oxlint
npm run build   # Type-check (tsc -b) & build for root '/'

# Subpath build matching GitHub Pages deployment
VITE_BASE_PATH=/ironpulse-kg/ npm run build
```

> Note: `src/core/backup.test.ts` runs against `../fitness-tracker-rs/target/release/ironpulse-kg`. Build the Rust release binary first if you want to run the cross-runtime round-trip test.
