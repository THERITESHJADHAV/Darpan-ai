import React from 'react';
import { PALETTE } from '../../lib/storyboard/registry';

export function resolvePalette(colorName) {
  return PALETTE[colorName] || PALETTE.navy;
}

export const ShapeRenderer = ({ actor, box, drawProgress = 1 }) => {
  const { stroke, fill } = resolvePalette(actor.style?.color || 'navy');
  const shapeType = actor.data?.shapeType || 'rect';
  const clipW = Math.max(0, Math.min(1, drawProgress)) * 240;

  return (
    <div style={{ width: box.width, height: box.height, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <svg viewBox="0 0 220 140" width={box.width} height={box.height * 0.78} style={{ overflow: 'visible', filter: 'url(#sketchy-ink)' }}>
        <defs>
          <clipPath id={`shape-clip-${actor.id}`}>
            <rect x="0" y="0" width={clipW} height="150" />
          </clipPath>
        </defs>
        <g clipPath={`url(#shape-clip-${actor.id})`}>
          {shapeType === 'circle' ? (
            <circle cx="110" cy="70" r="52" fill={fill} stroke={stroke} strokeWidth="4" />
          ) : shapeType === 'right-triangle' ? (
            <g>
              <polygon points="45,22 45,118 175,118" fill={fill} stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
              <polyline points="45,100 63,100 63,118" fill="none" stroke={stroke} strokeWidth="3" />
              <text x="26" y="74" fill={stroke} fontSize="22" fontWeight="800">a</text>
              <text x="110" y="136" fill={stroke} fontSize="22" fontWeight="800">b</text>
              <text x="120" y="64" fill="#dc2626" fontSize="22" fontWeight="800">c</text>
            </g>
          ) : shapeType === 'triangle' ? (
            <polygon points="110,14 182,122 38,122" fill={fill} stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
          ) : shapeType === 'diamond' ? (
            <polygon points="110,12 184,70 110,128 36,70" fill={fill} stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
          ) : (
            <rect x="22" y="22" width="176" height="94" rx="12" fill={fill} stroke={stroke} strokeWidth="4" />
          )}
        </g>
      </svg>
      {actor.label ? (
        <div style={{ marginTop: 4, fontSize: 32, fontWeight: 700, color: stroke, fontFamily: '"Comic Sans MS", "Segoe Print", cursive, sans-serif', textAlign: 'center', opacity: drawProgress > 0.25 ? 1 : 0 }}>
          {actor.label}
        </div>
      ) : null}
    </div>
  );
};

export const WhiteboardIcon = ({
  icon,
  label,
  color = 'navy',
  width = 210,
  height = 145,
  flipX = false,
  drawProgress = 1,
  growthProgress = 1,
  partProgress = null,
  highlightedPart = null,
  showInternalParts = false,
}) => {
  const { stroke, fill } = resolvePalette(color);
  const key = String(icon || '').toLowerCase().trim();

  const renderSvgContent = () => {
    switch (key) {
      case 'cpu':
      case 'microchip':
        return (
          <g>
            {[45, 70, 95, 120, 145].map((x) => (
              <g key={x}>
                <line x1={x} y1="14" x2={x} y2="28" stroke={stroke} strokeWidth="4" />
                <line x1={x} y1="100" x2={x} y2="114" stroke={stroke} strokeWidth="4" />
              </g>
            ))}
            {[42, 64, 86].map((y) => (
              <g key={y}>
                <line x1="28" y1={y} x2="44" y2={y} stroke={stroke} strokeWidth="4" />
                <line x1="156" y1={y} x2="172" y2={y} stroke={stroke} strokeWidth="4" />
              </g>
            ))}
            <rect x="44" y="28" width="112" height="72" rx="8" fill={fill} stroke={stroke} strokeWidth="4" />
            <rect x="64" y="42" width="72" height="44" rx="4" fill="#ffffff" stroke={stroke} strokeWidth="3" />
            <text x="100" y="71" textAnchor="middle" fill={stroke} fontSize="20" fontWeight="800">CPU</text>
          </g>
        );
      case 'ram':
        return (
          <g>
            <rect x="20" y="34" width="160" height="54" rx="6" fill={fill} stroke={stroke} strokeWidth="4" />
            {[36, 72, 108, 144].map((x) => (
              <rect key={x} x={x} y="44" width="22" height="30" rx="3" fill="#334155" stroke={stroke} strokeWidth="2" />
            ))}
            <rect x="30" y="88" width="140" height="10" fill="#f59e0b" stroke={stroke} strokeWidth="2" />
          </g>
        );
      case 'hard-disk':
        return (
          <g>
            <rect x="44" y="14" width="112" height="100" rx="10" fill={fill} stroke={stroke} strokeWidth="4" />
            <circle cx="100" cy="58" r="32" fill="#ffffff" stroke={stroke} strokeWidth="3.5" />
            <circle cx="100" cy="58" r="9" fill={stroke} />
            <line x1="136" y1="96" x2="106" y2="66" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
          </g>
        );
      case 'computer':
      case 'laptop':
      case 'client':
      case 'os':
        return (
          <g>
            <rect x="42" y="20" width="116" height="72" rx="8" fill={fill} stroke={stroke} strokeWidth="4" />
            <rect x="52" y="30" width="96" height="52" rx="3" fill="#ffffff" stroke={stroke} strokeWidth="2.5" />
            <path d="M 28 96 L 172 96 L 184 112 L 16 112 Z" fill="#cbd5e1" stroke={stroke} strokeWidth="3.5" strokeLinejoin="round" />
          </g>
        );
      case 'mobile':
        return (
          <g>
            <rect x="70" y="12" width="60" height="104" rx="10" fill={fill} stroke={stroke} strokeWidth="4" />
            <rect x="78" y="24" width="44" height="74" rx="3" fill="#ffffff" stroke={stroke} strokeWidth="2" />
            <circle cx="100" cy="106" r="4" fill={stroke} />
          </g>
        );
      case 'server':
      case 'database':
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
      case 'router':
        return (
          <g>
            <line x1="64" y1="20" x2="64" y2="54" stroke={stroke} strokeWidth="4" strokeLinecap="round" />
            <line x1="136" y1="20" x2="136" y2="54" stroke={stroke} strokeWidth="4" strokeLinecap="round" />
            <rect x="34" y="54" width="132" height="44" rx="10" fill={fill} stroke={stroke} strokeWidth="4" />
            <circle cx="62" cy="76" r="5" fill="#22c55e" />
            <circle cx="84" cy="76" r="5" fill="#22c55e" />
            <circle cx="106" cy="76" r="5" fill="#f59e0b" />
          </g>
        );
      case 'cloud':
        return (
          <path d="M 54 96 L 148 96 C 166 96 176 82 174 68 C 172 54 160 46 148 48 C 142 30 124 22 106 26 C 90 28 78 40 74 54 C 54 54 40 68 42 82 C 44 90 48 96 54 96 Z" fill={fill} stroke={stroke} strokeWidth="4" />
        );
      case 'file':
      case 'document':
        return (
          <g>
            <path d="M 58 14 L 122 14 L 144 36 L 144 114 L 58 114 Z" fill={fill} stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
            <polyline points="122,14 122,36 144,36" fill="#ffffff" stroke={stroke} strokeWidth="3" />
            <line x1="74" y1="54" x2="128" y2="54" stroke={stroke} strokeWidth="3" />
            <line x1="74" y1="74" x2="128" y2="74" stroke={stroke} strokeWidth="3" />
            <line x1="74" y1="94" x2="110" y2="94" stroke={stroke} strokeWidth="3" />
          </g>
        );
      case 'folder':
        return (
          <path d="M 30 34 L 76 34 L 88 46 L 170 46 L 170 106 L 30 106 Z" fill={fill} stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
        );
      case 'app':
      case 'packet':
        return (
          <g>
            <rect x="46" y="24" width="108" height="80" rx="10" fill={fill} stroke={stroke} strokeWidth="4" />
            <line x1="46" y1="46" x2="154" y2="46" stroke={stroke} strokeWidth="3" />
            <circle cx="62" cy="35" r="4" fill="#ef4444" />
            <circle cx="76" cy="35" r="4" fill="#f59e0b" />
            <circle cx="90" cy="35" r="4" fill="#22c55e" />
          </g>
        );
      case 'cell':
      case 'animal-cell':
      case 'plant-cell':
        return (
          <g>
            {key === 'plant-cell' ? (
              <rect x="34" y="16" width="132" height="96" rx="18" fill={fill} stroke={stroke} strokeWidth="5" />
            ) : (
              <ellipse cx="100" cy="64" rx="68" ry="48" fill={fill} stroke={stroke} strokeWidth="4" />
            )}
            {/* Nucleus */}
            <circle cx="96" cy="62" r="20" fill="#e9d5ff" stroke={highlightedPart === 'nucleus' ? '#f59e0b' : '#7e22ce'} strokeWidth="3.5" />
            <circle cx="96" cy="62" r="7" fill="#7e22ce" />
            {/* Mitochondria */}
            <ellipse cx="56" cy="50" rx="13" ry="7" fill="#fed7aa" stroke={highlightedPart === 'mitochondria' ? '#f59e0b' : '#c2410c'} strokeWidth="2.5" transform="rotate(-25 56 50)" />
            <ellipse cx="140" cy="78" rx="14" ry="7" fill="#fed7aa" stroke={highlightedPart === 'mitochondria' ? '#f59e0b' : '#c2410c'} strokeWidth="2.5" transform="rotate(20 140 78)" />
            {/* Ribosomes / Vacuole */}
            <circle cx="136" cy="44" r="9" fill="#bfdbfe" stroke="#1d4ed8" strokeWidth="2.5" />
            <circle cx="62" cy="84" r="4" fill={stroke} />
            <circle cx="74" cy="92" r="4" fill={stroke} />
          </g>
        );
      case 'brain':
        return (
          <g>
            <path d="M 100 22 C 62 22 44 46 48 72 C 44 92 64 106 86 102 C 94 108 106 108 114 102 C 136 106 156 92 152 72 C 156 46 138 22 100 22 Z" fill={fill} stroke={stroke} strokeWidth="4" />
            <path d="M 100 24 L 100 104" stroke={stroke} strokeWidth="3" />
            <path d="M 64 54 Q 80 44 92 56 M 108 56 Q 120 44 136 54 M 64 78 Q 80 70 92 82 M 108 82 Q 120 70 136 78" fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
          </g>
        );
      case 'heart':
        return (
          <path d="M 100 106 C 60 80 40 58 42 38 C 44 20 66 16 82 28 C 90 34 96 42 100 48 C 104 42 110 34 118 28 C 134 16 156 20 158 38 C 160 58 140 80 100 106 Z" fill="#fecaca" stroke="#b91c1c" strokeWidth="4" />
        );
      case 'lungs':
        return (
          <g>
            <line x1="100" y1="16" x2="100" y2="54" stroke={stroke} strokeWidth="5" />
            <path d="M 94 44 C 66 44 48 68 50 104 C 68 110 92 104 94 94 Z" fill="#fecaca" stroke="#b91c1c" strokeWidth="4" />
            <path d="M 106 44 C 134 44 152 68 150 104 C 132 110 108 104 106 94 Z" fill="#fecaca" stroke="#b91c1c" strokeWidth="4" />
          </g>
        );
      case 'dna':
        return (
          <g>
            <path d="M 68 16 Q 132 40 68 64 Q 132 88 68 112" fill="none" stroke="#1d4ed8" strokeWidth="4.5" />
            <path d="M 132 16 Q 68 40 132 64 Q 68 88 132 112" fill="none" stroke="#b91c1c" strokeWidth="4.5" />
            {[28, 46, 82, 100].map((y) => (
              <line key={y} x1="78" y1={y} x2="122" y2={y} stroke="#15803d" strokeWidth="3.5" />
            ))}
          </g>
        );
      case 'atom':
        return (
          <g>
            <circle cx="100" cy="64" r="12" fill="#fca5a5" stroke="#b91c1c" strokeWidth="3.5" />
            <ellipse cx="100" cy="64" rx="54" ry="18" fill="none" stroke={stroke} strokeWidth="3" transform="rotate(30 100 64)" />
            <ellipse cx="100" cy="64" rx="54" ry="18" fill="none" stroke={stroke} strokeWidth="3" transform="rotate(-30 100 64)" />
            <ellipse cx="100" cy="64" rx="54" ry="18" fill="none" stroke={stroke} strokeWidth="3" transform="rotate(90 100 64)" />
          </g>
        );
      case 'molecule':
        return (
          <g>
            <line x1="60" y1="76" x2="100" y2="42" stroke={stroke} strokeWidth="4" />
            <line x1="140" y1="76" x2="100" y2="42" stroke={stroke} strokeWidth="4" />
            <circle cx="100" cy="42" r="18" fill="#fecaca" stroke="#b91c1c" strokeWidth="3.5" />
            <circle cx="60" cy="76" r="13" fill="#bfdbfe" stroke="#1d4ed8" strokeWidth="3.5" />
            <circle cx="140" cy="76" r="13" fill="#bfdbfe" stroke="#1d4ed8" strokeWidth="3.5" />
          </g>
        );
      case 'solar-system':
      case 'planet':
        return (
          <g>
            <circle cx="100" cy="64" r="24" fill="#fef08a" stroke="#d97706" strokeWidth="3.5" />
            <ellipse cx="100" cy="64" rx="56" ry="20" fill="none" stroke={stroke} strokeWidth="2.5" strokeDasharray="6 4" />
            <circle cx="152" cy="60" r="10" fill="#93c5fd" stroke="#1d4ed8" strokeWidth="3" />
          </g>
        );
      case 'battery':
        return (
          <g>
            <rect x="40" y="38" width="112" height="52" rx="8" fill={fill} stroke={stroke} strokeWidth="4" />
            <rect x="152" y="52" width="10" height="24" rx="2" fill={stroke} />
            <line x1="66" y1="54" x2="66" y2="74" stroke="#15803d" strokeWidth="4" />
            <line x1="56" y1="64" x2="76" y2="64" stroke="#15803d" strokeWidth="4" />
            <line x1="120" y1="64" x2="138" y2="64" stroke="#b91c1c" strokeWidth="4" />
          </g>
        );
      case 'circuit':
        return (
          <g>
            <rect x="44" y="28" width="112" height="72" fill="none" stroke={stroke} strokeWidth="4" />
            <circle cx="100" cy="28" r="10" fill="#fef08a" stroke="#d97706" strokeWidth="3" />
            <polyline points="74,100 84,90 94,110 104,90 114,110 124,100" fill="none" stroke="#dc2626" strokeWidth="3.5" />
          </g>
        );
      case 'magnet':
        return (
          <g>
            <path d="M 64 24 L 64 74 A 36 36 0 0 0 136 74 L 136 24" fill="none" stroke="#dc2626" strokeWidth="18" strokeLinecap="butt" />
            <rect x="55" y="20" width="18" height="16" fill="#cbd5e1" stroke={stroke} strokeWidth="2.5" />
            <rect x="127" y="20" width="18" height="16" fill="#cbd5e1" stroke={stroke} strokeWidth="2.5" />
          </g>
        );
      case 'microscope':
        return (
          <g>
            <line x1="88" y1="20" x2="112" y2="68" stroke={stroke} strokeWidth="10" strokeLinecap="round" />
            <path d="M 104 42 C 138 42 140 94 106 102" fill="none" stroke={stroke} strokeWidth="5" />
            <line x1="56" y1="106" x2="144" y2="106" stroke={stroke} strokeWidth="6" strokeLinecap="round" />
            <line x1="68" y1="84" x2="112" y2="84" stroke={stroke} strokeWidth="4" />
          </g>
        );
      case 'tree': {
        const rootsP = partProgress?.roots ?? Math.min(1, growthProgress * 3.0);
        const trunkP = partProgress?.trunk ?? Math.min(1, growthProgress * 2.2);
        const branchP = partProgress?.branches ?? Math.max(0, Math.min(1, (growthProgress - 0.3) * 2.2));
        const canopyP = partProgress?.canopy ?? Math.max(0, Math.min(1, (growthProgress - 0.55) * 2.2));
        const xylemP = partProgress?.xylem ?? (showInternalParts ? 1 : 0);
        return (
          <g>
            <g opacity={rootsP}>
              <path d="M 100 112 Q 82 120 64 126" fill="none" stroke={highlightedPart === 'roots' ? '#f59e0b' : '#78350f'} strokeWidth="3.5" strokeLinecap="round" />
              <path d="M 100 112 Q 118 120 136 126" fill="none" stroke={highlightedPart === 'roots' ? '#f59e0b' : '#78350f'} strokeWidth="3.5" strokeLinecap="round" />
              <path d="M 100 112 L 100 126" fill="none" stroke={highlightedPart === 'roots' ? '#f59e0b' : '#78350f'} strokeWidth="3.5" strokeLinecap="round" />
            </g>
            <path d={`M 91 112 L 95 ${112 - 56 * trunkP} L 105 ${112 - 56 * trunkP} L 109 112 Z`} fill="#92400e" stroke="#451a03" strokeWidth="3" />
            {xylemP > 0.05 ? <line x1="100" y1="112" x2="100" y2="52" stroke="#0284c7" strokeWidth="4" strokeDasharray="5 4" opacity={xylemP} /> : null}
            <g opacity={branchP}>
              <path d="M 98 68 Q 76 54 62 46" fill="none" stroke="#451a03" strokeWidth="4" strokeLinecap="round" />
              <path d="M 102 68 Q 124 54 138 46" fill="none" stroke="#451a03" strokeWidth="4" strokeLinecap="round" />
            </g>
            <g transform={`translate(100, 42) scale(${canopyP}) translate(-100, -42)`} opacity={canopyP}>
              <circle cx="72" cy="46" r="24" fill="#86efac" stroke="#15803d" strokeWidth="3" />
              <circle cx="128" cy="46" r="24" fill="#86efac" stroke="#15803d" strokeWidth="3" />
              <circle cx="100" cy="30" r="28" fill="#4ade80" stroke="#15803d" strokeWidth="3.5" />
            </g>
          </g>
        );
      }
      case 'sun':
        return (
          <g>
            <circle cx="100" cy="65" r="30" fill="#fef08a" stroke="#d97706" strokeWidth="4" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <line key={deg} x1="100" y1="22" x2="100" y2="8" stroke="#d97706" strokeWidth="4" strokeLinecap="round" transform={`rotate(${deg} 100 65)`} />
            ))}
          </g>
        );
      case 'leaf':
      case 'plant':
        return (
          <g>
            <path d="M 42 104 C 44 40, 114 20, 160 28 C 154 78, 110 112, 42 104 Z" fill={fill} stroke={stroke} strokeWidth="4" />
            <path d="M 42 104 Q 98 68 152 34" fill="none" stroke={stroke} strokeWidth="3" />
          </g>
        );
      case 'car':
        return (
          <g transform={flipX ? 'translate(200, 0) scale(-1, 1)' : undefined}>
            <line x1="8" y1="108" x2="192" y2="108" stroke="#94a3b8" strokeWidth="3" strokeDasharray="8 6" />
            <path d="M 24 88 L 28 64 L 58 60 L 82 36 L 136 36 L 158 60 L 180 66 L 182 88 Z" fill={fill} stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
            <path d="M 66 58 L 86 42 L 112 42 L 112 58 Z" fill="#ffffff" stroke={stroke} strokeWidth="2.8" />
            <path d="M 118 58 L 118 42 L 134 42 L 150 58 Z" fill="#ffffff" stroke={stroke} strokeWidth="2.8" />
            <circle cx="58" cy="90" r="16" fill="#334155" stroke={stroke} strokeWidth="3.5" />
            <circle cx="146" cy="90" r="16" fill="#334155" stroke={stroke} strokeWidth="3.5" />
          </g>
        );
      case 'person':
      case 'teacher':
      case 'student':
        return (
          <g>
            <circle cx="100" cy="38" r="22" fill={fill} stroke={stroke} strokeWidth="4" />
            <path d="M 52 114 C 52 76, 148 76, 148 114 Z" fill={fill} stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
          </g>
        );
      case 'book':
        return (
          <g>
            <path d="M 36 28 Q 68 20 100 32 Q 132 20 164 28 L 164 102 Q 132 94 100 106 Q 68 94 36 102 Z" fill={fill} stroke={stroke} strokeWidth="4" />
            <line x1="100" y1="32" x2="100" y2="106" stroke={stroke} strokeWidth="3.5" />
          </g>
        );
      case 'calendar':
        return (
          <g>
            <rect x="44" y="24" width="112" height="86" rx="8" fill="#ffffff" stroke={stroke} strokeWidth="4" />
            <rect x="44" y="24" width="112" height="24" rx="6" fill="#fecaca" stroke={stroke} strokeWidth="4" />
            <text x="100" y="90" textAnchor="middle" fill={stroke} fontSize="34" fontWeight="800">15</text>
          </g>
        );
      case 'clock':
        return (
          <g>
            <circle cx="100" cy="64" r="44" fill="#ffffff" stroke={stroke} strokeWidth="4" />
            <line x1="100" y1="64" x2="100" y2="34" stroke={stroke} strokeWidth="4" strokeLinecap="round" />
            <line x1="100" y1="64" x2="124" y2="64" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
          </g>
        );
      case 'factory':
      case 'building':
        return (
          <g>
            <path d="M 34 108 L 34 54 L 74 72 L 74 54 L 114 72 L 114 34 L 166 34 L 166 108 Z" fill={fill} stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
            <rect x="130" y="16" width="16" height="18" fill="#94a3b8" stroke={stroke} strokeWidth="3" />
          </g>
        );
      case 'money':
        return (
          <g>
            <circle cx="100" cy="64" r="42" fill="#fef08a" stroke="#b45309" strokeWidth="4" />
            <text x="100" y="76" textAnchor="middle" fill="#b45309" fontSize="42" fontWeight="800">$</text>
          </g>
        );
      case 'gear':
        return (
          <g>
            <circle cx="100" cy="64" r="28" fill={fill} stroke={stroke} strokeWidth="4" />
            <circle cx="100" cy="64" r="11" fill="#ffffff" stroke={stroke} strokeWidth="3" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <rect key={deg} x="95" y="22" width="10" height="14" rx="2" fill={fill} stroke={stroke} strokeWidth="3" transform={`rotate(${deg} 100 64)`} />
            ))}
          </g>
        );
      case 'lock':
        return (
          <g>
            <path d="M 74 54 L 74 38 A 26 26 0 0 1 126 38 L 126 54" fill="none" stroke={stroke} strokeWidth="6" />
            <rect x="58" y="54" width="84" height="54" rx="10" fill="#fef08a" stroke={stroke} strokeWidth="4" />
            <circle cx="100" cy="80" r="8" fill={stroke} />
          </g>
        );
      default:
        return null;
    }
  };

  const svgContent = renderSvgContent();
  if (!svgContent) {
    throw new Error(`Unsupported icon "${icon}" requested at render time.`);
  }

  const clipW = Math.max(0, Math.min(1, drawProgress)) * 200;
  const clipId = `clip-${key}-${flipX ? 'f' : 'n'}`;

  return (
    <div style={{ width, height, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <svg viewBox="0 0 200 128" width={width} height={height * 0.78} style={{ overflow: 'visible', filter: 'url(#sketchy-ink)' }}>
        <defs>
          <clipPath id={clipId}>
            <rect x="0" y="0" width={clipW} height="130" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>{svgContent}</g>
      </svg>
      {label ? (
        <div style={{ marginTop: 4, fontSize: 32, fontWeight: 700, color: stroke, fontFamily: '"Comic Sans MS", "Segoe Print", cursive, sans-serif', textAlign: 'center', lineHeight: 1.15, opacity: drawProgress > 0.25 ? 1 : 0 }}>
          {label}
        </div>
      ) : null}
    </div>
  );
};
