import type { ISODateString } from '../../core/types'

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'legs'
  | 'shoulders'
  | 'arms'
  | 'core'

export type ExerciseCategory = 'weighted' | 'bodyweight'

export type EquipmentType =
  | 'barbell'
  | 'dumbbell'
  | 'cable'
  | 'machine'
  | 'bodyweight'

export type ExerciseArchetype =
  | 'squat'
  | 'hinge'
  | 'horizontal_push'
  | 'incline_push'
  | 'vertical_push'
  | 'horizontal_pull'
  | 'vertical_pull'
  | 'lunge'
  | 'arm_curl'
  | 'tricep_ext'
  | 'core_plank'
  | 'leg_raise'

export interface ExerciseMediaItem {
  type: 'image' | 'svg' | 'gif' | 'video'
  src: string
  caption?: string
}

export interface ProgressionRule {
  targetSets: number
  minReps: number
  maxReps: number
  weightIncrementKg: number
  defaultStartKg: number
  restSeconds: number
  nextExerciseId?: string
}

export interface TalktoFitMuscleShare {
  name: string
  share: number
}

export interface TalktoFitMistake {
  id: string
  region: string
  label: string
}

export interface TalktoFitExerciseRef {
  id: string
  muscles: TalktoFitMuscleShare[]
  mistakes: TalktoFitMistake[]
}

export interface Exercise {
  id: string
  name: string
  category: ExerciseCategory
  equipment: EquipmentType
  primaryMuscle: MuscleGroup
  secondaryMuscles: MuscleGroup[]
  cues: string[]
  commonMistake: string
  media: ExerciseMediaItem[]
  defaultProgression: ProgressionRule
  isCustom?: boolean
  talktofit?: TalktoFitExerciseRef
}

export interface RoutineExerciseConfig {
  exerciseId: string
  targetSets: number
}

export interface RoutineTemplate {
  id: string
  name: string
  subtitle: string
  order: number
  exercises: RoutineExerciseConfig[]
}

export interface WorkoutSession {
  id: string
  date: ISODateString
  routineId?: string
  routineName: string
  startedAt: number
  completedAt?: number
  notes?: string
  isSample?: boolean
}

export interface WorkoutSet {
  id: string
  sessionId: string
  exerciseId: string
  setNumber: number
  weightKg: number
  reps: number
  completed: boolean
  isWarmup?: boolean
}

export interface ActiveDraftExercise {
  exerciseId: string
  sets: WorkoutSet[]
}

export interface ActiveWorkoutDraft {
  id: 'current'
  sessionId: string
  routineId?: string
  routineName: string
  startedAt: number
  exercises: ActiveDraftExercise[]
}

export type ProgressionStatus =
  | 'first_time'
  | 'level_up'
  | 'build_reps'
  | 'hold'
  | 'deload_suggested'
  | 'upgrade_variation'

export interface ProgressionSuggestion {
  status: ProgressionStatus
  suggestedWeightKg: number
  suggestedReps: number[]
  headline: string
  explanation: string
  lastSummary: string | null
  deloadWeightKg?: number
  nextExerciseId?: string
}
