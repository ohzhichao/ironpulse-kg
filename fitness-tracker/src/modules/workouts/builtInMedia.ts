import barbellRowImg from '../../assets/exercises/barbell-row.jpg'
import barbellSquatImg from '../../assets/exercises/barbell-squat.jpg'
import benchPressImg from '../../assets/exercises/bench-press.jpg'
import pushUpImg from '../../assets/exercises/push-up.jpg'

const BUILT_IN_MEDIA: Record<string, string> = {
  '/exercises/barbell-row.jpg': barbellRowImg,
  '/exercises/barbell-squat.jpg': barbellSquatImg,
  '/exercises/bench-press.jpg': benchPressImg,
  '/exercises/push-up.jpg': pushUpImg,
}

export function resolveExerciseMediaSrc(src: string): string {
  return BUILT_IN_MEDIA[src] ?? src
}
