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
 * Hand-drawn whiteboard SVG icons with layered parts for independent animation
 * (e.g., tree roots/trunk/branches/canopy) and explicit labeled-shape fallback.
 */
export const WhiteboardIcon = ({
  icon,
  label,
  color = 'navy',
  width = 200,
  height = 140,
  flipX = false,
  drawProgress = 1,
  growthProgress = 1,
  showInternalParts = false,
}) => {
  const { stroke, fill } = resolvePalette(color);
  const key = String(icon || label || '').toLowerCase();

  const renderSvgContent = () => {
    if (key.includes('tree')) {
      const trunkP = Math.min(1, growthProgress * 2.2);
      const branchP = Math.max(0, Math.min(1, (growthProgress - 0.3) * 2.2));
      const canopyP = Math.max(0, Math.min(1, (growthProgress - 0.55) * 2.2));
      return (
        <g>
          {/* Roots */}
          <path d="M 100 112 Q 82 120 66 124" fill="none" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" opacity={trunkP} />
          <path d="M 100 112 Q 118 120 134 124" fill="none" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" opacity={trunkP} />
          <path d="M 100 112 L 100 125" fill="none" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" opacity={trunkP} />

          {/* Trunk (grows upward from ground y=112) */}
          <path
            d={`M 92 112 L 95 ${112 - 54 * trunkP} L 105 ${112 - 54 * trunkP} L 108 112 Z`}
            fill="#92400e"
            stroke="#451a03"
            strokeWidth="3"
          />

          {/* Internal xylem/water channel when photosynthesis / internal parts active */}
          {showInternalParts ? (
            <line x1="100" y1="112" x2="100" y2="54" stroke="#38bdf8" strokeWidth="3.5" strokeDasharray="5 4" />
          ) : null}

          {/* Branches */}
          <g opacity={branchP}>
            <path d="M 98 68 Q 76 54 62 46" fill="none" stroke="#451a03" strokeWidth="4" strokeLinecap="round" />
            <path d="M 102 68 Q 124 54 138 46" fill="none" stroke="#451a03" strokeWidth="4" strokeLinecap="round" />
            <path d="M 100 60 L 100 38" fill="none" stroke="#451a03" strokeWidth="3.5" strokeLinecap="round" />
          </g>

          {/* Leafy canopy */}
          <g transform={`translate(100, 42) scale(${canopyP}) translate(-100, -42)`} opacity={canopyP}>
            <circle cx="72" cy="46" r="24" fill="#86efac" stroke="#15803d" strokeWidth="3" />
            <circle cx="128" cy="46" r="24" fill="#86efac" stroke="#15803d" strokeWidth="3" />
            <circle cx="100" cy="30" r="28" fill="#4ade80" stroke="#15803d" strokeWidth="3.5" />
          </g>
        </g>
      );
    }

    if (key.includes('car') || key.includes('vehicle')) {
      return (
        <g transform={flipX ? 'translate(200, 0) scale(-1, 1)' : undefined}>
          <line x1="8" y1="108" x2="192" y2="108" stroke="#94a3b8" strokeWidth="3" strokeDasharray="8 6" />
          <path
            d="M 24 88 L 28 64 L 58 60 L 82 36 L 136 36 L 158 60 L 180 66 L 182 88 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path d="M 66 58 L 86 42 L 112 42 L 112 58 Z" fill="#ffffff" stroke={stroke} strokeWidth="2.8" />
          <path d="M 118 58 L 118 42 L 134 42 L 150 58 Z" fill="#ffffff" stroke={stroke} strokeWidth="2.8" />
          <circle cx="175" cy="72" r="5" fill="#fef08a" stroke={stroke} strokeWidth="2.5" />
          <circle cx="58" cy="90" r="16" fill="#334155" stroke={stroke} strokeWidth="3.5" />
          <circle cx="58" cy="90" r="6" fill="#e2e8f0" />
          <circle cx="146" cy="90" r="16" fill="#334155" stroke={stroke} strokeWidth="3.5" />
          <circle cx="146" cy="90" r="6" fill="#e2e8f0" />
        </g>
      );
    }

    if (key.includes('client') || key.includes('laptop') || key.includes('browser')) {
      return (
        <g>
          <rect x="44" y="22" width="112" height="72" rx="8" fill={fill} stroke={stroke} strokeWidth="4" />
          <rect x="54" y="32" width="92" height="52" rx="3" fill="#ffffff" stroke={stroke} strokeWidth="2.5" />
          <path d="M 28 96 L 172 96 L 184 112 L 16 112 Z" fill="#cbd5e1" stroke={stroke} strokeWidth="3.5" strokeLinejoin="round" />
        </g>
      );
    }

    if (key.includes('server') || key.includes('database')) {
      return (
        <g>
          <rect x="44" y="16" width="112" height="30" rx="6" fill={fill} stroke={stroke} strokeWidth="3.5" />
          <rect x="44" y="52" width="112" height="30" rx="6" fill={fill} stroke={stroke} strokeWidth="3.5" />
          <rect x="44" y="88" width="112" height="30" rx="6" fill={fill} stroke={stroke} strokeWidth="3.5" />
          <circle cx="62" cy="31" r="4" fill="#22c55e" />
          <circle cx="62" cy="67" r="4" fill="#22c55e" />
          <circle cx="62" cy="103" r="4" fill="#f59e0b" />
          <line x1="80" y1="31" x2="140" y2="31" stroke={stroke} strokeWidth="3" />
          <line x1="80" y1="67" x2="140" y2="67" stroke={stroke} strokeWidth="3" />
          <line x1="80" y1="103" x2="140" y2="103" stroke={stroke} strokeWidth="3" />
        </g>
      );
    }

    if (key.includes('person') || key.includes('user')) {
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

    if (key.includes('planet') || key.includes('earth')) {
      return (
        <g>
          <circle cx="100" cy="64" r="42" fill={fill} stroke={stroke} strokeWidth="4" />
          <ellipse cx="100" cy="64" rx="58" ry="14" fill="none" stroke={stroke} strokeWidth="3" transform="rotate(-18 100 64)" />
        </g>
      );
    }

    if (key.includes('cloud')) {
      return (
        <path
          d="M 54 96 L 148 96 C 166 96 176 82 174 68 C 172 54 160 46 148 48 C 142 30 124 22 106 26 C 90 28 78 40 74 54 C 54 54 40 68 42 82 C 44 90 48 96 54 96 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="4"
        />
      );
    }

    if (key.includes('gear')) {
      return (
        <g>
          <circle cx="100" cy="64" r="28" fill={fill} stroke={stroke} strokeWidth="4" />
          <circle cx="100" cy="64" r="11" fill="#ffffff" stroke={stroke} strokeWidth="3" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <rect
              key={deg}
              x="95"
              y="22"
              width="10"
              height="14"
              rx="2"
              fill={fill}
              stroke={stroke}
              strokeWidth="3"
              transform={`rotate(${deg} 100 64)`}
            />
          ))}
        </g>
      );
    }

    // Explicit labeled-shape fallback (never unlabeled)
    return (
      <rect x="16" y="20" width="168" height="88" rx="14" fill={fill} stroke={stroke} strokeWidth="4" strokeDasharray="8 4" />
    );
  };

  const clipW = Math.max(0, Math.min(1, drawProgress)) * 200;
  const clipId = `clip-${(icon || label || 'shape').replace(/[^a-z0-9]/gi, '')}-${flipX ? 'f' : 'n'}`;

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
          <clipPath id={clipId}>
            <rect x="0" y="0" width={clipW} height="130" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>{renderSvgContent()}</g>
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
