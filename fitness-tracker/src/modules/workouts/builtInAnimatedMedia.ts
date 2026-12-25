import barbellRowGif from '../../assets/exercises/barbell-row.gif?inline'
import barbellSquatGif from '../../assets/exercises/barbell-squat.gif?inline'
import benchPressGif from '../../assets/exercises/bench-press.gif?inline'
import pushUpGif from '../../assets/exercises/push-up.gif?inline'

const ANIMATED_BY_EXERCISE_ID: Record<string, string> = {
  'bb-bench-press': benchPressGif,
  'bb-squat': barbellSquatGif,
  'bb-row': barbellRowGif,
  'bw-pushup': pushUpGif,
  'bw-decline-pushup': pushUpGif,
}

const ANIMATED_BY_SRC: Record<string, string> = {
  '/exercises/bench-press.jpg': benchPressGif,
  '/exercises/barbell-squat.jpg': barbellSquatGif,
  '/exercises/barbell-row.jpg': barbellRowGif,
  '/exercises/push-up.jpg': pushUpGif,
}

export function resolveAnimatedDemoSrc(exerciseId: string, primarySrc?: string): string | null {
  if (primarySrc && ANIMATED_BY_SRC[primarySrc]) {
    return ANIMATED_BY_SRC[primarySrc]
  }
  return ANIMATED_BY_EXERCISE_ID[exerciseId] ?? null
}
