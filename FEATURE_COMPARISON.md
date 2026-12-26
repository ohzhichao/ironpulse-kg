# IronPulse kg — Feature Set & Side-by-Side Comparison

This document compares the **Web PWA** (`fitness-tracker/`) and the **Windows Rust Digital Twin** (`fitness-tracker-rs/`). Both applications are offline-first, track all weights strictly in kilograms (`kg`), implement the same Double Progression and nutrition math, and exchange data using the unified `BackupPayload` v2 `.json` format (`camelCase`).

---

## 1. Workouts, Routines & kg Units

| Feature | Web PWA (`fitness-tracker/`) | Windows Rust Twin (`fitness-tracker-rs/`) | Parity |
|---|---|---|---|
| Strict `kg` unit across workouts, progression, history & CSV exports | Yes (`progression.ts`) | Yes (`progression.rs`) | **1:1** |
| 4 starter split routines (`Push Day`, `Pull Day`, `Leg Day`, `Full Body Express`) | Yes | Yes | **1:1** |
| Routine card `N Level Up` & `N sets` summary badges | Yes (`TrainHomeView.tsx`) | Yes (`train_view.rs`) | **1:1** |
| Custom Routine Builder (exercise picker, `1–8` target sets, save) | Yes (`TrainHomeView.tsx`) | Yes (`train_view.rs`) | **1:1** |
| 2-tap delete confirmation on routines | Custom routines only | All routines (starter + custom) | **Intentional diff** |
| Active workout resume banner & conflict prompt | Resume banner + conflict modal | Resume banner + inline discard + inline conflict banner | **1:1** |
| Today's Fuel summary chip on Train Home (`kcal` + `g P`) | Yes (`TrainHomeView.tsx`) | Yes (`train_view.rs`) | **1:1** |
| Start Empty / Freestyle Workout | Preloads 1st exercise (`draftActions.ts`) | Starts with 0 exercises (`app/mod.rs`) | **Intentional diff** |

## 2. Active Workout Logger & Smart Double Progression

| Feature | Web PWA (`fitness-tracker/`) | Windows Rust Twin (`fitness-tracker-rs/`) | Parity |
|---|---|---|---|
| Button-first weight stepper (`±step` + `-5 / -1.25 / +1.25 / +5 kg`) | Yes (`ActiveExerciseCard.tsx`) | Yes (`workout_view.rs`) | **1:1** |
| Weight carry-forward to matching uncompleted subsequent sets | Yes (`draftActions.ts`) | Yes (`app/mod.rs`) | **1:1** |
| Button-first rep stepper (`±1`) + `6 / 8 / 10 / 12 / 15` quick pills | Yes | Yes | **1:1** |
| Bodyweight exercises with `+ Add Extra kg` toggle | Yes | Yes | **1:1** |
| Add/remove sets & add/swap/remove exercises mid-workout | Yes | Yes | **1:1** |
| Barbell plate per-side calculator (`25, 20, 15, 10, 5, 2.5, 1.25 kg` on `20 kg` bar) | Yes (`plateMath.ts`) | Yes (`progression.rs`) | **1:1** |
| Double Progression engine (`FirstTime`, `LevelUp`, `BuildReps`, `Hold`, `DeloadSuggested`, `UpgradeVariation`) | Yes (`progression.ts`) | Yes (`progression.rs`) | **1:1** |
| 1-tap `-10%` Deload button (rounded to `1.25 kg`) after 2 missed sessions | Yes | Yes | **1:1** |
| 1-tap Bodyweight variation upgrade swap (e.g., Push-Up → Decline Push-Up) | Yes | Yes | **1:1** |
| Auto-start Rest Timer floating bar (`MM:SS`, `-15s`, `+30s`, `Undo Set`, `Skip`) | Yes (`RestTimerBar.tsx`) | Yes (`shell.rs`) | **1:1** |
| Clicking `Train` tab during an active workout returns to Train Home | Yes (`App.tsx`) | Yes (`shell.rs`) | **1:1** |
| 2-tap discard confirmation | Yes | Yes | **1:1** |
| Finish Workout modal (`Time`, `Sets Done`, `Volume kg`, `±kg vs last routine`, 0-set warning, PR highlights, notes) | Yes (`FinishWorkoutModal.tsx`) | Yes (`workout_view.rs`) | **1:1** |
| Haptic vibration feedback on set log / rest complete | Supported mobile browsers (`navigator.vibrate`) | N/A (desktop) | **Platform diff** |

