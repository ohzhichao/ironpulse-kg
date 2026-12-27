import { useMemo, useRef, useState } from 'react'
import { Award, Download, Trash2, Upload } from 'lucide-react'
import { formatDurationClock, formatRelativeDate } from '../../../core/date'
import type { ExerciseRecordSummary, SessionPRResult } from '../records'
import type { Exercise, WorkoutSession, WorkoutSet } from '../types'
import { ProgressionTrendChart } from './ProgressionTrendChart'

interface HistoryViewProps {
  sessions: WorkoutSession[]
  setsBySessionId: Map<string, WorkoutSet[]>
  exercises: Exercise[]
  exerciseMap: Map<string, Exercise>
  recordsByExercise: Record<string, ExerciseRecordSummary>
  prBySessionId: Record<string, SessionPRResult>
  onExportJson: () => Promise<void>
  onExportCsv: () => Promise<void>
  onExportNutritionCsv: () => Promise<void>
  onImportJson: (file: File, mode?: 'replace' | 'merge') => Promise<void>
  onClearSampleHistory: () => Promise<void>
  onDeleteSession: (sessionId: string) => Promise<void>
}

export function HistoryView({
  sessions,
  setsBySessionId,
  exercises,
  exerciseMap,
  recordsByExercise,
  prBySessionId,
  onExportJson,
  onExportCsv,
  onExportNutritionCsv,
  onImportJson,
  onClearSampleHistory,
  onDeleteSession,
}: HistoryViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const mergeInputRef = useRef<HTMLInputElement | null>(null)
  const [confirmClearSample, setConfirmClearSample] = useState(false)
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<string | null>(null)

  const completedSessions = useMemo(
    () => sessions.filter((s) => Boolean(s.completedAt)),
    [sessions],
  )

  const hasSampleData = useMemo(
    () => completedSessions.some((s) => s.isSample || s.id.startsWith('sample-session-')),
    [completedSessions],
  )

  const summary = useMemo(() => {
    let totalVolumeKg = 0
    const uniqueDays = new Set<string>()
    for (const session of completedSessions) {
      uniqueDays.add(session.date)
      const sessionSets = setsBySessionId.get(session.id) ?? []
      for (const s of sessionSets) {
        if (s.completed) {
          totalVolumeKg += s.weightKg * s.reps
        }
      }
    }
    return {
      totalWorkouts: completedSessions.length,
      totalVolumeKg: Math.round(totalVolumeKg),
      activeDays: uniqueDays.size,
    }
  }, [completedSessions, setsBySessionId])

  const exercisesWithHistory = useMemo(() => {
    const ids = new Set<string>()
    for (const session of completedSessions) {
      for (const s of setsBySessionId.get(session.id) ?? []) {
        if (s.completed && !s.isWarmup) ids.add(s.exerciseId)
      }
    }
    return exercises.filter((e) => ids.has(e.id))
  }, [completedSessions, setsBySessionId, exercises])

  return (
    <div>
      <div className="page-hero">
        <div>
          <h1 className="page-title">Progress & History</h1>
          <p className="page-subtitle">
            Every logged set in kg, progression trend charts, PRs, and local backup exports.
          </p>
        </div>
      </div>

      <section className="stats-strip" aria-label="Training summary">
        <div className="stat-card">
          <span className="stat-card-label">Workouts</span>
          <span className="stat-card-value" data-testid="history-stat-workouts">
            {summary.totalWorkouts}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-card-label">Total Volume</span>
          <span className="stat-card-value" data-testid="history-stat-volume">
            {summary.totalVolumeKg.toLocaleString()} kg
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-card-label">Active Days</span>
          <span className="stat-card-value">{summary.activeDays}</span>
        </div>
      </section>

      {exercisesWithHistory.length > 0 && (
        <ProgressionTrendChart
          exercisesWithHistory={exercisesWithHistory}
          completedSessions={completedSessions}
          setsBySessionId={setsBySessionId}
          recordsByExercise={recordsByExercise}
        />
      )}

      <section className="surface-card" style={{ marginBottom: 18 }}>
        <div className="section-heading-row" style={{ marginTop: 0 }}>
          <div>
            <h2 className="section-heading">Backup & Data (Workouts + Nutrition)</h2>
            <p className="exercise-card-meta" style={{ marginTop: 4 }}>
              1:1 bidirectional save compatibility with IronPulse kg for Windows (.json)
            </p>
          </div>
        </div>

        <div className="backup-actions-row">
          <button
            type="button"
            id="btn-export-json"
            className="btn btn-secondary btn-sm"
            onClick={() => void onExportJson()}
          >
            <Download size={15} /> Export Save JSON
          </button>

          <button
            type="button"
            id="btn-export-csv"
            className="btn btn-secondary btn-sm"
            onClick={() => void onExportCsv()}
          >
            <Download size={15} /> Export Workouts CSV (kg)
          </button>

          <button
            type="button"
            id="btn-history-export-nutrition-csv"
            className="btn btn-secondary btn-sm"
            onClick={() => void onExportNutritionCsv()}
          >
            <Download size={15} /> Export Nutrition CSV
          </button>

          <button
            type="button"
            id="btn-import-json"
            className="btn btn-secondary btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} /> Import Save (Replace)
          </button>

          <button
            type="button"
            id="btn-merge-json"
            className="btn btn-secondary btn-sm"
            onClick={() => mergeInputRef.current?.click()}
          >
            <Upload size={15} /> Merge Save JSON
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="sr-only-input"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) {
                void onImportJson(file, 'replace')
                e.target.value = ''
              }
            }}
          />

          <input
            ref={mergeInputRef}
            type="file"
            accept="application/json,.json"
            className="sr-only-input"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) {
                void onImportJson(file, 'merge')
                e.target.value = ''
              }
            }}
          />

          {hasSampleData && (
            <button
              type="button"
              id="btn-clear-sample"
              className={`btn btn-sm ${confirmClearSample ? 'btn-danger' : 'btn-ghost'}`}
              onClick={() => {
                if (!confirmClearSample) {
                  setConfirmClearSample(true)
                  return
                }
                setConfirmClearSample(false)
                void onClearSampleHistory()
              }}
            >
              <Trash2 size={15} />
              {confirmClearSample ? 'Tap again to clear samples' : 'Clear Sample Data'}
            </button>
          )}
        </div>
      </section>

      <div className="section-heading-row">
        <h2 className="section-heading">Completed Sessions</h2>
      </div>

      <div className="history-list" data-testid="history-session-list">
        {completedSessions.length === 0 ? (
          <div className="surface-card">
            <p className="page-subtitle" style={{ margin: 0 }}>
              No workouts logged yet. Head to Train and start your first session!
            </p>
          </div>
        ) : (
          completedSessions.map((session) => {
            const sessionSets = (setsBySessionId.get(session.id) ?? []).filter(
              (s) => s.completed,
            )
            const durationSec = session.completedAt
              ? Math.max(60, Math.floor((session.completedAt - session.startedAt) / 1000))
              : 0

            const grouped = new Map<string, WorkoutSet[]>()
            for (const s of sessionSets) {
              const list = grouped.get(s.exerciseId)
              if (list) {
                list.push(s)
              } else {
                grouped.set(s.exerciseId, [s])
              }
            }

            const sessionVolume = Math.round(
              sessionSets.reduce((sum, s) => sum + s.weightKg * s.reps, 0),
            )

            const sessionPrs = prBySessionId[session.id]
            const prExIds = new Set(sessionPrs?.highlights.map((h) => h.exerciseId) ?? [])

            return (
              <article
                key={session.id}
                className="history-card"
                data-testid={`history-session-${session.id}`}
              >
                <div className="exercise-card-header">
                  <div>
                    <h3 className="routine-name">{session.routineName}</h3>
                    <p className="routine-subtitle">
                      {formatRelativeDate(session.date)} ({session.date}) •{' '}
                      {formatDurationClock(durationSec)} • {sessionVolume} kg volume
                    </p>
                  </div>

                  <div className="exercise-card-tools">
                    {prExIds.size > 0 && (
                      <span
                        className="progression-badge progression-badge--level_up"
                        data-testid={`session-pr-count-${session.id}`}
                      >
                        <Award size={12} /> {prExIds.size} PR
                      </span>
                    )}
                    {session.isSample && (
                      <span className="progression-badge progression-badge--first_time">
                        Sample
                      </span>
                    )}
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        confirmDeleteSessionId === session.id ? 'btn-danger' : 'btn-ghost'
                      }`}
                      onClick={() => {
                        if (confirmDeleteSessionId !== session.id) {
                          setConfirmDeleteSessionId(session.id)
                          return
                        }
                        setConfirmDeleteSessionId(null)
                        void onDeleteSession(session.id)
                      }}
                    >
                      <Trash2 size={14} />
                      {confirmDeleteSessionId === session.id ? 'Confirm?' : ''}
                    </button>
                  </div>
                </div>

                {Array.from(grouped.entries()).map(([exerciseId, exSets]) => {
                  const exName = exerciseMap.get(exerciseId)?.name ?? exerciseId
                  const ordered = [...exSets].sort((a, b) => a.setNumber - b.setNumber)
                  const weights = ordered.map((s) => s.weightKg)
                  const firstWeight = weights[0] ?? 0
                  const allSame = weights.every((w) => w === firstWeight)
                  const summaryStr = allSame
                    ? `${firstWeight > 0 ? `${firstWeight} kg` : 'BW'} × ${ordered
                        .map((s) => s.reps)
                        .join(', ')}`
                    : ordered
                        .map((s) => `${s.weightKg > 0 ? `${s.weightKg}kg` : 'BW'}×${s.reps}`)
                        .join(', ')

                  return (
                    <div key={exerciseId} className="history-ex-row">
                      <span className="history-ex-name" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        {exName}
                        {prExIds.has(exerciseId) && <span className="pr-tag">PR</span>}
                      </span>
                      <span className="history-ex-sets">{summaryStr}</span>
                    </div>
                  )
                })}

                {session.notes && <p className="progression-explain">{session.notes}</p>}
              </article>
            )
          })
        )}
      </div>
    </div>
  )
}
