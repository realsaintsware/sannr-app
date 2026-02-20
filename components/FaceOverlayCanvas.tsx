import React, { useRef, useEffect, useState } from 'react';
import { FaceAnalysisData } from '../types';

// ---------- HUD POINTS (matching Kotlin LandmarkOverlay) ----------

const HUD_POINTS = [
  10, 103, 332,          // forehead/temples
  33, 133, 145, 159,     // right eye
  263, 362, 374, 386,    // left eye
  205, 425,              // cheekbones
  1,                     // nose tip
  61, 291,               // mouth corners
  152, 172, 397, 132, 361, 234, 454
];

const LIMITED_HUD_POINTS = [
  33, 133,     // right eye
  263, 362,    // left eye
  1,           // nose tip
  61, 291,     // mouth corners
  152          // chin
];

// ---------- LINES (matching Kotlin lines list) ----------

interface Line {
  p1: number;
  p2: number;
  alpha: number;
}

const LINES: Line[] = [
  { p1: 10, p2: 1, alpha: 1 }, { p1: 1, p2: 61, alpha: 1 }, { p1: 1, p2: 291, alpha: 1 },
  { p1: 1, p2: 133, alpha: 1 }, { p1: 1, p2: 145, alpha: 1 },
  { p1: 1, p2: 362, alpha: 1 }, { p1: 1, p2: 374, alpha: 1 },
  { p1: 1, p2: 205, alpha: 1 }, { p1: 1, p2: 425, alpha: 1 }, { p1: 1, p2: 152, alpha: 1 },
  { p1: 61, p2: 205, alpha: 1 }, { p1: 61, p2: 152, alpha: 1 },
  { p1: 291, p2: 425, alpha: 1 }, { p1: 291, p2: 152, alpha: 1 },
  { p1: 205, p2: 172, alpha: 1 }, { p1: 425, p2: 397, alpha: 1 },
  { p1: 205, p2: 145, alpha: 1 }, { p1: 425, p2: 374, alpha: 1 },
  { p1: 152, p2: 172, alpha: 1 }, { p1: 152, p2: 397, alpha: 1 },
  { p1: 172, p2: 61, alpha: 1 }, { p1: 397, p2: 291, alpha: 1 },
  { p1: 172, p2: 132, alpha: 1 }, { p1: 397, p2: 361, alpha: 1 },
  { p1: 132, p2: 205, alpha: 1 }, { p1: 361, p2: 425, alpha: 1 },
  { p1: 132, p2: 234, alpha: 1 }, { p1: 361, p2: 454, alpha: 1 },
  { p1: 234, p2: 103, alpha: 1 }, { p1: 454, p2: 332, alpha: 1 },
  { p1: 103, p2: 10, alpha: 1 }, { p1: 332, p2: 10, alpha: 1 },
  { p1: 145, p2: 132, alpha: 1 }, { p1: 145, p2: 234, alpha: 1 },
  { p1: 374, p2: 361, alpha: 1 }, { p1: 374, p2: 454, alpha: 1 },
  { p1: 159, p2: 10, alpha: 1 }, { p1: 386, p2: 10, alpha: 1 },
  { p1: 133, p2: 10, alpha: 1 }, { p1: 362, p2: 10, alpha: 1 },
  { p1: 33, p2: 103, alpha: 1 }, { p1: 263, p2: 332, alpha: 1 },
  { p1: 145, p2: 103, alpha: 1 }, { p1: 374, p2: 332, alpha: 1 },
  // Eye outlines (lower alpha)
  { p1: 33, p2: 145, alpha: 0.6 }, { p1: 145, p2: 133, alpha: 0.6 },
  { p1: 133, p2: 159, alpha: 0.6 }, { p1: 33, p2: 159, alpha: 0.6 },
  { p1: 263, p2: 374, alpha: 0.6 }, { p1: 374, p2: 362, alpha: 0.6 },
  { p1: 362, p2: 386, alpha: 0.6 }, { p1: 386, p2: 263, alpha: 0.6 },
];

const DOT_COLOR = '#00F3FE';
const DOT_RADIUS = 3;
const LINE_WIDTH = 1.5;
const GRID_COLOR = '#00F3FE';
const GRID_STROKE = 1.5;
const GRID_DASH = [GRID_STROKE, 6];
const TOGGLE_INTERVAL_MS = 5000;

interface FaceOverlayCanvasProps {
  faceData: FaceAnalysisData;
  containerWidth: number;
  containerHeight: number;
}

