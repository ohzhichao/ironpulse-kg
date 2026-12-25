import type { ExerciseArchetype } from '../types'

interface ExerciseDiagramSvgProps {
  archetype: ExerciseArchetype
  title: string
  animated?: boolean
}

export function ExerciseDiagramSvg({
  archetype,
  title,
  animated = false,
}: ExerciseDiagramSvgProps) {
  return (
    <svg
      viewBox="0 0 400 280"
      role="img"
      aria-label={`${title} ${animated ? 'animated motion diagram' : 'form diagram'}`}
      className={`exercise-diagram-svg ${animated ? 'is-animated' : ''}`}
    >
      <defs>
        <radialGradient id={`glow-${archetype}`} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#f5a623" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#1b1e24" stopOpacity="0" />
        </radialGradient>
        <marker
          id={`arrow-${archetype}`}
          markerWidth="8"
          markerHeight="8"
          refX="6"
          refY="3.5"
          orient="auto"
        >
          <polygon points="0 0, 7 3.5, 0 7" fill="#f5a623" />
        </marker>
      </defs>

      <rect width="400" height="280" rx="12" fill="#1b1e24" />
      <rect width="400" height="280" rx="12" fill={`url(#glow-${archetype})`} />
      <line x1="36" y1="240" x2="364" y2="240" stroke="#2f3744" strokeWidth="2" />

      {renderArchetype(archetype, animated)}
    </svg>
  )
}

