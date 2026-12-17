import { combustion } from './combustion';
import type { Frame } from './story';

// Draw the machined parts once at display resolution. Only the pose, phosphor
// display and the lamp change per frame. All geometry uses the same local origin.
type Pen = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const W = 360,
  H = 280;
function metal(c: Pen, y: number, h: number, colors: string[], x = 0, w = 0) {
  const g = c.createLinearGradient(x, y, x + w, y + h);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}
function box(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: Paint,
) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function disc(c: Pen, x: number, y: number, r: number, fill: Paint) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function halo(c: Pen, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  disc(c, x, y, r, g);
}
function bolt(c: Pen, x: number, y: number, angle: number) {
  c.save();
  c.translate(x, y);
  disc(c, 0, 0.7, 4.25, '#e0eaf45c');
  disc(c, 0, 0, 4.15, '#0b0f15');
  disc(c, 0, 0, 3.35, metal(c, -3, 6, ['#a5b0b8', '#42505d', '#303d46']));
  c.rotate(angle);
  box(c, -2.6, -0.75, 5.2, 1.5, 0.7, '#10151d');
  c.restore();
}
const brass = [
  '#835321',
  '#ffde91',
  '#f4b951',
  '#a8621a',
  '#65360c',
  '#e59b3e',
  '#603712',
];
const steel = [
  '#80909d',
  '#d5dce2',
  '#7b8993',
  '#37434f',
  '#18222d',
  '#536271',
  '#10161e',
];

function earpiece(c: Pen, side: number) {
  c.save();
  c.scale(side, 1);
  box(c, 97, -34, 40, 72, 14, '#070a0e');
  box(c, 108, -33, 28, 68, 12, metal(c, -33, 68, steel));
  box(c, 117, -34, 17, 68, 8, metal(c, -34, 68, brass));
  for (let i = 0; i < 3; i++)
    box(c, 120 + i * 4, -33, 1.2, 65, 0.5, '#38200c84');
  box(c, 104, -44, 20, 89, 9, '#080a10');
  box(c, 104, -43, 19, 86, 8, metal(c, -43, 86, steel));
  box(
    c,
    107,
    -39,
    13,
    79,
    6,
    metal(c, -39, 79, ['#525e66', '#11181e', '#1d2834', '#0a0d13']),
  );
  for (let i = 0; i < 9; i++) box(c, 111, i * 6 - 25, 7, 2, 1, '#090e14');
  c.restore();
}

