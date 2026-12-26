// Small radar minimap for the town and the Hinge (planning step 9: minimap).
// Drawn into a 2D canvas as a top-down sketch: river, gates, key places, caper jobs, and the Doctor.

export interface MinimapDot {
  x: number;
  z: number;
  color: string;
  label?: string;
  open?: boolean;
}

export interface MinimapView {
  inHinge: boolean;
  roomName: string;
  playerX: number;
  playerZ: number;
  gates: MinimapDot[];
  jobs: MinimapDot[];
  places: MinimapDot[];
  hinge: { x: number; z: number };
}

const MIN_X = -80;
const MAX_X = 84;
const MIN_Z = -50;
const MAX_Z = 46;

function px(w: number, h: number, x: number, z: number): { x: number; y: number } {
  return {
    x: ((x - MIN_X) / (MAX_X - MIN_X)) * w,
    y: ((z - MIN_Z) / (MAX_Z - MIN_Z)) * h,
  };
}

export function drawMinimap(canvas: HTMLCanvasElement, view: MinimapView): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(10,14,18,0.72)';
  ctx.fillRect(0, 0, w, h);
  const line = (x1: number, z1: number, x2: number, z2: number): void => {
    const a = px(w, h, x1, z1);
    const b = px(w, h, x2, z2);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  if (view.inHinge) {
    ctx.fillStyle = 'rgba(217,164,65,0.16)';
    ctx.fillRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#f5d99a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE HINGE', w / 2, h / 2 - 6);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#e8d2a8';
    ctx.fillText(view.roomName, w / 2, h / 2 + 14);
    return;
  }
  // River band across the town and the bay on the east side.
  const r1 = px(w, h, MIN_X, -2.4);
  const r2 = px(w, h, MAX_X, 8.8);
  ctx.fillStyle = 'rgba(52,110,140,0.5)';
  ctx.fillRect(0, r1.y, w, r2.y - r1.y);
  ctx.fillStyle = 'rgba(52,110,140,0.5)';
  ctx.fillRect(px(w, h, 60, MIN_Z).x, 0, w - px(w, h, 60, MIN_Z).x, r1.y);
  ctx.fillRect(px(w, h, 61, MIN_Z).x, r2.y, w - px(w, h, 61, MIN_Z).x, h - r2.y);
  // Light road grid lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let gx = -60; gx <= 60; gx += 20) line(gx, MIN_Z, gx, MAX_Z);
  for (let gz = -40; gz <= 40; gz += 20) line(MIN_X, gz, MAX_X, gz);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('N', 5, 12);
  ctx.textAlign = 'right';
  ctx.fillText('MAP · Marrow Bay', w - 6, h - 5);
  const dot = (d: MinimapDot, r: number, ring: boolean): void => {
    const p = px(w, h, d.x, d.z);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = d.open === false ? 'rgba(120,120,120,0.5)' : d.color;
    ctx.fill();
    if (ring) {
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 3.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  };
  for (const g of view.gates) dot(g, 2.6, true);
  for (const p of view.places) dot(p, 2.2, false);
  for (const j of view.jobs) dot(j, 3.4, !j.open);
  // The Hinge front: a red drop in a white ring.
  {
    const p = px(w, h, view.hinge.x, view.hinge.z);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5.6, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = '#e04848';
    ctx.fill();
  }
  // The Doctor: a bright arrow.
  {
    const p = px(w, h, view.playerX, view.playerZ);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe9a8';
    ctx.fill();
    ctx.strokeStyle = '#1a1208';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}
