import { useEffect, useRef } from 'react';
import { AmbientMotionLevel, ColorMode, PaletteId } from '../types/fovea';

interface AmbientCanvasProps {
  palette: PaletteId;
  colorMode: ColorMode;
  motionLevel: AmbientMotionLevel;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  colorIndex: 0 | 1 | 2;
  alpha: number;
  shape: 'dot' | 'diamond' | 'cross' | 'wisp';
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

interface WaveLayer {
  baseYRatio: number;
  amplitudeRatio: number;
  freq1: number;
  freq2: number;
  speed1: number;
  speed2: number;
  phase: number;
  thicknessRatio: number;
  startColorIdx: 0 | 1 | 2;
  midColorIdx: 0 | 1 | 2;
  endColorIdx: 0 | 1 | 2;
  alphaFactor: number;
  crestStroke: boolean;
}

function parseColorToRgb(colorStr: string, fallback: RgbColor): RgbColor {
  const clean = colorStr.trim();
  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(clean);
  if (hexMatch) {
    let hex = hexMatch[1];
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map((c) => c + c)
        .join('');
    }
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    };
  }
  const rgbMatch = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(clean);
  if (rgbMatch) {
    return {
      r: Number(rgbMatch[1]),
      g: Number(rgbMatch[2]),
      b: Number(rgbMatch[3]),
    };
  }
  return fallback;
}

function rgba(c: RgbColor, a: number): string {
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

function lerpRgb(a: RgbColor, b: RgbColor, t: number): RgbColor {
  const k = Math.max(0, Math.min(1, t));
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
  };
}

function sampleTriadColor(triad: [RgbColor, RgbColor, RgbColor], phase: number): RgbColor {
  const wrapped = ((phase % 3) + 3) % 3;
  const idx = Math.floor(wrapped) as 0 | 1 | 2;
  const nextIdx = ((idx + 1) % 3) as 0 | 1 | 2;
  return lerpRgb(triad[idx], triad[nextIdx], wrapped - idx);
}

function resolvePaletteColors(): [string, string, string] {
  const styles = getComputedStyle(document.documentElement);
  const p = styles.getPropertyValue('--primary').trim() || '#4F46E5';
  const s = styles.getPropertyValue('--secondary').trim() || '#0891B2';
  const t = styles.getPropertyValue('--tertiary').trim() || '#7C3AED';
  return [p, s, t];
}

