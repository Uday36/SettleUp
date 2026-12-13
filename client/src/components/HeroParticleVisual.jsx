import { useEffect, useRef } from "react";

const SAGE_PALETTE = ["#5F7867", "#718B79", "#4C6353", "#829987"];
const ACCENT_PALETTE = ["#9C4A47", "#B05753", "#863B38", "#A7504D"];

function HeroParticleVisual() {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let prefersReduced = motionQuery.matches;

    const size = 420;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Offscreen mask for SettleUp's architectural split-circle & balance emblem
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const octx = off.getContext("2d");

    const drawMaskAndSample = () => {
      const particles = [];

      // 1. Sample main shared-group circle and offset balance split bars (sage)
      octx.clearRect(0, 0, size, size);
      octx.strokeStyle = "#000";
      octx.fillStyle = "#000";
      octx.lineCap = "round";
      octx.lineJoin = "round";

      // Bold open group ring
      octx.lineWidth = 40;
      octx.beginPath();
      octx.arc(202, 214, 144, 0.14 * Math.PI, 1.64 * Math.PI);
      octx.stroke();

      // Offset equilibrium / split bars
      octx.lineWidth = 34;
      octx.beginPath();
      octx.moveTo(132, 176);
      octx.lineTo(248, 176);
      octx.stroke();

      octx.beginPath();
      octx.moveTo(164, 252);
      octx.lineTo(280, 252);
      octx.stroke();

      const mainData = octx.getImageData(0, 0, size, size).data;
      const step = 4;

      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const alpha = mainData[(y * size + x) * 4 + 3];
          if (alpha > 128 && Math.random() > 0.28) {
            const jx = (Math.random() - 0.5) * 3.2;
            const jy = (Math.random() - 0.5) * 3.2;
            const ox = x + jx;
            const oy = y + jy;
            // Subtle depth layer per particle (0.85..1.05) for tactile richness
            const depth = 0.85 + Math.random() * 0.2;
            particles.push({
              ox,
              oy,
              x: prefersReduced ? ox : 210 + (ox - 210) * 0.72,
              y: prefersReduced ? oy : 210 + (oy - 210) * 0.72 + 12,
              vx: 0,
              vy: 0,
              r: (1.1 + Math.random() * 1.4) * depth,
              alpha: 0.78 + Math.random() * 0.22,
              color:
                SAGE_PALETTE[Math.floor(Math.random() * SAGE_PALETTE.length)],
            });
          }
        }
      }

      // 2. Sample settlement accent node in the open upper-right arc gap (burgundy)
      octx.clearRect(0, 0, size, size);
      octx.beginPath();
      octx.arc(334, 146, 27, 0, Math.PI * 2);
      octx.fill();

      const nodeData = octx.getImageData(0, 0, size, size).data;
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const alpha = nodeData[(y * size + x) * 4 + 3];
          if (alpha > 128 && Math.random() > 0.26) {
            const jx = (Math.random() - 0.5) * 3.0;
            const jy = (Math.random() - 0.5) * 3.0;
            const ox = x + jx;
            const oy = y + jy;
            particles.push({
              ox,
              oy,
              x: prefersReduced ? ox : 210 + (ox - 210) * 0.72,
              y: prefersReduced ? oy : 210 + (oy - 210) * 0.72 + 12,
              vx: 0,
              vy: 0,
              r: 1.15 + Math.random() * 1.35,
              alpha: 0.84 + Math.random() * 0.16,
              color:
                ACCENT_PALETTE[
                  Math.floor(Math.random() * ACCENT_PALETTE.length)
                ],
            });
          }
        }
      }

      return particles;
    };

    const particles = drawMaskAndSample();

    const mouse = { x: -9999, y: -9999, active: false };
    const tilt = { targetX: 0, targetY: 0, x: 0, y: 0 };
    let rafId = 0;
    let running = false;

    const drawStatic = () => {
      ctx.clearRect(0, 0, size, size);
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.ox, p.oy, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = () => {
      ctx.clearRect(0, 0, size, size);

      // Smooth pointer-driven 3D depth tilt on the emblem plane
      tilt.x += (tilt.targetX - tilt.x) * 0.08;
      tilt.y += (tilt.targetY - tilt.y) * 0.08;
      wrapper.style.transform = `perspective(900px) rotateX(${tilt.x.toFixed(2)}deg) rotateY(${tilt.y.toFixed(2)}deg)`;

      let stillMoving =
        mouse.active ||
        Math.abs(tilt.targetX - tilt.x) > 0.02 ||
        Math.abs(tilt.targetY - tilt.y) > 0.02;

      const radius = 64;
      const radiusSq = radius * radius;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const distSq = dx * dx + dy * dy;

        if (distSq < radiusSq && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const force = (radius - dist) / radius;
          p.vx += (dx / dist) * force * 2.4;
          p.vy += (dy / dist) * force * 2.4;
        }

        // CodeShapeARC spring return & viscous damping
        p.vx += (p.ox - p.x) * 0.08;
        p.vy += (p.oy - p.y) * 0.08;
        p.vx *= 0.84;
        p.vy *= 0.84;
        p.x += p.vx;
        p.y += p.vy;

        if (
          Math.abs(p.vx) > 0.015 ||
          Math.abs(p.vy) > 0.015 ||
          Math.abs(p.ox - p.x) > 0.04 ||
          Math.abs(p.oy - p.y) > 0.04
        ) {
          stillMoving = true;
        }

        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (stillMoving && !prefersReduced) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        running = false;
        rafId = 0;
      }
    };

    const startLoop = () => {
      if (prefersReduced) {
        drawStatic();
        return;
      }
      if (!running) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;

      mouse.x = nx * size;
      mouse.y = ny * size;
      mouse.active = true;

      if (e.pointerType !== "touch") {
        tilt.targetY = (nx - 0.5) * 9;
        tilt.targetX = (0.5 - ny) * 9;
      }

      startLoop();
    };

    const onPointerLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
      mouse.active = false;
      tilt.targetX = 0;
      tilt.targetY = 0;
      startLoop();
    };

    const onMotionChange = (e) => {
      prefersReduced = e.matches;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
        running = false;
      }
      if (prefersReduced) {
        wrapper.style.transform = "";
        drawStatic();
      } else {
        startLoop();
      }
    };

    if (prefersReduced) {
      drawStatic();
    } else {
      startLoop();
    }

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerleave", onPointerLeave);
    canvas.addEventListener("pointercancel", onPointerLeave);
    motionQuery.addEventListener("change", onMotionChange);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("pointercancel", onPointerLeave);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="mx-auto flex items-center justify-center will-change-transform"
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="SettleUp balance emblem"
        className="h-[260px] w-[260px] select-none cursor-default touch-pan-y sm:h-[340px] sm:w-[340px] lg:h-[400px] lg:w-[400px]"
      />
    </div>
  );
}

export default HeroParticleVisual;
