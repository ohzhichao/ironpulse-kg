# How to Use IronPulse kg

IronPulse kg is a button-first, offline-first workout and nutrition tracker built strictly in **kilograms (`kg`)**. This guide covers both the **Web PWA** (iPhone, Android, and desktop browsers) and the **Windows Desktop Digital Twin** (`ironpulse-kg.exe`).

---

## 1. Getting Started & Clearing Sample Data

On first launch, both apps pre-load:
- **19 starter exercises** across Chest, Back, Legs, Shoulders, Arms, and Core (with access to **680 3D catalog exercises** on demand).
- **4 starter split routines**: `Push Day`, `Pull Day`, `Leg Day`, and `Full Body Express`.
- **16 starter food presets** for quick macro logging.
- **3 sample workouts and sample meals** so you can immediately preview progression badges, PR tags, and trend charts.

### Starting Fresh in 2 Taps
1. Open the **History** tab.
2. Tap **Clear Sample Data**, then tap to confirm.
   - This removes only the sample workout/meal logs while keeping your exercises, routines, and food presets intact.

---

## 2. Installing on Your Phone & Running on Windows

### Phone — Web PWA (GitHub Pages or Hosted URL)
- **iPhone (Safari)**:
  1. Open the hosted app URL in **Safari**.
  2. Tap **Share** → **Add to Home Screen** → **Add**.
- **Android (Chrome)**:
  1. Open the hosted app URL in **Chrome**.
  2. Tap **⋮** → **Install app** (or **Add to Home screen**).

**How offline storage & 3D downloads work:**
- Installing the app caches only the lightweight **~1.9 MB app shell**.
- Interactive 3D exercise files are **downloaded and cached offline per exercise** only when you add that exercise to your app or open its **How it works** 3D viewer.

### Windows Desktop — `ironpulse-kg.exe`
- Run `ironpulse-kg.exe` directly — no installer or internet connection is required.
- **Default save location**: `%APPDATA%\IronPulseKg\ironpulse-kg-save.json` (written atomically via `.json.tmp`).
- **Portable Mode (USB / OneDrive / Dropbox)**: place an `ironpulse-kg-save.json` file in the same folder as `ironpulse-kg.exe`. When present, the app automatically reads and writes to that local file instead of `%APPDATA%`.

---

## 3. Tab 1 — `Train`: Logging Workouts Without Typing

### Starting or Resuming a Session
- **Starter or Custom Routine**: Tap any routine card (`Push Day`, `Pull Day`, `Leg Day`, `Full Body Express`) to launch pre-filled `kg` targets. Routine cards show `N Level Up` and `N sets` badges at a glance.
- **Build Routine**: Tap **Build Routine**, pick exercises from your library, adjust target sets (`1–8`) with `- / +`, name it, and save.
- **Empty Workout**: Tap **Empty Workout** for a freestyle session.
- **Resume Workout**: If you leave mid-session, tap **Train** to return home anytime; a **Workout in progress** banner lets you tap **Resume Workout** right where you left off.

