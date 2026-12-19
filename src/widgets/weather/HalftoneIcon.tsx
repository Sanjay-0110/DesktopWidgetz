// Draws the weather picture out of dots, like a newspaper photo (a "halftone").
// How it works: we paint the shape (a cloud, the sun...) on a hidden canvas, then cover the
// visible canvas with a grid of dots. Each dot is as big as the shape is solid underneath it,
// and dots shrink towards the left so the picture fades in, like in the Dribbble design.
import { useEffect, useRef } from "react";
import type { Condition } from "./weatherApi";

type Props = { condition: Condition; isDay: boolean; color: string };

// ---- Shapes, drawn on a 100 x 60 grid ------------------------------------------

function cloud(ctx: CanvasRenderingContext2D, dx = 0, dy = 0, scale = 1) {
  const blob = (x: number, y: number, r: number) => {
    ctx.moveTo(dx + x * scale + r * scale, dy + y * scale);
    ctx.arc(dx + x * scale, dy + y * scale, r * scale, 0, Math.PI * 2);
  };
  ctx.beginPath();
  blob(30, 40, 14); // left bump
  blob(50, 28, 19); // big middle bump
  blob(70, 38, 13); // right bump
  ctx.roundRect(dx + 18 * scale, dy + 36 * scale, 66 * scale, 18 * scale, 9 * scale); // flat bottom
  ctx.fill();
}

function sun(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function moon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  sun(ctx, x, y, r);
  ctx.globalCompositeOperation = "destination-out"; // cut a bite out to make a crescent
  sun(ctx, x + r * 0.55, y - r * 0.35, r * 0.85);
  ctx.globalCompositeOperation = "source-over";
}

function drawShape(ctx: CanvasRenderingContext2D, condition: Condition, isDay: boolean) {
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#fff";
  ctx.lineCap = "round";
  switch (condition) {
    case "clear":
      isDay ? sun(ctx, 50, 30, 22) : moon(ctx, 50, 30, 22);
      break;
    case "partly":
      isDay ? sun(ctx, 64, 22, 16) : moon(ctx, 64, 22, 15);
      cloud(ctx, -6, 6, 0.9);
      break;
    case "cloudy":
      cloud(ctx);
      break;
    case "fog":
      ctx.lineWidth = 6;
      for (const [y, from, to] of [[14, 20, 80], [28, 10, 70], [42, 26, 90], [56, 16, 66]]) {
        ctx.beginPath();
        ctx.moveTo(from, y);
        ctx.lineTo(to, y);
        ctx.stroke();
      }
      break;
    case "rain":
      cloud(ctx, 0, -10);
      ctx.lineWidth = 3.5;
      for (const x of [34, 46, 58, 70]) {
        ctx.beginPath();
        ctx.moveTo(x, 49);
        ctx.lineTo(x - 5, 59);
        ctx.stroke();
      }
      break;
    case "snow":
      cloud(ctx, 0, -10);
      for (const [x, y] of [[34, 51], [48, 56], [62, 51], [74, 57], [40, 59]]) sun(ctx, x, y, 2.6);
      break;
    case "thunder":
      cloud(ctx, 0, -10);
      ctx.beginPath();
      ctx.moveTo(54, 40);
      ctx.lineTo(42, 52);
      ctx.lineTo(50, 52);
      ctx.lineTo(44, 60);
      ctx.lineTo(60, 47);
      ctx.lineTo(52, 47);
      ctx.closePath();
      ctx.fill();
      break;
  }
}

// ---- Turning the shape into dots -----------------------------------------------

export default function HalftoneIcon({ condition, isDay, color }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const draw = () => {
      const ratio = window.devicePixelRatio || 1;
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (!width || !height) return;
      canvas.width = width;
      canvas.height = height;

      // 1. Paint the shape on a hidden canvas, scaled to fit.
      const mask = document.createElement("canvas");
      mask.width = width;
      mask.height = height;
      const m = mask.getContext("2d")!;
      const scale = Math.min(width / 100, height / 60) * 1.08;
      m.translate((width - 100 * scale) / 2, (height - 60 * scale) / 2);
      m.scale(scale, scale);
      drawShape(m, condition, isDay);
      const pixels = m.getImageData(0, 0, width, height).data;

      // Find where the shape starts and ends left to right, so the fade spans the shape itself.
      let left = width, right = 0;
      for (let y = 0; y < height; y += 4)
        for (let x = 0; x < width; x += 4)
          if (pixels[(y * width + x) * 4 + 3] > 12) {
            left = Math.min(left, x);
            right = Math.max(right, x);
          }
      if (right <= left) return;

      // 2. Cover the visible canvas with dots.
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      const gap = width / 48; // distance between dots: bigger number = finer dots
      let row = 0;
      for (let y = gap / 2; y < height; y += gap * 0.87, row++) {
        const shift = row % 2 ? gap / 2 : 0; // every other row is nudged, like a honeycomb
        for (let x = gap / 2 + shift; x < width; x += gap) {
          const solid = pixels[(Math.floor(y) * width + Math.floor(x)) * 4 + 3] / 255;
          if (solid < 0.05) continue;
          // Fade from tiny, dim dots on the left to big, bright dots on the right.
          const across = (x - left) / (right - left);
          const fade = Math.min(1, Math.max(0.06, Math.pow(across, 1.6)));
          const radius = gap * 0.5 * Math.sqrt(solid) * (0.18 + 0.82 * fade);
          ctx.globalAlpha = 0.45 + 0.55 * fade;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    draw();
    const observer = new ResizeObserver(draw); // redraw when the widget is resized
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [condition, isDay, color]);

  return <canvas ref={canvasRef} className="weather-icon" />;
}
