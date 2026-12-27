import { Suspense, lazy, useRef, useState } from 'react'
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  ImagePlus,
  Play,
  Upload,
  X,
} from 'lucide-react'
import { resolveAnimatedDemoSrc } from '../builtInAnimatedMedia'
import { resolveExerciseMediaSrc } from '../builtInMedia'
import type { Exercise, ExerciseArchetype } from '../types'
import { ExerciseDiagramSvg } from './ExerciseDiagramSvg'

const LazyTalktoFit3DViewer = lazy(() =>
  import('./TalktoFit3DViewer').then((m) => ({ default: m.TalktoFit3DViewer })),
)

interface ExerciseMediaDrawerProps {
  exercise: Exercise
  onAttachMedia?: (exerciseId: string, url: string, type: 'image' | 'gif') => Promise<void>
}

export function ExerciseMediaDrawer({ exercise, onAttachMedia }: ExerciseMediaDrawerProps) {
  const has3D = Boolean(exercise.talktofit)
  const [viewMode, setViewMode] = useState<'3d' | 'motion' | 'still'>(has3D ? '3d' : 'motion')
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})
  const [showUrlForm, setShowUrlForm] = useState(false)
  const [mediaUrl, setMediaUrl] = useState('')
  const [mediaKind, setMediaKind] = useState<'gif' | 'image'>('gif')
  const [saving, setSaving] = useState(false)
  const fileUploadRef = useRef<HTMLInputElement | null>(null)

  const primaryMedia = exercise.media[0]
  const fallbackSvg = exercise.media.find((item) => item.type === 'svg')
  const resolvedStillSrc = primaryMedia ? resolveExerciseMediaSrc(primaryMedia.src) : ''
  const svgArchetype = (fallbackSvg?.src ??
    (primaryMedia?.type === 'svg' ? primaryMedia.src : 'horizontal_push')) as ExerciseArchetype

  const builtInGifSrc =
    viewMode === 'motion' ? resolveAnimatedDemoSrc(exercise.id, primaryMedia?.src) : null

  const renderVisual = () => {
    if (!primaryMedia) {
      return (
        <ExerciseDiagramSvg
          archetype="horizontal_push"
          title={exercise.name}
          animated={viewMode === 'motion'}
        />
      )
    }

    if (viewMode === 'motion') {
      if (primaryMedia.type === 'video') {
        return (
          <video
            src={resolvedStillSrc}
            autoPlay
            loop
            muted
            playsInline
            className="exercise-media-img"
          />
        )
      }

      if (primaryMedia.type === 'gif' && !failedImages[primaryMedia.src]) {
        return (
          <img
            src={resolvedStillSrc}
            alt={`${exercise.name} animated GIF demo`}
            className="exercise-media-img"
            onError={() =>
              setFailedImages((prev) => ({
                ...prev,
                [primaryMedia.src]: true,
              }))
            }
          />
        )
      }

      if (builtInGifSrc) {
        return (
          <img
            src={builtInGifSrc}
            alt={`${exercise.name} animated form demo`}
            className="exercise-media-img"
          />
        )
      }

      return <ExerciseDiagramSvg archetype={svgArchetype} title={exercise.name} animated />
    }

    // Still Picture mode
    if (
      (primaryMedia.type === 'image' || primaryMedia.type === 'gif') &&
      !failedImages[primaryMedia.src]
    ) {
      return (
        <img
          src={resolvedStillSrc}
          alt={`${exercise.name} form guide`}
          className="exercise-media-img"
          onError={() =>
            setFailedImages((prev) => ({
              ...prev,
              [primaryMedia.src]: true,
            }))
          }
        />
      )
    }

    return <ExerciseDiagramSvg archetype={svgArchetype} title={exercise.name} animated={false} />
  }

  const badgeLabel = (() => {
    if (viewMode === 'motion') {
      if (primaryMedia?.type === 'video') return 'Video'
      if (
        (primaryMedia?.type === 'gif' && !failedImages[primaryMedia.src]) ||
        Boolean(builtInGifSrc)
      ) {
        return 'GIF Demo'
      }
      return 'Motion SVG'
    }
    if (
      (primaryMedia?.type === 'image' || primaryMedia?.type === 'gif') &&
      !failedImages[primaryMedia.src]
    ) {
      return 'Form Guide'
    }
    return 'Diagram'
  })()

  const handleSaveMedia = async () => {
    const trimmed = mediaUrl.trim()
    if (!trimmed || !onAttachMedia) return
    setSaving(true)
    try {
      await onAttachMedia(exercise.id, trimmed, mediaKind)
      setViewMode(mediaKind === 'gif' ? 'motion' : 'still')
      setMediaUrl('')
      setShowUrlForm(false)
    } finally {
      setSaving(false)
    }
  }

  const handleUploadFile = async (file: File) => {
    if (!onAttachMedia) return
    setSaving(true)
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new Error('Could not read selected file'))
        reader.readAsDataURL(file)
      })
      const kind: 'gif' | 'image' = file.type === 'image/gif' ? 'gif' : 'image'
      await onAttachMedia(exercise.id, dataUrl, kind)
      setViewMode(kind === 'gif' ? 'motion' : 'still')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="media-drawer" data-testid={`media-drawer-${exercise.id}`}>
      <div className="media-mode-bar" role="group" aria-label="Visual display mode">
        {has3D && (
          <button
            type="button"
            id={`btn-media-3d-${exercise.id}`}
            className={`pill-btn ${viewMode === '3d' ? 'is-active' : ''}`}
            onClick={() => setViewMode('3d')}
          >
            <Box size={13} /> 3D Interactive
          </button>
        )}
        <button
          type="button"
          id={`btn-media-motion-${exercise.id}`}
          className={`pill-btn ${viewMode === 'motion' ? 'is-active' : ''}`}
          onClick={() => setViewMode('motion')}
        >
          <Play size={13} /> Motion Demo
        </button>
        <button
          type="button"
          id={`btn-media-still-${exercise.id}`}
          className={`pill-btn ${viewMode === 'still' ? 'is-active' : ''}`}
          onClick={() => setViewMode('still')}
        >
          <ImageIcon size={13} /> Still Picture
        </button>
      </div>

      {viewMode === '3d' && exercise.talktofit ? (
        <Suspense
          fallback={
            <div className="ttf-3d-stage">
              <div className="ttf-3d-overlay">Loading 3D engine…</div>
            </div>
          }
        >
          <LazyTalktoFit3DViewer talktofit={exercise.talktofit} exerciseName={exercise.name} />
        </Suspense>
      ) : (
        <div className="media-visual-frame">
          {renderVisual()}
          <span className="media-kind-badge" data-testid={`media-badge-${exercise.id}`}>
            {badgeLabel}
          </span>
        </div>
      )}

      <div className="media-cues-panel">
        <div className="media-muscle-row">
          <span className="muscle-chip muscle-chip--primary">{exercise.primaryMuscle}</span>
          {exercise.secondaryMuscles.map((muscle) => (
            <span key={muscle} className="muscle-chip">
              {muscle}
            </span>
          ))}
        </div>

        <ul className="cue-list">
          {exercise.cues.map((cue) => (
            <li key={cue} className="cue-item">
              <CheckCircle2 size={16} className="cue-icon-ok" />
              <span>{cue}</span>
            </li>
          ))}
        </ul>

        <div className="mistake-callout">
          <AlertTriangle size={16} className="cue-icon-warn" />
          <span>
            <strong>Avoid:</strong> {exercise.commonMistake}
          </span>
        </div>

        {onAttachMedia && (
          <div className="media-attach-wrap">
            <input
              ref={fileUploadRef}
              type="file"
              accept="image/gif,image/*"
              className="sr-only-input"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) {
                  void handleUploadFile(file)
                  e.target.value = ''
                }
              }}
            />

            {!showUrlForm ? (
              <div className="routine-card-actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  id={`btn-upload-media-${exercise.id}`}
                  className="btn btn-ghost btn-sm"
                  disabled={saving}
                  onClick={() => fileUploadRef.current?.click()}
                >
                  <Upload size={15} />
                  Upload GIF / Photo
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowUrlForm(true)}
                >
                  <ImagePlus size={15} />
                  Paste URL
                </button>
              </div>
            ) : (
              <div className="media-url-editor">
                <div className="media-type-toggle">
                  <button
                    type="button"
                    className={`pill-btn ${mediaKind === 'gif' ? 'is-active' : ''}`}
                    onClick={() => setMediaKind('gif')}
                  >
                    <Film size={14} /> GIF
                  </button>
                  <button
                    type="button"
                    className={`pill-btn ${mediaKind === 'image' ? 'is-active' : ''}`}
                    onClick={() => setMediaKind('image')}
                  >
                    Image
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon-sm"
                    aria-label="Close media URL form"
                    onClick={() => setShowUrlForm(false)}
                  >
                    <X size={15} />
                  </button>
                </div>
                <div className="media-url-row">
                  <input
                    type="url"
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder="https://... (.gif, .jpg, .png)"
                    className="text-input"
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={saving || !mediaUrl.trim()}
                    onClick={handleSaveMedia}
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