function getWaveLayers(palette: PaletteId): WaveLayer[] {
  if (palette === 'paper') {
    // Warm sunlit horizon bands drifting gently across the parchment
    return [
      {
        baseYRatio: 0.24,
        amplitudeRatio: 0.065,
        freq1: 0.0022,
        freq2: 0.0041,
        speed1: 0.42,
        speed2: -0.28,
        phase: 0.4,
        thicknessRatio: 0.34,
        startColorIdx: 0,
        midColorIdx: 1,
        endColorIdx: 2,
        alphaFactor: 0.95,
        crestStroke: true,
      },
      {
        baseYRatio: 0.56,
        amplitudeRatio: 0.075,
        freq1: 0.0018,
        freq2: 0.0036,
        speed1: -0.34,
        speed2: 0.24,
        phase: 2.3,
        thicknessRatio: 0.38,
        startColorIdx: 1,
        midColorIdx: 0,
        endColorIdx: 2,
        alphaFactor: 0.85,
        crestStroke: false,
      },
      {
        baseYRatio: 0.82,
        amplitudeRatio: 0.055,
        freq1: 0.0026,
        freq2: 0.0048,
        speed1: 0.38,
        speed2: 0.2,
        phase: 4.1,
        thicknessRatio: 0.3,
        startColorIdx: 2,
        midColorIdx: 1,
        endColorIdx: 0,
        alphaFactor: 0.8,
        crestStroke: true,
      },
    ];
  }

  if (palette === 'slate') {
    // Sleek architectural contour waves with crisp harmonic crests
    return [
      {
        baseYRatio: 0.22,
        amplitudeRatio: 0.055,
        freq1: 0.0028,
        freq2: 0.0052,
        speed1: 0.48,
        speed2: -0.3,
        phase: 0.2,
        thicknessRatio: 0.28,
        startColorIdx: 0,
        midColorIdx: 1,
        endColorIdx: 2,
        alphaFactor: 0.85,
        crestStroke: true,
      },
      {
        baseYRatio: 0.52,
        amplitudeRatio: 0.065,
        freq1: 0.0022,
        freq2: 0.0044,
        speed1: -0.4,
        speed2: 0.28,
        phase: 1.9,
        thicknessRatio: 0.34,
        startColorIdx: 1,
        midColorIdx: 0,
        endColorIdx: 1,
        alphaFactor: 0.9,
        crestStroke: true,
      },
      {
        baseYRatio: 0.8,
        amplitudeRatio: 0.05,
        freq1: 0.003,
        freq2: 0.0056,
        speed1: 0.44,
        speed2: -0.22,
        phase: 3.7,
        thicknessRatio: 0.28,
        startColorIdx: 2,
        midColorIdx: 1,
        endColorIdx: 0,
        alphaFactor: 0.78,
        crestStroke: true,
      },
    ];
  }

  if (palette === 'sage') {
    // Organic rolling greenhouse mist waves
    return [
      {
        baseYRatio: 0.25,
        amplitudeRatio: 0.08,
        freq1: 0.0021,
        freq2: 0.0039,
        speed1: 0.46,
        speed2: 0.24,
        phase: 0.7,
        thicknessRatio: 0.36,
        startColorIdx: 0,
        midColorIdx: 1,
        endColorIdx: 2,
        alphaFactor: 0.95,
        crestStroke: true,
      },
      {
        baseYRatio: 0.55,
        amplitudeRatio: 0.085,
        freq1: 0.0017,
        freq2: 0.0033,
        speed1: -0.38,
        speed2: 0.28,
        phase: 2.5,
        thicknessRatio: 0.4,
        startColorIdx: 1,
        midColorIdx: 2,
        endColorIdx: 0,
        alphaFactor: 0.85,
        crestStroke: false,
      },
      {
        baseYRatio: 0.84,
        amplitudeRatio: 0.065,
        freq1: 0.0024,
        freq2: 0.0046,
        speed1: 0.42,
        speed2: -0.26,
        phase: 4.6,
        thicknessRatio: 0.34,
        startColorIdx: 2,
        midColorIdx: 0,
        endColorIdx: 1,
        alphaFactor: 0.82,
        crestStroke: true,
      },
    ];
  }

  // Observatory Indigo: flowing aurora color waves across the sky
  return [
    {
      baseYRatio: 0.2,
      amplitudeRatio: 0.08,
      freq1: 0.0023,
      freq2: 0.0043,
      speed1: 0.5,
      speed2: -0.32,
      phase: 0.3,
      thicknessRatio: 0.38,
      startColorIdx: 0,
      midColorIdx: 1,
      endColorIdx: 2,
      alphaFactor: 1.0,
      crestStroke: true,
    },
    {
      baseYRatio: 0.52,
      amplitudeRatio: 0.09,
      freq1: 0.0018,
      freq2: 0.0037,
      speed1: -0.42,
      speed2: 0.28,
      phase: 2.1,
      thicknessRatio: 0.42,
      startColorIdx: 1,
      midColorIdx: 2,
      endColorIdx: 0,
      alphaFactor: 0.9,
      crestStroke: false,
    },
    {
      baseYRatio: 0.82,
      amplitudeRatio: 0.07,
      freq1: 0.0025,
      freq2: 0.0047,
      speed1: 0.46,
      speed2: -0.24,
      phase: 4.2,
      thicknessRatio: 0.34,
      startColorIdx: 2,
      midColorIdx: 0,
      endColorIdx: 1,
      alphaFactor: 0.88,
      crestStroke: true,
    },
  ];
}