function renderArchetype(archetype: ExerciseArchetype, animated: boolean) {
  const bob = animated ? 'svg-motion-bob' : undefined
  const press = animated ? 'svg-motion-press' : undefined
  const pull = animated ? 'svg-motion-pull' : undefined
  const curl = animated ? 'svg-motion-curl' : undefined
  const pulse = animated ? 'svg-motion-pulse' : undefined

  switch (archetype) {
    case 'squat':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <g className={bob}>
            <line x1="120" y1="92" x2="280" y2="92" stroke="#c8d1dc" strokeWidth="5" />
            <rect x="108" y="70" width="12" height="44" rx="3" fill="#9aa6b5" />
            <rect x="280" y="70" width="12" height="44" rx="3" fill="#9aa6b5" />
            <circle cx="196" cy="64" r="14" fill="#dfe5ec" />
            <path d="M192 80 L176 146" stroke="#dfe5ec" strokeWidth="18" />
            <path d="M188 94 L158 94" stroke="#b9c3cf" strokeWidth="8" />
            <path d="M204 94 L236 94" stroke="#b9c3cf" strokeWidth="8" />
          </g>
          <g className={pulse}>
            <path d="M174 148 L224 166" stroke="#f5a623" strokeWidth="18" />
            <circle cx="174" cy="148" r="11" fill="#f5a623" />
          </g>
          <path d="M224 166 L212 232" stroke="#dfe5ec" strokeWidth="13" />
          <path d="M210 232 L234 236" stroke="#dfe5ec" strokeWidth="9" />
          <path
            d="M254 176 L254 126"
            stroke="#f5a623"
            strokeWidth="3.5"
            strokeDasharray="6 5"
            markerEnd={`url(#arrow-${archetype})`}
          />
        </g>
      )

    case 'hinge':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <g className={bob}>
            <circle cx="242" cy="84" r="14" fill="#dfe5ec" />
            <path d="M230 96 L154 134" stroke="#dfe5ec" strokeWidth="18" />
            <path d="M218 106 L216 178" stroke="#b9c3cf" strokeWidth="9" />
            <line x1="166" y1="184" x2="266" y2="184" stroke="#c8d1dc" strokeWidth="5" />
            <circle cx="166" cy="184" r="18" fill="none" stroke="#9aa6b5" strokeWidth="6" />
            <circle cx="266" cy="184" r="18" fill="none" stroke="#9aa6b5" strokeWidth="6" />
          </g>
          <g className={pulse}>
            <circle cx="152" cy="136" r="11" fill="#f5a623" />
            <path d="M150 144 L164 196" stroke="#f5a623" strokeWidth="8" />
          </g>
          <path d="M156 140 L176 232" stroke="#dfe5ec" strokeWidth="14" />
          <path d="M174 232 L202 236" stroke="#dfe5ec" strokeWidth="9" />
          <path
            d="M126 154 C118 134, 124 114, 144 102"
            fill="none"
            stroke="#f5a623"
            strokeWidth="3.5"
            markerEnd={`url(#arrow-${archetype})`}
          />
        </g>
      )

    case 'horizontal_push':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <rect x="108" y="166" width="168" height="14" rx="4" fill="#3a4351" />
          <line x1="126" y1="180" x2="126" y2="236" stroke="#4f5b6d" strokeWidth="8" />
          <line x1="256" y1="180" x2="256" y2="236" stroke="#4f5b6d" strokeWidth="8" />
          <circle cx="116" cy="144" r="13" fill="#dfe5ec" />
          <path d="M132 152 L228 154" stroke="#dfe5ec" strokeWidth="18" />
          <ellipse cx="166" cy="146" rx="18" ry="10" fill="#f5a623" className={pulse} />
          <path d="M228 156 L282 172 L286 232" fill="none" stroke="#dfe5ec" strokeWidth="13" />
          <path d="M284 232 L308 236" stroke="#dfe5ec" strokeWidth="9" />
          <g className={press}>
            <path d="M166 144 L166 84" stroke="#dfe5ec" strokeWidth="11" />
            <line x1="124" y1="80" x2="208" y2="80" stroke="#c8d1dc" strokeWidth="5" />
            <rect x="114" y="62" width="10" height="36" rx="3" fill="#9aa6b5" />
            <rect x="208" y="62" width="10" height="36" rx="3" fill="#9aa6b5" />
          </g>
          <path
            d="M236 128 L236 74"
            stroke="#f5a623"
            strokeWidth="3.5"
            strokeDasharray="6 5"
            markerEnd={`url(#arrow-${archetype})`}
          />
        </g>
      )

    case 'incline_push':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <line x1="118" y1="108" x2="196" y2="176" stroke="#3a4351" strokeWidth="14" />
          <line x1="196" y1="176" x2="256" y2="176" stroke="#3a4351" strokeWidth="14" />
          <line x1="142" y1="130" x2="142" y2="236" stroke="#4f5b6d" strokeWidth="7" />
          <line x1="238" y1="178" x2="238" y2="236" stroke="#4f5b6d" strokeWidth="7" />
          <circle cx="122" cy="84" r="13" fill="#dfe5ec" />
          <path d="M134 98 L194 162" stroke="#dfe5ec" strokeWidth="18" />
          <ellipse
            cx="158"
            cy="116"
            rx="15"
            ry="10"
            transform="rotate(42 158 116)"
            fill="#f5a623"
            className={pulse}
          />
          <path d="M196 164 L264 168 L272 232" fill="none" stroke="#dfe5ec" strokeWidth="13" />
          <g className={press}>
            <path d="M162 114 L194 64" stroke="#dfe5ec" strokeWidth="11" />
            <rect x="178" y="52" width="32" height="12" rx="4" fill="#9aa6b5" />
          </g>
          <path
            d="M224 108 L224 56"
            stroke="#f5a623"
            strokeWidth="3.5"
            strokeDasharray="6 5"
            markerEnd={`url(#arrow-${archetype})`}
          />
        </g>
      )

    case 'vertical_push':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <circle cx="196" cy="96" r="14" fill="#dfe5ec" />
          <path d="M196 114 L196 174" stroke="#dfe5ec" strokeWidth="20" />
          <path d="M188 174 L182 234" stroke="#dfe5ec" strokeWidth="13" />
          <path d="M204 174 L210 234" stroke="#dfe5ec" strokeWidth="13" />
          <g className={pulse}>
            <circle cx="174" cy="118" r="11" fill="#f5a623" />
            <circle cx="218" cy="118" r="11" fill="#f5a623" />
          </g>
          <g className={press}>
            <path d="M174 118 L162 56" stroke="#dfe5ec" strokeWidth="10" />
            <path d="M218 118 L230 56" stroke="#dfe5ec" strokeWidth="10" />
            <line x1="126" y1="54" x2="266" y2="54" stroke="#c8d1dc" strokeWidth="5" />
            <rect x="116" y="38" width="10" height="32" rx="3" fill="#9aa6b5" />
            <rect x="266" y="38" width="10" height="32" rx="3" fill="#9aa6b5" />
          </g>
          <path
            d="M286 112 L286 58"
            stroke="#f5a623"
            strokeWidth="3.5"
            strokeDasharray="6 5"
            markerEnd={`url(#arrow-${archetype})`}
          />
        </g>
      )

    case 'horizontal_pull':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <rect x="108" y="180" width="134" height="12" rx="4" fill="#3a4351" />
          <line x1="126" y1="192" x2="126" y2="236" stroke="#4f5b6d" strokeWidth="7" />
          <line x1="224" y1="192" x2="224" y2="236" stroke="#4f5b6d" strokeWidth="7" />
          <rect x="292" y="76" width="18" height="160" rx="4" fill="#3a4351" />
          <circle cx="290" cy="144" r="9" fill="#9aa6b5" />
          <circle cx="152" cy="94" r="14" fill="#dfe5ec" />
          <path d="M150 110 L146 172" stroke="#dfe5ec" strokeWidth="20" />
          <path d="M150 172 L248 166" stroke="#dfe5ec" strokeWidth="14" />
          <path d="M142 118 L140 156" stroke="#f5a623" strokeWidth="12" className={pulse} />
          <g className={pull}>
            <line x1="290" y1="144" x2="208" y2="144" stroke="#9aa6b5" strokeWidth="3" />
            <path d="M154 118 L184 148 L210 144" fill="none" stroke="#dfe5ec" strokeWidth="10" />
          </g>
          <path
            d="M254 120 L198 120"
            stroke="#f5a623"
            strokeWidth="3.5"
            strokeDasharray="6 5"
            markerEnd={`url(#arrow-${archetype})`}
          />
        </g>
      )

    case 'vertical_pull':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <line x1="108" y1="44" x2="292" y2="44" stroke="#9aa6b5" strokeWidth="6" />
          <g className={bob}>
            <circle cx="200" cy="96" r="13" fill="#dfe5ec" />
            <path d="M200 112 L200 176" stroke="#dfe5ec" strokeWidth="20" />
            <path d="M192 176 L192 224" stroke="#dfe5ec" strokeWidth="12" />
            <path d="M208 176 L208 224" stroke="#dfe5ec" strokeWidth="12" />
            <g className={pulse}>
              <path d="M186 118 L192 152" stroke="#f5a623" strokeWidth="10" />
              <path d="M214 118 L208 152" stroke="#f5a623" strokeWidth="10" />
            </g>
            <path d="M186 116 L154 46" stroke="#dfe5ec" strokeWidth="10" />
            <path d="M214 116 L246 46" stroke="#dfe5ec" strokeWidth="10" />
          </g>
          <path
            d="M276 144 L276 82"
            stroke="#f5a623"
            strokeWidth="3.5"
            strokeDasharray="6 5"
            markerEnd={`url(#arrow-${archetype})`}
          />
        </g>
      )

    case 'lunge':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <g className={bob}>
            <circle cx="192" cy="64" r="14" fill="#dfe5ec" />
            <path d="M192 80 L192 140" stroke="#dfe5ec" strokeWidth="19" />
            <path d="M190 88 L190 144" stroke="#b9c3cf" strokeWidth="9" />
            <rect x="176" y="144" width="28" height="12" rx="4" fill="#9aa6b5" />
          </g>
          <path
            d="M196 142 L252 148 L252 232"
            fill="none"
            stroke="#f5a623"
            strokeWidth="14"
            className={pulse}
          />
          <path d="M252 232 L276 236" stroke="#dfe5ec" strokeWidth="9" />
          <path d="M186 142 L148 192 L116 228" fill="none" stroke="#dfe5ec" strokeWidth="13" />
          <path
            d="M286 168 L286 112"
            stroke="#f5a623"
            strokeWidth="3.5"
            strokeDasharray="6 5"
            markerEnd={`url(#arrow-${archetype})`}
          />
        </g>
      )

    case 'arm_curl':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <circle cx="188" cy="66" r="14" fill="#dfe5ec" />
          <path d="M188 84 L188 156" stroke="#dfe5ec" strokeWidth="20" />
          <path d="M182 156 L178 232" stroke="#dfe5ec" strokeWidth="13" />
          <path d="M196 156 L202 232" stroke="#dfe5ec" strokeWidth="13" />
          <path d="M194 94 L196 138" stroke="#f5a623" strokeWidth="13" className={pulse} />
          <g className={curl}>
            <path d="M196 138 L236 106" stroke="#dfe5ec" strokeWidth="10" />
            <rect x="224" y="96" width="26" height="12" rx="4" fill="#9aa6b5" />
          </g>
          <path
            d="M248 164 C264 144, 264 114, 248 92"
            fill="none"
            stroke="#f5a623"
            strokeWidth="3.5"
            markerEnd={`url(#arrow-${archetype})`}
          />
        </g>
      )

    case 'tricep_ext':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <rect x="266" y="42" width="20" height="196" rx="4" fill="#3a4351" />
          <circle cx="152" cy="74" r="14" fill="#dfe5ec" />
          <path d="M152 92 L156 164" stroke="#dfe5ec" strokeWidth="20" />
          <path d="M150 164 L146 232" stroke="#dfe5ec" strokeWidth="13" />
          <path d="M162 164 L168 232" stroke="#dfe5ec" strokeWidth="13" />
          <path d="M162 100 L166 136" stroke="#f5a623" strokeWidth="12" className={pulse} />
          <g className={curl}>
            <line x1="266" y1="62" x2="216" y2="128" stroke="#9aa6b5" strokeWidth="3" />
            <path d="M166 136 L216 148" stroke="#dfe5ec" strokeWidth="10" />
          </g>
          <path
            d="M228 118 L228 176"
            stroke="#f5a623"
            strokeWidth="3.5"
            strokeDasharray="6 5"
            markerEnd={`url(#arrow-${archetype})`}
          />
        </g>
      )

    case 'core_plank':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <g className={bob}>
            <circle cx="116" cy="156" r="13" fill="#dfe5ec" />
            <path d="M132 164 L232 182 L308 228" fill="none" stroke="#dfe5ec" strokeWidth="17" />
            <ellipse
              cx="186"
              cy="176"
              rx="34"
              ry="10"
              transform="rotate(10 186 176)"
              fill="#f5a623"
              className={pulse}
            />
          </g>
          <path d="M132 168 L130 228 L158 232" fill="none" stroke="#dfe5ec" strokeWidth="10" />
          <line
            x1="126"
            y1="142"
            x2="310"
            y2="206"
            stroke="#27bf79"
            strokeWidth="2.5"
            strokeDasharray="5 5"
          />
        </g>
      )

    case 'leg_raise':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <line x1="120" y1="42" x2="220" y2="42" stroke="#9aa6b5" strokeWidth="6" />
          <path d="M152 94 L148 44" stroke="#dfe5ec" strokeWidth="9" />
          <path d="M174 94 L178 44" stroke="#dfe5ec" strokeWidth="9" />
          <circle cx="163" cy="76" r="13" fill="#dfe5ec" />
          <path d="M163 92 L163 148" stroke="#dfe5ec" strokeWidth="19" />
          <ellipse cx="166" cy="138" rx="12" ry="14" fill="#f5a623" className={pulse} />
          <path d="M166 150 L248 142" stroke="#dfe5ec" strokeWidth="14" className={curl} />
          <path
            d="M236 210 C254 196, 260 174, 254 152"
            fill="none"
            stroke="#f5a623"
            strokeWidth="3.5"
            markerEnd={`url(#arrow-${archetype})`}
          />
        </g>
      )
  }
}
