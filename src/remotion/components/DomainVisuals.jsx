import React from 'react';
import { Easing, interpolate } from 'remotion';

/**
 * Multi-layer Neural Network visualizer with animated signal propagation.
 */
export const NeuralNetVisualizer = ({ actor, box, beats = [], frame = 0 }) => {
  const layers = actor.data?.layers || [
    { name: 'Input', nodes: ['x₁', 'x₂'] },
    { name: 'Hidden', nodes: ['h₁', 'h₂', 'h₃'] },
    { name: 'Output', nodes: ['ŷ'] },
  ];
  const w = box.width;
  const h = box.height;
  const padX = 76;
  const padY = 48;
  const usableW = Math.max(100, w - padX * 2);
  const usableH = Math.max(100, h - padY * 2 - 24);

  const flowBeat = beats.find(
    (b) => (b.targets || []).some((t) => String(t).startsWith(actor.id)) && b.action === 'flow' && frame >= b.startFrame
  );
  const flowP = flowBeat
    ? interpolate(frame, [flowBeat.startFrame, flowBeat.endFrame], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
    : -1;

  const nodeCoords = layers.map((layer, lIdx) => {
    const lx = layers.length === 1 ? w / 2 : padX + (lIdx / (layers.length - 1)) * usableW;
    const nodes = layer.nodes || [];
    return nodes.map((label, nIdx) => {
      const ly = nodes.length === 1 ? padY + usableH / 2 : padY + (nIdx / (nodes.length - 1)) * usableH;
      return { x: lx, y: ly, label, lIdx, nIdx };
    });
  });

  const activeLayerIdx = flowP >= 0 ? Math.min(layers.length - 1, Math.floor(flowP * layers.length)) : -1;

  return (
    <div style={{ width: w, height: h, backgroundColor: '#ffffff', border: '3px solid #1e293b', borderRadius: 16, boxShadow: '4px 4px 0px #cbd5e1' }}>
      <svg width={w} height={h}>
        <text x={w / 2} y={28} textAnchor="middle" fill="#1e293b" fontSize="24" fontWeight="800" fontFamily="Comic Sans MS, Segoe Print, cursive, sans-serif">
          {actor.label || 'Neural Network'}
        </text>
        {/* Connections */}
        {nodeCoords.slice(0, -1).map((layer, lIdx) =>
          layer.map((src) =>
            nodeCoords[lIdx + 1].map((dst, dIdx) => {
              const isActive = activeLayerIdx === lIdx;
              return (
                <line
                  key={`${lIdx}-${src.nIdx}-${dIdx}`}
                  x1={src.x}
                  y1={src.y}
                  x2={dst.x}
                  y2={dst.y}
                  stroke={isActive ? '#2563eb' : '#cbd5e1'}
                  strokeWidth={isActive ? 3.5 : 2}
                />
              );
            })
          )
        )}
        {/* Neurons */}
        {nodeCoords.map((layer, lIdx) => (
          <g key={lIdx}>
            <text x={layer[0]?.x || 0} y={h - 14} textAnchor="middle" fill="#475569" fontSize="18" fontWeight="700">
              {layers[lIdx]?.name || `L${lIdx + 1}`}
            </text>
            {layer.map((n) => {
              const isActive = activeLayerIdx === lIdx;
              return (
                <g key={`${lIdx}-${n.nIdx}`}>
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={22}
                    fill={isActive ? '#fef08a' : lIdx === 0 ? '#dbeafe' : lIdx === layers.length - 1 ? '#bbf7d0' : '#fed7aa'}
                    stroke={isActive ? '#d97706' : '#1e293b'}
                    strokeWidth={isActive ? 4.5 : 3}
                  />
                  <text x={n.x} y={n.y + 6} textAnchor="middle" fill="#0f172a" fontSize="18" fontWeight="800">
                    {n.label}
                  </text>
                </g>
              );
            })}
          </g>
        ))}
      </svg>
    </div>
  );
};

/**
 * OS Ready Queue visualizer supporting moving processes out to CPU.
 */
export const ProcessQueueVisualizer = ({ actor, box, beats = [], frame = 0 }) => {
  const items = actor.data?.items || ['P1', 'P2', 'P3'];
  const moveBeat = beats.find((b) => b.action === 'move' && frame >= b.startFrame);
  const moveP = moveBeat
    ? interpolate(frame, [moveBeat.startFrame, moveBeat.endFrame], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.inOut(Easing.cubic),
      })
    : 0;

  return (
    <div style={{ width: box.width, height: box.height, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontSize: 28, fontWeight: 800, color: '#1e293b', marginBottom: 10, fontFamily: '"Comic Sans MS", "Segoe Print", cursive, sans-serif' }}>
        {actor.label || 'Ready Queue'}
      </div>
      <div style={{ display: 'flex', gap: 12, padding: 14, border: '3px solid #1e293b', borderRadius: 14, backgroundColor: '#ffffff', boxShadow: '4px 4px 0px #cbd5e1' }}>
        {items.map((item, idx) => {
          const isMoving = idx === 0 && moveBeat;
          const tx = isMoving ? 240 * moveP : 0;
          const op = isMoving ? interpolate(moveP, [0, 0.85, 1], [1, 1, 0]) : 1;
          return (
            <div
              key={item}
              style={{
                width: 78,
                height: 62,
                borderRadius: 10,
                backgroundColor: isMoving ? '#fef08a' : '#dbeafe',
                border: `3px solid ${isMoving ? '#d97706' : '#1d4ed8'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 26,
                fontWeight: 800,
                color: '#0f172a',
                transform: `translateX(${tx}px)`,
                opacity: op,
                fontFamily: '"Comic Sans MS", "Segoe Print", cursive, sans-serif',
              }}
            >
              {item}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Database Table visualizer with Primary Key (PK) and Foreign Key (FK) badges.
 */
export const DatabaseTableVisualizer = ({ actor, box, highlightKey = false }) => {
  const tableName = actor.data?.tableName || actor.label || 'Table';
  const columns = actor.data?.columns || [];
  const rows = actor.data?.rows || [];

  return (
    <div style={{ width: box.width, backgroundColor: '#ffffff', border: '3px solid #1e293b', borderRadius: 14, overflow: 'hidden', boxShadow: '4px 4px 0px #cbd5e1', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div style={{ backgroundColor: '#1e293b', color: '#ffffff', padding: '8px 14px', fontSize: 22, fontWeight: 800 }}>
        {tableName}
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ backgroundColor: '#e2e8f0' }}>
            {columns.map((col, idx) => {
              const isKey = col.key === 'PK' || col.key === 'FK';
              return (
                <th
                  key={idx}
                  style={{
                    padding: '8px 12px',
                    fontSize: 19,
                    fontWeight: 800,
                    textAlign: 'left',
                    backgroundColor: isKey && highlightKey ? '#fef08a' : undefined,
                    color: '#0f172a',
                    borderBottom: '2px solid #94a3b8',
                  }}
                >
                  {col.name}{' '}
                  {col.key ? (
                    <span style={{ fontSize: 14, padding: '2px 6px', borderRadius: 6, backgroundColor: col.key === 'PK' ? '#dbeafe' : '#fed7aa', color: col.key === 'PK' ? '#1d4ed8' : '#c2410c' }}>
                      {col.key}
                    </span>
                  ) : null}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 4).map((r, rIdx) => (
            <tr key={rIdx} style={{ borderBottom: '1px solid #cbd5e1' }}>
              {r.map((cell, cIdx) => (
                <td key={cIdx} style={{ padding: '7px 12px', fontSize: 18, fontWeight: 600, color: '#1e293b' }}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
