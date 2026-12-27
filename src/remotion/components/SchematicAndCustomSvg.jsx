import React from 'react';
import { Easing, interpolate } from 'remotion';
import { PALETTE, SAFE_SVG_ATTRS, SAFE_SVG_TAGS } from '../../lib/storyboard/registry';

function computeSvgPartsBounds(parts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const expand = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };
  for (const part of parts || []) {
    const a = part?.attrs || {};
    if (part.tag === 'circle') {
      const cx = Number(a.cx), cy = Number(a.cy), r = Number(a.r || 20);
      expand(cx - r, cy - r); expand(cx + r, cy + r);
    } else if (part.tag === 'ellipse') {
      const cx = Number(a.cx), cy = Number(a.cy), rx = Number(a.rx || 30), ry = Number(a.ry || 20);
      expand(cx - rx, cy - ry); expand(cx + rx, cy + ry);
    } else if (part.tag === 'rect') {
      const x = Number(a.x), y = Number(a.y), w = Number(a.width || 40), h = Number(a.height || 30);
      expand(x, y); expand(x + w, y + h);
    } else if (part.tag === 'line') {
      expand(Number(a.x1), Number(a.y1)); expand(Number(a.x2), Number(a.y2));
    } else if (part.tag === 'text') {
      const x = Number(a.x), y = Number(a.y);
      expand(x - 80, y - 24); expand(x + 80, y + 12);
    } else if (part.tag === 'path' && typeof a.d === 'string') {
      const nums = a.d.match(/-?\d+(\.\d+)?/g)?.map(Number) || [];
      for (let i = 0; i + 1 < nums.length; i += 2) {
        expand(nums[i], nums[i + 1]);
      }
    }
  }
  if (!Number.isFinite(minX) || maxX <= minX || maxY <= minY) return null;
  const pad = 28;
  return `${Math.max(0, Math.floor(minX - pad))} ${Math.max(0, Math.floor(minY - pad))} ${Math.ceil(maxX - minX + pad * 2)} ${Math.ceil(maxY - minY + pad * 2)}`;
}

