"use client";

import { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  mint: boolean;
}

export function AmbientHeroBackground() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarseQuery = window.matchMedia("(pointer: coarse)");
    if (motionQuery.matches) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = container.clientWidth;
    let height = container.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = container.clientWidth;
      height = container.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const particleCount = width < 640 ? 14 : 26;
    const particles: Particle[] = Array.from({ length: particleCount }, (_, i) => ({
      x: ((i * 97) % Math.max(width, 1)) + Math.random() * 24,
      y: ((i * 53) % Math.max(height, 1)) + Math.random() * 24,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -0.08 - Math.random() * 0.16,
      radius: 1.0 + (i % 3) * 0.55,
      alpha: 0.12 + (i % 4) * 0.06,
      mint: i % 3 === 0,
    }));

    const pointerTarget = { x: width * 0.5, y: height * 0.35, active: false };
    const pointerSmooth = { x: width * 0.5, y: height * 0.35, intensity: 0 };
    const allowPointerGlow = !coarseQuery.matches;

    const handlePointerMove = (e: PointerEvent) => {
      if (!allowPointerGlow) return;
      const rect = container.getBoundingClientRect();
      const clampedX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const clampedY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
      pointerTarget.x = clampedX;
      pointerTarget.y = clampedY;
      pointerTarget.active = true;
    };

    const handlePointerLeave = () => {
      pointerTarget.active = false;
    };

    const hostSection = container.parentElement;
    if (hostSection && allowPointerGlow) {
      hostSection.addEventListener("pointermove", handlePointerMove, { passive: true });
      hostSection.addEventListener("pointerleave", handlePointerLeave, { passive: true });
    }

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    let rafId = 0;
    let paused = document.hidden;

    const tick = () => {
      if (paused) return;

      ctx.clearRect(0, 0, width, height);

      // Soft interactive pointer light field (interpolated cleanly inside RAF)
      if (allowPointerGlow) {
        pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * 0.08;
        pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * 0.08;
        const targetIntensity = pointerTarget.active ? 1 : 0;
        pointerSmooth.intensity += (targetIntensity - pointerSmooth.intensity) * 0.06;

        if (pointerSmooth.intensity > 0.01) {
          const glowRadius = Math.min(width, 720) * 0.45;
          const grad = ctx.createRadialGradient(
            pointerSmooth.x,
            pointerSmooth.y,
            0,
            pointerSmooth.x,
            pointerSmooth.y,
            glowRadius
          );
          grad.addColorStop(0, `rgba(16, 185, 129, ${(0.09 * pointerSmooth.intensity).toFixed(4)})`);
          grad.addColorStop(0.5, `rgba(8, 127, 91, ${(0.04 * pointerSmooth.intensity).toFixed(4)})`);
          grad.addColorStop(1, "rgba(8, 127, 91, 0)");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
        }
      }

      // Floating subtle emerald & mint particles
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;

        if (p.y < -12) {
          p.y = height + 10;
          p.x = (p.x + width * 0.27) % Math.max(width, 1);
        }
        if (p.x < -12) p.x = width + 10;
        if (p.x > width + 12) p.x = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.mint
          ? `rgba(110, 231, 183, ${p.alpha})`
          : `rgba(16, 185, 129, ${p.alpha})`;
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      paused = document.hidden;
      if (!paused && rafId === 0) {
        rafId = window.requestAnimationFrame(tick);
      } else if (paused && rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const handleMotionChange = () => {
      if (motionQuery.matches) {
        paused = true;
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        ctx.clearRect(0, 0, width, height);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    motionQuery.addEventListener("change", handleMotionChange);

    if (!paused) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      motionQuery.removeEventListener("change", handleMotionChange);
      if (hostSection && allowPointerGlow) {
        hostSection.removeEventListener("pointermove", handlePointerMove);
        hostSection.removeEventListener("pointerleave", handlePointerLeave);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Subtle masked technical grid texture */}
      <div
        className="absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(16, 185, 129, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(16, 185, 129, 0.14) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 75% 65% at 50% 30%, black 35%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 75% 65% at 50% 30%, black 35%, transparent 100%)",
        }}
      />

      {/* Ambient forest-green & emerald radial light fields */}
      <div
        className="sb-ambient-orb-a absolute -top-32 left-1/2 -translate-x-1/2 h-[28rem] w-[48rem] max-w-[120vw] rounded-full blur-3xl opacity-25"
        style={{
          background:
            "radial-gradient(circle at 50% 45%, rgba(16, 185, 129, 0.36), rgba(8, 127, 91, 0.14) 55%, transparent 75%)",
        }}
      />
      <div
        className="sb-ambient-orb-b absolute top-28 -right-24 h-80 w-96 rounded-full blur-3xl opacity-20"
        style={{
          background:
            "radial-gradient(circle, rgba(8, 127, 91, 0.34), rgba(16, 185, 129, 0.08) 60%, transparent 80%)",
        }}
      />

      {/* Lightweight GPU canvas for particles & clamped pointer glow */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