export function AmbientCanvas({ palette, colorMode, motionLevel }: AmbientCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (motionLevel === 'off' || reducedMotion) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const colors = resolvePaletteColors();
    const rgbColors: [RgbColor, RgbColor, RgbColor] = [
      parseColorToRgb(colors[0], { r: 79, g: 70, b: 229 }),
      parseColorToRgb(colors[1], { r: 8, g: 145, b: 178 }),
      parseColorToRgb(colors[2], { r: 124, g: 58, b: 237 }),
    ];

    const isMobile = width < 768;
    const baseCount = isMobile ? 16 : 34;
    const count = motionLevel === 'vivid' ? Math.round(baseCount * 1.2) : baseCount;
    const alphaScale =
      motionLevel === 'vivid'
        ? colorMode === 'dark'
          ? 0.52
          : 0.38
        : colorMode === 'dark'
          ? 0.34
          : 0.22;

    const waveAlphaBase =
      motionLevel === 'vivid'
        ? colorMode === 'dark'
          ? 0.125
          : 0.082
        : colorMode === 'dark'
          ? 0.072
          : 0.048;

    const crestAlphaBase =
      motionLevel === 'vivid'
        ? colorMode === 'dark'
          ? 0.13
          : 0.09
        : colorMode === 'dark'
          ? 0.07
          : 0.05;

    const waveSpeedMultiplier = motionLevel === 'vivid' ? 0.9 : 0.58;
    const waveLayers = getWaveLayers(palette);

    const particles: Particle[] = [];
    for (let i = 0; i < count; i++) {
      const colorIndex = (i % 3) as 0 | 1 | 2;
      if (palette === 'indigo') {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.24,
          vy: (Math.random() - 0.5) * 0.2,
          size: 1.4 + Math.random() * 2.2,
          phase: Math.random() * Math.PI * 2,
          colorIndex,
          alpha: 0.4 + Math.random() * 0.6,
          shape: 'dot',
        });
      } else if (palette === 'paper') {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: 0.12 + Math.random() * 0.16,
          vy: 0.06 + Math.random() * 0.12,
          size: 1.5 + Math.random() * 2.4,
          phase: Math.random() * Math.PI * 2,
          colorIndex,
          alpha: 0.35 + Math.random() * 0.55,
          shape: 'dot',
        });
      } else if (palette === 'slate') {
        const axis = i % 2 === 0;
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: axis ? (Math.random() > 0.5 ? 0.22 : -0.22) : 0,
          vy: axis ? 0 : Math.random() > 0.5 ? 0.2 : -0.2,
          size: 3 + Math.random() * 3.5,
          phase: Math.random() * Math.PI * 2,
          colorIndex,
          alpha: 0.35 + Math.random() * 0.5,
          shape: i % 3 === 0 ? 'cross' : 'diamond',
        });
      } else {
        // Botanical Sage: rising pollen / firefly wisps
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.15,
          vy: -(0.16 + Math.random() * 0.22),
          size: 2 + Math.random() * 2.8,
          phase: Math.random() * Math.PI * 2,
          colorIndex,
          alpha: 0.4 + Math.random() * 0.55,
          shape: 'wisp',
        });
      }
    }

    let lastDraw = 0;
    const frameInterval = 1000 / 32; // Smooth yet CPU-light (~32fps)

    const drawColorWaves = (timeSec: number) => {
      const stepX = isMobile ? 24 : 32;

      for (let w = 0; w < waveLayers.length; w++) {
        const layer = waveLayers[w];
        const baseY = height * layer.baseYRatio;
        const amp = Math.max(24, height * layer.amplitudeRatio);
        const thickness = Math.max(180, height * (layer.thicknessRatio + 0.16));
        const t1 = timeSec * layer.speed1 * waveSpeedMultiplier + layer.phase;
        const t2 = timeSec * layer.speed2 * waveSpeedMultiplier - layer.phase * 0.7;

        // Smoothly cycle colors through the active theme's primary -> secondary -> tertiary triad
        const colorWavePhase = timeSec * 0.22 * waveSpeedMultiplier + layer.startColorIdx + w * 0.65;
        const cTop = sampleTriadColor(rgbColors, colorWavePhase);
        const cMid = sampleTriadColor(rgbColors, colorWavePhase + 0.9);
        const cDeep = sampleTriadColor(rgbColors, colorWavePhase + 1.8);
        const colorShift = (Math.sin(timeSec * 0.3 + layer.phase) + 1) * 0.22; // 0..0.44
        const fillAlpha = waveAlphaBase * layer.alphaFactor;

        // Build undulating crest curve points
        const topPoints: Array<[number, number]> = [];
        let minTopY = height;

        for (let x = -stepX; x <= width + stepX; x += stepX) {
          const wave1 = Math.sin(x * layer.freq1 + t1) * amp;
          const wave2 = Math.sin(x * layer.freq2 + t2) * (amp * 0.48);
          const yTop = baseY + wave1 + wave2;
          if (yTop < minTopY) minTopY = yTop;
          topPoints.push([x, yTop]);
        }

        const fadeBottomY = Math.min(height + 32, minTopY + thickness + amp * 1.4);

        // Whisper-soft vertical aurora fade (gentle crest, zero harsh edges)
        const vGrad = ctx.createLinearGradient(0, minTopY, 0, fadeBottomY);
        vGrad.addColorStop(0, rgba(cTop, fillAlpha * 0.85));
        vGrad.addColorStop(0.38, rgba(cMid, fillAlpha * 0.48));
        vGrad.addColorStop(0.76, rgba(cDeep, fillAlpha * 0.12));
        vGrad.addColorStop(1, rgba(cDeep, 0));

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(topPoints[0][0], topPoints[0][1]);
        for (let i = 1; i < topPoints.length; i++) {
          const [px, py] = topPoints[i - 1];
          const [cx, cy] = topPoints[i];
          ctx.quadraticCurveTo(px, py, (px + cx) * 0.5, (py + cy) * 0.5);
        }
        const lastTop = topPoints[topPoints.length - 1];
        ctx.lineTo(lastTop[0], lastTop[1]);
        ctx.lineTo(lastTop[0], fadeBottomY);
        ctx.lineTo(topPoints[0][0], fadeBottomY);
        ctx.closePath();

        ctx.fillStyle = vGrad;
        ctx.fill();

        // Ultra-delicate drifting color shimmer along the wave crest
        if (layer.crestStroke) {
          const crestGrad = ctx.createLinearGradient(0, 0, width, 0);
          crestGrad.addColorStop(0, rgba(cTop, 0));
          crestGrad.addColorStop(0.22 + colorShift * 0.4, rgba(cMid, crestAlphaBase));
          crestGrad.addColorStop(0.68 + colorShift * 0.25, rgba(cDeep, crestAlphaBase * 0.85));
          crestGrad.addColorStop(1, rgba(cTop, 0));

          ctx.beginPath();
          ctx.moveTo(topPoints[0][0], topPoints[0][1]);
          for (let i = 1; i < topPoints.length; i++) {
            const [px, py] = topPoints[i - 1];
            const [cx, cy] = topPoints[i];
            ctx.quadraticCurveTo(px, py, (px + cx) * 0.5, (py + cy) * 0.5);
          }
          ctx.strokeStyle = crestGrad;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    const drawFrame = (ts: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      if (ts - lastDraw < frameInterval) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      lastDraw = ts;
      const timeSec = ts * 0.001;

      ctx.clearRect(0, 0, width, height);

      // 1. Flowing multi-harmonic color waves using the active theme's primary/secondary/tertiary triad
      drawColorWaves(timeSec);

      // 2. Environment-specific subtle architectural / beam accents
      if (palette === 'paper') {
        ctx.save();
        ctx.globalAlpha = motionLevel === 'vivid' ? 0.065 : 0.035;
        ctx.fillStyle = colors[0];
        ctx.beginPath();
        ctx.moveTo(width * 0.08, 0);
        ctx.lineTo(width * 0.34, 0);
        ctx.lineTo(width * 0.62, height);
        ctx.lineTo(width * 0.36, height);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (palette === 'slate') {
        ctx.save();
        ctx.strokeStyle = colors[0];
        ctx.globalAlpha = colorMode === 'dark' ? 0.045 : 0.03;
        ctx.lineWidth = 1;
        const step = isMobile ? 48 : 64;
        for (let gx = step; gx < width; gx += step) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, height);
          ctx.stroke();
        }
        for (let gy = step; gy < height; gy += step) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(width, gy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Update & draw floating ambient particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += 0.018;

        if (palette === 'sage') {
          p.x += p.vx + Math.sin(p.phase) * 0.28;
          p.y += p.vy;
        } else {
          p.x += p.vx;
          p.y += p.vy;
        }

        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;
        if (p.y < -12) p.y = height + 12;
        if (p.y > height + 12) p.y = -12;

        const twinkle = 0.65 + 0.35 * Math.sin(p.phase);
        const col = colors[p.colorIndex];
        ctx.save();
        ctx.globalAlpha = p.alpha * alphaScale * twinkle;
        ctx.fillStyle = col;
        ctx.strokeStyle = col;

        if (p.shape === 'dot') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'wisp') {
          const rgb = rgbColors[p.colorIndex];
          const grad = ctx.createRadialGradient(p.x, p.y, 0.2, p.x, p.y, p.size * 2.2);
          grad.addColorStop(0, rgba(rgb, 1));
          grad.addColorStop(1, rgba(rgb, 0));
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'diamond') {
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - p.size);
          ctx.lineTo(p.x + p.size, p.y);
          ctx.lineTo(p.x, p.y + p.size);
          ctx.lineTo(p.x - p.size, p.y);
          ctx.closePath();
          ctx.stroke();
        } else if (p.shape === 'cross') {
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(p.x - p.size, p.y);
          ctx.lineTo(p.x + p.size, p.y);
          ctx.moveTo(p.x, p.y - p.size);
          ctx.lineTo(p.x, p.y + p.size);
          ctx.stroke();
        }

        ctx.restore();
      }

      // 4. Indigo subtle proximity starlight links
      if (palette === 'indigo') {
        const linkDist = isMobile ? 88 : 120;
        ctx.save();
        ctx.strokeStyle = colors[0];
        ctx.lineWidth = 0.7;
        for (let i = 0; i < particles.length; i++) {
          for (let j = i + 1; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const dist = Math.hypot(dx, dy);
            if (dist < linkDist) {
              ctx.globalAlpha = (1 - dist / linkDist) * alphaScale * 0.45;
              ctx.beginPath();
              ctx.moveTo(particles[i].x, particles[i].y);
              ctx.lineTo(particles[j].x, particles[j].y);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    const handleVisibility = () => {
      if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibility);
    rafId = requestAnimationFrame(drawFrame);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [palette, colorMode, motionLevel]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
      style={{ backgroundImage: 'var(--ambient-glow)' }}
    >
      <canvas ref={canvasRef} data-testid="ambient-canvas" className="block h-full w-full" />
    </div>
  );
}
