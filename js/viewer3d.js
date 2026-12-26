// Interactive 3D Canvas Renderer for UMEVA (Zero-dependency, drag-to-rotate 360°)
// Supports: 'crest', 'tee', 'hoodie', 'cap'

export class Umeva3DViewer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.silhouette = options.silhouette || "crest";
    this.colorHex = options.colorHex || "#18181c";
    this.autoRotate = options.autoRotate !== false;

    this.rotY = 0.25;
    this.rotX = -0.08;
    this.velY = 0;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.rafId = null;

    this.prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    if (this.prefersReducedMotion) this.autoRotate = false;

    this._bindEvents();
    this._start();
  }

  setSilhouette(silhouette) {
    this.silhouette = silhouette;
  }

  setColor(hex) {
    this.colorHex = hex || "#18181c";
  }

  setAutoRotate(enabled) {
    this.autoRotate = enabled;
  }

  reset() {
    this.rotY = 0.25;
    this.rotX = -0.08;
    this.velY = 0;
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  _bindEvents() {
    const start = (x, y) => {
      this.dragging = true;
      this.lastX = x;
      this.lastY = y;
      this.velY = 0;
    };
    const move = (x, y) => {
      if (!this.dragging) return;
      const dx = x - this.lastX;
      const dy = y - this.lastY;
      this.rotY += dx * 0.012;
      this.rotX = Math.max(-0.5, Math.min(0.5, this.rotX + dy * 0.008));
      this.velY = dx * 0.0025;
      this.lastX = x;
      this.lastY = y;
    };
    const end = () => {
      this.dragging = false;
    };

    this.canvas.addEventListener("pointerdown", (e) => {
      this.canvas.setPointerCapture?.(e.pointerId);
      start(e.clientX, e.clientY);
    });
    this.canvas.addEventListener("pointermove", (e) => move(e.clientX, e.clientY));
    this.canvas.addEventListener("pointerup", end);
    this.canvas.addEventListener("pointercancel", end);
  }

  _start() {
    const loop = () => {
      if (!this.dragging) {
        if (this.autoRotate) {
          this.rotY += 0.0075;
        } else if (Math.abs(this.velY) > 0.0001) {
          this.rotY += this.velY;
          this.velY *= 0.94;
        }
      }
      this._render();
      this.rafId = requestAnimationFrame(loop);
    };
    loop();
  }

  _project(x, y, z, cx, cy, scale) {
    const cosY = Math.cos(this.rotY);
    const sinY = Math.sin(this.rotY);
    const cosX = Math.cos(this.rotX);
    const sinX = Math.sin(this.rotX);

    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    const fov = 5.4;
    const perspective = fov / (fov + z2);
    return {
      x: cx + x1 * scale * perspective,
      y: cy + y2 * scale * perspective,
      z: z2,
      p: perspective,
    };
  }

  _drawGoldPedestal(ctx, cx, cy, scale) {
    const y = 1.48;
    const ringPts = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      ringPts.push(this._project(Math.cos(a) * 1.15, y, Math.sin(a) * 1.15, cx, cy, scale));
    }
    ctx.beginPath();
    ringPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = "rgba(212, 180, 117, 0.35)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Inner glow ellipse
    const inner = this._project(0, y, 0, cx, cy, scale);
    const grad = ctx.createRadialGradient(inner.x, inner.y, 4, inner.x, inner.y, scale * 1.05);
    grad.addColorStop(0, "rgba(212, 180, 117, 0.22)");
    grad.addColorStop(1, "rgba(212, 180, 117, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(inner.x, inner.y, scale * 1.05, scale * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawCrest3D(ctx, cx, cy, scale) {
    const goldGrad = ctx.createLinearGradient(cx - 120, cy - 120, cx + 120, cy + 140);
    goldGrad.addColorStop(0, "#f5e3b3");
    goldGrad.addColorStop(0.45, "#cfa962");
    goldGrad.addColorStop(1, "#8f6c30");

    // Outer metallic halo ring
    const ring = [];
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      ring.push(this._project(Math.cos(a) * 1.08, Math.sin(a) * 1.08, 0, cx, cy - 14, scale));
    }
    ctx.beginPath();
    ring.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = "rgba(212, 180, 117, 0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Back extrusion + Front U-V Emblem
    [-0.14, 0, 0.14].forEach((zOff, layerIdx) => {
      const isFront = layerIdx === 2;
      const stroke = isFront ? goldGrad : `rgba(160, 124, 58, ${0.28 + layerIdx * 0.2})`;
      const width = isFront ? 5.2 : 3.2;

      // U curve
      const uPts = [
        [-0.58, -0.52],
        [-0.58, 0.16],
        [-0.46, 0.54],
        [-0.22, 0.72],
        [0, 0.76],
        [0.22, 0.72],
        [0.46, 0.54],
        [0.58, 0.16],
        [0.58, -0.52],
      ];
      ctx.beginPath();
      uPts.forEach(([x, y], i) => {
        const pt = this._project(x, y, zOff, cx, cy - 14, scale);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.stroke();

      // V core
      const vPts = [
        [-0.32, -0.52],
        [0, 0.44],
        [0.32, -0.52],
      ];
      ctx.beginPath();
      vPts.forEach(([x, y], i) => {
        const pt = this._project(x, y, zOff, cx, cy - 14, scale);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();

      // Top diamond
      const dPts = [
        [0, -0.82],
        [0.11, -0.68],
        [0, -0.54],
        [-0.11, -0.68],
      ];
      ctx.beginPath();
      dPts.forEach(([x, y], i) => {
        const pt = this._project(x, y, zOff, cx, cy - 14, scale);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fillStyle = isFront ? goldGrad : "rgba(180, 142, 72, 0.35)";
      ctx.fill();
    });

    // Subtle wordmark below emblem
    ctx.fillStyle = "rgba(246, 242, 232, 0.88)";
    ctx.font = `500 ${Math.round(scale * 0.22)}px "Cormorant Garamond", Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText("UMEVA", cx, cy + scale * 1.15);
    ctx.fillStyle = "rgba(212, 180, 117, 0.72)";
    ctx.font = `400 ${Math.round(scale * 0.085)}px Inter, sans-serif`;
    ctx.fillText("EST. 2026", cx, cy + scale * 1.32);
  }

  _drawGarmentExtrusion(ctx, cx, cy, scale, outline, isHoodie = false) {
    const layers = [-0.22, -0.11, 0, 0.11, 0.22];
    const fillFront = this.colorHex === "#e9e2d2" ? "#dfd6c2" : this.colorHex;
    const strokeGold = "rgba(212, 180, 117, 0.52)";

    // Back-to-front ordering based on cos(rotY)
    const cosY = Math.cos(this.rotY);
    const ordered = cosY >= 0 ? layers : [...layers].reverse();

    ordered.forEach((z, idx) => {
      const isOuter = idx === ordered.length - 1;
      const pts = outline.map(([x, y]) => this._project(x, y, z, cx, cy - 10, scale));
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();

      if (isOuter) {
        const g = ctx.createLinearGradient(cx - scale, cy - scale, cx + scale, cy + scale);
        g.addColorStop(0, fillFront);
        g.addColorStop(0.5, this._shadeHex(fillFront, 16));
        g.addColorStop(1, this._shadeHex(fillFront, -18));
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = strokeGold;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Subtle gold embroidery crest on chest
        const chest = this._project(0.24, -0.22, z + 0.02, cx, cy - 10, scale);
        const crestScale = scale * 0.11;
        ctx.strokeStyle = "#e6ca89";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(chest.x - crestScale * 0.55, chest.y - crestScale * 0.5);
        ctx.lineTo(chest.x - crestScale * 0.55, chest.y + crestScale * 0.25);
        ctx.quadraticCurveTo(chest.x, chest.y + crestScale * 0.85, chest.x + crestScale * 0.55, chest.y + crestScale * 0.25);
        ctx.lineTo(chest.x + crestScale * 0.55, chest.y - crestScale * 0.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(chest.x - crestScale * 0.28, chest.y - crestScale * 0.45);
        ctx.lineTo(chest.x, chest.y + crestScale * 0.35);
        ctx.lineTo(chest.x + crestScale * 0.28, chest.y - crestScale * 0.45);
        ctx.stroke();

        if (isHoodie) {
          // Hood contour & pocket seam
          const pocket = [
            [-0.4, 0.32],
            [0.4, 0.32],
            [0.48, 0.72],
            [-0.48, 0.72],
          ].map(([x, y]) => this._project(x, y, z + 0.015, cx, cy - 10, scale));
          ctx.beginPath();
          pocket.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.closePath();
          ctx.strokeStyle = "rgba(212, 180, 117, 0.28)";
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = "rgba(18, 18, 22, 0.45)";
        ctx.fill();
        ctx.strokeStyle = "rgba(212, 180, 117, 0.14)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    });
  }

  _drawCap3D(ctx, cx, cy, scale) {
    // 3D wireframe + shaded crown dome + curved brim
    for (let ringIdx = 0; ringIdx <= 6; ringIdx++) {
      const lat = (ringIdx / 6) * (Math.PI * 0.48);
      const r = Math.cos(lat) * 0.88;
      const y = -Math.sin(lat) * 0.78 + 0.2;
      const pts = [];
      for (let i = 0; i <= 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        pts.push(this._project(Math.cos(a) * r, y, Math.sin(a) * r * 0.94, cx, cy - 6, scale));
      }
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = ringIdx === 0 ? "rgba(212, 180, 117, 0.7)" : "rgba(212, 180, 117, 0.28)";
      ctx.lineWidth = ringIdx === 0 ? 2 : 1;
      ctx.stroke();
    }

    // 6-panel meridians
    for (let pIdx = 0; pIdx < 6; pIdx++) {
      const a = (pIdx / 6) * Math.PI * 2;
      ctx.beginPath();
      for (let s = 0; s <= 12; s++) {
        const lat = (s / 12) * (Math.PI * 0.48);
        const r = Math.cos(lat) * 0.88;
        const y = -Math.sin(lat) * 0.78 + 0.2;
        const pt = this._project(Math.cos(a) * r, y, Math.sin(a) * r * 0.94, cx, cy - 6, scale);
        if (s === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.strokeStyle = "rgba(212, 180, 117, 0.34)";
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Brim visor
    const brim = [];
    for (let i = 0; i <= 18; i++) {
      const t = (i / 18 - 0.5) * Math.PI * 0.82;
      brim.push(this._project(Math.sin(t) * 0.85, 0.22 + Math.abs(t) * 0.08, Math.cos(t) * 1.38, cx, cy - 6, scale));
    }
    for (let i = 18; i >= 0; i--) {
      const t = (i / 18 - 0.5) * Math.PI * 0.82;
      brim.push(this._project(Math.sin(t) * 0.85, 0.2, Math.cos(t) * 0.8, cx, cy - 6, scale));
    }
    ctx.beginPath();
    brim.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = this._shadeHex(this.colorHex, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(212, 180, 117, 0.65)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Front gold crest dot
    const front = this._project(0, -0.18, 0.84, cx, cy - 6, scale);
    ctx.fillStyle = "#f0dca8";
    ctx.beginPath();
    ctx.arc(front.x, front.y, scale * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }

  _shadeHex(hex, percent) {
    const clean = hex.replace("#", "");
    if (clean.length !== 6) return hex;
    const num = parseInt(clean, 16);
    const r = Math.min(255, Math.max(0, (num >> 16) + percent));
    const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + percent));
    const b = Math.min(255, Math.max(0, (num & 0x0000ff) + percent));
    return `rgb(${r},${g},${b})`;
  }

  _render() {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h * 0.5;
    const scale = Math.min(w, h) * 0.285;

    this._drawGoldPedestal(ctx, cx, cy, scale);

    if (this.silhouette === "crest") {
      this._drawCrest3D(ctx, cx, cy, scale);
    } else if (this.silhouette === "tee") {
      const teeOutline = [
        [-0.3, -0.82], [0, -0.68], [0.3, -0.82],
        [0.64, -0.72], [1.14, -0.16], [0.84, 0.14],
        [0.66, -0.12], [0.66, 0.96], [-0.66, 0.96],
        [-0.66, -0.12], [-0.84, 0.14], [-1.14, -0.16],
        [-0.64, -0.72],
      ];
      this._drawGarmentExtrusion(ctx, cx, cy, scale, teeOutline, false);
    } else if (this.silhouette === "hoodie") {
      const hoodieOutline = [
        [-0.34, -0.96], [0, -1.06], [0.34, -0.96],
        [0.66, -0.76], [1.06, -0.02], [0.92, 0.68],
        [0.68, 0.68], [0.66, -0.12], [0.66, 0.98],
        [-0.66, 0.98], [-0.66, -0.12], [-0.68, 0.68],
        [-0.92, 0.68], [-1.06, -0.02], [-0.66, -0.76],
      ];
      this._drawGarmentExtrusion(ctx, cx, cy, scale, hoodieOutline, true);
    } else if (this.silhouette === "cap") {
      this._drawCap3D(ctx, cx, cy, scale);
    }
  }
}
