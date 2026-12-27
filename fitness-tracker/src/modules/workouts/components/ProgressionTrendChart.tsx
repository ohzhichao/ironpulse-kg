import { useMemo, useState } from 'react'
import { Award, TrendingUp } from 'lucide-react'
import { formatRelativeDate } from '../../../core/date'
import { clampKg } from '../progression'
import { estimateOneRepMaxKg, type ExerciseRecordSummary } from '../records'
import type { Exercise, WorkoutSession, WorkoutSet } from '../types'

type WeightedMetric = 'topKg' | 'est1Rm' | 'volumeKg'
type BodyweightMetric = 'maxReps' | 'totalReps'
type ChartMetric = WeightedMetric | BodyweightMetric
type RangePreset = '5' | '10' | 'all'

interface SessionDataPoint {
  sessionId: string
  dateIso: string
  dateLabel: string
  topKg: number
  est1Rm: number
  volumeKg: number
  maxReps: number
  totalReps: number
  topSetLabel: string
  setsCount: number
}

interface ProgressionTrendChartProps {
  exercisesWithHistory: Exercise[]
  completedSessions: WorkoutSession[]
  setsBySessionId: Map<string, WorkoutSet[]>
  recordsByExercise: Record<string, ExerciseRecordSummary>
}

export function ProgressionTrendChart({
  exercisesWithHistory,
  completedSessions,
  setsBySessionId,
  recordsByExercise,
}: ProgressionTrendChartProps) {
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('')
  const [selectedMetric, setSelectedMetric] = useState<ChartMetric>('topKg')
  const [range, setRange] = useState<RangePreset>('10')
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)

  const activeExercise =
    exercisesWithHistory.find((e) => e.id === selectedExerciseId) ?? exercisesWithHistory[0]

  const allPoints = useMemo<SessionDataPoint[]>(() => {
    if (!activeExercise) return []
    const chronological = [...completedSessions].sort((a, b) => a.startedAt - b.startedAt)
    const result: SessionDataPoint[] = []

    for (const session of chronological) {
      const workingSets = (setsBySessionId.get(session.id) ?? []).filter(
        (s) => s.exerciseId === activeExercise.id && s.completed && !s.isWarmup,
      )
      if (workingSets.length === 0) continue

      let topKg = 0
      let topSetLabel = ''
      let best1Rm = 0
      let volumeKg = 0
      let maxReps = 0
      let totalReps = 0

      for (const s of workingSets) {
        const w = clampKg(s.weightKg)
        if (w > topKg || (w === topKg && s.reps > maxReps)) {
          topKg = w
          topSetLabel = w > 0 ? `${w} kg × ${s.reps}` : `${s.reps} reps`
        }
        const oneRm = estimateOneRepMaxKg(w, s.reps)
        if (oneRm > best1Rm) best1Rm = oneRm
        volumeKg += w * s.reps
        if (s.reps > maxReps) maxReps = s.reps
        totalReps += s.reps
      }

      result.push({
        sessionId: session.id,
        dateIso: session.date,
        dateLabel: formatRelativeDate(session.date),
        topKg,
        est1Rm: best1Rm,
        volumeKg: Math.round(volumeKg),
        maxReps,
        totalReps,
        topSetLabel,
        setsCount: workingSets.length,
      })
    }

    return result
  }, [activeExercise, completedSessions, setsBySessionId])

  const isBodyweightOnly = useMemo(
    () =>
      Boolean(activeExercise?.category === 'bodyweight') &&
      allPoints.every((pt) => pt.topKg === 0),
    [activeExercise, allPoints],
  )

  const effectiveMetric: ChartMetric = useMemo(() => {
    if (isBodyweightOnly) {
      return selectedMetric === 'totalReps' ? 'totalReps' : 'maxReps'
    }
    if (selectedMetric === 'maxReps' || selectedMetric === 'totalReps') {
      return 'topKg'
    }
    return selectedMetric
  }, [isBodyweightOnly, selectedMetric])

  const visiblePoints = useMemo(() => {
    if (range === '5') return allPoints.slice(-5)
    if (range === '10') return allPoints.slice(-10)
    return allPoints
  }, [allPoints, range])

  if (!activeExercise || allPoints.length === 0) return null

  const getValue = (pt: SessionDataPoint): number => {
    switch (effectiveMetric) {
      case 'topKg':
        return pt.topKg
      case 'est1Rm':
        return pt.est1Rm
      case 'volumeKg':
        return pt.volumeKg
      case 'maxReps':
        return pt.maxReps
      case 'totalReps':
        return pt.totalReps
    }
  }

  const metricUnit =
    effectiveMetric === 'maxReps' || effectiveMetric === 'totalReps' ? 'reps' : 'kg'

  const values = visiblePoints.map(getValue)
  const rawMin = Math.min(...values)
  const rawMax = Math.max(...values)
  const span = Math.max(1, rawMax - rawMin)
  const minVal = Math.max(0, rawMin - span * 0.25)
  const maxVal = rawMax + span * 0.2

  const chartW = 520
  const chartH = 190
  const padL = 46
  const padR = 20
  const padT = 22
  const padB = 34
  const innerW = chartW - padL - padR
  const innerH = chartH - padT - padB

  const coords = visiblePoints.map((pt, idx) => {
    const val = getValue(pt)
    const x =
      visiblePoints.length === 1
        ? padL + innerW / 2
        : padL + (idx / (visiblePoints.length - 1)) * innerW
    const ratio = (val - minVal) / Math.max(0.0001, maxVal - minVal)
    const y = padT + innerH - ratio * innerH
    return { pt, val, x, y }
  })

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ')

  const firstCoord = coords[0]
  const lastCoord = coords[coords.length - 1]
  const areaPath =
    firstCoord && lastCoord
      ? `${linePath} L ${lastCoord.x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${firstCoord.x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : ''

  const firstVal = values[0] ?? 0
  const lastVal = values[values.length - 1] ?? 0
  const netDelta = Math.round((lastVal - firstVal) * 10) / 10
  const deltaText =
    visiblePoints.length < 2
      ? `${lastVal} ${metricUnit}`
      : `${netDelta >= 0 ? '+' : ''}${netDelta} ${metricUnit}`

  const focusedPoint =
    visiblePoints.find((p) => p.sessionId === selectedSessionId) ??
    visiblePoints[visiblePoints.length - 1]

  const record = recordsByExercise[activeExercise.id]

  return (
    <section className="surface-card" style={{ marginBottom: 18 }}>
      <div className="exercise-card-header" style={{ marginBottom: 10 }}>
        <div>
          <h2
            className="exercise-card-title"
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <TrendingUp size={18} style={{ color: 'var(--emerald)' }} />
            {activeExercise.name} Insights
          </h2>
          <p className="exercise-card-meta">
            Tap an exercise, metric, or point to inspect progression
          </p>
        </div>

        <span
          className={`progression-badge ${
            netDelta >= 0 ? 'progression-badge--build_reps' : 'progression-badge--hold'
          }`}
        >
          {deltaText}
        </span>
      </div>

      {/* Exercise Selector */}
      <div className="filter-strip" style={{ marginBottom: 12 }}>
        {exercisesWithHistory.map((ex) => (
          <button
            key={ex.id}
            type="button"
            id={`btn-chart-ex-${ex.id}`}
            className={`pill-btn ${activeExercise.id === ex.id ? 'is-active' : ''}`}
            onClick={() => {
              setSelectedExerciseId(ex.id)
              setSelectedSessionId(null)
            }}
          >
            {ex.name}
          </button>
        ))}
      </div>

      {/* All-Time PR Strip */}
      {record && (
        <div className="pr-strip" data-testid="exercise-pr-strip">
          <div className="pr-strip-tile">
            <span className="stat-card-label">
              <Award size={12} style={{ verticalAlign: -1, marginRight: 4, color: 'var(--amber)' }} />
              {isBodyweightOnly ? 'Max Reps' : 'Heaviest Lift'}
            </span>
            <span className="pr-strip-val">
              {isBodyweightOnly
                ? `${record.maxReps} reps`
                : `${record.heaviestWeightKg} kg × ${record.heaviestReps}`}
            </span>
          </div>

          <div className="pr-strip-tile">
            <span className="stat-card-label">
              {isBodyweightOnly ? 'Sessions' : 'Est. 1RM'}
            </span>
            <span className="pr-strip-val">
              {isBodyweightOnly ? `${record.sessionCount}` : `${record.bestEst1RmKg} kg`}
            </span>
          </div>

          <div className="pr-strip-tile">
            <span className="stat-card-label">
              {isBodyweightOnly ? 'Best Set' : 'Best Set Vol'}
            </span>
            <span className="pr-strip-val">
              {isBodyweightOnly ? `${record.maxReps} reps` : `${record.bestSetVolumeKg} kg`}
            </span>
          </div>
        </div>
      )}

      {/* Metric & Range Controls */}
      <div className="trend-controls-row">
        <div className="filter-strip" style={{ marginBottom: 0 }}>
          {isBodyweightOnly ? (
            <>
              <button
                type="button"
                id="btn-metric-maxReps"
                className={`pill-btn ${effectiveMetric === 'maxReps' ? 'is-active' : ''}`}
                onClick={() => setSelectedMetric('maxReps')}
              >
                Max Reps
              </button>
              <button
                type="button"
                id="btn-metric-totalReps"
                className={`pill-btn ${effectiveMetric === 'totalReps' ? 'is-active' : ''}`}
                onClick={() => setSelectedMetric('totalReps')}
              >
                Total Reps
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                id="btn-metric-topKg"
                className={`pill-btn ${effectiveMetric === 'topKg' ? 'is-active' : ''}`}
                onClick={() => setSelectedMetric('topKg')}
              >
                Top Weight (kg)
              </button>
              <button
                type="button"
                id="btn-metric-est1Rm"
                className={`pill-btn ${effectiveMetric === 'est1Rm' ? 'is-active' : ''}`}
                onClick={() => setSelectedMetric('est1Rm')}
              >
                Est. 1RM (kg)
              </button>
              <button
                type="button"
                id="btn-metric-volumeKg"
                className={`pill-btn ${effectiveMetric === 'volumeKg' ? 'is-active' : ''}`}
                onClick={() => setSelectedMetric('volumeKg')}
              >
                Volume (kg)
              </button>
            </>
          )}
        </div>

        <div className="filter-strip" style={{ marginBottom: 0 }}>
          {(['5', '10', 'all'] as const).map((r) => (
            <button
              key={r}
              type="button"
              id={`btn-range-${r}`}
              className={`pill-btn ${range === r ? 'is-active' : ''}`}
              onClick={() => setRange(r)}
            >
              {r === 'all' ? 'All' : `Last ${r}`}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Progression Trend Line & Area Chart */}
      <div className="trend-chart-wrap">
        <svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          role="img"
          aria-label={`${activeExercise.name} progression trend chart`}
          className="trend-svg"
          data-testid="progression-trend-svg"
        >
          <defs>
            <linearGradient id="trendAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#27bf79" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#27bf79" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((t) => {
            const gy = padT + innerH * (1 - t)
            const labelVal = Math.round((minVal + (maxVal - minVal) * t) * 10) / 10
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={gy}
                  x2={chartW - padR}
                  y2={gy}
                  stroke="rgba(255,255,255,0.08)"
                  strokeDasharray="4 4"
                />
                <text
                  x={padL - 8}
                  y={gy + 4}
                  textAnchor="end"
                  fill="#9aa6b5"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {labelVal}
                </text>
              </g>
            )
          })}

          {coords.length > 1 && <path d={areaPath} fill="url(#trendAreaFill)" />}
          {coords.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#27bf79"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {coords.map(({ pt, val, x, y }) => {
            const isFocused = focusedPoint?.sessionId === pt.sessionId
            return (
              <g
                key={pt.sessionId}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedSessionId(pt.sessionId)}
              >
                <circle
                  cx={x}
                  cy={y}
                  r={isFocused ? 11 : 8}
                  fill="transparent"
                />
                <circle
                  cx={x}
                  cy={y}
                  r={isFocused ? 6 : 4.5}
                  fill={isFocused ? '#f5a623' : '#27bf79'}
                  stroke="#14171c"
                  strokeWidth="2"
                />
                <text
                  x={x}
                  y={y - 11}
                  textAnchor="middle"
                  fill={isFocused ? '#f5a623' : '#dfe5ec'}
                  fontSize="10.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {val}
                </text>
                <text
                  x={x}
                  y={chartH - 10}
                  textAnchor="middle"
                  fill="#9aa6b5"
                  fontSize="10"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {pt.dateLabel}
                </text>
              </g>
            )
          })}
        </svg>

        {focusedPoint && (
          <div className="trend-point-detail" data-testid="trend-point-detail">
            <span>
              <strong>{focusedPoint.dateLabel}</strong> ({focusedPoint.dateIso})
            </span>
            <span className="mono">
              Top: {focusedPoint.topSetLabel}
              {!isBodyweightOnly &&
                ` • Est. 1RM ${focusedPoint.est1Rm} kg • Vol ${focusedPoint.volumeKg} kg`}
              {isBodyweightOnly && ` • Total ${focusedPoint.totalReps} reps`}
            </span>
          </div>
        )}
      </div>
    </section>
  )
}