function housing(c: Pen, burned = false) {
  earpiece(c, 1);
  earpiece(c, -1);
  // Antenna collar, telescoping steel stem and brass cap.
  c.save();
  c.translate(-53, -77);
  c.rotate(burned ? -1.27 : -0.24);
  box(c, -4, -39, 8, 36, 3, metal(c, 0, 0, steel, -4, 8));
  box(c, -9, -17, 18, 8, 2, metal(c, 0, 0, brass, -9, 18));
  box(c, -13, -11, 26, 16, 4, metal(c, 0, 0, steel, -13, 26));
  disc(c, 0, -39, 9.2, '#131515');
  disc(c, 0, -39, 8.3, metal(c, -47, 16, brass));
  c.restore();
  // Volume at the underside separates the front panel from its shell.
  box(c, -108, -73, 216, 167, 51, '#090d11');
  box(
    c,
    -108,
    -76,
    216,
    168,
    50,
    metal(
      c,
      0,
      0,
      ['#37424e', '#161f2a', '#0e131b', '#242c36', '#11151c', '#394550'],
      -109,
      218,
    ),
  );
  box(
    c,
    -110,
    -81,
    220,
    169,
    50,
    metal(c, -81, 169, [
      '#d2dce5',
      '#8795a0',
      '#596773',
      '#303941',
      '#121a22',
      '#576370',
    ]),
  );
  box(c, -109, -79, 218, 165, 48, '#131a21');
  box(
    c,
    -108,
    -78,
    216,
    162,
    47,
    metal(c, -78, 163, [
      '#f5fafc',
      '#909ba5',
      '#637482',
      '#333f4c',
      '#151e27',
      '#71808d',
    ]),
  );
  box(
    c,
    -104,
    -74,
    208,
    155,
    44,
    metal(c, -76, 157, [
      '#f4f9fa',
      '#b0bec7',
      '#8795a0',
      '#697784',
      '#606b75',
      '#343e48',
    ]),
  );
  c.save();
  c.clip();
  const shine = c.createLinearGradient(-104, 0, 104, 0);
  [
    '#0a141e88',
    '#ffffff30',
    '#e5f1fe08',
    '#11162020',
    '#ffffff21',
    '#01081099',
  ].forEach((s, i) => shine.addColorStop(i / 5, s));
  c.fillStyle = shine;
  c.fillRect(-110, -82, 220, 170);
  // Deterministic brush grain, baked into the shell instead of flickering.
  for (let i = 0; i < 310; i++) {
    c.fillStyle = i % 2 ? '#eef4ff12' : '#17232e12';
    c.fillRect(-107, -73 + i * 0.5, 214, 0.33);
  }
  c.restore();
  // Double bevel around a smoked glass CRT.
  box(
    c,
    -97,
    -65,
    194,
    131,
    38,
    metal(c, -66, 133, ['#536371', '#222d36', '#3c4953', '#86939d']),
  );
  box(c, -96, -65, 192, 129, 37, '#0d1115');
  box(
    c,
    -94,
    -63,
    188,
    125,
    35,
    metal(c, -63, 126, ['#0b0e12', '#3c444d', '#27303a', '#5b6671']),
  );
  box(c, -90, -59, 180, 117, 32, '#05080a');
  box(
    c,
    -87,
    -56,
    174,
    111,
    30,
    metal(c, -56, 111, ['#23282c', '#13171a', '#0a0c0d', '#101416']),
  );
  c.save();
  c.clip();
  const tone = c.createRadialGradient(0, -10, 20, 0, -8, 95);
  tone.addColorStop(0, '#3c2a121f');
  tone.addColorStop(0.74, '#05101815');
  tone.addColorStop(1, '#000b');
  c.fillStyle = tone;
  c.fillRect(-90, -60, 180, 120);
  for (let y = -52; y < 56; y += 3) {
    for (let x = -85; x < 87; x += 3) {
      c.fillStyle = '#ffdb9320';
      c.fillRect(x, y, 1, 1);
    }
  }
  c.restore();
  // Four countersunk fasteners and the speaker on the chin.
  bolt(c, -87, -59, 0.52);
  bolt(c, 87, -59, -0.83);
  bolt(c, -87, 59, -1.1);
  bolt(c, 87, 59, 0.36);
  for (let i = 0; i < 6; i++) {
    const x = -58 + i * 5;
    box(c, x, 69, 2.6, 7.6, 1.2, '#bcc7cf55');
    box(c, x, 68, 2.6, 7.7, 1.2, '#1c252c');
  }
  c.textAlign = 'center';
  c.font = '900 10px "Arial", sans-serif';
  c.fillStyle = '#d2dde379';
  c.fillText('R I G', 0, 76.1);
  c.fillStyle = '#1c2730';
  c.fillText('R I G', 0, 75.4);
  box(c, 35, 68, 26, 7, 3, '#1e2831');
  for (let i = 0; i < 3; i++)
    box(c, 38 + i * 7.5, 70, 5, 2.5, 1.2, i === 2 ? '#614d36' : '#ffc575');
}

function glass(c: Pen) {
  c.save();
  c.beginPath();
  c.roundRect(-87, -56, 174, 111, 30);
  c.clip();
  c.beginPath();
  c.moveTo(-90, 4);
  c.bezierCurveTo(-32, -30, 39, -6, 90, -44);
  c.lineTo(95, -60);
  c.lineTo(-91, -60);
  c.fillStyle = metal(c, -56, 60, ['#ffffff20', '#ffffff06']);
  c.fill();
  c.strokeStyle = '#f0f8ff47';
  c.lineWidth = 1.3;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-81, -31);
  c.quadraticCurveTo(-78, -51, -54, -52);
  c.lineTo(-28, -52);
  c.stroke();
  c.strokeStyle = '#d6eef820';
  c.beginPath();
  c.moveTo(79, 26);
  c.quadraticCurveTo(77, 48, 54, 49);
  c.stroke();
  c.fillStyle = '#08070326';
  for (let y = -54; y < 56; y += 2.7) c.fillRect(-87, y, 174, 0.7);
  c.restore();
}

