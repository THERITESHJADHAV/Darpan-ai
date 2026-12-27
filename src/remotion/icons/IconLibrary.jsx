import React from 'react';

const PALETTE = {
  navy: { stroke: '#1e293b', fill: '#dbeafe' },
  blue: { stroke: '#1d4ed8', fill: '#bfdbfe' },
  red: { stroke: '#b91c1c', fill: '#fecaca' },
  green: { stroke: '#15803d', fill: '#bbf7d0' },
  orange: { stroke: '#c2410c', fill: '#fed7aa' },
  purple: { stroke: '#7e22ce', fill: '#e9d5ff' },
  teal: { stroke: '#0f766e', fill: '#99f6e4' },
  black: { stroke: '#111827', fill: '#f3f4f6' },
};

export function resolvePalette(colorName) {
  return PALETTE[colorName] || PALETTE.navy;
}

/**
 * Hand-drawn whiteboard SVG icons. Falls back to a labeled sketchy shape if no icon matches.
 */
export const WhiteboardIcon = ({
  icon,
  label,
  color = 'navy',
  width = 200,
  height = 130,
  flipX = false,
  drawProgress = 1,
}) => {
  const { stroke, fill } = resolvePalette(color);
  const key = String(icon || label || '').toLowerCase();

  const renderSvgContent = () => {
    if (key.includes('car') || key.includes('vehicle')) {
      return (
        <g transform={flipX ? 'translate(200, 0) scale(-1, 1)' : undefined}>
          {/* Track / road line */}
          <line x1="8" y1="108" x2="192" y2="108" stroke="#94a3b8" strokeWidth="3" strokeDasharray="8 6" />
          {/* Car body */}
          <path
            d="M 24 88 L 28 64 L 58 60 L 82 36 L 136 36 L 158 60 L 180 66 L 182 88 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          {/* Windows */}
          <path d="M 66 58 L 86 42 L 112 42 L 112 58 Z" fill="#ffffff" stroke={stroke} strokeWidth="2.8" />
          <path d="M 118 58 L 118 42 L 134 42 L 150 58 Z" fill="#ffffff" stroke={stroke} strokeWidth="2.8" />
          {/* Headlight */}
          <circle cx="175" cy="72" r="5" fill="#fef08a" stroke={stroke} strokeWidth="2.5" />
          {/* Wheels */}
          <circle cx="58" cy="90" r="16" fill="#334155" stroke={stroke} strokeWidth="3.5" />
          <circle cx="58" cy="90" r="6" fill="#e2e8f0" />
          <circle cx="146" cy="90" r="16" fill="#334155" stroke={stroke} strokeWidth="3.5" />
          <circle cx="146" cy="90" r="6" fill="#e2e8f0" />
        </g>
      );
    }

    if (key.includes('server') || key.includes('database')) {
      return (
        <g>
          <rect x="44" y="18" width="112" height="30" rx="6" fill={fill} stroke={stroke} strokeWidth="3.5" />
          <rect x="44" y="54" width="112" height="30" rx="6" fill={fill} stroke={stroke} strokeWidth="3.5" />
          <rect x="44" y="90" width="112" height="30" rx="6" fill={fill} stroke={stroke} strokeWidth="3.5" />
          <circle cx="62" cy="33" r="4" fill="#22c55e" />
          <circle cx="62" cy="69" r="4" fill="#22c55e" />
          <circle cx="62" cy="105" r="4" fill="#f59e0b" />
          <line x1="80" y1="33" x2="140" y2="33" stroke={stroke} strokeWidth="3" />
          <line x1="80" y1="69" x2="140" y2="69" stroke={stroke} strokeWidth="3" />
          <line x1="80" y1="105" x2="140" y2="105" stroke={stroke} strokeWidth="3" />
        </g>
      );
    }

    if (key.includes('person') || key.includes('user') || key.includes('client')) {
      return (
        <g>
          <circle cx="100" cy="38" r="22" fill={fill} stroke={stroke} strokeWidth="4" />
          <path d="M 52 114 C 52 76, 148 76, 148 114 Z" fill={fill} stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
        </g>
      );
    }

    if (key.includes('sun')) {
      return (
        <g>
          <circle cx="100" cy="65" r="30" fill="#fef08a" stroke="#d97706" strokeWidth="4" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="100"
              y1="22"
              x2="100"
              y2="8"
              stroke="#d97706"
              strokeWidth="4"
              strokeLinecap="round"
              transform={`rotate(${deg} 100 65)`}
            />
          ))}
        </g>
      );
    }

    if (key.includes('leaf') || key.includes('plant')) {
      return (
        <g>
          <path d="M 42 104 C 44 40, 114 20, 160 28 C 154 78, 110 112, 42 104 Z" fill={fill} stroke={stroke} strokeWidth="4" />
          <path d="M 42 104 Q 98 68 152 34" fill="none" stroke={stroke} strokeWidth="3" />
        </g>
      );
    }

    // Default sketchy rounded box fallback
    return (
      <rect
        x="16"
        y="20"
        width="168"
        height="88"
        rx="14"
        fill={fill}
        stroke={stroke}
        strokeWidth="4"
      />
    );
  };

  const clipW = Math.max(0, Math.min(1, drawProgress)) * 200;

  return (
    <div
      style={{
        width,
        height,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg
        viewBox="0 0 200 128"
        width={width}
        height={height * 0.78}
        style={{ overflow: 'visible', filter: 'url(#sketchy-ink)' }}
      >
        <defs>
          <clipPath id={`clip-${icon || 'shape'}-${flipX ? 'f' : 'n'}`}>
            <rect x="0" y="0" width={clipW} height="130" />
          </clipPath>
        </defs>
        <g clipPath={`url(#clip-${icon || 'shape'}-${flipX ? 'f' : 'n'})`}>{renderSvgContent()}</g>
      </svg>
      {label ? (
        <div
          style={{
            marginTop: 4,
            fontSize: 32,
            fontWeight: 700,
            color: stroke,
            fontFamily: '"Comic Sans MS", "Segoe Print", "Bradley Hand", cursive, sans-serif',
            textAlign: 'center',
            lineHeight: 1.15,
            opacity: drawProgress > 0.25 ? 1 : 0,
          }}
        >
          {label}
        </div>
      ) : null}
    </div>
  );
};
