"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/components/theme/ThemeProvider";

interface StarParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  baseAlpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  isStar: boolean;
}

/**
 * Theme-aware layered background combining technical grid lines,
 * emerald ambient light fields, twinkling stars, subtle constellation links,
 * and interactive pointer glow while honoring reduced-motion preferences.
 */
export function AmbientHeroBackground() {
  const { theme } = useTheme();
  const themeRef = useRef<"dark" | "light">(theme);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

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

    const particleCount = width < 640 ? 20 : 38;
    const particles: StarParticle[] = Array.from({ length: particleCount }, (_, i) => ({
      x: ((i * 97) % Math.max(width, 1)) + Math.random() * 24,
      y: ((i * 53) % Math.max(height, 1)) + Math.random() * 24,
      vx: (Math.random() - 0.5) * 0.24,
      vy: -0.09 - Math.random() * 0.16,
      radius: 1.0 + (i % 4) * 0.55,
      baseAlpha: 0.28 + (i % 4) * 0.13,
      twinklePhase: (i * 0.85) % (Math.PI * 2),
      twinkleSpeed: 0.018 + (i % 5) * 0.006,
      isStar: i % 3 === 0,
    }));

    const pointerTarget = { x: width * 0.5, y: height * 0.35, active: false };
    const pointerSmooth = { x: width * 0.5, y: height * 0.35, intensity: 0 };
    const allowPointerGlow = !coarseQuery.matches;

    const handlePointerMove = (e: PointerEvent) => {
      if (!allowPointerGlow) return;
      const rect = container.getBoundingClientRect();
      pointerTarget.x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      pointerTarget.y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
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

    const drawStarFlare = (x: number, y: number, size: number, color: string) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - size, y);
      ctx.lineTo(x + size, y);
      ctx.moveTo(x, y - size);
      ctx.lineTo(x, y + size);
      ctx.stroke();
      ctx.restore();
    };

    const tick = () => {
      if (paused) return;
      ctx.clearRect(0, 0, width, height);

      const isLight = themeRef.current === "light";

      // Soft interactive pointer light field
      if (allowPointerGlow) {
        pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * 0.08;
        pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * 0.08;
        const targetIntensity = pointerTarget.active ? 1 : 0;
        pointerSmooth.intensity += (targetIntensity - pointerSmooth.intensity) * 0.06;

        if (pointerSmooth.intensity > 0.01) {
          const glowRadius = Math.min(width, 740) * 0.46;
          const grad = ctx.createRadialGradient(
            pointerSmooth.x,
            pointerSmooth.y,
            0,
            pointerSmooth.x,
            pointerSmooth.y,
            glowRadius
          );
          const centerAlpha = (isLight ? 0.11 : 0.14) * pointerSmooth.intensity;
          const midAlpha = (isLight ? 0.045 : 0.06) * pointerSmooth.intensity;
          grad.addColorStop(0, `rgba(16, 185, 129, ${centerAlpha.toFixed(4)})`);
          grad.addColorStop(0.5, `rgba(8, 127, 91, ${midAlpha.toFixed(4)})`);
          grad.addColorStop(1, "rgba(8, 127, 91, 0)");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
        }
      }

      // Move and twinkle stars
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.twinklePhase += p.twinkleSpeed;

        if (p.y < -14) {
          p.y = height + 12;
          p.x = (p.x + width * 0.27) % Math.max(width, 1);
        }
        if (p.x < -14) p.x = width + 12;
        if (p.x > width + 14) p.x = -12;
      }

      // Delicate constellation connector lines between neighboring stars
      const linkDist = 112;
      ctx.lineWidth = 0.7;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < linkDist) {
            const lineAlpha = (1 - dist / linkDist) * (isLight ? 0.14 : 0.16);
            ctx.strokeStyle = isLight
              ? `rgba(5, 120, 87, ${lineAlpha.toFixed(3)})`
              : `rgba(52, 211, 153, ${lineAlpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Draw stars & twinkling sparkles
      for (const p of particles) {
        const pulse = 0.55 + 0.45 * Math.sin(p.twinklePhase);
        const alpha = Math.min(0.95, p.baseAlpha * pulse + (isLight ? 0.06 : 0.1));

        if (p.isStar) {
          const starColor = isLight
            ? `rgba(4, 120, 87, ${alpha.toFixed(3)})`
            : `rgba(167, 243, 208, ${alpha.toFixed(3)})`;
          drawStarFlare(p.x, p.y, p.radius * (1.8 + pulse * 1.1), starColor);
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.isStar
          ? isLight
            ? `rgba(5, 150, 105, ${alpha.toFixed(3)})`
            : `rgba(209, 250, 229, ${alpha.toFixed(3)})`
          : isLight
          ? `rgba(6, 95, 70, ${(alpha * 0.8).toFixed(3)})`
          : `rgba(16, 185, 129, ${(alpha * 0.9).toFixed(3)})`;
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

  const isLight = theme === "light";

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Crisp multi-scale technical grid lines (adaptive for Dark & Light modes) */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--grid-line-major) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-line-major) 1px, transparent 1px), linear-gradient(to right, var(--grid-line-minor) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-line-minor) 1px, transparent 1px)",
          backgroundSize: "56px 56px, 56px 56px, 14px 14px, 14px 14px",
          maskImage: "radial-gradient(ellipse 85% 75% at 50% 30%, black 42%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 85% 75% at 50% 30%, black 42%, transparent 100%)",
        }}
      />

      {/* Animated emerald horizon accent line */}
      <div
        className="sb-horizon-beam absolute top-28 left-1/2 -translate-x-1/2 h-px w-[34rem] max-w-[90vw]"
        style={{
          background:
            "linear-gradient(90deg, transparent, var(--primary), transparent)",
        }}
      />

      {/* Ambient forest-green & emerald radial light fields */}
      <div
        className={`sb-ambient-orb-a absolute -top-32 left-1/2 -translate-x-1/2 h-[28rem] w-[48rem] max-w-[120vw] rounded-full blur-3xl ${
          isLight ? "opacity-20" : "opacity-35"
        }`}
        style={{
          background:
            "radial-gradient(circle at 50% 45%, rgba(16, 185, 129, 0.36), rgba(8, 127, 91, 0.14) 55%, transparent 75%)",
        }}
      />
      <div
        className={`sb-ambient-orb-b absolute top-28 -right-24 h-80 w-96 rounded-full blur-3xl ${
          isLight ? "opacity-15" : "opacity-25"
        }`}
        style={{
          background:
            "radial-gradient(circle, rgba(8, 127, 91, 0.34), rgba(16, 185, 129, 0.08) 60%, transparent 80%)",
        }}
      />

      {/* Lightweight GPU canvas for twinkling stars, constellation lines & pointer glow */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
