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
import { WhiteboardIcon, resolvePalette } from './icons/IconLibrary';

const MotionArrow = ({ x1, y1, x2, y2, color = '#dc2626', label = '', opacity = 1 }) => {
  if (opacity <= 0.02) return null;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const angle = Math.atan2(dy, dx);
  const headLen = 16;
  const ax1 = x2 - headLen * Math.cos(angle - Math.PI / 6);
  const ay1 = y2 - headLen * Math.sin(angle - Math.PI / 6);
  const ax2 = x2 - headLen * Math.cos(angle + Math.PI / 6);
  const ay2 = y2 - headLen * Math.sin(angle + Math.PI / 6);
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 - 22;

  return (
    <g opacity={opacity}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="5" strokeLinecap="round" />
      <polyline
        points={`${ax1},${ay1} ${x2},${y2} ${ax2},${ay2}`}
        fill="none"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {label ? (
        <text
          x={mx}
          y={my}
          textAnchor="middle"
          fill={color}
          fontSize="32"
          fontWeight="700"
          fontFamily="Comic Sans MS, Segoe Print, cursive, sans-serif"
        >
          {label}
        </text>
      ) : null}
    </g>
  );
};

const ImpactBurst = ({ cx, cy, progress }) => {
  if (progress <= 0 || progress >= 1) return null;
  const scale = interpolate(progress, [0, 0.25, 1], [0.2, 1.25, 1.6], { extrapolateRight: 'clamp' });
  const opacity = interpolate(progress, [0, 0.15, 0.75, 1], [0, 1, 0.8, 0], { extrapolateRight: 'clamp' });
  const rays = 10;

  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`} opacity={opacity}>
      <circle cx="0" cy="0" r="52" fill="none" stroke="#ef4444" strokeWidth="5" strokeDasharray="10 6" />
      {Array.from({ length: rays }).map((_, idx) => {
        const ang = (idx / rays) * Math.PI * 2;
        const r1 = 22;
        const r2 = idx % 2 === 0 ? 72 : 50;
        return (
          <line
            key={idx}
            x1={Math.cos(ang) * r1}
            y1={Math.sin(ang) * r1}
            x2={Math.cos(ang) * r2}
            y2={Math.sin(ang) * r2}
            stroke={idx % 2 === 0 ? '#dc2626' : '#f59e0b'}
            strokeWidth="5"
            strokeLinecap="round"
          />
        );
      })}
      <text
        x="0"
        y="-78"
        textAnchor="middle"
        fill="#dc2626"
        fontSize="36"
        fontWeight="800"
        fontFamily="Comic Sans MS, Segoe Print, cursive, sans-serif"
      >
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
  const layout = computeSceneLayout(actors);

  const collideBeat = beats.find((b) => b.action === 'collide');
  const bounceBeat = beats.find((b) => b.action === 'bounce');

  // Compute collision contact frame and contact X
  let impactFrame = null;
  let impactPoint = { cx: 640, cy: 350 };
  if (collideBeat && collideBeat.targets?.length >= 2) {
    const a1 = layout[collideBeat.targets[0]];
    const a2 = layout[collideBeat.targets[1]];
    if (a1 && a2) {
      impactFrame = Math.round((collideBeat.startFrame + collideBeat.endFrame) / 2);
      const midX = (a1.cx + a2.cx) / 2;
      impactPoint = { cx: midX, cy: (a1.cy + a2.cy) / 2 };
    }
  }

  const getActorTransform = (actor) => {
    const base = layout[actor.id];
    if (!base) return { x: 0, y: 0, opacity: 0, drawProgress: 0, highlight: false };

    let dx = 0;
    let dy = 0;
    let opacity = 0;
    let drawProgress = 0;
    let highlight = false;

    const actorBeats = beats.filter((b) => (b.targets || []).includes(actor.id));
    const firstAppear = actorBeats.find((b) => b.action === 'draw' || b.action === 'appear' || b.action === 'write');

    if (firstAppear) {
      if (frame >= firstAppear.startFrame) {
        opacity = 1;
        drawProgress = interpolate(
          frame,
          [firstAppear.startFrame, firstAppear.startFrame + Math.max(12, (firstAppear.endFrame - firstAppear.startFrame) * 0.7)],
          [0, 1],
          { extrapolateRight: 'clamp' }
        );
      }
    } else {
      opacity = 1;
      drawProgress = 1;
    }

    // Approach + Collision + Bounce physics so edges genuinely touch at impactFrame
    if (collideBeat && (collideBeat.targets || []).includes(actor.id) && impactFrame !== null) {
      const leftId = collideBeat.targets[0];
      const rightId = collideBeat.targets[1];
      const leftBase = layout[leftId];
      const rightBase = layout[rightId];

      if (leftBase && rightBase) {
        const contactMidX = (leftBase.cx + rightBase.cx) / 2;
        const bumperPad = 18; // Compensate for SVG viewBox padding so car bumpers touch
        const targetDxLeft = contactMidX - leftBase.width - leftBase.x + bumperPad;
        const targetDxRight = contactMidX - rightBase.x - bumperPad;
        const isLeft = actor.id === leftId;
        const targetDx = isLeft ? targetDxLeft : targetDxRight;

        // Check if there is an earlier `move` beat for approach, otherwise start approaching at collideBeat.startFrame
        const moveBeat = actorBeats.find((b) => b.action === 'move' && b.startFrame < impactFrame);
        const approachStart = moveBeat ? moveBeat.startFrame : collideBeat.startFrame;

        if (frame >= approachStart && frame <= impactFrame) {
          dx = interpolate(frame, [approachStart, impactFrame], [0, targetDx], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.in(Easing.quad),
          });
        } else if (frame > impactFrame) {
          dx = targetDx;
          if (bounceBeat && (bounceBeat.targets || []).includes(actor.id)) {
            const bStart = Math.max(impactFrame, bounceBeat.startFrame);
            const bEnd = Math.max(bStart + 18, bounceBeat.endFrame);
            const recoilDx = isLeft ? targetDx - 170 : targetDx + 170;
            dx = interpolate(frame, [bStart, bEnd], [targetDx, recoilDx], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.out(Easing.cubic),
            });
          }
        }
      }
    }

    for (const beat of actorBeats) {
      if (beat.action === 'highlight' && frame >= beat.startFrame && frame <= beat.endFrame) {
        highlight = true;
      }
      if (beat.action === 'exit' && frame >= beat.startFrame) {
        opacity = interpolate(frame, [beat.startFrame, beat.endFrame], [1, 0], { extrapolateRight: 'clamp' });
      }
    }

    return { x: base.x + dx, y: base.y + dy, opacity, drawProgress, highlight, base };
  };

  const impactProgress =
    impactFrame !== null && frame >= impactFrame - 2
      ? interpolate(frame, [impactFrame - 2, impactFrame + 24], [0.02, 1], { extrapolateRight: 'clamp' })
      : 0;

  const currentSec = frame / fps;

  // Show a rolling 7-word caption window so the caption bar stays 1 clean line and never covers actors
  const activeWordIdx = Math.max(
    0,
    wordTimings.findIndex((w) => currentSec >= w.startSec && currentSec <= w.endSec + 0.25)
  );
  const windowSize = 7;
  const chunkStart = Math.floor(activeWordIdx / windowSize) * windowSize;
  const visibleWords = wordTimings.slice(chunkStart, chunkStart + windowSize);

  const audioSrc = scene?.audioFile
    ? scene.audioFile.startsWith('http') || scene.audioFile.startsWith('/')
      ? scene.audioFile
      : staticFile(scene.audioFile)
    : null;

  return (
    <AbsoluteFill style={{ backgroundColor: '#FDFBF7', overflow: 'hidden' }}>
      {/* Subtle whiteboard grid */}
      <svg width="1280" height="720" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <pattern id="wb-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e5e7eb" strokeWidth="1" />
          </pattern>
          <filter id="sketchy-ink">
            <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.8" />
          </filter>
        </defs>
        <rect width="1280" height="720" fill="url(#wb-grid)" opacity="0.65" />

        {/* Motion / Momentum Arrows + Impact Burst */}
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
                      <MotionArrow
                        x1={t1.x + t1.base.width + 10}
                        y1={t1.y + t1.base.height * 0.45}
                        x2={t1.x + t1.base.width + 90}
                        y2={t1.y + t1.base.height * 0.45}
                        color="#1d4ed8"
                        label="v₁ →"
                      />
                      <MotionArrow
                        x1={t2.x - 10}
                        y1={t2.y + t2.base.height * 0.45}
                        x2={t2.x - 90}
                        y2={t2.y + t2.base.height * 0.45}
                        color="#b91c1c"
                        label="← v₂"
                      />
                    </>
                  ) : null}
                  {showBounce && t1.base && t2.base ? (
                    <>
                      <MotionArrow
                        x1={t1.x + 10}
                        y1={t1.y - 14}
                        x2={t1.x - 85}
                        y2={t1.y - 14}
                        color="#1d4ed8"
                        label="p₁'"
                      />
                      <MotionArrow
                        x1={t2.x + t2.base.width - 10}
                        y1={t2.y - 14}
                        x2={t2.x + t2.base.width + 85}
                        y2={t2.y - 14}
                        color="#b91c1c"
                        label="p₂'"
                      />
                    </>
                  ) : null}
                </>
              );
            })()}
            <ImpactBurst cx={impactPoint.cx} cy={impactPoint.cy} progress={impactProgress} />
          </>
        ) : null}
      </svg>

      {/* Actors */}
      {actors.map((actor) => {
        const tf = getActorTransform(actor);
        if (tf.opacity <= 0.01 || !tf.base) return null;

        if (actor.kind === 'text' || actor.kind === 'equation') {
          const { stroke, fill } = resolvePalette(actor.style?.color || 'navy');
          return (
            <div
              key={actor.id}
              style={{
                position: 'absolute',
                left: tf.x,
                top: tf.y,
                width: tf.base.width,
                minHeight: tf.base.height,
                opacity: tf.opacity,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '10px 20px',
                borderRadius: 14,
                backgroundColor: tf.highlight ? '#fef08a' : actor.kind === 'equation' ? fill : 'transparent',
                border: actor.kind === 'equation' ? `3px solid ${stroke}` : 'none',
                color: stroke,
                fontSize: tf.base.fontSize,
                fontWeight: 800,
                fontFamily: '"Comic Sans MS", "Segoe Print", cursive, sans-serif',
                textAlign: 'center',
              }}
            >
              {actor.data?.latex || actor.label}
            </div>
          );
        }

        const isRightCar = actor.slot === 'right' || actor.id.includes('b') || actor.id.includes('right');
        return (
          <div
            key={actor.id}
            style={{
              position: 'absolute',
              left: tf.x,
              top: tf.y,
              opacity: tf.opacity,
              outline: tf.highlight ? '5px solid #f59e0b' : 'none',
              borderRadius: 16,
            }}
          >
            <WhiteboardIcon
              icon={actor.icon}
              label={actor.label}
              color={actor.style?.color || 'navy'}
              width={tf.base.width}
              height={tf.base.height}
              flipX={isRightCar}
              drawProgress={tf.drawProgress}
            />
          </div>
        );
      })}

      {/* Word-synced kinetic captions at bottom (rolling 1-line window) */}
      {visibleWords.length > 0 ? (
        <div
          style={{
            position: 'absolute',
            left: 96,
            right: 96,
            bottom: 22,
            display: 'flex',
            flexWrap: 'nowrap',
            justifyContent: 'center',
            gap: '8px 10px',
            padding: '10px 24px',
            borderRadius: 16,
            backgroundColor: 'rgba(255, 255, 255, 0.94)',
            border: '2px solid #cbd5e1',
          }}
        >
          {visibleWords.map((w, idx) => {
            const isSpoken = currentSec >= w.startSec && currentSec <= w.endSec + 0.15;
            const isPast = currentSec > w.endSec + 0.15;
            return (
              <span
                key={`${w.word}-${chunkStart + idx}`}
                style={{
                  fontSize: 32,
                  fontWeight: isSpoken ? 800 : 600,
                  color: isSpoken ? '#1d4ed8' : isPast ? '#1e293b' : '#94a3b8',
                  backgroundColor: isSpoken ? '#dbeafe' : 'transparent',
                  padding: '2px 6px',
                  borderRadius: 8,
                  fontFamily: 'Inter, system-ui, sans-serif',
                }}
              >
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
