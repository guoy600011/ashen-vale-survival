// Ashen Vale on canvas: the world, its light, and its weather. The HUD is
// DOM (crisp text at any size); this file draws only the vale itself, in
// painter's order, then lays the night over it and cuts the firelight out.
import { CAMP, TORCH_LIGHT, VIEW, WORLD } from './config.js';
import { daylight, isNight, phaseAt } from './world.js';
import { makeRandom } from './random.js';

const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  // One reusable layer for the night: allocating it every frame would churn.
  const layer = document.createElement('canvas');
  layer.width = VIEW.width;
  layer.height = VIEW.height;
  const lctx = layer.getContext('2d');
  // Ground speckles, fixed per world so the grass does not shimmer.
  let ground = null;
  return {
    ctx,
    prepare(world) {
      const rng = makeRandom(world.seed * 7 + 11);
      ground = [];
      for (let i = 0; i < 900; i += 1) {
        ground.push({
          x: rng() * WORLD.width,
          y: rng() * WORLD.height,
          r: 2 + rng() * 5,
          shade: rng(),
        });
      }
    },
    camera(player) {
      const x = Math.max(0, Math.min(WORLD.width - VIEW.width, player.x - VIEW.width / 2));
      const y = Math.max(0, Math.min(WORLD.height - VIEW.height, player.y - VIEW.height / 2));
      return { x, y };
    },
    draw(state) {
      const { world, player, wolves, builds } = state;
      const cam = this.camera(player);
      const light = daylight(world);
      const night = isNight(world);
      // Moonlight floor: at light 0 every entity's fill alpha is 0, so a
      // night frame renders as empty dark ground. Entities stay visible.
      const vis = Math.max(light, 0.5);
      ctx.save();
      this.drawGround(world, cam, light);
      this.drawPond(world, cam, light);
      this.drawNodes(world, cam, vis);
      this.drawBuilds(builds, cam, vis, world);
      this.drawCampfire(world, cam, vis, state.time);
      for (const w of wolves) this.drawWolf(w, cam, vis, night);
      this.drawPlayer(player, cam, vis, state.time);
      this.drawFloaters(world, cam);
      this.drawWeather(world, cam, light, state.time);
      ctx.restore();
      this.drawNight(world, cam, player, light, state.time);
      this.drawVignette();
    },
    drawGround(world, cam, light) {
      const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
      const top = this.mix([96, 128, 74], [24, 30, 52], 1 - light);
      const bottom = this.mix([74, 104, 58], [16, 22, 44], 1 - light);
      g.addColorStop(0, `rgb(${top})`);
      g.addColorStop(1, `rgb(${bottom})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      if (!ground) this.prepare(world);
      for (const s of ground) {
        const sx = s.x - cam.x;
        const sy = s.y - cam.y;
        if (sx < -10 || sx > VIEW.width + 10 || sy < -10 || sy > VIEW.height + 10) continue;
        const c = s.shade < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,220,0.05)';
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, TAU);
        ctx.fill();
      }
    },
    drawPond(world, cam, light) {
      const { pond } = world;
      const sx = pond.x - cam.x;
      const sy = pond.y - cam.y;
      if (sx < -260 || sx > VIEW.width + 260 || sy < -160 || sy > VIEW.height + 160) return;
      ctx.fillStyle = this.rgba([52, 96, 122], 0.9 * light + 0.1);
      ctx.beginPath();
      ctx.ellipse(sx, sy, pond.rx, pond.ry, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = this.rgba([150, 200, 220], 0.35 * light + 0.1);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy, pond.rx - 12, pond.ry - 9, 0, 0, TAU);
      ctx.stroke();
    },
    drawNodes(world, cam, light) {
      const nodes = [...world.nodes].sort((a, b) => a.y - b.y);
      for (const n of nodes) {
        const sx = n.x - cam.x;
        const sy = n.y - cam.y;
        if (sx < -80 || sx > VIEW.width + 80 || sy < -100 || sy > VIEW.height + 80) continue;
        if (n.kind === 'tree') this.drawTree(sx, sy, n, light);
        else if (n.kind === 'rock') this.drawRock(sx, sy, n, light);
        else if (n.kind === 'bush') this.drawBush(sx, sy, n, light);
        else if (n.kind === 'grass') this.drawGrass(sx, sy, n, light);
        else if (n.kind === 'mushroom') this.drawMushroom(sx, sy, n, light);
      }
    },
    drawTree(sx, sy, n, light) {
      const s = n.size;
      const sway = Math.sin(n.sway + sy * 0.01) * 2;
      const bare = n.amount <= 0;
      ctx.fillStyle = this.rgba([74, 52, 34], light);
      ctx.fillRect(sx - 4 * s, sy - 26 * s, 8 * s, 26 * s);
      if (bare) {
        ctx.strokeStyle = this.rgba([74, 52, 34], light);
        ctx.lineWidth = 3 * s;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 24 * s);
        ctx.lineTo(sx - 12 * s, sy - 44 * s);
        ctx.moveTo(sx, sy - 24 * s);
        ctx.lineTo(sx + 11 * s, sy - 40 * s);
        ctx.stroke();
        return;
      }
      const greens = [[46, 92, 52], [58, 110, 58], [70, 128, 62]];
      for (let i = 0; i < 3; i += 1) {
        const w = (44 - i * 11) * s;
        const y = sy - (26 + i * 20) * s;
        ctx.fillStyle = this.rgba(greens[i], light);
        ctx.beginPath();
        ctx.moveTo(sx + sway * (i + 1) * 0.4 - w / 2, y + 22 * s);
        ctx.lineTo(sx + sway * (i + 1) * 0.4, y - 8 * s);
        ctx.lineTo(sx + sway * (i + 1) * 0.4 + w / 2, y + 22 * s);
        ctx.closePath();
        ctx.fill();
      }
    },
    drawRock(sx, sy, n, light) {
      const s = n.size;
      ctx.fillStyle = this.rgba(n.amount <= 0 ? [96, 96, 100] : [128, 128, 134], light);
      ctx.beginPath();
      ctx.moveTo(sx - 20 * s, sy);
      ctx.lineTo(sx - 12 * s, sy - 16 * s);
      ctx.lineTo(sx + 8 * s, sy - 18 * s);
      ctx.lineTo(sx + 20 * s, sy - 4 * s);
      ctx.lineTo(sx + 10 * s, sy + 4 * s);
      ctx.lineTo(sx - 12 * s, sy + 5 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = this.rgba([200, 200, 205], light * 0.7);
      ctx.beginPath();
      ctx.moveTo(sx - 12 * s, sy - 16 * s);
      ctx.lineTo(sx + 8 * s, sy - 18 * s);
      ctx.lineTo(sx + 2 * s, sy - 6 * s);
      ctx.closePath();
      ctx.fill();
    },
    drawBush(sx, sy, n, light) {
      const s = n.size;
      ctx.fillStyle = this.rgba([42, 88, 46], light);
      ctx.beginPath();
      ctx.arc(sx - 10 * s, sy - 4 * s, 13 * s, 0, TAU);
      ctx.arc(sx + 10 * s, sy - 4 * s, 13 * s, 0, TAU);
      ctx.arc(sx, sy - 12 * s, 14 * s, 0, TAU);
      ctx.fill();
      if (n.amount > 0) {
        ctx.fillStyle = this.rgba([214, 58, 62], light);
        for (let i = 0; i < n.amount; i += 1) {
          const a = (i / 4) * TAU + 0.6;
          ctx.beginPath();
          ctx.arc(sx + Math.cos(a) * 11 * s, sy - 6 * s + Math.sin(a) * 7 * s, 3.2 * s, 0, TAU);
          ctx.fill();
        }
      }
    },
    drawGrass(sx, sy, n, light) {
      const s = n.size;
      ctx.strokeStyle = this.rgba(n.amount <= 0 ? [110, 110, 70] : [126, 150, 74], light);
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(sx + i * 6 * s, sy);
        ctx.quadraticCurveTo(sx + i * 8 * s, sy - 12 * s, sx + i * 11 * s, sy - 16 * s);
        ctx.stroke();
      }
    },
    drawMushroom(sx, sy, n, light) {
      const s = n.size;
      ctx.fillStyle = this.rgba([232, 226, 210], light);
      ctx.fillRect(sx - 2 * s, sy - 8 * s, 4 * s, 8 * s);
      ctx.fillStyle = this.rgba([196, 74, 52], light);
      ctx.beginPath();
      ctx.arc(sx, sy - 8 * s, 8 * s, Math.PI, 0);
      ctx.fill();
    },
    mix(a, b, t) {
      return a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',');
    },
    rgba(rgb, alpha) {
      return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.max(0, Math.min(1, alpha))})`;
    },
    drawBuilds(builds, cam, light, world) {
      for (const t of builds.traps) {
        const sx = t.x - cam.x;
        const sy = t.y - cam.y;
        if (sx < -40 || sx > VIEW.width + 40 || sy < -40 || sy > VIEW.height + 40) continue;
        ctx.strokeStyle = this.rgba(t.used ? [120, 110, 90] : [196, 170, 120], light);
        ctx.lineWidth = 3;
        for (let i = 0; i < 3; i += 1) {
          const a = (i / 3) * TAU + 0.5;
          ctx.beginPath();
          ctx.moveTo(sx + Math.cos(a) * 8, sy + Math.sin(a) * 8);
          ctx.lineTo(sx + Math.cos(a) * 18, sy + Math.sin(a) * 18 - 10);
          ctx.stroke();
        }
      }
      if (builds.shelter) {
        const sx = CAMP.x + 150 - cam.x;
        const sy = CAMP.y + 90 - cam.y;
        ctx.fillStyle = this.rgba([96, 70, 46], light);
        ctx.beginPath();
        ctx.moveTo(sx - 46, sy + 10);
        ctx.lineTo(sx, sy - 44);
        ctx.lineTo(sx + 46, sy + 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = this.rgba([70, 52, 34], light);
        ctx.fillRect(sx - 46, sy + 10, 92, 8);
        ctx.fillStyle = this.rgba([58, 44, 30], light);
        ctx.fillRect(sx - 12, sy - 8, 24, 18);
        ctx.fillStyle = this.rgba([255, 190, 90], Math.max(0.25, light));
        ctx.fillRect(sx - 8, sy - 4, 16, 10);
      }
    },
    drawCampfire(world, cam, light, time) {
      const sx = CAMP.x - cam.x;
      const sy = CAMP.y - cam.y;
      const flick = 1 + Math.sin(time * 9) * 0.12 + Math.sin(time * 23) * 0.06;
      ctx.fillStyle = this.rgba([120, 120, 124], light);
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * TAU;
        ctx.beginPath();
        ctx.arc(sx + Math.cos(a) * 26, sy + Math.sin(a) * 18, 7, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = this.rgba([90, 64, 40], light);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sx - 16, sy + 4);
      ctx.lineTo(sx + 16, sy - 4);
      ctx.moveTo(sx - 16, sy - 4);
      ctx.lineTo(sx + 16, sy + 4);
      ctx.stroke();
      const flame = (r, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 34 * flick * r);
        ctx.quadraticCurveTo(sx + 12 * r, sy - 8 * r, sx, sy + 4);
        ctx.quadraticCurveTo(sx - 12 * r, sy - 8 * r, sx, sy - 34 * flick * r);
        ctx.fill();
      };
      flame(1, this.rgba([232, 110, 32], 0.95));
      flame(0.62, this.rgba([248, 196, 70], 0.95));
      flame(0.34, this.rgba([255, 240, 160], 0.95));
    },
    drawWolf(w, cam, light, night) {
      const sx = w.x - cam.x;
      const sy = w.y - cam.y;
      if (sx < -60 || sx > VIEW.width + 60 || sy < -60 || sy > VIEW.height + 60) return;
      const bob = Math.sin(w.step) * 2;
      const body = w.flash > 0 ? [240, 240, 240] : [96, 100, 110];
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(w.angle);
      ctx.fillStyle = this.rgba(body, light * 0.9 + 0.1);
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 11, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-20, 0, 10, 7, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(18, -8);
      ctx.lineTo(30, -4 + bob);
      ctx.lineTo(30, 4 + bob);
      ctx.lineTo(18, 8);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(20, -8);
      ctx.lineTo(24, -16);
      ctx.lineTo(27, -7);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(20, 8);
      ctx.lineTo(24, 16);
      ctx.lineTo(27, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Eyes glow in the dark: the first thing a player sees at night.
      const eyeGlow = night ? 1 : 0.45;
      ctx.fillStyle = `rgba(255, 214, 90, ${eyeGlow})`;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(w.angle) * 24 - Math.sin(w.angle) * 4, sy + Math.sin(w.angle) * 24 + Math.cos(w.angle) * 4, 2.4, 0, TAU);
      ctx.arc(sx + Math.cos(w.angle) * 24 + Math.sin(w.angle) * 4, sy + Math.sin(w.angle) * 24 - Math.cos(w.angle) * 4, 2.4, 0, TAU);
      ctx.fill();
    },
    drawPlayer(player, cam, light, time) {
      const sx = player.x - cam.x;
      const sy = player.y - cam.y;
      const walk = player.moving ? Math.sin(player.steps) * 3 : 0;
      const swing = player.swing > 0 ? Math.sin((0.45 - player.swing) / 0.45 * Math.PI) : 0;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 16, 14, 5, 0, 0, TAU);
      ctx.fill();
      // Cloak.
      ctx.fillStyle = this.rgba([122, 74, 52], light);
      ctx.beginPath();
      ctx.moveTo(sx, sy - 22 + walk * 0.4);
      ctx.quadraticCurveTo(sx + 15, sy + 2, sx + 12, sy + 15);
      ctx.lineTo(sx - 12, sy + 15);
      ctx.quadraticCurveTo(sx - 15, sy + 2, sx, sy - 22 + walk * 0.4);
      ctx.fill();
      // Hood and face.
      ctx.fillStyle = this.rgba([96, 58, 40], light);
      ctx.beginPath();
      ctx.arc(sx, sy - 20 + walk * 0.4, 10, 0, TAU);
      ctx.fill();
      ctx.fillStyle = this.rgba([232, 196, 160], light);
      ctx.beginPath();
      ctx.arc(sx + Math.cos(player.angle) * 3, sy - 20 + Math.sin(player.angle) * 3 + walk * 0.4, 5.5, 0, TAU);
      ctx.fill();
      // Hatchet: it swings in a bright arc when she attacks.
      const ha = player.angle + (swing > 0 ? -1.1 + swing * 2.2 : -0.5);
      const hx = sx + Math.cos(ha) * 20;
      const hy = sy - 6 + Math.sin(ha) * 20;
      ctx.strokeStyle = this.rgba([120, 84, 50], light);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 6);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.fillStyle = this.rgba([190, 196, 205], light);
      ctx.beginPath();
      ctx.arc(hx, hy, 6, 0, TAU);
      ctx.fill();
      if (swing > 0) {
        ctx.strokeStyle = `rgba(255, 240, 180, ${0.7 * swing})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy - 6, 34, player.angle - 1.1, player.angle + 1.1);
        ctx.stroke();
      }
      // Lantern light she carries.
      const lg = ctx.createRadialGradient(sx, sy - 8, 4, sx, sy - 8, 46);
      lg.addColorStop(0, 'rgba(255, 214, 130, 0.28)');
      lg.addColorStop(1, 'rgba(255, 214, 130, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(sx, sy - 8, 46, 0, TAU);
      ctx.fill();
    },
    drawFloaters(world, cam) {
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (const f of world.floaters) {
        const a = Math.max(0, f.life / f.max);
        ctx.fillStyle = `rgba(255, 244, 200, ${a})`;
        ctx.fillText(f.text, f.x - cam.x, f.y - cam.y - (1 - a) * 26);
      }
    },
    drawWeather(world, cam, light, time) {
      // Rain: short cold streaks, only while it rains.
      if (world.rain > 0.05) {
        ctx.strokeStyle = `rgba(180, 200, 230, ${0.25 * world.rain})`;
        ctx.lineWidth = 1;
        for (let i = 0; i < 40; i += 1) {
          const x = ((i * 173 + time * 340) % (VIEW.width + 40)) - 20;
          const y = (i * 97 + time * 520) % (VIEW.height + 40) - 20;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 4, y + 14);
          ctx.stroke();
        }
      }
      // Fireflies and drifting fog read the night.
      const { name } = phaseAt(world);
      if (name === 'night' || name === 'dusk') {
        for (let i = 0; i < 26; i += 1) {
          const x = (Math.sin(time * 0.3 + i * 2.7) * 0.5 + 0.5) * VIEW.width;
          const y = (Math.cos(time * 0.22 + i * 1.9) * 0.5 + 0.5) * VIEW.height;
          const a = 0.25 + 0.35 * Math.sin(time * 2 + i);
          ctx.fillStyle = `rgba(255, 230, 130, ${Math.max(0, a)})`;
          ctx.beginPath();
          ctx.arc(x, y, 1.8, 0, TAU);
          ctx.fill();
        }
      }
    },
    drawNight(world, cam, player, light, time) {
      const dark = Math.max(0, 1 - light);
      if (dark <= 0.01) return;
      lctx.clearRect(0, 0, VIEW.width, VIEW.height);
      lctx.globalCompositeOperation = 'source-over';
      // Moonlight, not blindness: the vale still reads at night, the fire
      // is a warm pool in it. Too dark and the screenshots show nothing.
      lctx.fillStyle = `rgba(8, 12, 42, ${0.45 * dark})`;
      lctx.fillRect(0, 0, VIEW.width, VIEW.height);
      lctx.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, strength) => {
        const g = lctx.createRadialGradient(x, y, 4, x, y, r);
        g.addColorStop(0, `rgba(0,0,0,${strength})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = g;
        lctx.beginPath();
        lctx.arc(x, y, r, 0, TAU);
        lctx.fill();
      };
      hole(CAMP.x - cam.x, CAMP.y - cam.y, CAMP.fireRadius * (1 + Math.sin(time * 9) * 0.03), 0.96);
      hole(player.x - cam.x, player.y - cam.y, 120, 0.9);
      if (player.torches > 0) hole(player.x - cam.x, player.y - cam.y, TORCH_LIGHT, 0.92);
      ctx.drawImage(layer, 0, 0);
      // Warm fire glow laid back over the dark.
      const glow = ctx.createRadialGradient(CAMP.x - cam.x, CAMP.y - cam.y, 10, CAMP.x - cam.x, CAMP.y - cam.y, CAMP.fireRadius);
      glow.addColorStop(0, `rgba(255, 150, 50, ${0.3 * dark})`);
      glow.addColorStop(1, 'rgba(255, 150, 50, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    },
    drawVignette() {
      const g = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.78);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    },
  };
}
