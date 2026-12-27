import React from 'react';
import { Easing, interpolate } from 'remotion';

export const ChartVisualizer = ({ actor, box, plotProgress = 1 }) => {
  const chartType = actor.data?.chartType || 'line';
  const labels = actor.data?.labels || [];
  const values = actor.data?.values || [];
  const w = box.width;
  const h = box.height;
  const padL = 68;
  const padR = 32;
  const padT = 46;
  const padB = 54;
  const innerW = Math.max(80, w - padL - padR);
  const innerH = Math.max(80, h - padT - padB);

  if (chartType === 'pie') {
    const total = values.reduce((s, v) => s + Math.max(0, v), 0) || 1;
    const colors = ['#93c5fd', '#86efac', '#fed7aa', '#e9d5ff', '#fecaca'];
    const cx = w * 0.36;
    const cy = h * 0.54;
    const r = Math.min(innerW, innerH) * 0.42;
    const slices = values.reduce((acc, v, i) => {
      const startAngle = i === 0 ? -Math.PI / 2 : acc[i - 1].endAngle;
      const sweep = (Math.max(0, v) / total) * Math.PI * 2 * Math.max(0.05, plotProgress);
      const endAngle = startAngle + sweep;
      const x1 = cx + Math.cos(startAngle) * r;
      const y1 = cy + Math.sin(startAngle) * r;
      const x2 = cx + Math.cos(endAngle) * r;
      const y2 = cy + Math.sin(endAngle) * r;
      const largeArc = sweep > Math.PI ? 1 : 0;
      acc.push({ d: `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`, endAngle });
      return acc;
    }, []);

    return (
      <div style={{ width: w, height: h, backgroundColor: '#ffffff', border: '3px solid #1e293b', borderRadius: 16, boxShadow: '4px 4px 0px #cbd5e1' }}>
        <svg width={w} height={h}>
          <text x={w / 2} y={30} textAnchor="middle" fill="#1e293b" fontSize="24" fontWeight="800">
            {actor.label}
          </text>
          {slices.map((s, i) => (
            <path key={i} d={s.d} fill={colors[i % colors.length]} stroke="#1e293b" strokeWidth="3" />
          ))}
          {labels.map((lbl, i) => (
            <g key={i} transform={`translate(${w * 0.68}, ${72 + i * 32})`}>
              <rect x="0" y="-14" width="18" height="18" rx="4" fill={colors[i % colors.length]} stroke="#1e293b" strokeWidth="2" />
              <text x="26" y="1" fill="#1e293b" fontSize="19" fontWeight="700">{`${lbl} (${values[i]})`}</text>
            </g>
          ))}
        </svg>
      </div>
    );
  }

  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(1, ...values);
  const range = maxVal - minVal || 1;
  const points = values.map((v, idx) => {
    const x = values.length === 1 ? padL + innerW / 2 : padL + (idx / (values.length - 1)) * innerW;
    const y = padT + innerH - ((v - minVal) / range) * innerH;
    return { x, y, v, label: labels[idx] ?? String(idx + 1) };
  });
  const clipW = padL + innerW * Math.max(0, Math.min(1, plotProgress)) + 24;

  return (
    <div style={{ width: w, height: h, backgroundColor: '#ffffff', border: '3px solid #1e293b', borderRadius: 16, boxShadow: '4px 4px 0px #cbd5e1' }}>
      <svg width={w} height={h} style={{ overflow: 'visible' }}>
        <defs>
          <clipPath id={`chart-clip-${actor.id}`}>
            <rect x="0" y="0" width={clipW} height={h} />
          </clipPath>
        </defs>
        <text x={w / 2} y={30} textAnchor="middle" fill="#1e293b" fontSize="26" fontWeight="800" fontFamily="Comic Sans MS, Segoe Print, cursive, sans-serif">
          {actor.label}
        </text>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const gy = padT + innerH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} y1={gy} x2={padL + innerW} y2={gy} stroke="#e2e8f0" strokeWidth="1.5" />
              <text x={padL - 10} y={gy + 6} textAnchor="end" fill="#64748b" fontSize="18" fontWeight="600">
                {Math.round(minVal + range * t)}
              </text>
            </g>
          );
        })}
        <line x1={padL} y1={padT} x2={padL} y2={padT + innerH} stroke="#1e293b" strokeWidth="3" />
        <line x1={padL} y1={padT + innerH} x2={padL + innerW} y2={padT + innerH} stroke="#1e293b" strokeWidth="3" />
        {chartType === 'bar' ? (
          <g>
            {points.map((pt, idx) => {
              const bw = Math.min(64, (innerW / Math.max(1, points.length)) * 0.62);
              const bx = padL + ((idx + 0.5) / points.length) * innerW - bw / 2;
              const barH = ((pt.v - minVal) / range) * innerH * Math.max(0, Math.min(1, plotProgress));
              const by = padT + innerH - barH;
              return (
                <g key={idx}>
                  <rect x={bx} y={by} width={bw} height={barH} rx="6" fill="#93c5fd" stroke="#1d4ed8" strokeWidth="3" />
                  <text x={bx + bw / 2} y={by - 8} textAnchor="middle" fill="#1d4ed8" fontSize="19" fontWeight="800">{pt.v}</text>
                  <text x={bx + bw / 2} y={padT + innerH + 26} textAnchor="middle" fill="#1e293b" fontSize="19" fontWeight="700">{pt.label}</text>
                </g>
              );
            })}
          </g>
        ) : (
          <g>
            <g clipPath={`url(#chart-clip-${actor.id})`}>
              {points.length >= 2 ? (
                <polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
              ) : null}
              {points.map((pt, idx) => (
                <g key={idx}>
                  <circle cx={pt.x} cy={pt.y} r="8" fill="#fef08a" stroke="#1d4ed8" strokeWidth="3.5" />
                  <text x={pt.x} y={pt.y - 14} textAnchor="middle" fill="#1d4ed8" fontSize="19" fontWeight="800">{pt.v}</text>
                </g>
              ))}
            </g>
            {points.map((pt, idx) => (
              <text key={idx} x={pt.x} y={padT + innerH + 26} textAnchor="middle" fill="#1e293b" fontSize="19" fontWeight="700">{pt.label}</text>
            ))}
          </g>
        )}
      </svg>
    </div>
  );
};

