import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { computeSceneLayout } from '../lib/storyboard/layoutEngine';
import { ShapeRenderer, WhiteboardIcon, resolvePalette } from './icons/IconLibrary';
import { ArrayVisualizer, ChartVisualizer, TableVisualizer } from './components/ChartsAndAlgorithms';
import { CustomSvgVisualizer, SchematicVisualizer } from './components/SchematicAndCustomSvg';
import { DatabaseTableVisualizer, NeuralNetVisualizer, ProcessQueueVisualizer } from './components/DomainVisuals';

const MotionArrow = ({ x1, y1, x2, y2, color = '#dc2626', label = '', opacity = 1, progress = 1 }) => {
  if (opacity <= 0.02 || progress <= 0.02) return null;
  const cx2 = x1 + (x2 - x1) * progress;
  const cy2 = y1 + (y2 - y1) * progress;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headLen = 16;
  const ax1 = cx2 - headLen * Math.cos(angle - Math.PI / 6);
  const ay1 = cy2 - headLen * Math.sin(angle - Math.PI / 6);
  const ax2 = cx2 - headLen * Math.cos(angle + Math.PI / 6);
  const ay2 = cy2 - headLen * Math.sin(angle + Math.PI / 6);
  const mx = (x1 + cx2) / 2;
  const my = (y1 + cy2) / 2 - 18;

  return (
    <g opacity={opacity}>
      <line x1={x1} y1={y1} x2={cx2} y2={cy2} stroke={color} strokeWidth="5" strokeLinecap="round" />
      {progress > 0.25 ? (
        <polyline points={`${ax1},${ay1} ${cx2},${cy2} ${ax2},${ay2}`} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      ) : null}
      {label && progress > 0.4 ? (
        <text x={mx} y={my} textAnchor="middle" fill={color} fontSize="28" fontWeight="800" fontFamily="Comic Sans MS, Segoe Print, cursive, sans-serif">
          {label}
        </text>
      ) : null}
    </g>
  );
};

const FlowPacket = ({ x1, y1, x2, y2, progress, label = 'DATA', color = '#2563eb' }) => {
  if (progress <= 0 || progress >= 1) return null;
  const px = x1 + (x2 - x1) * progress;
  const py = y1 + (y2 - y1) * progress;
  return (
    <g transform={`translate(${px}, ${py})`}>
      <line x1={x1 - px} y1={y1 - py} x2={x2 - px} y2={y2 - py} stroke="#94a3b8" strokeWidth="3" strokeDasharray="8 6" />
      <rect x="-50" y="-20" width="100" height="40" rx="12" fill={color} stroke="#0f172a" strokeWidth="3" />
      <text x="0" y="7" textAnchor="middle" fill="#ffffff" fontSize="20" fontWeight="800" fontFamily="Inter, system-ui, sans-serif">
        {label}
      </text>
    </g>
  );
};