### Button-First Set Logging
- **Set selector pills**: Tap any set pill (e.g., `60kg×10`, `BW×12`) to select it, or use `+ Set` / remove set controls.
- **Weight controls (`kg`)**:
  - Use the step buttons (`-step` / `+step`, matched to each exercise's configured increment such as `2.5 kg`) or quick buttons (`-5`, `-1.25`, `+1.25`, `+5 kg`).
  - Adjusting weight automatically **carries forward** to matching uncompleted sets below it.
  - **Barbell Plate Calculator**: For barbell exercises at `≥ 20 kg`, the card displays exact **plates per side** (`25, 20, 15, 10, 5, 2.5, 1.25 kg` on a `20 kg` bar).
  - **Bodyweight exercises**: Tap `+ Add Extra kg` whenever you use a dip belt or weighted vest.
- **Rep controls**: Use `-1` / `+1` steppers or 1-tap preset pills (`6`, `8`, `10`, `12`, `15`).
- **Complete Set & Rest Timer**:
  - Tap the complete button to log the set. Live **PR** badges highlight any new Weight, Est. 1RM, Volume, or Rep record immediately.
  - The floating **Rest Timer** starts automatically with `MM:SS`, **`-15s`**, **`+30s`**, **`Undo Set`**, and **`Skip`**.

### Understanding Smart Double Progression Badges
Each exercise analyzes your recent completed sessions and shows a badge explaining what to do next:

| Badge | What It Means | Recommended Action |
|---|---|---|
| **First Time** | No logged history yet | Start at the exercise's default `kg` and build clean reps |
| **Build Reps** | You hit between `minReps` and `maxReps` | Keep the same `kg` and push sets toward `maxReps` |
| **Level Up** | You hit `maxReps` on all working sets last time | Weight is pre-filled `+increment kg` at `minReps` |
| **Hold Weight** | Below `minReps` once (not yet a pattern) | Repeat current `kg` and focus on form and recovery |
| **Deload Suggested** | 2 consecutive sessions stalled below `minReps` | Tap **Apply -10% Deload** (rounded to `1.25 kg`) |
| **Upgrade Variation** | Bodyweight `maxReps` mastered across all sets | Tap **Switch to `<Next Variation>`** (e.g., Push-Up → Decline Push-Up) |

### Adding Exercises Mid-Workout & Finishing
- Tap **+ Add Exercise to Workout** during a session.
  - Toggle between **My Library** and **680 3D Catalog** (Web) / **680 Catalog** (Windows) to add and start any movement on the fly.
- Tap **Finish Workout** to review duration, sets done, total volume (`±kg` vs last session), PR highlights, and optional notes.
- To cancel a session, tap **Discard** twice (no browser popup confirmations).

---

## 4. Tab 2 — `Exercises`: Library, 3D Form Guides & Progression Rules

### Keeping Your Library Clean + Using the 680 Catalog
- Your library stays focused at **19 starter exercises** by default so daily navigation stays fast.
- Tap **Browse 680 3D Catalog** (Web) or **+ Browse 680 Catalog** (Windows) to search by name/equipment or filter by muscle group, inspect muscle activation shares and mistake counts, and tap **+ Add to App** only for exercises you actually want.
  - On the **Web PWA**, adding a catalog exercise also **prefetches its male/female 3D clips, skins, rig, and equipment meshes** into the `talktofit-3d-data` offline cache.
- Tap **Custom Exercise** to add your own movement with muscle group, equipment type, starting `kg`, increment, and form cue.

### Using `How it works` Visual Form Guides
Tap **How it works** on any exercise card (in **Train** or **Exercises**):
- **3D Interactive** *(Web PWA)*:
  - Drag to rotate, scroll or pinch to zoom.
  - Switch **Male** / **Female** body model, toggle **Play** / **Pause**, and pick playback speed (`0.25×`–`2×`).
  - Tap any muscle chip to highlight its activation percentage on the 3D body.
  - Under **Compare Form & Common Mistakes**, toggle between **Correct Form** and specific mistake comparisons.
- **Motion Demo** & **Still Picture**:
  - Built-in animated GIFs / JPG photos (`bench-press`, `barbell-squat`, `barbell-row`, `push-up`) and 12 biomechanical movement diagrams (plus muscle shares and mistake checklists on Windows).
- **Attach Custom Media**:
  - Upload your own image or GIF (or paste an image/GIF URL on the Web PWA). Local uploads are stored as Base64 data URIs inside your JSON backup so they transfer cleanly between devices.

### Tuning Progression Rules
Expand any exercise's progression rule editor to customize:
- **Target Sets**, **Min Reps**, and **Max Reps** (independent controls)
- **Start kg** and **Increment kg**
- **Rest (s)** between sets

---

## 5. Tab 3 — `History`: PRs, Trend Charts & Syncing Saves

### Reviewing Progress & Personal Records
- View your **Workouts**, **Total Volume (`kg`)**, and **Active Days** summary strip.
- Each completed session lists its notes, sets in `kg`, PR badges (Epley Est. 1RM, Weight PR, Volume PR, Rep PR), and a 2-tap delete button.
- Use the **Progression Trend Chart** to inspect any exercise with logged history:
  - Switch metrics (`Top Weight kg`, `Est. 1RM kg`, `Volume kg`, `Best Reps`, `Total Reps`).
  - Switch range (`Last 5`, `Last 10`, `All`).
  - Tap or click any plotted point to inspect that exact session.

### Transferring Saves Between Phone/Web & Windows `.exe`
Both apps share the exact same `BackupPayload` v2 `.json` format (`camelCase`, strictly `kg`), preserving exercises, custom media, progression rules, routines, workout history, active in-progress workout drafts, food presets, logged meals, hydration, and nutrition targets.

- **Export Save JSON**: Downloads/writes `ironpulse-kg-backup-YYYY-MM-DD.json`.
- **Import Save (Replace)**: Mirrors the imported file 1:1 on the current device.
- **Merge Save JSON**: Combines entries by ID without deleting unexported local workouts or meals.
- **Export Workouts CSV (kg)** & **Export Nutrition CSV**: Spreadsheet-ready exports.

**Typical cross-device workflow:**
1. On your phone: **History → Export Save JSON** and send the `.json` file to your PC (AirDrop, email, Drive, etc.).
2. On Windows: open `ironpulse-kg.exe` → **History → Import Save (Replace)** (or **Merge Save JSON**) and pick that file.
3. Reverse the steps anytime to move Windows changes back to your phone.

---

## 6. Tab 4 — `Food`: Button-First Macros & Hydration

- **Date Navigation**: Step backward/forward with `< Prev`, `Today`, `Next >`. The **Today's Fuel** chip on the **Train** tab links directly back here.
- **Daily Targets**: Open the targets modal to apply 1-tap presets (`Cut 2000`, `Maintain 2400`, `Lean Bulk 2800`) or tune Calories, Protein, Carbs, Fat, and Water steppers manually.
- **Hydration Bar**: Track daily water in 1 tap with **`-250 ml`**, **`+250 ml`**, and **`+500 ml`**.
- **Quick-Add Meal or Staple**:
  1. Choose **1. Meal Slot** (`Breakfast`, `Lunch`, `Dinner`, `Snack`).
  2. Choose **2. Portion Size** (`0.5×`, `1×`, `1.5×`, `2×`).
  3. Tap **`+ Log`** on any preset or star items to keep them under Favorites.
- **Custom Macros**: Tap **Custom Macros**, step Protein / Carbs / Fat (auto-synced with `4/4/9` kcal math and `±50 kcal` buttons), and optionally save it to Favorites for future 1-tap logging.
- **Adjusting & Repeating Meals**:
  - Logged entries are grouped by meal slot with **`-0.5×`**, **`+0.5×`**, and remove controls (stepping below `0.25×` removes the entry).
  - Tap **Copy Yesterday's Meals** to duplicate the previous day in 1 tap.
- **7-Day Fuel & Training Consistency**: Shows daily calories for the past 7 days alongside workout indicator dots so you can spot recovery and fueling trends together.

---

## 7. Privacy & Offline Storage

- **100% Local Data**: There are no user accounts, cloud databases, analytics, or tracking scripts. On the Web PWA, all logs stay in your browser's local IndexedDB; on Windows, all logs stay in your local `ironpulse-kg-save.json` file.
- **Back up before clearing browser data**: Clearing Safari/Chrome website data on your phone will wipe local IndexedDB storage. Export a **Save JSON** backup periodically so your history is always safe.
