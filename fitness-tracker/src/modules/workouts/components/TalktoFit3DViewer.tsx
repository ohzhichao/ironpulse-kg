import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Pause, Play, RotateCcw } from 'lucide-react'
import { ExercisePlayer, type Sex } from '../talktofitPlayer'
import type { TalktoFitExerciseRef, TalktoFitMistake } from '../types'

interface TalktoFit3DViewerProps {
  talktofit: TalktoFitExerciseRef
  exerciseName: string
}

const SPEED_OPTIONS = [0.5, 1, 1.5] as const

export function TalktoFit3DViewer({ talktofit, exerciseName }: TalktoFit3DViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const playerRef = useRef<ExercisePlayer | null>(null)

  const [sex, setSex] = useState<Sex>('male')
  const [speed, setSpeed] = useState<number>(1)
  const [isPlaying, setIsPlaying] = useState<boolean>(true)
  const [selectedMuscle, setSelectedMuscle] = useState<number>(0)
  const [activeMistake, setActiveMistake] = useState<TalktoFitMistake | null>(null)
  const [showWrongForm, setShowWrongForm] = useState<boolean>(true)
  const [loading, setLoading] = useState<boolean>(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let disposed = false
    let player: ExercisePlayer | null = null

    try {
      player = new ExercisePlayer(canvas, {
        data: `${import.meta.env.BASE_URL}talktofit-data`,
        accent: 0x10b981,
        background: null,
        onMuscle: (muscleIndex) => {
          if (!disposed) {
            setSelectedMuscle(muscleIndex)
          }
        },
      })
      playerRef.current = player
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'WebGL 3D view is unavailable on this device.'
      queueMicrotask(() => {
        if (!disposed) {
          setErrorMsg(msg)
          setLoading(false)
        }
      })
      return
    }

    return () => {
      disposed = true
      playerRef.current = null
      player?.dispose()
    }
  }, [])

  useEffect(() => {
    const player = playerRef.current
    if (!player) return

    let cancelled = false
    setLoading(true)
    setErrorMsg(null)
    setSelectedMuscle(0)
    setActiveMistake(null)
    setShowWrongForm(true)

    const shares = talktofit.muscles.map((m) => m.share)
    player
      .load(talktofit.id, sex, shares)
      .then(() => {
        if (cancelled) return
        player.speed = speed
        setIsPlaying(true)
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled) return
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load 3D exercise clip.')
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
    // speed is synced in a separate effect to avoid reloading the 3D clip on speed change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [talktofit.id, sex, talktofit.muscles])

  useEffect(() => {
    if (playerRef.current) {
      playerRef.current.speed = speed
    }
  }, [speed])

  const handleTogglePlay = () => {
    const player = playerRef.current
    if (!player) return
    if (isPlaying) {
      player.pause()
      setIsPlaying(false)
    } else {
      player.play()
      setIsPlaying(true)
    }
  }

  const handleSelectMuscle = (index: number) => {
    setSelectedMuscle(index)
    playerRef.current?.select(index)
  }

  const handleSelectMistake = (mistake: TalktoFitMistake | null, wrong = true) => {
    setActiveMistake(mistake)
    setShowWrongForm(wrong)
    playerRef.current?.compare(
      mistake ? { id: mistake.id, region: mistake.region } : null,
      wrong,
    )
  }

  return (
    <div className="ttf-3d-wrap" data-testid={`ttf-3d-viewer-${talktofit.id}`}>
      <div className="ttf-3d-stage">
        <canvas
          ref={canvasRef}
          className="ttf-3d-canvas"
          aria-label={`Interactive 3D form guide for ${exerciseName}`}
        />

        {loading && !errorMsg && (
          <div className="ttf-3d-overlay">Loading 3D model…</div>
        )}

        {errorMsg && (
          <div className="ttf-3d-overlay ttf-3d-overlay--error">
            <AlertTriangle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="ttf-3d-hint">Drag to rotate • Scroll to zoom • Tap muscle</div>
      </div>

      <div className="ttf-3d-controls">
        <div className="ttf-3d-control-row">
          <div className="filter-strip" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`pill-btn ${sex === 'male' ? 'is-active' : ''}`}
              onClick={() => setSex('male')}
            >
              Male
            </button>
            <button
              type="button"
              className={`pill-btn ${sex === 'female' ? 'is-active' : ''}`}
              onClick={() => setSex('female')}
            >
              Female
            </button>
          </div>

          <div className="filter-strip" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleTogglePlay}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            {SPEED_OPTIONS.map((spd) => (
              <button
                key={spd}
                type="button"
                className={`pill-btn mono ${speed === spd ? 'is-active' : ''}`}
                onClick={() => setSpeed(spd)}
              >
                {spd}×
              </button>
            ))}
          </div>
        </div>

        {talktofit.mistakes.length > 0 && (
          <div>
            <div className="control-label" style={{ marginBottom: 5 }}>
              Compare Form &amp; Common Mistakes
            </div>
            <div className="filter-strip" style={{ marginBottom: activeMistake ? 6 : 0 }}>
              <button
                type="button"
                className={`pill-btn ${activeMistake === null ? 'is-active' : ''}`}
                onClick={() => handleSelectMistake(null, false)}
              >
                Correct Form
              </button>
              {talktofit.mistakes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`pill-btn ${activeMistake?.id === m.id ? 'is-active' : ''}`}
                  onClick={() => handleSelectMistake(m, true)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {activeMistake && (
              <div className="filter-strip" style={{ marginBottom: 0 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${showWrongForm ? 'btn-danger' : 'btn-ghost'}`}
                  onClick={() => handleSelectMistake(activeMistake, true)}
                >
                  Show Mistake
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${!showWrongForm ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => handleSelectMistake(activeMistake, false)}
                >
                  <RotateCcw size={13} /> Good Form (Same Angle)
                </button>
              </div>
            )}
          </div>
        )}

        {talktofit.muscles.length > 0 && (
          <div>
            <div className="control-label" style={{ marginBottom: 5 }}>
              Working Muscles
            </div>
            <div className="filter-strip" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className={`pill-btn ${selectedMuscle === 0 ? 'is-active' : ''}`}
                onClick={() => handleSelectMuscle(0)}
              >
                All Muscles
              </button>
              {talktofit.muscles.map((m, idx) => (
                <button
                  key={m.name}
                  type="button"
                  className={`pill-btn ${selectedMuscle === idx + 1 ? 'is-active' : ''}`}
                  onClick={() => handleSelectMuscle(idx + 1)}
                >
                  {m.name} {Math.round(m.share * 100)}%
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
