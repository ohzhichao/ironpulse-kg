import type { EquipmentType, ExerciseArchetype, MuscleGroup } from './types'

export const MUSCLE_FILTERS: Array<{ value: 'all' | MuscleGroup; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'chest', label: 'Chest' },
  { value: 'back', label: 'Back' },
  { value: 'legs', label: 'Legs' },
  { value: 'shoulders', label: 'Shoulders' },
  { value: 'arms', label: 'Arms' },
  { value: 'core', label: 'Core' },
]

export const MUSCLE_CHOICES: MuscleGroup[] = [
  'chest',
  'back',
  'legs',
  'shoulders',
  'arms',
  'core',
]

export const EQUIPMENT_CHOICES: EquipmentType[] = [
  'barbell',
  'dumbbell',
  'cable',
  'machine',
  'bodyweight',
]

export const INCREMENT_CHOICES = [1, 2, 2.5, 5] as const

export const DEFAULT_ARCHETYPE_BY_MUSCLE: Record<MuscleGroup, ExerciseArchetype> = {
  chest: 'horizontal_push',
  back: 'horizontal_pull',
  legs: 'squat',
  shoulders: 'vertical_push',
  arms: 'arm_curl',
  core: 'core_plank',
}

export const QUICK_REP_PRESETS = [6, 8, 10, 12, 15] as const

export const WEIGHT_QUICK_DELTAS = [-5, -1.25, 1.25, 5] as const