export const CustomSvgVisualizer = ({ actor, box, partProgress = {}, highlightedPart = null }) => {
  const parts = actor.data?.svgParts || [];
  const viewBox = computeSvgPartsBounds(parts) || actor.data?.viewBox || '0 0 800 420';

  const renderPart = (part, prog) => {
    if (!SAFE_SVG_TAGS.has(part.tag)) return null;
    const safeAttrs = {};
    for (const [k, v] of Object.entries(part.attrs || {})) {
      if (SAFE_SVG_ATTRS.has(k)) safeAttrs[k] = v;
    }
    if (highlightedPart === part.id) {
      safeAttrs.stroke = '#f59e0b';
      safeAttrs.strokeWidth = Number(safeAttrs.strokeWidth || 3) + 3;
    }
    if (part.tag === 'text') {
      return (
        <text
          fontFamily="Comic Sans MS, Segoe Print, cursive, sans-serif"
          fontWeight="700"
          fontSize="20"
          fill="#1e293b"
          opacity={prog}
          {...safeAttrs}
        >
          {part.text || ''}
        </text>
      );
    }
    if (part.tag === 'g') {
      return (
        <g opacity={prog} {...safeAttrs}>
          {(part.children || []).map((child) => renderPart(child, prog))}
        </g>
      );
    }
    const Tag = part.tag;
    const strokeProg = Math.min(1, prog * 1.4);
    const fillAlpha = Math.max(0, Math.min(1, (prog - 0.35) * 1.6));
    return (
      <Tag
        pathLength={100}
        strokeDasharray={100}
        strokeDashoffset={100 * (1 - strokeProg)}
        fillOpacity={safeAttrs.fill && safeAttrs.fill !== 'none' ? fillAlpha * Number(safeAttrs.fillOpacity ?? 1) : undefined}
        {...safeAttrs}
      />
    );
  };

  return (
    <div
      style={{
        width: box.width,
        height: box.height,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg viewBox={viewBox} width={box.width} height={box.height - 42} style={{ overflow: 'visible', filter: 'url(#sketchy-ink)' }}>
        {parts.map((part) => {
          const prog = partProgress[part.id] ?? 1;
          if (prog <= 0.02) return null;
          return <g key={part.id}>{renderPart(part, prog)}</g>;
        })}
      </svg>
      {actor.label ? (
        <div style={{ marginTop: 2, fontSize: 28, fontWeight: 800, color: (PALETTE[actor.style?.color] || PALETTE.navy).stroke, fontFamily: '"Comic Sans MS", "Segoe Print", cursive, sans-serif', textAlign: 'center' }}>
          {actor.label}
        </div>
      ) : null}
    </div>
  );
};

export const SchematicVisualizer = ({ actor, box, beats = [], frame = 0 }) => {
  const data = actor.data || {};
  const baseNodes = data.nodes || [];
  const baseLinks = data.links || [];
  const legend = data.legend || [];
  const w = box.width;
  const h = box.height;
  const stageH = legend.length > 0 ? h - 54 : h;

  const nodeOffsets = {};
  const nodeVisible = {};
  const nodeHighlight = {};
  let mergedRingOpacity = 0;
  let fluxShattered = false;
  let shatterProgress = 0;

  for (const n of baseNodes) {
    nodeOffsets[n.id] = { dx: 0, dy: 0, scale: 1 };
    nodeVisible[n.id] = !n.initiallyHidden;
  }

  for (const beat of beats.filter((b) => (b.targets || []).some((t) => t === actor.id || String(t).startsWith(`${actor.id}.`)))) {
    const p = interpolate(frame, [beat.startFrame, beat.endFrame], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
    if (beat.action === 'appear' || beat.action === 'draw') {
      for (const t of beat.targets || []) {
        const sub = String(t).split('.')[1];
        if (sub && sub in nodeVisible && frame >= beat.startFrame) {
          nodeVisible[sub] = true;
          nodeOffsets[sub].scale = interpolate(frame, [beat.startFrame, beat.startFrame + 12], [0.2, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        }
      }
    }
    if (beat.action === 'merge' && frame >= beat.startFrame) {
      const targetSubs = (beat.targets || []).map((t) => String(t).split('.')[1]).filter((s) => s && s in nodeOffsets);
      const group = targetSubs.length > 0 ? targetSubs : baseNodes.filter((n) => !n.initiallyHidden).map((n) => n.id);
      if (group.length >= 2) {
        const avgX = group.reduce((s, id) => s + (baseNodes.find((n) => n.id === id)?.x ?? 50), 0) / group.length;
        const avgY = group.reduce((s, id) => s + (baseNodes.find((n) => n.id === id)?.y ?? 50), 0) / group.length;
        for (const id of group) {
          const bn = baseNodes.find((n) => n.id === id);
          if (bn) {
            nodeOffsets[id].dx += (avgX - bn.x) * 0.45 * p;
            nodeOffsets[id].dy += (avgY - bn.y) * 0.45 * p;
          }
        }
        mergedRingOpacity = p;
      }
    }
    if (beat.action === 'move' && frame >= beat.startFrame) {
      const sep = Number(beat.params?.separate ?? 0);
      if (sep !== 0) {
        const targetSubs = (beat.targets || []).map((t) => String(t).split('.')[1]).filter((s) => s && s in nodeOffsets);
        if (targetSubs.length >= 2) {
          nodeOffsets[targetSubs[0]].dx -= sep * p;
          nodeOffsets[targetSubs[1]].dx += sep * p;
        }
      }
    }
    if ((beat.action === 'shatter' || beat.action === 'split') && frame >= beat.startFrame) {
      fluxShattered = true;
      shatterProgress = p;
      for (const spawnId of beat.params?.spawnIds || []) {
        if (spawnId in nodeVisible) {
          nodeVisible[spawnId] = true;
          nodeOffsets[spawnId].scale = p;
        }
      }
    }
    if ((beat.action === 'highlight' || beat.action === 'circle-emphasis') && frame >= beat.startFrame && frame <= beat.endFrame) {
      for (const t of beat.targets || []) {
        const sub = String(t).split('.')[1];
        if (sub) nodeHighlight[sub] = true;
      }
    }
  }

  const mapX = (pct) => 56 + (pct / 100) * (w - 112);
  const mapY = (pct) => 44 + (pct / 100) * (stageH - 88);

  return (
    <div style={{ width: w, height: h, backgroundColor: '#ffffff', border: '3px solid #1e293b', borderRadius: 18, boxShadow: '4px 4px 0px #cbd5e1', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <svg width={w} height={stageH} style={{ overflow: 'visible' }}>
        {mergedRingOpacity > 0.05 ? (
          <ellipse cx={w / 2} cy={stageH / 2} rx={185} ry={118} fill="#f8fafc" fillOpacity={0.55 * mergedRingOpacity} stroke="#334155" strokeWidth="4" strokeDasharray="10 6" opacity={mergedRingOpacity} />
        ) : null}
        {baseLinks.map((link, idx) => {
          if (!nodeVisible[link.from] || !nodeVisible[link.to]) return null;
          const n1 = baseNodes.find((n) => n.id === link.from);
          const n2 = baseNodes.find((n) => n.id === link.to);
          if (!n1 || !n2) return null;
          const x1 = mapX(n1.x + (nodeOffsets[n1.id]?.dx || 0));
          const y1 = mapY(n1.y + (nodeOffsets[n1.id]?.dy || 0));
          const x2 = mapX(n2.x + (nodeOffsets[n2.id]?.dx || 0));
          const y2 = mapY(n2.y + (nodeOffsets[n2.id]?.dy || 0));
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const pal = PALETTE[link.color] || PALETTE.orange;
          if (link.style === 'flux') {
            if (fluxShattered) {
              const gap = 28 * shatterProgress;
              return (
                <g key={idx}>
                  <line x1={x1} y1={y1} x2={mx - gap} y2={my} stroke={pal.stroke} strokeWidth="7" strokeLinecap="round" />
                  <line x1={mx + gap} y1={my} x2={x2} y2={y2} stroke={pal.stroke} strokeWidth="7" strokeLinecap="round" />
                  <circle cx={mx} cy={my} r={18 * (1 - shatterProgress * 0.5)} fill="#fef08a" stroke="#dc2626" strokeWidth="3" />
                </g>
              );
            }
            const dist = Math.hypot(x2 - x1, y2 - y1);
            const tubeW = Math.max(8, 22 - dist / 45);
            return (
              <g key={idx}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={pal.fill} strokeWidth={tubeW + 10} strokeLinecap="round" opacity="0.7" />
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={pal.stroke} strokeWidth={tubeW * 0.55} strokeDasharray="10 6" strokeLinecap="round" />
                {link.label ? <text x={mx} y={my - 20} textAnchor="middle" fill={pal.stroke} fontSize="24" fontWeight="800">{link.label}</text> : null}
              </g>
            );
          }
          return (
            <g key={idx}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={pal.stroke} strokeWidth="4" />
              {link.label ? <text x={mx} y={my - 12} textAnchor="middle" fill={pal.stroke} fontSize="22" fontWeight="700">{link.label}</text> : null}
            </g>
          );
        })}
        {baseNodes.map((n) => {
          if (!nodeVisible[n.id]) return null;
          const off = nodeOffsets[n.id] || { dx: 0, dy: 0, scale: 1 };
          const cx = mapX(n.x + off.dx);
          const cy = mapY(n.y + off.dy);
          const r = (n.r || 32) * off.scale;
          const pal = PALETTE[n.color] || PALETTE.blue;
          return (
            <g key={n.id}>
              {nodeHighlight[n.id] ? <circle cx={cx} cy={cy} r={r + 10} fill="none" stroke="#f59e0b" strokeWidth="5" /> : null}
              <circle cx={cx} cy={cy} r={r} fill={pal.fill} stroke={pal.stroke} strokeWidth="4" />
              <text x={cx} y={cy + r + 26} textAnchor="middle" fill={pal.stroke} fontSize="24" fontWeight="800">{n.label}</text>
            </g>
          );
        })}
      </svg>
      {legend.length > 0 ? (
        <div style={{ height: 54, borderTop: '2px solid #cbd5e1', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24, padding: '0 16px' }}>
          {legend.map((item, idx) => {
            const pal = PALETTE[item.color] || PALETTE.navy;
            return (
              <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 18, height: 18, borderRadius: '50%', backgroundColor: pal.fill, border: `3px solid ${pal.stroke}`, display: 'inline-block' }} />
                <span style={{ fontSize: 20, fontWeight: 700, color: '#1e293b', fontFamily: 'Inter, system-ui, sans-serif' }}>{item.label}</span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};