## 3. Exercise Library, Visual Form Guides & Custom Media

| Feature | Web PWA (`fitness-tracker/`) | Windows Rust Twin (`fitness-tracker-rs/`) | Parity |
|---|---|---|---|
| Clean 19-starter default library + on-demand **Browse 680 3D Catalog** picker (`+ Add to App` / `My Library` vs `680 Catalog` toggle mid-workout) | Yes (`talktofitCatalog.ts`, `TalktoFitCatalogModal.tsx`) | Yes (`seed/talktofit.rs`, `exercises_view.rs`, `workout_view.rs`) | **1:1** |
| Search input, muscle-group filter pills & paginated rendering (`40` / `60` per page) | Yes (`ExercisesView.tsx`, `TalktoFitCatalogModal.tsx`, `AddExerciseModal.tsx`, `TrainHomeView.tsx`) | Yes (`exercises_view.rs`, `workout_view.rs`, `train_view.rs`) | **1:1** |
| Custom Exercise creation modal | Yes (`CreateExerciseModal.tsx`) | Yes (`exercises_view.rs`) | **1:1** |
| `How it works` drawer with `3D Interactive` / `Motion Demo` / `Still Picture` toggle, muscle shares, cues & common mistakes | Yes (`ExerciseMediaDrawer.tsx` + `TalktoFit3DViewer.tsx`) | Motion/Still + Muscle Shares & Common Mistakes (`media/mod.rs`) | **Platform diff** |
| Interactive Three.js 3D exercise player (orbit/zoom, Male/Female body, speed, muscle highlight, Correct vs Mistake) + per-exercise offline prefetch on add | Yes (`talktofitPlayer/`, `public/talktofit-data/`, `talktofit-3d-data` cache) | Catalog metadata, muscle shares & mistake guides synced | **Platform diff** |
| 4 embedded real exercise JPG + animated GIF pairs (`bench-press`, `barbell-squat`, `barbell-row`, `push-up`) | Bundled via Vite (`src/assets/exercises/`) | Embedded via `include_bytes!` from `../fitness-tracker/src/assets/exercises/` | **1:1** |
| 12 biomechanical vector movement diagrams | SVG (`ExerciseDiagramSvg.tsx`) | Native `egui::Painter` (`media/diagrams.rs`) | **1:1** |
| Attach custom picture / GIF (saved as Base64 data URI inside JSON backup) | Local file upload + remote URL paste | Native `rfd` file dialog (100% offline) | **Platform diff** |
| Inline Progression Rule tuner (`targetSets`, independent `minReps` & `maxReps`, `defaultStartKg`, `weightIncrementKg`, `restSeconds`) | Yes (`ProgressionRuleEditor.tsx`) | Yes (`exercises_view.rs`) | **1:1** |
| Per-exercise all-time PR badge inside Exercise Library | Yes | Yes | **1:1** |

## 4. History, Personal Records (PRs) & Progression Insights

| Feature | Web PWA (`fitness-tracker/`) | Windows Rust Twin (`fitness-tracker-rs/`) | Parity |
|---|---|---|---|
| Epley Est. 1RM (`w * (1 + reps/30)`), Weight PR, 1RM PR, Volume PR & Rep PR detection | Yes (`records.ts`) | Yes (`records.rs`) | **1:1** |
| Live `PR` badges on active sets + live PR toast notification | Yes | Yes | **1:1** |
| Summary stats strip (`Workouts`, `Total Volume kg`, `Active Days`) | Yes (`HistoryView.tsx`) | Yes (`history_view.rs`) | **1:1** |
| Completed session cards with PR badges, notes, 2-tap delete & `Clear Sample Data` | Yes | Yes | **1:1** |
| Interactive Progression Trend Chart (`Top Weight kg`, `Est. 1RM kg`, `Volume kg`, `Best/Total Reps`; `Last 5 / 10 / All`; click point to inspect) | SVG (`ProgressionTrendChart.tsx`) | Native `egui::Painter` (`history_view.rs`) | **1:1** |

## 5. Food, Macros & Hydration Module

