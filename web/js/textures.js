import { paint } from './util.js';
// Every surface is painted on a canvas when the game loads, so there are no image files.
const CREAM = '#e4d6b2',
  TEAL = '#247b76',
  RED = '#b8442c',
  GOLD = '#d99a34';
export const floorTile = () =>
  paint(
    512,
    512,
    (g) => {
      const corners = [
          [0, 0],
          [512, 0],
          [0, 512],
          [512, 512],
        ],
        ring = (r, c) => {
          g.fillStyle = c;
          for (const [x, y] of corners) {
            g.beginPath();
            g.arc(x, y, r, 0, 7);
            g.fill();
          }
        };
      g.fillStyle = CREAM;
      g.fillRect(0, 0, 512, 512);
      ring(172, TEAL);
      ring(120, CREAM);
      ring(92, GOLD);
      ring(70, CREAM);
      for (let i = 0; i < 8; i++) {
        const l = i % 2 ? 96 : 168,
          w = i % 2 ? 34 : 66;
        g.save();
        g.translate(256, 256);
        g.rotate((i * Math.PI) / 4);
        g.fillStyle = i % 2 ? TEAL : RED;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(w, -l / 2, 0, -l);
        g.quadraticCurveTo(-w, -l / 2, 0, 0);
        g.fill();
        g.restore();
      }
      for (const [r, c] of [
        [30, GOLD],
        [13, CREAM],
      ]) {
        g.fillStyle = c;
        g.beginPath();
        g.arc(256, 256, r, 0, 7);
        g.fill();
      }
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(${Math.random() < 0.5 ? '40,30,20' : '255,250,235'},.05)`;
        g.fillRect(Math.random() * 512, Math.random() * 512, 3 + Math.random() * 16, 2);
      }
      g.strokeStyle = '#8b8068';
      g.lineWidth = 6;
      g.strokeRect(0, 0, 512, 512);
    },
    [6, 6],
  );
export const plaster = (base) =>
  paint(512, 512, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * 512,
        y = Math.random() * 512,
        r = 20 + Math.random() * 90,
        q = g.createRadialGradient(x, y, 0, x, y, r),
        c = Math.random() < 0.5 ? '255,255,235' : '60,70,40';
      q.addColorStop(0, `rgba(${c},.055)`);
      q.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = q;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
export const brick = () =>
  paint(
    512,
    128,
    (g) => {
      g.fillStyle = '#5a4a40';
      g.fillRect(0, 0, 512, 128);
      for (let y = 0; y < 4; y++)
        for (let x = -1; x < 9; x++) {
          g.fillStyle = ['#a34d33', '#93432c', '#b0583c'][(x * 7 + y * 3 + 9) % 3];
          g.fillRect(x * 64 + (y % 2) * 32 + 3, y * 32 + 3, 58, 26);
        }
    },
    [2, 1],
  );
export const splashTiles = () =>
  paint(
    256,
    256,
    (g) => {
      for (let y = 0; y < 2; y++)
        for (let x = 0; x < 2; x++) {
          g.fillStyle = '#ece7d0';
          g.fillRect(x * 128, y * 128, 128, 128);
          if ((x + y) % 2) {
            g.fillStyle = '#4a9c93';
            g.save();
            g.translate(x * 128 + 64, y * 128 + 64);
            for (let i = 0; i < 4; i++) {
              g.rotate(Math.PI / 2);
              g.beginPath();
              g.ellipse(0, -24, 10, 20, 0, 0, 7);
              g.fill();
            }
            g.restore();
          }
          g.strokeStyle = '#a9b3a5';
          g.lineWidth = 5;
          g.strokeRect(x * 128, y * 128, 128, 128);
        }
    },
    [11, 1.2],
  );
export const paperTrim = () =>
  paint(1024, 96, (g) => {
    // yesterday's newspaper, cut into points
    g.fillStyle = '#efe6cf';
    g.beginPath();
    g.moveTo(0, 0);
    for (let x = 0; x < 1024; x += 64) {
      g.lineTo(x, 46);
      g.lineTo(x + 32, 92);
      g.lineTo(x + 64, 46);
    }
    g.lineTo(1024, 0);
    g.fill();
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#8d8778';
    for (let y = 8; y < 90; y += 8)
      for (let x = 6; x < 1024; x += 30) g.fillRect(x, y, 12 + ((x * y) % 14), 3);
  });
export const calendar = () =>
  paint(400, 560, (g) => {
    g.fillStyle = '#f8f0dd';
    g.fillRect(0, 0, 400, 560);
    const s = g.createLinearGradient(0, 0, 0, 250);
    s.addColorStop(0, '#f09a3e');
    s.addColorStop(1, '#f7cf7c');
    g.fillStyle = s;
    g.fillRect(0, 0, 400, 250);
    g.fillStyle = '#d8432f';
    g.beginPath();
    g.arc(200, 150, 62, 0, 7);
    g.fill();
    g.fillStyle = TEAL;
    g.beginPath();
    g.moveTo(0, 250);
    g.lineTo(110, 130);
    g.lineTo(210, 250);
    g.lineTo(300, 160);
    g.lineTo(400, 250);
    g.fill();
    g.fillStyle = CREAM;
    g.fillRect(0, 238, 400, 12);
    g.font = '700 28px sans-serif';
    g.textAlign = 'center';
    for (let d = 1; d <= 31; d++) {
      const i = d + 1;
      g.fillStyle = i % 7 === 0 ? '#d8432f' : '#33180a';
      g.fillText(d, 44 + (i % 7) * 52, 300 + Math.floor(i / 7) * 50);
    }
  });
export const stripes = () =>
  paint(256, 160, (g) => {
    for (let x = 0; x < 256; x += 16) {
      g.fillStyle = ['#d8432f', '#ffd05e', TEAL, '#efe6cf'][(x / 16) % 4];
      g.fillRect(x, 0, 16, 160);
    }
    g.fillStyle = 'rgba(0,0,0,.14)';
    for (let y = 0; y < 160; y += 6) g.fillRect(0, y, 256, 2);
  });
export const curtain = () =>
  paint(256, 512, (g) => {
    g.fillStyle = '#e8a53a';
    g.fillRect(0, 0, 256, 512);
    g.fillStyle = RED;
    for (let y = 0; y < 9; y++)
      for (let x = 0; x < 5; x++) {
        const cx = x * 60 + (y % 2) * 30,
          cy = y * 60 + 26;
        for (let p = 0; p < 5; p++) {
          g.beginPath();
          g.arc(cx + Math.cos(p * 1.257) * 10, cy + Math.sin(p * 1.257) * 10, 6, 0, 7);
          g.fill();
        }
      }
    g.fillRect(0, 476, 256, 36);
  });
export const nightView = () =>
  paint(256, 200, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 200);
    s.addColorStop(0, '#1d4d72');
    s.addColorStop(1, '#4b8296');
    g.fillStyle = s;
    g.fillRect(0, 0, 256, 200);
    g.fillStyle = '#12303c';
    g.fillRect(0, 150, 90, 50);
    g.fillRect(110, 168, 146, 40);
    g.fillRect(30, 134, 26, 18);
    g.fillStyle = '#ffc56b';
    g.fillRect(20, 164, 9, 12);
    g.fillRect(180, 178, 9, 11);
  });
export const clockFace = () =>
  paint(256, 256, (g) => {
    g.fillStyle = '#fbf3df';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#33180a';
    g.translate(128, 128);
    for (let i = 0; i < 12; i++) {
      g.rotate(Math.PI / 6);
      g.fillRect(-4, -112, 8, i % 3 === 2 ? 28 : 14);
    }
  });
export function skyline(w, h) {
  // the neighbourhood, asleep
  return paint(w, h, (g) => {
    const s = g.createRadialGradient(w / 2, h * 0.52, 0, w / 2, h * 0.52, Math.max(w, h) * 0.7);
    s.addColorStop(0, '#25525b');
    s.addColorStop(0.45, '#153740');
    s.addColorStop(1, '#081418');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    let seed = 7;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
      u = Math.max(w, h) / 100;
    for (let i = 0; i < 80; i++) {
      g.fillStyle = `rgba(220,240,255,${0.1 + r() * 0.4})`;
      g.fillRect(r() * w, r() * h * 0.32, u * 0.14, u * 0.14);
    }
    for (const [base, c, win] of [
      [0.36, '#143038', 0.1],
      [0.45, '#0f262d', 0.2],
    ])
      for (let x = -3 * u; x < w;) {
        const bw = (5 + r() * 8) * u,
          top = h * base - r() * 13 * u;
        g.fillStyle = c;
        g.fillRect(x, top, bw, h - top);
        if (r() < 0.55) {
          const tx = x + bw * (0.2 + r() * 0.4);
          g.fillRect(tx, top - 2.4 * u, 2.6 * u, 2.4 * u);
          g.fillRect(tx + 0.3 * u, top - 2.9 * u, 2 * u, 0.6 * u);
        } // water tank
        else if (r() < 0.5) {
          g.fillRect(x + bw * 0.6, top - 4 * u, 0.25 * u, 4 * u);
          g.fillRect(x + bw * 0.6 - u, top - 3.6 * u, 2.2 * u, 0.22 * u);
        } // aerial
        for (let wy = top + 1.6 * u; wy < top + 14 * u; wy += 2.6 * u)
          for (let wx = x + u; wx < x + bw - 1.6 * u; wx += 2 * u)
            if (r() < win) {
              g.fillStyle = r() < 0.8 ? 'rgba(255,190,100,.5)' : 'rgba(170,225,255,.45)';
              g.fillRect(wx, wy, u, 1.4 * u);
            }
        x += bw + r() * u;
      }
    const f = g.createLinearGradient(0, h * 0.3, 0, h * 0.7);
    f.addColorStop(0, 'rgba(10,26,31,0)');
    f.addColorStop(1, 'rgba(10,26,31,1)');
    g.fillStyle = f;
    g.fillRect(0, h * 0.3, w, h * 0.7);
  });
}