function layer(density: number, paint: (c: Pen) => void) {
  const layer = document.createElement('canvas');
  layer.width = W * density;
  layer.height = H * density;
  const c = layer.getContext('2d');
  if (!c) return null;
  c.scale(density, density);
  c.translate(W / 2, H / 2 + 10);
  paint(c);
  return layer;
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

function face(
  c: Pen,
  t: number,
  anger: number,
  lookX: number,
  lookY: number,
  open: number,
  blink: number,
  eyesOnly: boolean,
) {
  const led = anger > 0.9 ? '#ff9952' : '#ffcb68';
  c.save();
  if (!eyesOnly) c.translate(lookX * 11, lookY * 7);
  c.shadowColor = anger > 0.9 ? '#ff521f' : '#ff9600';
  c.shadowBlur = 17;
  c.save();
  if (eyesOnly) c.translate(lookX * 19, lookY * 10);
  for (const side of [-1, 1]) {
    const x = side * 33;
    const angle = side * (0.17 - anger * 0.62) + Math.sin(t * 2) * 0.03;
    c.save();
    c.translate(x, -24 + anger * 3 + side * 2 * Math.sin(t * 1.4));
    c.rotate(angle);
    box(c, -16, -2.6, 32, 5.2, 2.5, led);
    c.restore();
    const h = 2 + (1 - blink) * (25 - 10 * anger);
    halo(c, x, 0, 28, '#ff950035');
    box(c, x - 8, -h / 2 + 1, 16, h, Math.min(8, h / 2), led);
    box(
      c,
      x - 6,
      -h / 2 + 2,
      12,
      Math.max(1, h - 2),
      Math.min(6, h / 2),
      '#ffe5a0',
    );
  }
  c.restore();
  c.strokeStyle = led;
  c.lineWidth = 4.1;
  c.lineCap = 'round';
  c.beginPath();
  const y = 27;
  c.moveTo(-14, y);
  c.quadraticCurveTo(0, y + 7 - 17 * anger, 14, y);
  if (open > 0.03) {
    c.quadraticCurveTo(0, y + 7 - 17 * anger + open * 26, -14, y);
    c.closePath();
  }
  c.stroke();
  c.restore();
}

// Preserve the highlights of the machined housing under mottled soot. This
// bitmap is prepared just once, ahead of the first explosion.
function scorch(c: Pen) {
  housing(c, true);
  const { width, height } = c.canvas;
  const image = c.getImageData(0, 0, width, height);
  const data = image.data;
  let seed = 22;
  const random = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < height; y++) {
    const stripe = Math.sin(y * 0.09) * 0.055;
    for (let x = 0; x < width; x++) {
      const j = (width * y + x) * 4;
      if (!data[j + 3]) continue;
      const lum = 0.3 * data[j] + 0.59 * data[j + 1] + 0.11 * data[j + 2];
      const scale =
        0.21 +
        stripe +
        0.08 * Math.sin(x * 0.073 + y * 0.037) +
        0.05 * Math.cos(x * 0.13 - y * 0.15);
      const value = lum * scale + random() * 18 + Math.max(0, lum - 185) * 0.31;
      data[j] = value * 1.12;
      data[j + 1] = value * 0.97;
      data[j + 2] = value * 0.9;
    }
  }
  c.putImageData(image, 0, 0);
  box(
    c,
    -87,
    -56,
    174,
    111,
    30,
    metal(c, -56, 111, ['#201915', '#100e0e', '#0a0909']),
  );
  glass(c);
  for (const path of [
    'M54 -53 41 -36 50 -28 35 -11 40 -1',
    'M41 -36 27 -41 18 -33',
    'M-86 3 -67 10 -71 23 -55 34 -59 46',
    'M-71 23 -64 21 -58 25',
    'M64 50 52 39 62 26 50 12',
  ]) {
    c.lineWidth = 1.1;
    c.strokeStyle = '#8f7d7088';
    c.stroke(new Path2D(path));
  }
  for (let i = 0; i < 96; i++) {
    const x = random() * 185 - 94;
    const y = i % 2 ? -66 - random() * 9 : 65 + random() * 12;
    disc(c, x, y, random() * 3.8, i % 5 ? '#1c1614db' : '#91512aa0');
  }
}

function wreck(c: Pen, elapsed: number) {
  c.save();
  c.shadowColor = '#ff4d00';
  c.shadowBlur = 12;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = '#ff974f';
  c.lineWidth = 5;
  for (const x of [-34, 34]) {
    c.globalAlpha = 0.78 + 0.16 * Math.cos(elapsed * 5);
    if (x > 0 && Math.sin(elapsed * 7) > 0.84) c.globalAlpha = 0.27;
    c.beginPath();
    c.moveTo(x - 10, -20);
    c.lineTo(x + 10, 0);
    c.moveTo(x + 10, -20);
    c.lineTo(x - 10, 0);
    c.stroke();
  }
  c.lineWidth = 3.3;
  c.globalAlpha = 0.88;
  c.stroke(new Path2D('M-20 29 -12 23 -5 28 2 23 9 29 16 23 22 28'));
  c.shadowBlur = 0;
  halo(c, -91, -89, 25, '#fc630096');
  disc(c, -91, -89, 4.8, '#a44018');
  for (let i = 0; i < 12; i++) {
    const x = 85 * Math.sin(i * 7);
    const y = i % 2 ? 74 : -69;
    c.globalAlpha = 0.47 + 0.38 * Math.sin(elapsed * 4 + i);
    halo(c, x, y, 9, '#ff4b00c9');
    disc(c, x, y, 1.4, '#ff873c');
  }
  c.restore();
}