| Feature | Web PWA (`fitness-tracker/`) | Windows Rust Twin (`fitness-tracker-rs/`) | Parity |
|---|---|---|---|
| Date switcher (`< Prev`, `Today`, `Next >`) & `Go to Train` link | Yes (`NutritionModuleView.tsx`) | Yes (`nutrition_view.rs`) | **1:1** |
| Daily Fuel & Training summary card (linked workout volume + Calorie/P/C/F bars) | Yes (`DailyFuelCard.tsx`) | Yes (`nutrition_view.rs`) | **1:1** |
| 1-tap Hydration bar (`-250 ml`, `+250 ml`, `+500 ml`, `%`, progress bar) | Yes (`DailyFuelCard.tsx`) | Yes (`nutrition_view.rs`) | **1:1** |
| 16 starter food presets + Meal Slot pills + `0.5× / 1× / 1.5× / 2×` multiplier + Favorites star + search/category filters | Yes (`QuickAddFoodDeck.tsx`) | Yes (`nutrition_view.rs`) | **1:1** |
| Custom Macro Stepper modal (Protein/Carbs/Fat, `4/4/9` calorie sync, `±50 kcal`, Save to Favorites) | Yes (`CustomMacroModal.tsx`) | Yes (`nutrition_view.rs`) | **1:1** |
| Logged meals grouped by slot (`-0.5× / +0.5× / Remove`, auto-delete below `0.25×`) | Yes (`hooks.ts`) | Yes (`nutrition_view.rs`) | **1:1** |
| 1-tap `Copy Yesterday's Meals` | Yes | Yes | **1:1** |
| Daily Targets modal with 1-tap `Cut (2000)` / `Maintain (2400)` / `Lean Bulk (2800)` presets | Yes (`NutritionTargetsModal.tsx`) | Yes (`nutrition_view.rs`) | **1:1** |
| 7-Day Fuel & Training Consistency bar chart with workout indicator dots | Yes (`SevenDayConsistencyCard.tsx`) | Yes (`nutrition_view.rs`) | **1:1** |

## 6. Offline Persistence, Save Transfer & Platform Differences

| Feature | Web PWA (`fitness-tracker/`) | Windows Rust Twin (`fitness-tracker-rs/`) | Parity |
|---|---|---|---|
| Offline-first local persistence | IndexedDB via Dexie (`db.ts`) + Service Worker PWA (`VITE_BASE_PATH` GitHub Pages ready; `CacheFirst` runtime cache `talktofit-3d-data` prefetched on add) | Atomic `.json.tmp` autosave (`%APPDATA%\IronPulseKg\` or portable `./ironpulse-kg-save.json`) | **Platform diff** |
| Unified `BackupPayload` v2 `.json` Export, Replace & Merge (backward-compatible with v1, preserves `talktofit` metadata) | Yes (`backup.ts`) | Yes (`storage.rs`) | **1:1** |
| Workouts CSV (`kg`) & Nutrition CSV exports | Yes | Yes | **1:1** |
| Headless save verification CLI (`--export-default-save`, `--verify-import`, `--save-path`) | N/A (tested via Vitest calling Rust binary) | Yes (`main.rs`) | **Platform diff** |
| Cross-runtime automated round-trip test (`backup.test.ts`) | Executes `../fitness-tracker-rs/target/release/ironpulse-kg` | CLI tested by Web test suite | **1:1** |

---

## Intentional Platform Differences Summary

1. **Storage engine & hosting**: Browser IndexedDB/PWA (supports root `/` and GitHub Pages subpath `VITE_BASE_PATH=/ironpulse-kg/`, precaching only the ~1.88 MB app shell while prefetching/caching added exercises' 3D files in `talktofit-3d-data`) vs native atomic JSON file writes (plus portable USB/cloud folder mode).
2. **3D Player vs Metadata Sync**: The Web PWA embeds the interactive Three.js `TalktoFit3DViewer` (orbit/zoom, Male/Female body, speed, muscle highlight, Correct vs Mistake comparisons); the Windows Rust twin syncs the identical 680-exercise on-demand catalog, muscle activation percentages, and common mistake guides inside its `How it works` drawer while keeping its lightweight single-`.exe` footprint.
3. **Custom media URL input**: The Web app supports pasting remote image/GIF URLs in addition to local file uploads; the Rust twin intentionally restricts to local file uploads (`rfd`) to remain 100% offline.
4. **Starter routine deletion & freestyle preload**: The Rust twin lets you delete any routine (including starter templates) and opens an empty freestyle workout with 0 exercises; the Web PWA protects starter templates from deletion and preloads the first exercise on freestyle start.
5. **Haptics & CLI**: Mobile browser vibration only applies to the Web PWA; `--export-default-save`, `--verify-import`, and `--save-path` CLI flags are specific to the native binary.
