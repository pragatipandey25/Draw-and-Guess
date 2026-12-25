export function HomeDoodleWallpaper() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Seamless tiled white line-art drawing doodles */}
      <svg className="h-full w-full opacity-[0.13]" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern
            id="dg-doodle-tile"
            width="240"
            height="240"
            patternUnits="userSpaceOnUse"
          >
            {/* Pencil */}
            <g
              transform="translate(22 24) rotate(-28)"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="0" y="0" width="44" height="12" rx="3" />
              <path d="M44 0 L56 6 L44 12 Z" />
              <line x1="9" y1="0" x2="9" y2="12" />
            </g>

            {/* Paint palette */}
            <g
              transform="translate(132 20)"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M26 2 C11 2 2 12 2 24 C2 36 12 44 22 44 C26 44 28 41 28 38 C28 35 30 33 33 33 L39 33 C46 33 50 28 50 22 C50 11 40 2 26 2 Z" />
              <circle cx="15" cy="18" r="2.5" fill="#ffffff" />
              <circle cx="26" cy="12" r="2.5" fill="#ffffff" />
              <circle cx="38" cy="18" r="2.5" fill="#ffffff" />
              <circle cx="16" cy="30" r="2.5" fill="#ffffff" />
            </g>

            {/* Star */}
            <path
              d="M210 92 L215 104 L228 105 L218 113 L221 126 L210 119 L199 126 L202 113 L192 105 L205 104 Z"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />

            {/* Speech bubble */}
            <g
              transform="translate(26 116)"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 0 H40 A4 4 0 0 1 44 4 V24 A4 4 0 0 1 40 28 H16 L6 38 V28 H4 A4 4 0 0 1 0 24 V4 A4 4 0 0 1 4 0 Z" />
              <line x1="10" y1="10" x2="34" y2="10" />
              <line x1="10" y1="18" x2="26" y2="18" />
            </g>

            {/* Timer clock */}
            <g
              transform="translate(118 112)"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="20" cy="22" r="16" />
              <line x1="14" y1="2" x2="26" y2="2" />
              <line x1="20" y1="2" x2="20" y2="6" />
              <path d="M20 14 V22 L26 26" />
            </g>

            {/* Paper plane */}
            <path
              d="M34 214 L78 190 L58 228 L49 212 Z M49 212 L78 190"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Crown */}
            <path
              d="M128 212 L134 188 L149 200 L162 184 L175 200 L190 188 L196 212 Z"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />

            {/* Sparkle */}
            <path
              d="M106 60 Q106 72 118 72 Q106 72 106 84 Q106 72 94 72 Q106 72 106 60 Z"
              fill="#ffffff"
              opacity="0.7"
            />
            <circle cx="206" cy="40" r="4" fill="#ffffff" opacity="0.65" />
            <circle cx="96" cy="176" r="3.5" fill="#ffffff" opacity="0.65" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dg-doodle-tile)" />
      </svg>

      {/* Subtle ambient glow blobs for depth */}
      <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-cyan-300/25 blur-3xl" />
      <div className="absolute -right-24 top-16 h-96 w-96 rounded-full bg-violet-400/25 blur-3xl" />
      <div className="absolute bottom-12 left-1/4 h-80 w-80 rounded-full bg-amber-200/18 blur-3xl" />
    </div>
  )
}