const ImpactBurst = ({ cx, cy, progress }) => {
  if (progress <= 0 || progress >= 1) return null;
  const scale = interpolate(progress, [0, 0.25, 1], [0.2, 1.2, 1.5], { extrapolateRight: 'clamp' });
  const opacity = interpolate(progress, [0, 0.15, 0.75, 1], [0, 1, 0.8, 0], { extrapolateRight: 'clamp' });
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`} opacity={opacity}>
      <circle cx="0" cy="0" r="50" fill="none" stroke="#ef4444" strokeWidth="5" strokeDasharray="10 6" />
      {Array.from({ length: 10 }).map((_, idx) => {
        const ang = (idx / 10) * Math.PI * 2;
        return (
          <line
            key={idx}
            x1={Math.cos(ang) * 20}
            y1={Math.sin(ang) * 20}
            x2={Math.cos(ang) * (idx % 2 === 0 ? 64 : 46)}
            y2={Math.sin(ang) * (idx % 2 === 0 ? 64 : 46)}
            stroke={idx % 2 === 0 ? '#dc2626' : '#f59e0b'}
            strokeWidth="5"
            strokeLinecap="round"
          />
        );
      })}
      <text x="0" y="-62" textAnchor="middle" fill="#dc2626" fontSize="32" fontWeight="800" fontFamily="Comic Sans MS, Segoe Print, cursive, sans-serif">
        IMPACT!
      </text>
    </g>
  );
};

export const WhiteboardScene = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const actors = scene?.actors || [];
  const beats = scene?.beats || [];
  const wordTimings = scene?.wordTimings || [];
  const keepIds = new Set(scene?.continuity?.keepIds || []);
  const layout = computeSceneLayout(actors);

  const collideBeat = beats.find((b) => b.action === 'collide');
  const bounceBeat = beats.find((b) => b.action === 'bounce');

  let impactFrame = null;
  let impactPoint = { cx: 640, cy: 335 };
  if (collideBeat && collideBeat.targets?.length >= 2) {
    const a1 = layout[collideBeat.targets[0]];
    const a2 = layout[collideBeat.targets[1]];
    if (a1 && a2) {
      impactFrame = Math.round((collideBeat.startFrame + collideBeat.endFrame) / 2);
      impactPoint = { cx: (a1.cx + a2.cx) / 2, cy: (a1.cy + a2.cy) / 2 };
    }
  }

  let camScale = 1;
  let camTx = 0;
  let camTy = 0;
  const camBeat = beats.find(
    (b) => (b.action === 'camera-focus' || b.action === 'zoom' || b.action === 'pan') && frame >= b.startFrame && frame <= b.endFrame
  );
  if (camBeat && camBeat.targets?.[0]) {
    const tBox = layout[String(camBeat.targets[0]).split('.')[0]];
    if (tBox) {
      const p = interpolate(frame, [camBeat.startFrame, camBeat.startFrame + 12, camBeat.endFrame - 10, camBeat.endFrame], [0, 1, 1, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      camScale = camBeat.action === 'pan' ? 1 : 1 + 0.16 * p;
      camTx = (640 - tBox.cx) * 0.16 * p;
      camTy = (335 - tBox.cy) * 0.16 * p;
    }
  }

  const getActorTransform = (actor) => {
    const base = layout[actor.id];
    if (!base) return { x: 0, y: 0, opacity: 0, drawProgress: 0, growthProgress: 1, plotProgress: 1, scale: 1, rotateDeg: 0, highlight: false, underline: false, circleEmphasis: false, crossOut: false };

    let dx = 0;
    let dy = 0;
    let opacity = keepIds.has(actor.id) ? 1 : 0;
    let drawProgress = keepIds.has(actor.id) ? 1 : 0;
    let growthProgress = 1;
    let plotProgress = 1;
    let scale = 1;
    let rotateDeg = 0;
    let highlight = false;
    let underline = false;
    let circleEmphasis = false;
    let crossOut = false;
    let showInternalParts = false;
    let highlightedPart = null;
    let displayLabel = actor.label;
    let displayIcon = actor.icon;
    let displayColor = actor.style?.color || 'navy';

    const partProgress = {};
    const hasPartTargetedBeats = beats.some((b) => (b.targets || []).some((t) => String(t).startsWith(`${actor.id}.`)));
    if (hasPartTargetedBeats && actor.icon === 'tree' && !keepIds.has(actor.id)) {
      partProgress.roots = 0;
      partProgress.trunk = 0;
      partProgress.branches = 0;
      partProgress.canopy = 0;
      partProgress.xylem = 0;
    }
    if (hasPartTargetedBeats && actor.kind === 'custom-svg' && !keepIds.has(actor.id)) {
      for (const sp of actor.data?.svgParts || []) {
        if (sp?.id) partProgress[sp.id] = 0;
      }
    }

    const actorBeats = beats.filter((b) => (b.targets || []).some((t) => t === actor.id || String(t).startsWith(`${actor.id}.`)));
    const firstAppear = actorBeats.find((b) => ['draw', 'appear', 'write', 'reveal', 'fade-in', 'grow', 'plot'].includes(b.action));

    if (!keepIds.has(actor.id)) {
      if (firstAppear) {
        if (frame >= firstAppear.startFrame) {
          opacity = firstAppear.action === 'fade-in'
            ? interpolate(frame, [firstAppear.startFrame, firstAppear.startFrame + 14], [0, 1], { extrapolateRight: 'clamp' })
            : 1;
          const span = Math.max(12, (firstAppear.endFrame - firstAppear.startFrame) * 0.8);
          drawProgress = interpolate(frame, [firstAppear.startFrame, firstAppear.startFrame + span], [0, 1], { extrapolateRight: 'clamp' });
          if (firstAppear.action === 'grow') growthProgress = drawProgress;
          if (firstAppear.action === 'plot') plotProgress = drawProgress;
        }
      } else {
        opacity = 1;
        drawProgress = 1;
      }
    }

    for (const beat of actorBeats) {
      const p = interpolate(frame, [beat.startFrame, beat.endFrame], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.inOut(Easing.cubic),
      });

      for (const t of beat.targets || []) {
        const sub = String(t).split('.')[1];
        if (sub && frame >= beat.startFrame) {
          if (['draw', 'appear', 'grow', 'reveal'].includes(beat.action)) partProgress[sub] = Math.max(partProgress[sub] || 0, p);
          if ((beat.action === 'highlight' || beat.action === 'circle-emphasis') && frame <= beat.endFrame) highlightedPart = sub;
        }
      }

      if (beat.action === 'grow' && frame >= beat.startFrame) {
        growthProgress = p;
        if (actor.icon !== 'tree') scale = interpolate(p, [0, 1], [0.4, Number(beat.params?.scale || 1.15)]);
      }
      if (beat.action === 'shrink' && frame >= beat.startFrame) {
        scale = interpolate(p, [0, 1], [1, Number(beat.params?.scale || 0.6)]);
      }
      if ((beat.action === 'rotate' || beat.action === 'orbit') && frame >= beat.startFrame) {
        rotateDeg = Number(beat.params?.angleDeg || 360) * p;
      }
      if (beat.action === 'flow' && actor.icon === 'tree' && frame >= beat.startFrame) {
        showInternalParts = true;
        partProgress.xylem = 1;
      }
      if (beat.action === 'highlight' && frame >= beat.startFrame && frame <= beat.endFrame && !highlightedPart) highlight = true;
      if (beat.action === 'underline' && frame >= beat.startFrame) underline = true;
      if (beat.action === 'circle-emphasis' && frame >= beat.startFrame && frame <= beat.endFrame) circleEmphasis = true;
      if (beat.action === 'cross-out' && frame >= beat.startFrame) crossOut = true;
      if (beat.action === 'transform' && frame >= beat.startFrame) {
        if (beat.params?.intoLabel) displayLabel = beat.params.intoLabel;
        if (beat.params?.intoIcon) displayIcon = beat.params.intoIcon;
        if (beat.params?.intoColor) displayColor = beat.params.intoColor;
        scale = 1 + Math.sin(p * Math.PI) * 0.14;
      }
      if (beat.action === 'merge' && actor.kind !== 'schematic' && frame >= beat.startFrame) {
        const groupBoxes = (beat.targets || []).map((id) => layout[String(id).split('.')[0]]).filter(Boolean);
        if (groupBoxes.length >= 2) {
          const avgX = groupBoxes.reduce((s, b) => s + b.cx, 0) / groupBoxes.length;
          const avgY = groupBoxes.reduce((s, b) => s + b.cy, 0) / groupBoxes.length;
          dx += (avgX - base.cx) * 0.55 * p;
          dy += (avgY - base.cy) * 0.55 * p;
        }
      }
      if (beat.action === 'shatter' && actor.kind !== 'schematic' && frame >= beat.startFrame) {
        opacity = interpolate(p, [0, 0.85, 1], [1, 0.4, 0], { extrapolateRight: 'clamp' });
      }
      if (beat.action === 'move' && actor.kind !== 'schematic' && actor.kind !== 'process-queue' && !collideBeat && frame >= beat.startFrame) {
        const toSlot = beat.params?.toSlot;
        const shiftX = toSlot === 'left' ? -180 : toSlot === 'right' ? 180 : toSlot === 'center' ? 640 - base.cx : 0;
        const shiftY = toSlot === 'top' ? -120 : toSlot === 'bottom' ? 120 : 0;
        dx += shiftX * p;
        dy += shiftY * p;
      }
      if ((beat.action === 'exit' || beat.action === 'clear') && frame >= beat.startFrame) {
        opacity = interpolate(frame, [beat.startFrame, beat.endFrame], [1, 0], { extrapolateRight: 'clamp' });
      }
    }

    if (collideBeat && (collideBeat.targets || []).includes(actor.id) && impactFrame !== null) {
      const leftId = collideBeat.targets[0];
      const rightId = collideBeat.targets[1];
      const leftBase = layout[leftId];
      const rightBase = layout[rightId];
      if (leftBase && rightBase) {
        const contactMidX = (leftBase.cx + rightBase.cx) / 2;
        const bumperPad = 18;
        const targetDxLeft = contactMidX - leftBase.width - leftBase.x + bumperPad;
        const targetDxRight = contactMidX - rightBase.x - bumperPad;
        const isLeft = actor.id === leftId;
        const targetDx = isLeft ? targetDxLeft : targetDxRight;
        const moveBeat = actorBeats.find((b) => b.action === 'move' && b.startFrame < impactFrame);
        const approachStart = moveBeat ? moveBeat.startFrame : collideBeat.startFrame;

        if (frame >= approachStart && frame <= impactFrame) {
          dx = interpolate(frame, [approachStart, impactFrame], [0, targetDx], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.quad) });
        } else if (frame > impactFrame) {
          dx = targetDx;
          if (bounceBeat && (bounceBeat.targets || []).includes(actor.id)) {
            const bStart = Math.max(impactFrame, bounceBeat.startFrame);
            const bEnd = Math.max(bStart + 18, bounceBeat.endFrame);
            const recoilDx = isLeft ? targetDx - 170 : targetDx + 170;
            dx = interpolate(frame, [bStart, bEnd], [targetDx, recoilDx], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
          }
        }
      }
    }

    return {
      x: base.x + dx,
      y: base.y + dy,
      opacity,
      drawProgress,
      growthProgress,
      plotProgress,
      scale,
      rotateDeg,
      highlight,
      underline,
      circleEmphasis,
      crossOut,
      showInternalParts,
      highlightedPart,
      partProgress: Object.keys(partProgress).length > 0 ? partProgress : null,
      displayLabel,
      displayIcon,
      displayColor,
      base,
    };
  };

  const impactProgress =
    impactFrame !== null && frame >= impactFrame - 2
      ? interpolate(frame, [impactFrame - 2, impactFrame + 24], [0.02, 1], { extrapolateRight: 'clamp' })
      : 0;

  const currentSec = frame / fps;
  let activeWordIdx = wordTimings.findIndex((w) => currentSec >= w.startSec && currentSec <= w.endSec + 0.25);
  if (activeWordIdx === -1 && wordTimings.length > 0) {
    activeWordIdx = currentSec > wordTimings[wordTimings.length - 1].endSec ? wordTimings.length - 1 : 0;
  }
  const windowSize = 7;
  const chunkStart = Math.floor(activeWordIdx / windowSize) * windowSize;
  const visibleWords = wordTimings.slice(chunkStart, chunkStart + windowSize);

  const resolveTargetPoint = (targetRef) => {
    const [baseId, partId] = String(targetRef || '').split('.');
    const baseBox = layout[baseId];
    if (!baseBox) return null;
    if (!partId) return { x: baseBox.cx, y: baseBox.cy };
    const actor = actors.find((a) => a.id === baseId);
    if (actor?.kind === 'custom-svg') {
      const part = (actor.data?.svgParts || []).find((p) => p.id === partId);
      const [, , vbW = 800, vbH = 420] = String(actor.data?.viewBox || '0 0 800 420').split(/\s+/).map(Number);
      if (part?.attrs) {
        const px = Number(part.attrs.cx ?? part.attrs.x ?? part.attrs.x1 ?? vbW / 2);
        const py = Number(part.attrs.cy ?? part.attrs.y ?? part.attrs.y1 ?? vbH / 2);
        return {
          x: baseBox.x + 14 + (px / vbW) * (baseBox.width - 28),
          y: baseBox.y + 10 + (py / vbH) * (baseBox.height - 56),
        };
      }
    }
    return { x: baseBox.cx, y: baseBox.cy };
  };

  const audioSrc = scene?.audioFile
    ? scene.audioFile.startsWith('http') || scene.audioFile.startsWith('/')
      ? scene.audioFile
      : staticFile(scene.audioFile)
    : null;

  return (
    <AbsoluteFill style={{ backgroundColor: '#FDFBF7', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, transform: `translate(${camTx}px, ${camTy}px) scale(${camScale})`, transformOrigin: 'center center' }}>
        {/* Background Grid + Sketchy Filter */}
        <svg width="1280" height="720" style={{ position: 'absolute', inset: 0 }}>
          <defs>
            <pattern id="wb-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e5e7eb" strokeWidth="1" />
            </pattern>
            <filter id="sketchy-ink">
              <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.6" />
            </filter>
          </defs>
          <rect width="1280" height="720" fill="url(#wb-grid)" opacity="0.65" />
        </svg>

        {/* Actors */}
        {actors.map((actor) => {
          const tf = getActorTransform(actor);
          if (tf.opacity <= 0.01 || !tf.base) return null;
          const commonStyle = {
            position: 'absolute',
            left: tf.x,
            top: tf.y,
            opacity: tf.opacity,
            transform: `scale(${tf.scale}) rotate(${tf.rotateDeg}deg)`,
            transformOrigin: 'center center',
            outline: tf.highlight ? '5px solid #f59e0b' : 'none',
            borderRadius: tf.circleEmphasis ? 999 : 16,
            boxShadow: tf.circleEmphasis ? '0 0 0 5px #dc2626' : undefined,
          };

          if (actor.kind === 'neural-net') return <div key={actor.id} style={commonStyle}><NeuralNetVisualizer actor={actor} box={tf.base} beats={beats} frame={frame} /></div>;
          if (actor.kind === 'process-queue') return <div key={actor.id} style={commonStyle}><ProcessQueueVisualizer actor={actor} box={tf.base} beats={beats} frame={frame} /></div>;
          if (actor.kind === 'db-table') return <div key={actor.id} style={commonStyle}><DatabaseTableVisualizer actor={actor} box={tf.base} highlightKey={tf.highlight} /></div>;
          if (actor.kind === 'schematic') return <div key={actor.id} style={commonStyle}><SchematicVisualizer actor={actor} box={tf.base} beats={beats} frame={frame} /></div>;
          if (actor.kind === 'custom-svg') return <div key={actor.id} style={commonStyle}><CustomSvgVisualizer actor={actor} box={tf.base} partProgress={tf.partProgress || {}} highlightedPart={tf.highlightedPart} /></div>;
          if (actor.kind === 'chart') return <div key={actor.id} style={commonStyle}><ChartVisualizer actor={actor} box={tf.base} plotProgress={tf.plotProgress} /></div>;
          if (actor.kind === 'array') return <div key={actor.id} style={commonStyle}><ArrayVisualizer actor={actor} box={tf.base} beats={beats} frame={frame} /></div>;
          if (actor.kind === 'table') return <div key={actor.id} style={commonStyle}><TableVisualizer actor={actor} box={tf.base} drawProgress={tf.drawProgress} /></div>;
          if (actor.kind === 'shape') return <div key={actor.id} style={commonStyle}><ShapeRenderer actor={actor} box={tf.base} drawProgress={tf.drawProgress} /></div>;

          if (actor.kind === 'text' || actor.kind === 'equation') {
            const { stroke, fill } = resolvePalette(tf.displayColor);
            return (
              <div
                key={actor.id}
                style={{
                  ...commonStyle,
                  width: tf.base.width,
                  minHeight: tf.base.height,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '10px 20px',
                  backgroundColor: tf.highlight ? '#fef08a' : actor.kind === 'equation' ? fill : 'transparent',
                  border: actor.kind === 'equation' ? `3px solid ${stroke}` : 'none',
                  borderBottom: tf.underline ? `5px solid ${stroke}` : undefined,
                  color: stroke,
                  fontSize: tf.base.fontSize,
                  fontWeight: 800,
                  fontFamily: '"Comic Sans MS", "Segoe Print", cursive, sans-serif',
                  textAlign: 'center',
                  textDecoration: tf.crossOut ? 'line-through' : 'none',
                }}
              >
                {actor.data?.latex || tf.displayLabel}
              </div>
            );
          }

          const isRightCar = String(tf.displayIcon || '').includes('car') && (actor.slot === 'right' || actor.id.includes('b') || actor.id.includes('right'));
          return (
            <div key={actor.id} style={commonStyle}>
              <WhiteboardIcon
                icon={tf.displayIcon}
                label={tf.displayLabel}
                color={tf.displayColor}
                width={tf.base.width}
                height={tf.base.height}
                flipX={isRightCar}
                drawProgress={tf.drawProgress}
                growthProgress={tf.growthProgress}
                partProgress={tf.partProgress}
                highlightedPart={tf.highlightedPart}
                showInternalParts={tf.showInternalParts}
              />
            </div>
          );
        })}

        {/* Foreground Overlays: Connect, FlowPacket, Collision Arrows & ImpactBurst (rendered ABOVE actors) */}
        <svg width="1280" height="720" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {beats.map((b) => {
            if ((b.action === 'connect' || b.action === 'trace-path') && frame >= b.startFrame) {
              const fromPt = resolveTargetPoint(b.params?.fromId || b.targets?.[0]);
              const toPt = resolveTargetPoint(b.params?.toId || b.targets?.[1]);
              if (!fromPt || !toPt) return null;
              const p = interpolate(frame, [b.startFrame, b.endFrame], [0, 1], { extrapolateRight: 'clamp' });
              return <MotionArrow key={b.id} x1={fromPt.x} y1={fromPt.y} x2={toPt.x} y2={toPt.y} color="#1d4ed8" label={b.params?.label || ''} progress={p} />;
            }
            if (b.action === 'flow' && frame >= b.startFrame && frame <= b.endFrame + 10) {
              const fromPt = resolveTargetPoint(b.params?.fromId || b.targets?.[0]);
              const toPt = resolveTargetPoint(b.params?.toId || b.targets?.[1]);
              if (!fromPt || !toPt) return null;
              const p = interpolate(frame, [b.startFrame, b.endFrame], [0.02, 0.98], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
              return <FlowPacket key={b.id} x1={fromPt.x} y1={fromPt.y} x2={toPt.x} y2={toPt.y} progress={p} label={b.params?.label || 'DATA'} color={b.params?.color || '#2563eb'} />;
            }
            return null;
          })}
          {collideBeat && collideBeat.targets?.length >= 2 && impactFrame !== null ? (
            <>
              {(() => {
                const t1 = getActorTransform(actors.find((a) => a.id === collideBeat.targets[0]) || {});
                const t2 = getActorTransform(actors.find((a) => a.id === collideBeat.targets[1]) || {});
                const moveBeat = beats.find((b) => b.action === 'move');
                const approachStart = moveBeat ? moveBeat.startFrame : collideBeat.startFrame - 20;
                const showApproach = frame >= approachStart && frame < impactFrame;
                const showBounce = bounceBeat && frame >= impactFrame;
                return (
                  <>
                    {showApproach && t1.base && t2.base ? (
                      <>
                        <MotionArrow x1={t1.x + t1.base.width + 10} y1={t1.y + t1.base.height * 0.45} x2={t1.x + t1.base.width + 90} y2={t1.y + t1.base.height * 0.45} color="#1d4ed8" label="v₁ →" />
                        <MotionArrow x1={t2.x - 10} y1={t2.y + t2.base.height * 0.45} x2={t2.x - 90} y2={t2.y + t2.base.height * 0.45} color="#b91c1c" label="← v₂" />
                      </>
                    ) : null}
                    {showBounce && t1.base && t2.base ? (
                      <>
                        <MotionArrow x1={t1.x + 10} y1={t1.y - 10} x2={t1.x - 85} y2={t1.y - 10} color="#1d4ed8" label="p₁'" />
                        <MotionArrow x1={t2.x + t2.base.width - 10} y1={t2.y - 10} x2={t2.x + t2.base.width + 85} y2={t2.y - 10} color="#b91c1c" label="p₂'" />
                      </>
                    ) : null}
                  </>
                );
              })()}
              <ImpactBurst cx={impactPoint.cx} cy={impactPoint.cy} progress={impactProgress} />
            </>
          ) : null}
        </svg>
      </div>

      {/* Rolling 1-line kinetic caption bar */}
      {visibleWords.length > 0 ? (
        <div style={{ position: 'absolute', left: 96, right: 96, bottom: 22, display: 'flex', flexWrap: 'nowrap', justifyContent: 'center', gap: '8px 10px', padding: '10px 24px', borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.94)', border: '2px solid #cbd5e1' }}>
          {visibleWords.map((w, idx) => {
            const isSpoken = currentSec >= w.startSec && currentSec <= w.endSec + 0.15;
            const isPast = currentSec > w.endSec + 0.15;
            return (
              <span key={`${w.word}-${chunkStart + idx}`} style={{ fontSize: 32, fontWeight: isSpoken ? 800 : 600, color: isSpoken ? '#1d4ed8' : isPast ? '#1e293b' : '#94a3b8', backgroundColor: isSpoken ? '#dbeafe' : 'transparent', padding: '2px 6px', borderRadius: 8, fontFamily: 'Inter, system-ui, sans-serif', whiteSpace: 'nowrap' }}>
                {w.word}
              </span>
            );
          })}
        </div>
      ) : null}

      {audioSrc ? <Audio src={audioSrc} /> : null}
    </AbsoluteFill>
  );
};
