type Pen = CanvasRenderingContext2D;
const clamp = (n: number) => Math.max(0, Math.min(n, 1));

function generator(seed: number) {
  let state = seed * 7919;
  return function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Bake a few turbulent density maps once. Each plume has its own velocity,
// expansion, cooling time and spin but shares the texture with other plumes.
function cloud(seed: number) {
  const size = 128;
  const smoke = document.createElement('canvas');
  const fire = document.createElement('canvas');
  smoke.width = smoke.height = fire.width = fire.height = size;
  const sc = smoke.getContext('2d');
  const fc = fire.getContext('2d');
  if (!sc || !fc) return { smoke, fire };
  const ash = sc.createImageData(size, size);
  const flame = fc.createImageData(size, size);
  const field = new Float32Array(size * size);
  const random = generator(seed);
  for (let cell = 32; cell >= 1; cell /= 2) {
    const width = size / cell + 1;
    const samples = Float32Array.from(
      { length: width ** 2 },
      () => random() - 0.5,
    );
    const gain = 0.58 * (cell / 32) ** 0.52;
    for (let y = 0; y < size; y++) {
      const sy = (y % cell) / cell;
      for (let x = 0; x < size; x++) {
        const sx = (x % cell) / cell;
        const i = Math.floor(y / cell) * width + Math.floor(x / cell);
        const top = samples[i] * (1 - sx) + samples[i + 1] * sx;
        const bottom =
          samples[i + width] * (1 - sx) + samples[i + width + 1] * sx;
        field[y * size + x] += gain * (top * (1 - sy) + bottom * sy);
      }
    }
  }
  for (let i = 0; i < field.length; i++) {
    const x = ((i % size) - 64) / 64;
    const y = (Math.floor(i / size) - 64) / 64;
    const r = Math.hypot(x, y);
    const density = 1 - r + field[i];
    const edge = clamp((1 - r) * 6);
    const opacity = clamp(density * 2.6 - 0.45) * edge;
    const light = 62 + field[i] * 118 - y * 32 + random() * 9;
    const j = i * 4;
    ash.data[j] = light * 1.04;
    ash.data[j + 1] = light;
    ash.data[j + 2] = light * 0.96;
    ash.data[j + 3] = opacity * 215;
    const heat = clamp((density - 0.15) * 1.3);
    flame.data[j] = 255;
    flame.data[j + 1] = heat * heat * 203 + 46;
    flame.data[j + 2] = heat ** 5 * 175;
    flame.data[j + 3] = heat * edge * 244;
  }
  sc.putImageData(ash, 0, 0);
  fc.putImageData(flame, 0, 0);
  return { smoke, fire };
}

function debris() {
  const random = generator(41);
  return Array.from({ length: 154 }, () => {
    const a = random() * Math.PI * 2;
    const v = 110 + random() * 320;
    return {
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v * 0.64 - 64,
      life: 0.47 + random() * 1.04,
      spin: random() * 26 - 13,
      drag: 3.6 + random() * 2.5,
    };
  });
}
function flash(c: Pen, radius: number, alpha: number) {
  const g = c.createRadialGradient(0, 0, 1, 0, 0, radius);
  g.addColorStop(0, '#fffdea');
  g.addColorStop(0.25, '#ffdf8d');
  g.addColorStop(0.54, '#ff7b1e91');
  g.addColorStop(1, '#ff601000');
  c.globalAlpha = clamp(alpha);
  c.fillStyle = g;
  c.fillRect(-radius, -radius, radius * 2, radius * 2);
}

export function combustion() {
  const fragments = debris();
  const maps = [cloud(1), cloud(2), cloud(3)];
  function plume(
    c: Pen,
    texture: HTMLCanvasElement,
    x: number,
    y: number,
    size: number,
    spin: number,
    opacity: number,
  ) {
    c.save();
    c.translate(x, y);
    c.rotate(spin);
    c.globalAlpha = clamp(opacity);
    c.drawImage(texture, -size, -size, size * 2, size * 2);
    c.restore();
  }
  function explosion(c: Pen, t: number) {
    c.save();
    const wave = 1 - Math.exp(-t * 8);
    const smokeTravel = 1 - Math.exp(-t * 3.5);
    // Backlit rolling smoke continues to rise after the fuel has burned out.
    for (let i = 0; i < 24; i++) {
      const a = i * 2.39996;
      const radius = (58 + ((i * 53) % 137)) * smokeTravel;
      const x = Math.cos(a) * radius;
      const y = Math.sin(a) * radius * 0.56 - 57 * t;
      const size = (40 + ((i * 17) % 61)) * (0.46 + smokeTravel * 0.75);
      plume(
        c,
        maps[i % 3].smoke,
        x,
        y,
        size,
        a + t * (i % 2 ? 1 : -1),
        clamp((1.43 - t) * 1.47),
      );
    }
    c.globalCompositeOperation = 'screen';
    // Secondary pockets ignite just after the initial flash.
    for (let i = 0; i < 26; i++) {
      const age = t - (i % 5) * 0.041;
      const life = 0.47 + (i % 7) * 0.066;
      if (age < 0 || age > life) continue;
      const a = i * 2.4;
      const spread = (1 - Math.exp(-7 * age)) * (30 + ((i * 59) % 140));
      const x = Math.cos(a) * spread;
      const y = Math.sin(a) * spread * 0.6 - 42 * age;
      const heat = clamp(1 - age / life);
      const size =
        (42 + ((i * 27) % 74)) * (1 - Math.exp(-22 * age)) * Math.sqrt(heat);
      plume(
        c,
        maps[i % 3].fire,
        x,
        y,
        size,
        a + age * (i % 2 ? 2 : -2),
        heat * 0.91,
      );
    }
    c.save();
    c.scale(1.5, 0.9);
    flash(c, 170 + wave * 110, 1 - t * 2.05);
    c.restore();
    if (t < 0.33) {
      c.save();
      c.scale(1, 0.65);
      const r = 38 + wave * 349;
      const shock = c.createRadialGradient(0, 0, r * 0.83, 0, 0, r);
      shock.addColorStop(0, '#ff884400');
      shock.addColorStop(0.85, '#ffb66c55');
      shock.addColorStop(0.94, '#ffeec9c9');
      shock.addColorStop(1, '#ffda8e00');
      c.globalAlpha = (1 - t / 0.33) ** 2;
      c.fillStyle = shock;
      c.fillRect(-r, -r, 2 * r, 2 * r);
      c.restore();
    }

    for (const [i, p] of fragments.entries()) {
      if (t >= p.life) continue;
      const reach = 1 - Math.exp(-t * p.drag);
      const x = p.vx * reach;
      const y = p.vy * reach + 178 * t * t;
      const alpha =
        clamp((p.life - t) * 3) *
        clamp((245 - Math.abs(y)) / 35) *
        clamp((394 - Math.abs(x)) / 40);
      c.globalAlpha = alpha;
      if (i % 7 === 0) {
        c.save();
        c.translate(x, y);
        c.rotate(t * p.spin);
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = '#352416';
        c.fillRect(-5, -3, 10, 6);
        c.fillStyle = i % 2 ? '#a9a299' : '#dba252';
        c.fillRect(-5, -3, 9, 2);
        c.restore();
      } else {
        const tail = Math.max(0, t - 0.019 - (i % 11) * 0.002);
        const reachTail = 1 - Math.exp(-tail * p.drag);
        c.beginPath();
        c.moveTo(p.vx * reachTail, p.vy * reachTail + 178 * tail * tail);
        c.lineTo(x, y);
        c.lineWidth = 1 + (i % 3) * 0.6;
        c.strokeStyle = i % 3 ? '#ff8b2e' : '#ffe6a6';
        c.stroke();
        c.fillStyle = '#fff0ab';
        c.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
      }
    }
    c.restore();
  }
  function smolder(c: Pen, t: number) {
    for (let i = 0; i < 19; i++) {
      const age = (i / 19 + t * 0.51) % 1;
      const x =
        (i % 2 ? -81 : 72) +
        Math.sin(5 * age + i * 0.7) * 13 * age +
        32 * age * age;
      const y = -70 - 152 * age;
      const alpha = Math.sin(Math.PI * age) * (1 - age);
      plume(
        c,
        maps[i % 3].smoke,
        x,
        y,
        12 + age * 56,
        age * 4 + i,
        alpha * 0.83,
      );
    }
    for (let i = 0; i < 22; i++) {
      const progress = (i * 0.34 + t * (0.36 + 0.07 * (i % 5))) % 1;
      c.globalAlpha = Math.sin(progress * Math.PI) * 0.79;
      c.fillStyle = i % 3 ? '#ff8138' : '#ffcb73';
      c.fillRect(
        Math.sin(i * 37) * 107 + Math.sin(8 * progress) * 6,
        -63 - 132 * progress,
        1.7,
        2.1,
      );
    }
    c.globalAlpha = 1;
  }
  return { explosion, smolder };
}