const FaceOverlayCanvas: React.FC<FaceOverlayCanvasProps> = ({
  faceData,
  containerWidth,
  containerHeight,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showGrid, setShowGrid] = useState(false);

  // Toggle between mesh lines and grid every 5 seconds
  useEffect(() => {
    if (!faceData.landmarks || faceData.landmarks.length === 0) return;
    const interval = setInterval(() => setShowGrid(prev => !prev), TOGGLE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [faceData.landmarks]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = containerWidth * dpr;
    canvas.height = containerHeight * dpr;
    canvas.style.width = `${containerWidth}px`;
    canvas.style.height = `${containerHeight}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, containerWidth, containerHeight);

    const { landmarks, imageWidth, imageHeight } = faceData;
    if (!landmarks || landmarks.length < 10) return;

    // Compute image-fit scaling (same as Kotlin ContentScale.Fit / CSS object-cover logic)
    // The image preview in ScanView uses object-cover, so we match that:
    const imgW = imageWidth;
    const imgH = imageHeight;
    const imgAspect = imgW / imgH;
    const containerAspect = containerWidth / containerHeight;

    let scale: number, offX: number, offY: number;
    if (imgAspect > containerAspect) {
      // Image is wider → height fills, crop sides (object-cover)
      scale = containerHeight / imgH;
      offX = (containerWidth - imgW * scale) / 2;
      offY = 0;
    } else {
      // Image is taller → width fills, crop top/bottom (object-cover)
      scale = containerWidth / imgW;
      offX = 0;
      offY = (containerHeight - imgH * scale) / 2;
    }

    const toCanvas = (pt: { x: number; y: number }): [number, number] => [
      offX + pt.x * scale,
      offY + pt.y * scale,
    ];

    if (showGrid) {
      drawFacialGrid(ctx, landmarks, scale, offX, offY);
    } else {
      drawLandmarkOverlay(ctx, landmarks, scale, offX, offY, toCanvas);
    }

    // Always draw dots (full set when lines shown, limited when grid shown)
    const hudPoints = showGrid ? LIMITED_HUD_POINTS : HUD_POINTS;
    ctx.fillStyle = DOT_COLOR;
    for (const idx of hudPoints) {
      if (idx < landmarks.length) {
        const [cx, cy] = toCanvas(landmarks[idx]);
        ctx.beginPath();
        ctx.arc(cx, cy, DOT_RADIUS, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [faceData, containerWidth, containerHeight, showGrid]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none z-10"
      style={{
        width: containerWidth,
        height: containerHeight,
        transition: 'opacity 0.5s ease',
      }}
    />
  );
};

// ---------- LANDMARK OVERLAY (lines + mesh) ----------

function drawLandmarkOverlay(
  ctx: CanvasRenderingContext2D,
  landmarks: { x: number; y: number }[],
  scale: number,
  offX: number,
  offY: number,
  toCanvas: (pt: { x: number; y: number }) => [number, number],
) {
  ctx.lineWidth = LINE_WIDTH;
  ctx.lineCap = 'round';

  for (const line of LINES) {
    if (line.p1 >= landmarks.length || line.p2 >= landmarks.length) continue;
    const [x1, y1] = toCanvas(landmarks[line.p1]);
    const [x2, y2] = toCanvas(landmarks[line.p2]);

    ctx.strokeStyle = hexWithAlpha(DOT_COLOR, line.alpha);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
}

// ---------- FACIAL GRID OVERLAY (5x3 proportional dotted grid) ----------

function drawFacialGrid(
  ctx: CanvasRenderingContext2D,
  landmarks: { x: number; y: number }[],
  scale: number,
  offX: number,
  offY: number,
) {
  if (landmarks.length <= 362) return;

  // Key landmarks
  const exR = landmarks[33];       // outer right canthus
  const exL = landmarks[263];      // outer left canthus
  const enL = landmarks[362];      // inner left canthus
  const gnathion = landmarks[152]; // chin
  const subnasale = landmarks[2] ?? landmarks[4]; // nose base

  // Face-oriented axes (u = horizontal along eye line, v = perpendicular)
  const bx = exL.x - exR.x;
  const by = exL.y - exR.y;
  const bLen = Math.max(1e-4, Math.sqrt(bx * bx + by * by));
  const ux = bx / bLen;
  const uy = by / bLen;
  const vx = -uy;
  const vy = ux;

  // Horizontal unit = left eye width projected on u axis
  const ewX = enL.x - exL.x;
  const ewY = enL.y - exL.y;
  const unitW = Math.max(1, Math.abs(ewX * ux + ewY * uy));

  // Vertical unit = chin-to-subnasale distance projected on v axis
  const csX = subnasale.x - gnathion.x;
  const csY = subnasale.y - gnathion.y;
  const unitH = Math.abs(csX * vx + csY * vy);

  const gridWidth = unitW * 5;
  const gridHeight = unitH * 3;

  // Center horizontally on eye midpoint, bottom edge on chin
  const eyeCx = (exL.x + exR.x) / 2;
  const eyeCy = (exL.y + exR.y) / 2;
  const eyeU = eyeCx * ux + eyeCy * uy;
  const chinV = gnathion.x * vx + gnathion.y * vy;

  const bottomCenterX = eyeU * ux + chinV * vx;
  const bottomCenterY = eyeU * uy + chinV * vy;

  // Top-left anchor
  const topLeftX = bottomCenterX - vx * gridHeight - ux * (gridWidth / 2);
  const topLeftY = bottomCenterY - vy * gridHeight - uy * (gridWidth / 2);

  const toCanvas = (x: number, y: number): [number, number] => [
    offX + x * scale,
    offY + y * scale,
  ];

  ctx.strokeStyle = GRID_COLOR;
  ctx.lineWidth = GRID_STROKE;
  ctx.lineCap = 'round';
  ctx.setLineDash(GRID_DASH);

  // Vertical lines (6 lines for 5 columns)
  for (let i = 0; i <= 5; i++) {
    const sX = topLeftX + ux * (i * unitW);
    const sY = topLeftY + uy * (i * unitW);
    const eX = sX + vx * gridHeight;
    const eY = sY + vy * gridHeight;
    const [sx, sy] = toCanvas(sX, sY);
    const [ex, ey] = toCanvas(eX, eY);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }

  // Horizontal lines (4 lines for 3 rows)
  for (let i = 0; i <= 3; i++) {
    const sX = topLeftX + vx * (i * unitH);
    const sY = topLeftY + vy * (i * unitH);
    const eX = sX + ux * gridWidth;
    const eY = sY + uy * gridWidth;
    const [sx, sy] = toCanvas(sX, sY);
    const [ex, ey] = toCanvas(eX, eY);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }

  ctx.setLineDash([]);
}

// ---------- UTIL ----------

function hexWithAlpha(hex: string, alpha: number): string {
  // Parse #RRGGBB and return rgba
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export default FaceOverlayCanvas;
