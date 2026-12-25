export type ISODateString = `${number}-${number}-${number}`

export type AppTab = 'train' | 'exercises' | 'history' | 'food'

export interface DailyTimelineKey {
  date: ISODateString
}

export interface UserPreferences {
  id: 'prefs'
  unit: 'kg'
  defaultBarbellKg: number
  autoStartRestTimer: boolean
}