export const ArrayVisualizer = ({ actor, box, beats, frame }) => {
  const initialItems = (actor.data?.items || []).map((val, idx) => ({ uid: `item-${idx}`, val }));
  const order = initialItems.map((_, idx) => idx);
  let activeCompare = null;
  let activeSwap = null;

  for (const beat of (beats || []).filter((b) => (b.targets || []).includes(actor.id) && (b.action === 'compare' || b.action === 'swap'))) {
    const i = Number(beat.params?.indexA ?? 0);
    const j = Number(beat.params?.indexB ?? i + 1);
    if (i < 0 || j < 0 || i >= order.length || j >= order.length) continue;
    if (beat.action === 'compare' && frame >= beat.startFrame && frame <= beat.endFrame) activeCompare = [i, j];
    if (beat.action === 'swap') {
      if (frame > beat.endFrame) {
        [order[i], order[j]] = [order[j], order[i]];
      } else if (frame >= beat.startFrame && frame <= beat.endFrame) {
        activeSwap = {
          i,
          j,
          progress: interpolate(frame, [beat.startFrame, beat.endFrame], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) }),
        };
      }
    }
  }

  const n = Math.max(1, initialItems.length);
  const tileW = Math.min(96, Math.floor((box.width - 32) / n) - 14);
  const gap = 14;
  const startX = (box.width - (n * tileW + (n - 1) * gap)) / 2;

  return (
    <div style={{ width: box.width, height: box.height, position: 'relative' }}>
      {actor.label ? (
        <div style={{ textAlign: 'center', fontSize: 28, fontWeight: 800, color: '#1e293b', marginBottom: 8, fontFamily: '"Comic Sans MS", "Segoe Print", cursive, sans-serif' }}>
          {actor.label}
        </div>
      ) : null}
      {order.map((itemIdx, slotIdx) => {
        const item = initialItems[itemIdx];
        let renderSlot = slotIdx;
        let arcY = 0;
        if (activeSwap) {
          if (slotIdx === activeSwap.i) {
            renderSlot = interpolate(activeSwap.progress, [0, 1], [activeSwap.i, activeSwap.j]);
            arcY = -Math.sin(activeSwap.progress * Math.PI) * 42;
          } else if (slotIdx === activeSwap.j) {
            renderSlot = interpolate(activeSwap.progress, [0, 1], [activeSwap.j, activeSwap.i]);
            arcY = Math.sin(activeSwap.progress * Math.PI) * 42;
          }
        }
        const isCompared = activeCompare && (slotIdx === activeCompare[0] || slotIdx === activeCompare[1]);
        const isSwapping = activeSwap && (slotIdx === activeSwap.i || slotIdx === activeSwap.j);
        return (
          <div
            key={item.uid}
            style={{
              position: 'absolute',
              left: startX + renderSlot * (tileW + gap),
              top: 46 + arcY,
              width: tileW,
              height: tileW,
              borderRadius: 14,
              backgroundColor: isSwapping ? '#fecaca' : isCompared ? '#fef08a' : '#dbeafe',
              border: `4px solid ${isSwapping ? '#dc2626' : isCompared ? '#d97706' : '#1d4ed8'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 34,
              fontWeight: 800,
              color: '#0f172a',
              fontFamily: '"Comic Sans MS", "Segoe Print", cursive, sans-serif',
              boxShadow: '3px 3px 0px #cbd5e1',
            }}
          >
            {item.val}
          </div>
        );
      })}
    </div>
  );
};

export const TableVisualizer = ({ actor, box, drawProgress = 1 }) => {
  const headers = actor.data?.headers || [];
  const rows = actor.data?.rows || [];
  const visibleRows = Math.ceil(rows.length * Math.max(0.1, Math.min(1, drawProgress)));

  return (
    <div style={{ width: box.width, backgroundColor: '#ffffff', border: '3px solid #1e293b', borderRadius: 14, overflow: 'hidden', boxShadow: '4px 4px 0px #cbd5e1', fontFamily: '"Comic Sans MS", "Segoe Print", cursive, sans-serif' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        {headers.length > 0 ? (
          <thead>
            <tr style={{ backgroundColor: '#dbeafe' }}>
              {headers.map((h, i) => (
                <th key={i} style={{ padding: '10px 14px', fontSize: 22, fontWeight: 800, color: '#1e293b', borderBottom: '3px solid #1e293b', textAlign: 'left' }}>{h}</th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {rows.slice(0, visibleRows).map((r, rIdx) => (
            <tr key={rIdx} style={{ borderBottom: rIdx < rows.length - 1 ? '2px solid #cbd5e1' : 'none' }}>
              {r.map((cell, cIdx) => (
                <td key={cIdx} style={{ padding: '10px 14px', fontSize: 20, fontWeight: 600, color: '#1e293b' }}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