export function createRobot(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d');
  if (!c) return null;
  const density = 2;
  // Overscan leaves room for the sparks without changing the robot's layout.
  canvas.width = 800 * density;
  canvas.height = 500 * density;
  let effects: ReturnType<typeof combustion> | undefined;
  let burned: HTMLCanvasElement | null = null;
  const shell = layer(density, housing);
  const lens = layer(density, glass);
  if (!shell || !lens) return null;
  const stamp = (part: HTMLCanvasElement) =>
    c.drawImage(part, -W / 2, -H / 2 - 10, W, H);
  return (t: number, x: number, y: number, { beat, age, index }: Frame) => {
    c.setTransform(density, 0, 0, density, canvas.width / 2, canvas.height / 2);
    c.clearRect(-400, -250, 800, 500);
    if (beat === 'overload' || beat === 'burst') effects ??= combustion();
    if (beat === 'rage' || beat === 'burst') burned ??= layer(density, scorch);
    if (beat === 'burst' || beat === 'scorched') {
      const elapsed = beat === 'burst' ? age : age + 1.6;
      if (elapsed > 0.22 && burned) {
        c.save();
        const impact = Math.max(0, 1 - elapsed * 0.93);
        c.translate(
          impact * 21 * Math.cos(elapsed * 29),
          17 + impact * 26 * Math.sin(elapsed * 17) + Math.sin(t * 2.4) * 2,
        );
        c.rotate(0.13 + impact * 0.22 * Math.cos(elapsed * 15));
        stamp(burned);
        wreck(c, elapsed);
        effects?.smolder(c, elapsed);
        c.restore();
      }
      if (beat === 'burst') effects?.explosion(c, age);
      return;
    }
    const surprise =
      beat === 'notify' ? Math.sin(Math.PI * clamp(age / 0.34)) : 0;
    const inspect = beat === 'check' ? clamp(age * 3) : 0;
    const reject = beat === 'reject';
    const toss = beat === 'dismiss' ? Math.sin(Math.PI * clamp(age / 0.46)) : 0;
    const overload = beat === 'overload' ? clamp(age / 0.92) : 0;
    const rage = beat === 'rage' || beat === 'why';
    const charging = beat === 'why' ? clamp((age - 1.38) / 1.07) : 0;
    const talking = reject ? clamp(1 - age / 0.56) : rage ? 1 - charging : 0;
    const open =
      talking * (0.6 + 0.4 * Math.sin(age * (beat === 'rage' ? 69 : 52)));
    const anger = overload
      ? 0.55 + overload * 0.45
      : rage
        ? 1
        : reject || beat === 'dismiss'
          ? 0.76 + index * 0.095
          : index * 0.12 + inspect * 0.42;
    const shake =
      (overload
        ? 2.8 * overload
        : rage
          ? 4 + charging * 6
          : reject
            ? 3.7 * clamp(1 - age / 0.55)
            : 0) * Math.sin(age * 41);
    const turn = beat === 'idle' ? 0 : x;
    const tilt =
      inspect * 0.16 -
      0.14 * toss +
      Math.sin(t * 1.7) * 0.026 +
      turn * 0.045 +
      shake * 0.009;
    const scale = 1 + charging * 0.14;
    c.save();
    c.translate(
      shake + 7 * turn - 12 * toss,
      9 + Math.sin(t * 2.3) * 4 - 10 * surprise + 8 * inspect,
    );
    c.rotate(tilt);
    c.scale(scale, scale);
    stamp(shell);
    face(
      c,
      t,
      anger,
      x,
      y,
      open,
      clamp(1 - Math.abs((t % 3.67) - 1.01) / 0.115),
      beat === 'idle',
    );
    stamp(lens);
    const pulse = 0.5 + Math.sin(t * 3) * 0.25 + surprise * 0.3;
    halo(
      c,
      -62,
      -115,
      17 + 9 * pulse + charging * 16,
      rage ? '#ff662bd9' : '#ff990075',
    );
    disc(c, -62, -115, 5.5, rage ? '#ff8242' : '#ffb942');
    disc(c, -64, -117, 2.3, '#fff5ca');
    c.restore();
  };
}
