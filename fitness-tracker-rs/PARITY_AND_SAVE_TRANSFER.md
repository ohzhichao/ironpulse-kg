# IronPulse kg — Windows Rust Digital Twin: Feature Parity & Bidirectional Save Transfer

## Overview

[ironpulse-kg](file:///home/antigravity/fitness-tracker-rs/Cargo.toml) (`v0.2.0`) is the native Windows desktop digital twin of the IronPulse kg Web PWA (`/home/antigravity/fitness-tracker`). Both apps operate 100% offline in kilograms (`kg`), share identical Double Progression and nutrition math, and exchange saves via the unified `BackupPayload` v2 `.json` format (`camelCase`).

---

## Complete Feature Parity Matrix

| Area | Feature | Web PWA (`fitness-tracker`) | Windows Rust Twin (`fitness-tracker-rs`) | Parity |
|---|---|---|---|---|
| **Workouts & Units** | Strict `kg` unit across all exercises, history, insights, & CSV exports | Yes | Yes (`fmt_kg`, `clamp_kg`) | **1:1** |
| | 4 starter split routines (`Push Day`, `Pull Day`, `Leg Day`, `Full Body Express`) with `N Level Up` & `N sets` badges | Yes | Yes | **1:1** |
| | Custom Routine Builder (`- / +` target sets 1..8, routine delete with 2-tap confirm) | Yes | Yes (`show_routine_builder` modal) | **1:1** |
| | Button-first Set Stepper (`-step` / `+step` + `-5 / -1.25 / +1.25 / +5 kg`, `-1 / +1` reps + `6/8/10/12/15` quick pills) | Yes | Yes (`render_active_workout`) | **1:1** |
| | Add/remove sets, add extra exercises, discard (2-tap confirm), `Train` tab toggle back to home, & finish modal (`±kg vs last`, 0-set warning, PRs, notes) | Yes | Yes | **1:1** |
| **Smart Progression** | Double Progression engine (`FirstTime`, `LevelUp`, `BuildReps`, `Hold`, `DeloadSuggested`, `UpgradeVariation`) | Yes | Yes (`progression.rs`) | **1:1** |
| | 1-tap `-10%` Deload button (rounded to `1.25 kg`) after 2 missed sessions | Yes | Yes | **1:1** |
| | 1-tap Bodyweight variation upgrade button (e.g., Push-Up -> Decline Push-Up) | Yes | Yes (`+ Add Extra kg` option included) | **1:1** |
| | Barbell Plate Per-Side Calculator (`25, 20, 15, 10, 5, 2.5, 1.25 kg` on `20 kg` bar) | Yes | Yes (`format_plate_summary`) | **1:1** |
| | Auto-start Rest Timer floating bar (`MM:SS`, `-15s`, `+30s`, `Undo Set`, `Skip`) | Yes | Yes (`render_bottom_bars`) | **1:1** |
| **Exercises & Media** | Clean 19-starter default library + on-demand **Browse 680 3D Catalog** picker (+ `My Library / 680 Catalog` toggle mid-workout) + Custom Exercise modal | Yes (`talktofitCatalog.ts`, `TalktoFitCatalogModal.tsx`) | Yes (`seed/talktofit.rs`, `exercises_view.rs`, `workout_view.rs`) | **1:1** |
| | `How it works` drawer with `[3D Interactive]` (Web) / `[Animated Motion]` / `[Still Picture]` toggles, muscle shares & cues | Yes (`TalktoFit3DViewer.tsx`) | Motion/Still + Muscle Shares & Common Mistakes (`media/mod.rs`) | **Platform diff** |
| | Interactive Three.js 3D exercise player (orbit/zoom, Male/Female body, speed, muscle highlight, Correct vs Mistake) + per-exercise offline prefetch on add | Yes (Web PWA, `talktofit-3d-data` cache) | Metadata, muscle shares & mistake guides synced | **Platform diff** |
| | Embedded real exercise JPGs & animated GIFs (`bench-press`, `barbell-squat`, `barbell-row`, `push-up`) | Yes | Yes (embedded via `include_bytes!` in `media/mod.rs`) | **1:1** |
| | Vector movement diagrams across all 12 biomechanical archetypes | SVG | Native `egui::Painter` (`media/diagrams.rs`) | **1:1** |
| | Attach local custom picture or GIF (saved as `data:image/...;base64,...` inside backup JSON) | File upload (+ URL) | `rfd::FileDialog` upload -> Base64 data URI | **1:1** |
| | Per-exercise Progression Rule tuner (`targetSets`, independent `minReps` & `maxReps`, `defaultStartKg`, `weightIncrementKg`, `restSeconds`) | Yes | Yes (`exercises_view.rs`) | **1:1** |
| **Records & Insights** | Epley Est. 1RM (`w * (1 + reps/30)`), Weight PR, 1RM PR, Volume PR, & Rep PR detection | Yes | Yes (`records.rs`) | **1:1** |
| | Live `PR` tags inside active workouts + Finish modal PR summary + History session PR badges | Yes | Yes | **1:1** |
| | Interactive `ProgressionTrendChart` (Top Weight kg / Est. 1RM / Volume kg / Best & Total Reps; Last 5 / 10 / All; click point to inspect) | SVG | Native `egui::Painter` (`history_view.rs`) | **1:1** |
| **Food & Nutrition** | Date switcher (`< Prev`, `Today`, `Next >`), Today's Food summary chip in Train tab, & `Go to Train` link | Yes | Yes (`nutrition_view.rs`) | **1:1** |
| | Daily Calories, Protein, Carbs, & Fat progress bars + customizable Targets modal (`2400 kcal`, `160g P`, `250g C`, `75g F`, `2500 ml` default) | Yes | Yes | **1:1** |
| | 1-tap Hydration bar (`-250 ml`, `+250 ml`, `+500 ml`, `%`, & progress bar) | Yes | Yes | **1:1** |
| | 16 starter high-protein/meal/carb/fat presets + Meal Slot pills + `0.5× / 1× / 1.5× / 2×` multiplier + Favorites star + search/category filters | Yes | Yes (`seed::starter_food_presets`) | **1:1** |
| | Custom Macro Stepper modal (`Protein / Carbs / Fat`, `4/4/9` calorie sync, `±50 kcal`, Save to Favorites) | Yes | Yes | **1:1** |
| | Logged meals grouped by slot (`-0.5× / +0.5× / Remove`, auto-delete below `0.25×`) + 1-tap `Copy Yesterday's Meals` | Yes | Yes | **1:1** |
| | 7-Day Fuel & Training Consistency bar chart with workout indicator dots | Yes | Yes | **1:1** |
| **Save & Export** | Unified JSON v2 backup (backward-compatible with v1), Workouts CSV (`kg`), Nutrition CSV, & Clear Sample Data | Yes (IndexedDB) | Yes (Atomic `.json.tmp` save in `%APPDATA%\IronPulseKg\ironpulse-kg-save.json` or portable `./ironpulse-kg-save.json`) | **1:1** |

---

## Codebase Architecture & Module Guide

### Web PWA (`/home/antigravity/fitness-tracker/src/`)
- **App Chrome (`src/App.tsx`, `src/components/`)**: Root orchestrator composes `BottomNavBar.tsx`, `RestTimerBar.tsx`, and `WorkoutConflictModal.tsx`.
- **Stylesheets (`src/index.css`, `src/styles/`)**: `tokens.css` (palette & monospace tokens), `layout.css` (shell, headers, rest timer bar, nav), `components.css` (buttons, surfaces, filter pills, inputs, modals), `workouts.css` (including `.ttf-3d-*` viewer styles), and `nutrition.css`.
- **Core & Persistence (`src/core/`)**: `types.ts`, `date.ts`, `db.ts` (Dexie IndexedDB schema, clean 19-starter seeding & `talktofit` metadata backfill), and `backup.ts` (JSON v1/v2 backup import/export & CSV exports).
- **Workouts Domain (`src/modules/workouts/`)**:
  - Domain logic & shared state: `types.ts`, `constants.ts`, `draftActions.ts` (routine/freestyle draft builders, weight carry-forward, undo uncheck), `progression.ts`, `records.ts`, `plateMath.ts`, `hooks.ts`, `seedData.ts`, `talktofitCatalog.ts` / `talktofitCatalog.json` (19 enriched starters, full 680 catalog, & `prefetchExercise3DAssets`), `talktofitPlayer/` (MIT Three.js player), `builtInMedia.ts`, and `builtInAnimatedMedia.ts`.
  - Components: `TrainHomeView.tsx`, `ActiveWorkoutView.tsx`, `ActiveExerciseCard.tsx`, `AddExerciseModal.tsx` (`My Library` / `680 3D Catalog` toggle), `FinishWorkoutModal.tsx`, `ExercisesView.tsx`, `TalktoFitCatalogModal.tsx`, `ProgressionRuleEditor.tsx`, `CreateExerciseModal.tsx`, `ExerciseMediaDrawer.tsx`, `TalktoFit3DViewer.tsx`, `ExerciseDiagramSvg.tsx`, `HistoryView.tsx`, and `ProgressionTrendChart.tsx`.
- **TalktoFit 3D Assets (`public/talktofit-data/`)**: Full ~296 MB runtime `clips/` (male & female `.bin` files for all 680 exercises), `rigs/`, `skins/`, `equipment/`, `catalog.json`, `TALKTOFIT-LICENSE.txt` (MIT), `PROVENANCE.md`, and `equipment/gym3d-LICENSE.txt` (MIT). Excluded from precache; loaded & cached on demand in `talktofit-3d-data` via Workbox `CacheFirst` and `prefetchExercise3DAssets` when an exercise is added. Deployed under `VITE_BASE_PATH` via `.github/workflows/deploy-pages.yml`.
- **Nutrition Domain (`src/modules/nutrition/`)**:
  - Domain logic & shared state: `types.ts`, `constants.ts`, `nutritionMath.ts`, `hooks.ts`, `seedNutrition.ts`.
  - Components: `NutritionModuleView.tsx` composing `DailyFuelCard.tsx`, `QuickAddFoodDeck.tsx`, `LoggedMealsList.tsx`, `SevenDayConsistencyCard.tsx`, `CustomMacroModal.tsx`, and `NutritionTargetsModal.tsx`.

### Windows Rust Twin (`/home/antigravity/fitness-tracker-rs/src/`)
- **Core Engine & Persistence**: `main.rs` (window & headless save CLI), `models.rs` (`camelCase` serde models including `TalktoFitExerciseRef`), `progression.rs`, `records.rs`, `nutrition.rs`, `storage.rs` (atomic writes, v1/v2 import/merge & `backfill_talktofit_metadata` on load without bulk-adding unadded catalog exercises), and `theme.rs`.
- **Media & Seed Modules**: `media/mod.rs` & `media/diagrams.rs` (cached embedded GIF/JPG textures, 12 `egui::Painter` biomechanical diagrams, TalktoFit muscle shares & mistake checklists); `seed/mod.rs`, `seed/workouts.rs`, `seed/talktofit.rs` (`enriched_starter_exercises` + `OnceLock` `cached_full_catalog` embedding `catalog.json`), & `seed/nutrition.rs`.
- **Application UI (`src/app/`)**:
  - `state.rs`: View enums, per-tab UI state structs (`TrainUiState`, `ActiveWorkoutUiState`, `LibraryUiState`, `HistoryUiState`, `NutritionUiState`) with pagination limits & catalog modal state, and goal presets.
  - `mod.rs`: `IronPulseApp` state, cached `DerivedWorkoutCache` (`dirty` invalidation), shared workflow actions (`adjust_draft_set_weight`, `toggle_draft_set_complete`), and `eframe::App::ui` router.
  - `shell.rs`, `train_view.rs`, `workout_view.rs`, `exercises_view.rs`, `history_view.rs`, `nutrition_view.rs`: Top/bottom bars, rest timer, toast banner, and the 4 feature views + active workout deck (with on-demand **Browse 680 Catalog** modal and `My Library / 680 Catalog` workout picker toggle).

---

## Unified Save Schema & Bidirectional Transfer

Both applications read and write the exact same `BackupPayload` (`version: 2`, `unit: "kg"`, `camelCase` JSON keys):

- `data.exercises`: All exercises (including Base64 data URIs for user-attached images/GIFs and custom progression rules)
- `data.routines`: Workout split templates (`RoutineTemplate`)
- `data.sessions`: Completed & sample workout sessions (`WorkoutSession`)
- `data.sets`: All logged sets in `kg` (`WorkoutSet`)
- `data.preferences`: Unit (`kg`), default barbell (`20 kg`), and auto-rest timer setting
- `data.foodPresets`: Starter & custom favorite food presets
- `data.nutritionEntries`: Daily logged meals (`NutritionEntry`)
- `data.nutritionTargets`: Calorie, macro, & water targets (`NutritionTargets`)
- `data.hydration`: Daily water logs (`HydrationLog`)
- `data.activeDraft`: Any in-progress workout session (`ActiveWorkoutDraft`)

### Transferring Saves Between Web PWA and Windows `.exe`

1. **Web PWA -> Windows Desktop (`ironpulse-kg.exe`)**:
   - In the Web app, open **History** -> click **Export Save JSON** (`ironpulse-kg-backup-YYYY-MM-DD.json`).
   - Open `ironpulse-kg.exe` on Windows -> **History** tab -> choose:
     - **Import Save (Replace)** to mirror your Web state exactly (including active in-progress workout draft), or
     - **Merge Save JSON** to combine records by ID without overwriting unexported Windows entries.
2. **Windows Desktop -> Web PWA**:
   - In `ironpulse-kg.exe`, open **History** -> click **Export Save JSON** (or copy your autosave `ironpulse-kg-save.json`).
   - In the Web app -> **History** tab -> click **Import Save (Replace)** or **Merge Save JSON** and select that `.json` file.
3. **Portable Windows Mode (USB / OneDrive / Dropbox)**:
   - Place an `ironpulse-kg-save.json` file alongside `ironpulse-kg.exe`. When present in the executable's folder, Windows automatically reads and writes atomically to that local `ironpulse-kg-save.json` instead of `%APPDATA%\IronPulseKg\ironpulse-kg-save.json`.

---

## Build & CLI Verification Commands

Cross-compile Windows GUI binary (64-bit):
```bash
cargo build --release --target x86_64-pc-windows-gnu
```
Output executable: `target/x86_64-pc-windows-gnu/release/ironpulse-kg.exe`

Headless save verification CLI flags supported by the binary:
```bash
ironpulse-kg --export-default-save <output.json>
ironpulse-kg --verify-import <backup.json>
ironpulse-kg --save-path <custom-save.json>
```
