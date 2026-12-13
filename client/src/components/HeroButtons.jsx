import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";

function canHoverPointer() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return (
    window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function prefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function MagneticButton({
  to,
  href,
  onClick,
  children,
  className = "",
  type = "button",
  disabled = false,
  strength = 0.34,
  maxOffset = 10,
  ...rest
}) {
  const outerRef = useRef(null);
  const innerRef = useRef(null);
  const rafRef = useRef(0);
  const physicsRef = useRef({
    targetX: 0,
    targetY: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    ix: 0,
    iy: 0,
    ivx: 0,
    ivy: 0,
    scale: 1,
    targetScale: 1,
    lastTime: 0,
  });

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const stepSpring = (now) => {
    const p = physicsRef.current;
    const dt = p.lastTime
      ? Math.min(0.032, (now - p.lastTime) / 1000)
      : 0.016;
    p.lastTime = now;

    // Outer spring (185, 16, 0.38) & inner content parallax spring (210, 18, 0.32)
    const ax = (185 * (p.targetX - p.x) - 16 * p.vx) / 0.38;
    const ay = (185 * (p.targetY - p.y) - 16 * p.vy) / 0.38;
    p.vx += ax * dt;
    p.vy += ay * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    const itx = p.targetX * 0.35;
    const ity = p.targetY * 0.35;
    const iax = (210 * (itx - p.ix) - 18 * p.ivx) / 0.32;
    const iay = (210 * (ity - p.iy) - 18 * p.ivy) / 0.32;
    p.ivx += iax * dt;
    p.ivy += iay * dt;
    p.ix += p.ivx * dt;
    p.iy += p.ivy * dt;

    p.scale += (p.targetScale - p.scale) * 0.25;

    if (outerRef.current) {
      outerRef.current.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0) scale(${p.scale.toFixed(4)})`;
    }
    if (innerRef.current) {
      innerRef.current.style.transform = `translate3d(${p.ix.toFixed(2)}px, ${p.iy.toFixed(2)}px, 0)`;
    }

    const settled =
      Math.abs(p.targetX - p.x) < 0.05 &&
      Math.abs(p.targetY - p.y) < 0.05 &&
      Math.abs(p.vx) < 0.05 &&
      Math.abs(p.vy) < 0.05 &&
      Math.abs(p.targetScale - p.scale) < 0.002;

    if (!settled) {
      rafRef.current = window.requestAnimationFrame(stepSpring);
    } else {
      rafRef.current = 0;
      p.lastTime = 0;
    }
  };

  const wakeSpring = () => {
    if (!rafRef.current) {
      rafRef.current = window.requestAnimationFrame(stepSpring);
    }
  };

  const handleMouseMove = (e) => {
    if (disabled || !canHoverPointer() || !outerRef.current) return;
    const rect = outerRef.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    physicsRef.current.targetX = Math.max(-maxOffset, Math.min(maxOffset, dx));
    physicsRef.current.targetY = Math.max(-maxOffset, Math.min(maxOffset, dy));
    wakeSpring();
  };

  const handleMouseLeave = () => {
    physicsRef.current.targetX = 0;
    physicsRef.current.targetY = 0;
    physicsRef.current.targetScale = 1;
    wakeSpring();
  };

  const handlePointerDown = () => {
    if (disabled || prefersReducedMotion()) return;
    physicsRef.current.targetScale = 0.97;
    wakeSpring();
  };

  const handlePointerUp = () => {
    physicsRef.current.targetScale = 1;
    wakeSpring();
  };

  const innerContent = (
    <span
      ref={innerRef}
      className="inline-flex items-center justify-center gap-[inherit] will-change-transform"
    >
      {children}
    </span>
  );

  const renderElement = () => {
    if (to) {
      return (
        <Link to={to} onClick={onClick} className={className} {...rest}>
          {innerContent}
        </Link>
      );
    }

    if (href) {
      return (
        <a href={href} onClick={onClick} className={className} {...rest}>
          {innerContent}
        </a>
      );
    }

    return (
      <button
        type={type}
        onClick={onClick}
        disabled={disabled}
        className={className}
        {...rest}
      >
        {innerContent}
      </button>
    );
  };

  return (
    <span
      ref={outerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="inline-flex will-change-transform"
    >
      {renderElement()}
    </span>
  );
}
