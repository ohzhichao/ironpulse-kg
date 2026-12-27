import type { TalktoFitExerciseRef } from './types'

// Generated from public/talktofit-data/catalog.json for the 19 starter exercises only.
// Verified 1:1 by src/modules/workouts/talktofitCatalog.test.ts.
export const STARTER_TALKTOFIT_REFS: Record<string, TalktoFitExerciseRef> = {
  "barbell-bench-press": {
    "id": "barbell-bench-press",
    "muscles": [
      {
        "name": "Chest",
        "share": 1.0
      },
      {
        "name": "Front Delts",
        "share": 0.6
      },
      {
        "name": "Triceps",
        "share": 0.6
      }
    ],
    "mistakes": [
      {
        "id": "flare",
        "label": "Elbows flare out",
        "region": "elbows"
      },
      {
        "id": "half",
        "label": "Only half of the way down",
        "region": "chest"
      },
      {
        "id": "hips",
        "label": "Hips come off the bench",
        "region": "hips"
      }
    ]
  },
  "dumbbell-incline-bench-press": {
    "id": "dumbbell-incline-bench-press",
    "muscles": [
      {
        "name": "Chest",
        "share": 0.9
      },
      {
        "name": "Front Delts",
        "share": 0.8
      },
      {
        "name": "Triceps",
        "share": 0.6
      }
    ],
    "mistakes": [
      {
        "id": "flare",
        "label": "Elbows flare out",
        "region": "elbows"
      },
      {
        "id": "half",
        "label": "Only half of the way down",
        "region": "chest"
      }
    ]
  },
  "push-up": {
    "id": "push-up",
    "muscles": [
      {
        "name": "Chest",
        "share": 1.0
      },
      {
        "name": "Triceps",
        "share": 0.8
      },
      {
        "name": "Front Delts",
        "share": 0.7
      },
      {
        "name": "Core",
        "share": 0.4
      }
    ],
    "mistakes": [
      {
        "id": "sag",
        "label": "Hips sag",
        "region": "hips"
      },
      {
        "id": "pike",
        "label": "Hips are too high",
        "region": "hips"
      },
      {
        "id": "half",
        "label": "Only half of the way down",
        "region": "elbows"
      }
    ]
  },
  "decline-push-up": {
    "id": "decline-push-up",
    "muscles": [
      {
        "name": "Chest",
        "share": 0.9
      },
      {
        "name": "Front Delts",
        "share": 0.9
      },
      {
        "name": "Triceps",
        "share": 0.7
      },
      {
        "name": "Core",
        "share": 0.5
      }
    ],
    "mistakes": [
      {
        "id": "sag",
        "label": "Hips sag",
        "region": "hips"
      },
      {
        "id": "pike",
        "label": "Hips are too high",
        "region": "hips"
      },
      {
        "id": "half",
        "label": "Only half of the way down",
        "region": "elbows"
      }
    ]
  },
  "cable-pec-fly": {
    "id": "cable-pec-fly",
    "muscles": [
      {
        "name": "Chest",
        "share": 1.0
      },
      {
        "name": "Front Delts",
        "share": 0.5
      }
    ],
    "mistakes": [
      {
        "id": "bent",
        "label": "Elbows bend into a press",
        "region": "elbows"
      },
      {
        "id": "slouch",
        "label": "Upper back slouches",
        "region": "back"
      },
      {
        "id": "tempo",
        "label": "Rushing the reps",
        "region": "torso"
      }
    ]
  },
  "barbell-bent-over-row": {
    "id": "barbell-bent-over-row",
    "muscles": [
      {
        "name": "Upper Back",
        "share": 1.0
      },
      {
        "name": "Lats",
        "share": 0.9
      },
      {
        "name": "Rear Delts",
        "share": 0.6
      },
      {
        "name": "Biceps",
        "share": 0.6
      },
      {
        "name": "Traps",
        "share": 0.5
      },
      {
        "name": "Lower Back",
        "share": 0.4
      }
    ],
    "mistakes": [
      {
        "id": "back",
        "label": "Back rounds",
        "region": "back"
      },
      {
        "id": "swing",
        "label": "Body jerks up",
        "region": "back"
      },
      {
        "id": "half",
        "label": "Elbows stop too early",
        "region": "elbows"
      }
    ]
  },
  "lat-pulldown": {
    "id": "lat-pulldown",
    "muscles": [
      {
        "name": "Lats",
        "share": 1.0
      },
      {
        "name": "Upper Back",
        "share": 0.7
      },
      {
        "name": "Biceps",
        "share": 0.6
      },
      {
        "name": "Rear Delts",
        "share": 0.4
      },
      {
        "name": "Forearms",
        "share": 0.4
      },
      {
        "name": "Traps",
        "share": 0.3
      }
    ],
    "mistakes": [
      {
        "id": "swing",
        "label": "Leaning far back",
        "region": "back"
      },
      {
        "id": "half",
        "label": "Bar stops too high",
        "region": "elbows"
      },
      {
        "id": "shrug",
        "label": "Shoulders creep up to the ears",
        "region": "shoulders"
      }
    ]
  },
  "machine-seated-cable-row": {
    "id": "machine-seated-cable-row",
    "muscles": [
      {
        "name": "Upper Back",
        "share": 1.0
      },
      {
        "name": "Lats",
        "share": 0.9
      },
      {
        "name": "Rear Delts",
        "share": 0.6
      },
      {
        "name": "Biceps",
        "share": 0.6
      },
      {
        "name": "Traps",
        "share": 0.5
      },
      {
        "name": "Lower Back",
        "share": 0.4
      }
    ],
    "mistakes": [
      {
        "id": "swing",
        "label": "Leaning far back",
        "region": "back"
      },
      {
        "id": "slouch",
        "label": "Upper back slouches",
        "region": "back"
      },
      {
        "id": "shrug",
        "label": "Shoulders creep up to the ears",
        "region": "shoulders"
      }
    ]
  },
  "pull-ups": {
    "id": "pull-ups",
    "muscles": [
      {
        "name": "Lats",
        "share": 1.0
      },
      {
        "name": "Upper Back",
        "share": 0.8
      },
      {
        "name": "Biceps",
        "share": 0.7
      },
      {
        "name": "Rear Delts",
        "share": 0.4
      },
      {
        "name": "Forearms",
        "share": 0.5
      },
      {
        "name": "Traps",
        "share": 0.3
      }
    ],
    "mistakes": [
      {
        "id": "half",
        "label": "Chin stays below the bar",
        "region": "elbows"
      },
      {
        "id": "kick",
        "label": "Legs kick to help",
        "region": "hips"
      },
      {
        "id": "neck",
        "label": "Chin reaches for the bar",
        "region": "neck"
      }
    ]
  },
  "barbell-squat": {
    "id": "barbell-squat",
    "muscles": [
      {
        "name": "Quads",
        "share": 1.0
      },
      {
        "name": "Glutes",
        "share": 0.9
      },
      {
        "name": "Adductors",
        "share": 0.5
      },
      {
        "name": "Lower Back",
        "share": 0.4
      },
      {
        "name": "Hamstrings",
        "share": 0.35
      }
    ],
    "mistakes": [
      {
        "id": "knees",
        "label": "Knees cave in",
        "region": "knees"
      },
      {
        "id": "lean",
        "label": "Chest falls forward",
        "region": "torso"
      },
      {
        "id": "half",
        "label": "Squat is too shallow",
        "region": "hips"
      }
    ]
  },
  "barbell-romanian-deadlift": {
    "id": "barbell-romanian-deadlift",
    "muscles": [
      {
        "name": "Hamstrings",
        "share": 1.0
      },
      {
        "name": "Glutes",
        "share": 0.9
      },
      {
        "name": "Lower Back",
        "share": 0.65
      },
      {
        "name": "Adductors",
        "share": 0.4
      },
      {
        "name": "Forearms",
        "share": 0.35
      },
      {
        "name": "Upper Back",
        "share": 0.3
      }
    ],
    "mistakes": [
      {
        "id": "back",
        "label": "Back rounds",
        "region": "back"
      },
      {
        "id": "squat",
        "label": "Squatting instead of hinging",
        "region": "knees"
      },
      {
        "id": "over",
        "label": "Leaning back at the top",
        "region": "back"
      }
    ]
  },
  "machine-leg-press": {
    "id": "machine-leg-press",
    "muscles": [
      {
        "name": "Quads",
        "share": 1.0
      },
      {
        "name": "Glutes",
        "share": 0.8
      },
      {
        "name": "Adductors",
        "share": 0.4
      },
      {
        "name": "Hamstrings",
        "share": 0.35
      }
    ],
    "mistakes": [
      {
        "id": "knees",
        "label": "Knees cave in",
        "region": "knees"
      },
      {
        "id": "half",
        "label": "Only half of the way down",
        "region": "knees"
      }
    ]
  },
  "dumbbell-alternating-forward-lunge": {
    "id": "dumbbell-alternating-forward-lunge",
    "muscles": [
      {
        "name": "Quads",
        "share": 1.0
      },
      {
        "name": "Glutes",
        "share": 0.9
      },
      {
        "name": "Hamstrings",
        "share": 0.45
      },
      {
        "name": "Adductors",
        "share": 0.4
      },
      {
        "name": "Calves",
        "share": 0.3
      },
      {
        "name": "Forearms",
        "share": 0.3
      }
    ],
    "mistakes": [
      {
        "id": "knees",
        "label": "Knees cave in",
        "region": "knees"
      },
      {
        "id": "lean",
        "label": "Torso tips over the front leg",
        "region": "torso"
      },
      {
        "id": "half",
        "label": "Back knee stays too high",
        "region": "knees"
      }
    ]
  },
  "barbell-overhead-press": {
    "id": "barbell-overhead-press",
    "muscles": [
      {
        "name": "Front Delts",
        "share": 1.0
      },
      {
        "name": "Side Delts",
        "share": 0.7
      },
      {
        "name": "Triceps",
        "share": 0.7
      },
      {
        "name": "Traps",
        "share": 0.3
      }
    ],
    "mistakes": [
      {
        "id": "arch",
        "label": "Lower back arches",
        "region": "back"
      },
      {
        "id": "half",
        "label": "Arms stop short",
        "region": "elbows"
      },
      {
        "id": "front",
        "label": "Weight drifts forward",
        "region": "arms"
      }
    ]
  },
  "dumbbell-lateral-raise": {
    "id": "dumbbell-lateral-raise",
    "muscles": [
      {
        "name": "Side Delts",
        "share": 1.0
      },
      {
        "name": "Front Delts",
        "share": 0.4
      },
      {
        "name": "Traps",
        "share": 0.4
      }
    ],
    "mistakes": [
      {
        "id": "swing",
        "label": "Body swings to help",
        "region": "back"
      },
      {
        "id": "high",
        "label": "Arms go too high",
        "region": "shoulders"
      },
      {
        "id": "bent",
        "label": "Elbows bend too much",
        "region": "elbows"
      }
    ]
  },
  "dumbbell-curl": {
    "id": "dumbbell-curl",
    "muscles": [
      {
        "name": "Biceps",
        "share": 1.0
      },
      {
        "name": "Forearms",
        "share": 0.5
      }
    ],
    "mistakes": [
      {
        "id": "swing",
        "label": "Body swings to help",
        "region": "back"
      },
      {
        "id": "drift",
        "label": "Elbows drift forward",
        "region": "elbows"
      },
      {
        "id": "wrists",
        "label": "Wrists bend back",
        "region": "wrists"
      }
    ]
  },
  "cable-rope-pushdown": {
    "id": "cable-rope-pushdown",
    "muscles": [
      {
        "name": "Triceps",
        "share": 1.0
      },
      {
        "name": "Forearms",
        "share": 0.25
      }
    ],
    "mistakes": [
      {
        "id": "drift",
        "label": "Elbows drift forward",
        "region": "elbows"
      },
      {
        "id": "lean",
        "label": "Leaning on the weight",
        "region": "torso"
      },
      {
        "id": "half",
        "label": "Arms do not straighten",
        "region": "elbows"
      }
    ]
  },
  "hanging-leg-raise": {
    "id": "hanging-leg-raise",
    "muscles": [
      {
        "name": "Core",
        "share": 1.0
      },
      {
        "name": "Hip Flexors",
        "share": 0.9
      },
      {
        "name": "Forearms",
        "share": 0.3
      }
    ],
    "mistakes": [
      {
        "id": "half",
        "label": "Legs lift only a little",
        "region": "hips"
      },
      {
        "id": "swing",
        "label": "Body swings",
        "region": "torso"
      }
    ]
  },
  "kneeling-cable-crunch": {
    "id": "kneeling-cable-crunch",
    "muscles": [
      {
        "name": "Core",
        "share": 1.0
      },
      {
        "name": "Obliques",
        "share": 0.3
      }
    ],
    "mistakes": [
      {
        "id": "hips",
        "label": "Hips sit back to pull",
        "region": "hips"
      },
      {
        "id": "flat",
        "label": "Back stays flat",
        "region": "back"
      }
    ]
  }
}
