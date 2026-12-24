// Frontline — Crisp 16-bit Pixel-Art Procedural Renderer & Sprite Helpers
// Internal resolution: 480x270 (16:9 widescreen pixel art)

window.Sprites = (() => {
  // Draw crisp integer-snapped pixel rectangle
  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  // ---- Commando Soldier (Player 1: Blue/Red, Player 2: Crimson/Gold) ----
  function drawPlayer(ctx, p, tick) {
    const blinkDim = p.invuln > 0 && Math.floor(tick / 4) % 2 === 0 && !p.barrier;

    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const dir = p.facing; // 1 or -1
    const isP1 = p.id === 1;

    const skin = '#f4b886';
    const skinShade = '#c98253';
    const hair = isP1 ? '#3b2416' : '#241812';
    const bandana = isP1 ? '#ff3344' : '#ffcf33';
    const shirt = isP1 ? '#2962ff' : '#d62839';
    const shirtHi = isP1 ? '#64b5f6' : '#ff6b6b';
    const pants = isP1 ? '#1c3b7a' : '#5e1a28';
    const boots = '#22262e';
    const gunMetal = '#9fb4c7';
    const gunDark = '#3a4654';

    ctx.save();
    if (blinkDim) ctx.globalAlpha = 0.55;
    // Barrier shield aura
    if (p.barrier > 0) {
      const pulse = 0.55 + 0.35 * Math.sin(tick * 0.35);
      ctx.strokeStyle = `rgba(90, 235, 255, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y - (p.prone ? 7 : 15), 20 + Math.sin(tick * 0.4) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(90, 235, 255, ${pulse * 0.16})`;
      ctx.fill();
    }

    ctx.translate(x, y);
    ctx.scale(dir, 1);

    // Somersault tucked jump animation (classic Contra spin!)
    if (!p.onGround) {
      ctx.translate(0, -14);
      ctx.rotate(((tick * 0.48) % (Math.PI * 2)));
      // Compact spinning soldier ball
      px(ctx, -7, -7, 14, 14, shirt);
      px(ctx, -6, -6, 6, 5, shirtHi);
      px(ctx, -5, -8, 10, 3, bandana);
      px(ctx, -3, -3, 7, 6, skin);
      px(ctx, -7, 2, 13, 5, pants);
      px(ctx, 2, -2, 8, 3, gunMetal);
      ctx.restore();
      return;
    }

    // Prone / crawling pose
    if (p.prone) {
      // Boots & legs stretched back
      px(ctx, -16, -5, 5, 5, boots);
      px(ctx, -12, -6, 11, 5, pants);
      // Torso
      px(ctx, -2, -8, 10, 6, shirt);
      px(ctx, 0, -8, 6, 2, shirtHi);
      // Head + bandana
      px(ctx, 7, -12, 7, 7, skin);
      px(ctx, 7, -13, 7, 2, hair);
      px(ctx, 6, -11, 8, 2, bandana);
      px(ctx, 3, -11, 3, 2, bandana); // headband tail
      px(ctx, 12, -9, 1, 2, '#111');
      // Rifle extended forward
      px(ctx, 6, -6, 14, 3, gunDark);
      px(ctx, 8, -7, 12, 2, gunMetal);
      if (p.muzzleTimer > 0) {
        px(ctx, 20, -9, 6, 6, '#fff8a6');
        px(ctx, 22, -8, 5, 4, '#ff7b00');
      }
      ctx.restore();
      return;
    }

    // Standing / Running pose
    const moving = Math.abs(p.vx) > 0.2 && !p.aimLock;
    const phase = moving ? Math.floor(p.anim * 0.25) % 4 : 0;
    const legOffsets = [
      [-4, 2],
      [-7, 5],
      [-2, 0],
      [4, -6],
    ][phase];
    const bob = moving && (phase === 1 || phase === 3) ? -1 : 0;

    // Back leg
    px(ctx, legOffsets[1] - 2, -11 + bob, 4, 7, pants);
    px(ctx, legOffsets[1] - 2, -4, 5, 4, boots);
    // Front leg
    px(ctx, legOffsets[0] - 2, -11 + bob, 5, 7, pants);
    px(ctx, legOffsets[0] - 2, -4, 6, 4, boots);

    // Torso (muscular commando vest)
    px(ctx, -5, -22 + bob, 10, 11, shirt);
    px(ctx, -3, -22 + bob, 5, 4, shirtHi);
    px(ctx, -5, -13 + bob, 10, 2, '#111622'); // ammo belt
    px(ctx, -1, -13 + bob, 3, 2, '#ffd24c');  // buckle

    // Head & trailing headband
    px(ctx, -4, -30 + bob, 8, 8, skin);
    px(ctx, -4, -24 + bob, 5, 2, skinShade);
    px(ctx, -4, -31 + bob, 8, 2, hair);
    px(ctx, -5, -29 + bob, 9, 2, bandana);
    // Flowing headband tail behind head
    const tailWave = Math.sin(tick * 0.35) * 1.5;
    px(ctx, -9, -29 + bob + tailWave, 4, 2, bandana);
    px(ctx, -12, -28 + bob + tailWave * 1.4, 3, 2, bandana);
    // Eye
    px(ctx, 2, -27 + bob, 2, 2, '#111');

    // Aim angle for gun + arm
    const ax = p.aimX * dir; // local forward (>=0 or 0 when straight up)
    const ay = p.aimY;       // -1 up, 0 mid, 1 down
    let gx = 4, gy = -18 + bob;

    ctx.save();
    ctx.translate(gx, gy);
    let ang = 0;
    if (ax === 0 && ay < 0) ang = -Math.PI / 2;
    else if (ax > 0 && ay < 0) ang = -Math.PI / 4;
    else if (ax > 0 && ay > 0) ang = Math.PI / 4;
    else if (ax === 0 && ay > 0) ang = Math.PI / 2;
    ctx.rotate(ang);
    // Muscular arm holding rifle
    px(ctx, -4, -1, 7, 4, skin);
    // Heavy Contra assault rifle
    px(ctx, -2, -2, 16, 4, gunDark);
    px(ctx, 0, -3, 15, 2, gunMetal);
    px(ctx, 4, 2, 3, 3, gunDark); // magazine
    if (p.muzzleTimer > 0) {
      px(ctx, 15, -4, 6, 6, '#fff7a8');
      px(ctx, 17, -3, 6, 4, '#ff6a00');
    }
    ctx.restore();

    ctx.restore();
  }

  // ---- Enemy Sprites ----
  function drawEnemy(ctx, e, tick) {
    const x = Math.round(e.x);
    const y = Math.round(e.y);
    const flash = e.hitFlash > 0;
    ctx.save();
    ctx.translate(x, y);

    if (e.type === 'runner' || e.type === 'sniper' || e.type === 'shield') {
      ctx.scale(e.facing || -1, 1);
      const armor = flash ? '#ffffff' : (e.type === 'shield' ? '#4a5d73' : e.type === 'sniper' ? '#8f2432' : '#356b43');
      const hi = flash ? '#ffffff' : (e.type === 'shield' ? '#8ea8c3' : e.type === 'sniper' ? '#e6495c' : '#65b878');
      const leg = Math.sin(tick * 0.35 + e.seed) * (e.type === 'runner' ? 5 : 0);
      px(ctx, -4 - leg * 0.5, -10, 4, 10, '#1f262e');
      px(ctx, 1 + leg * 0.5, -10, 4, 10, '#1f262e');
      px(ctx, -5, -22, 10, 12, armor);
      px(ctx, -3, -21, 5, 5, hi);
      // Helmet & visor
      px(ctx, -4, -29, 8, 7, armor);
      px(ctx, 1, -27, 4, 2, flash ? '#fff' : '#ffea00');
      // Rifle
      px(ctx, 1, -18, 12, 3, '#c8d6e5');
      if (e.type === 'shield') {
        // Heavy riot shield in front
        px(ctx, 7, -26, 4, 24, flash ? '#fff' : '#8099b8');
        px(ctx, 8, -24, 2, 20, flash ? '#fff' : '#dce8f5');
      }
    } else if (e.type === 'turret') {
      // Ground / Wall armored pop-up turret
      const c1 = flash ? '#fff' : '#586675';
      const c2 = flash ? '#fff' : '#96a8bc';
      px(ctx, -11, -18, 22, 18, '#28313b');
      px(ctx, -9, -16, 18, 14, c1);
      px(ctx, -7, -14, 14, 4, c2);
      // Rotating gun barrel toward target
      ctx.save();
      ctx.translate(0, -9);
      ctx.rotate(e.aimAngle || Math.PI);
      px(ctx, -3, -3, 15, 6, flash ? '#fff' : '#2d3744');
      px(ctx, 0, -2, 13, 3, flash ? '#fff' : '#ff4757');
      ctx.restore();
      px(ctx, -3, -12, 6, 6, flash ? '#fff' : '#ff3838');
    } else if (e.type === 'drone') {
      // Hovering Foundry Drone
      const bob = Math.sin(tick * 0.2 + e.seed) * 3;
      ctx.translate(0, bob);
      px(ctx, -12, -8, 24, 12, flash ? '#fff' : '#3d4c5c');
      px(ctx, -9, -10, 18, 5, flash ? '#fff' : '#738ca6');
      px(ctx, -4, -4, 8, 5, flash ? '#fff' : '#ff3b5c');
      // Thruster glow
      px(ctx, -9, 4, 5, 3 + (tick % 3), '#38bdf8');
      px(ctx, 4, 4, 5, 3 + ((tick + 1) % 3), '#38bdf8');
    } else if (e.type === 'mech') {
      // Stage 2 Mini-Walker Mech
      ctx.scale(e.facing || -1, 1);
      const body = flash ? '#fff' : '#566475';
      const hi = flash ? '#fff' : '#99aec4';
      const step = Math.sin(tick * 0.22 + e.seed) * 4;
      px(ctx, -9 - step, -16, 7, 16, '#2b333d');
      px(ctx, 3 + step, -16, 7, 16, '#2b333d');
      px(ctx, -14, -36, 28, 22, body);
      px(ctx, -10, -34, 18, 7, hi);
      px(ctx, 4, -30, 8, 5, flash ? '#fff' : '#ff5252'); // glowing eye slit
      px(ctx, 10, -22, 12, 5, '#cfd8dc'); // cannon arm
    } else if (e.type === 'alien_runner') {
      // Stage 3 Xenomorph crawler/leaper
      ctx.scale(e.facing || -1, 1);
      const c = flash ? '#fff' : '#7b2cbf';
      const c2 = flash ? '#fff' : '#c77dff';
      const stride = Math.sin(tick * 0.45 + e.seed) * 5;
      px(ctx, -9, -15, 16, 9, c);
      px(ctx, 4, -20, 10, 7, c2); // elongated alien skull
      px(ctx, 11, -16, 4, 3, '#ff4d6d'); // jaws
      px(ctx, -15, -13, 7, 3, c2); // tail
      px(ctx, -6 - stride, -6, 3, 6, c2);
      px(ctx, 4 + stride, -6, 3, 6, c2);
    } else if (e.type === 'alien_pod') {
      // Stage 3 pulsing egg pod / spitter
      const pulse = Math.sin(tick * 0.18 + e.seed) * 2;
      px(ctx, -10, -18 - pulse, 20, 18 + pulse, flash ? '#fff' : '#5a189a');
      px(ctx, -7, -15 - pulse, 14, 12, flash ? '#fff' : '#9d4edd');
      px(ctx, -4, -12 - pulse, 8, 6, flash ? '#fff' : '#ff4d6d');
    }

    ctx.restore();
  }

  // ---- Flying Red-Winged Power-Up Pod & Dropped Letter Capsule ----
  function drawPowerPod(ctx, pod, tick) {
    const x = Math.round(pod.x);
    const y = Math.round(pod.y);
    const wing = Math.sin(tick * 0.45) * 4;
    ctx.save();
    ctx.translate(x, y);
    // Silver metallic oval pod with flapping red wings
    px(ctx, -12, -6 + wing * 0.5, 8, 4, '#ff2e4c');
    px(ctx, 4, -6 - wing * 0.5, 8, 4, '#ff2e4c');
    px(ctx, -9, -5, 18, 10, '#cfd8e3');
    px(ctx, -6, -4, 12, 4, '#ffffff');
    px(ctx, -4, -2, 8, 5, '#ff2e4c');
    ctx.restore();
  }

  function drawCapsule(ctx, cap, tick) {
    const x = Math.round(cap.x);
    const y = Math.round(cap.y);
    const glow = Math.floor(tick / 4) % 2 === 0;
    ctx.save();
    ctx.translate(x, y);
    // Iconic falcon/letter capsule
    px(ctx, -11, -8, 22, 16, glow ? '#ff3344' : '#d62839');
    px(ctx, -9, -6, 18, 12, '#f8fafc');
    px(ctx, -12, -3, 3, 6, '#ffd24c');
    px(ctx, 9, -3, 3, 6, '#ffd24c');
    ctx.fillStyle = cap.kind === 'S' ? '#d90429' : cap.kind === 'L' ? '#0077b6' : cap.kind === 'B' ? '#00a896' : '#111827';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cap.kind, 0, 1);
    ctx.restore();
  }

  // ---- High-Contrast Projectiles (NEVER lost in background!) ----
  function drawBullet(ctx, b, tick) {
    const x = Math.round(b.x);
    const y = Math.round(b.y);
    ctx.save();
    if (b.enemy) {
      // Bright glowing magenta/orange enemy orb with pure white core
      const r = b.radius || 3.5;
      ctx.fillStyle = Math.floor(tick / 3) % 2 === 0 ? '#ff2a6d' : '#ff9f1c';
      ctx.beginPath();
      ctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.8, r - 1), 0, Math.PI * 2);
      ctx.fill();
    } else if (b.weapon === 'L') {
      // Piercing electric-cyan laser bolt
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(b.vy, b.vx));
      px(ctx, -14, -2.5, 28, 5, '#00e5ff');
      px(ctx, -12, -1, 24, 2, '#ffffff');
    } else if (b.weapon === 'S') {
      // Iconic big crimson/white Spread Gun orb
      ctx.fillStyle = '#ff2a4b';
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff59d';
      ctx.beginPath(); ctx.arc(x, y, 2.3, 0, Math.PI * 2); ctx.fill();
    } else if (b.weapon === 'F') {
      // Spiraling plasma flame orb
      ctx.fillStyle = '#ff6d00';
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffea00';
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2); ctx.fill();
    } else if (b.weapon === 'H') {
      // Homing seeker missile
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(b.vy, b.vx));
      px(ctx, -6, -2, 10, 4, '#e2e8f0');
      px(ctx, 4, -1.5, 3, 3, '#ff3344');
      px(ctx, -9, -1.5, 3, 3, tick % 2 ? '#ffea00' : '#ff6d00');
    } else {
      // Rifle / Machine Gun bright tracer
      ctx.fillStyle = '#ffdd57';
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // ---- Multi-Phase Boss Renderers ----
  function drawBoss(ctx, boss, tick) {
    if (!boss || !boss.active) return;
    const x = Math.round(boss.x);
    const y = Math.round(boss.y);
    const fl = boss.hitFlash > 0;
    ctx.save();

    if (boss.kind === 'wall') {
      // Stage 1 Boss: Armored Defense Wall (16-bit fortified bunker)
      px(ctx, x, 30, 112, 212, '#1f2730');
      px(ctx, x + 6, 36, 100, 200, '#3a4654');
      // Yellow/black industrial hazard stripes top & bottom
      for (let hx = x + 6; hx < x + 102; hx += 12) {
        px(ctx, hx, 36, 6, 6, '#ffd24c');
        px(ctx, hx + 6, 36, 6, 6, '#111827');
        px(ctx, hx, 230, 6, 6, '#ffd24c');
        px(ctx, hx + 6, 230, 6, 6, '#111827');
      }
      // Armored plating seams, glowing reactor vents & rivets
      for (let ry = 54; ry < 224; ry += 28) {
        px(ctx, x + 6, ry, 100, 3, '#1f2730');
        px(ctx, x + 12, ry + 6, 4, 4, '#94a3b8');
        px(ctx, x + 56, ry + 8, 22, 6, '#141a22');
        px(ctx, x + 58, ry + 10, 18, 2, '#ff4757');
        px(ctx, x + 88, ry + 6, 4, 4, '#94a3b8');
      }
      // Destructible Twin Cannons
      for (const c of boss.parts) {
        if (c.hp <= 0) {
          px(ctx, c.x - 10, c.y - 8, 22, 16, '#14181e');
          continue;
        }
        const cf = c.hitFlash > 0;
        px(ctx, c.x - 16, c.y - 8, 28, 16, cf ? '#fff' : '#63768a');
        px(ctx, c.x - 26, c.y - 5, 18, 10, cf ? '#fff' : '#9fb4c7');
        px(ctx, c.x - 28, c.y - 3, 6, 6, '#ff2a4b');
        px(ctx, c.x - 26, c.y - 1, 3, 2, '#fff59d');
      }
      // Central Glowing Core
      const pulse = 0.65 + 0.35 * Math.sin(tick * 0.25);
      const coreOpen = boss.phase === 2 || boss.parts.every(p => p.hp <= 0);
      px(ctx, x + 8, y - 26, 36, 52, '#141a22');
      ctx.fillStyle = fl ? '#ffffff' : coreOpen ? `rgba(255, 50, 80, ${pulse})` : '#475569';
      ctx.fillRect(x + 12, y - 20, 26, 40);
      if (coreOpen && !fl) {
        px(ctx, x + 17, y - 12, 16, 24, '#ffd24c');
        px(ctx, x + 21, y - 6, 8, 12, '#ffffff');
      }
    } else if (boss.kind === 'mech') {
      // Stage 2 Boss: Goliath Assault Mech
      const stomp = Math.sin(tick * 0.14) * 5;
      // Heavy pistons & legs
      px(ctx, x - 24, y + 26 + stomp, 18, 34, '#29323d');
      px(ctx, x - 20, y + 32 + stomp, 4, 22, '#94a3b8');
      px(ctx, x + 8, y + 26 - stomp, 18, 34, '#29323d');
      px(ctx, x + 12, y + 32 - stomp, 4, 22, '#94a3b8');
      px(ctx, x - 30, y + 54 + stomp, 26, 10, '#171c24');
      px(ctx, x + 4, y + 54 - stomp, 26, 10, '#171c24');
      // Heavy rotary cannon arm pointing left
      px(ctx, x - 52, y - 4, 22, 12, fl ? '#fff' : '#334155');
      px(ctx, x - 62, y - 2, 14, 8, fl ? '#fff' : '#94a3b8');
      px(ctx, x - 64, y, 4, 4, '#ff4757');
      // Armored torso
      px(ctx, x - 34, y - 34, 68, 62, fl ? '#fff' : '#4a5a6e');
      px(ctx, x - 28, y - 28, 56, 20, fl ? '#fff' : '#7b91ab');
      px(ctx, x - 30, y + 20, 60, 4, '#ffd24c');
      // Shoulder missile pods
      px(ctx, x - 46, y - 44, 24, 24, fl ? '#fff' : '#63768a');
      px(ctx, x + 22, y - 44, 24, 24, fl ? '#fff' : '#63768a');
      px(ctx, x - 42, y - 38, 16, 12, '#1a2028');
      px(ctx, x + 26, y - 38, 16, 12, '#1a2028');
      px(ctx, x - 39, y - 35, 4, 4, '#ff4757'); px(ctx, x - 33, y - 35, 4, 4, '#ff4757');
      px(ctx, x + 29, y - 35, 4, 4, '#ff4757'); px(ctx, x + 35, y - 35, 4, 4, '#ff4757');
      // Head & glowing red visor
      px(ctx, x - 18, y - 52, 36, 20, fl ? '#fff' : '#334155');
      px(ctx, x - 14, y - 45, 28, 7, '#ff2a4b');
      px(ctx, x - 10, y - 44, 14, 3, '#fff59d');
      // Exposed Chest Reactor Core
      const glow = 0.65 + 0.35 * Math.sin(tick * 0.28);
      px(ctx, x - 14, y - 4, 28, 24, '#111827');
      ctx.fillStyle = fl ? '#fff' : (boss.phase === 2 ? `rgba(255, 70, 90, ${glow})` : `rgba(56, 189, 248, ${glow})`);
      ctx.fillRect(x - 10, y, 20, 16);
      px(ctx, x - 5, y + 4, 10, 8, '#ffffff');
      // Telegraphed laser beam charge OR firing line!
      if (boss.laserCharge > 0 || boss.laserFire > 0) {
        ctx.strokeStyle = boss.laserFire > 0 ? '#00f5ff' : `rgba(255, 50, 90, ${0.45 + 0.45 * Math.sin(tick * 0.8)})`;
        ctx.lineWidth = boss.laserFire > 0 ? 12 : 2;
        ctx.beginPath();
        ctx.moveTo(x - 10, y + 8);
        ctx.lineTo(x - 420, y + 8);
        ctx.stroke();
        if (boss.laserFire > 0) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(x - 10, y + 8);
          ctx.lineTo(x - 420, y + 8);
          ctx.stroke();
        }
      }
    } else if (boss.kind === 'overmind') {
      // Stage 3 Boss: The Hive Overmind (giant beating biomechanical alien heart!)
      const beat = Math.sin(tick * (boss.phase === 2 ? 0.32 : 0.18)) * 5;
      // Undulating segmented tentacles
      for (let t = 0; t < 4; t++) {
        const ty0 = y - 55 + t * 36;
        for (let s = 0; s < 6; s++) {
          const sx = x - 20 - s * 16;
          const sy = ty0 + Math.sin(tick * 0.14 + t * 1.4 + s * 0.6) * (10 + s * 2);
          ctx.fillStyle = fl ? '#fff' : (s % 2 === 0 ? '#7b2cbf' : '#c77dff');
          ctx.beginPath();
          ctx.arc(sx, sy, 9 - s * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Biomechanical rib cage shell + sinister alien eyes
      px(ctx, x - 28, y - 78, 92, 156, '#2b103f');
      for (let r = -64; r <= 64; r += 20) {
        px(ctx, x - 24, y + r, 82, 8, '#5a189a');
        px(ctx, x - 20, y + r + 2, 74, 2, '#9d4edd');
      }
      // Twin glowing alien eyes above heart
      px(ctx, x - 12, y - 62, 12, 8, '#ffea00');
      px(ctx, x - 10, y - 60, 5, 4, '#ff2a4b');
      px(ctx, x + 22, y - 62, 12, 8, '#ffea00');
      px(ctx, x + 24, y - 60, 5, 4, '#ff2a4b');
      // Giant pulsing heart core
      ctx.fillStyle = fl ? '#ffffff' : '#b5179e';
      ctx.beginPath();
      ctx.ellipse(x + 12, y + 6, 32 + beat * 0.6, 42 + beat, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = fl ? '#ffffff' : (boss.phase === 2 ? '#ff2a55' : '#ff4d8d');
      ctx.beginPath();
      ctx.ellipse(x + 10, y + 6, 21 + beat * 0.4, 28 + beat * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.ellipse(x + 8, y + 2, 9 + beat * 0.2, 12 + beat * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // ---- Layered 16-bit Parallax Backgrounds ----
  function drawBackground(ctx, stageId, camX, tick) {
    const W = 480, H = 270;
    if (stageId === 1) {
      // Stage 1: Emerald Jungle & Misty Waterfall
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0f2547');
      sky.addColorStop(0.45, '#1d567e');
      sky.addColorStop(0.75, '#4aa3a2');
      sky.addColorStop(1, '#122923');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Far mountains (0.12x parallax)
      ctx.fillStyle = '#193b54';
      const off1 = -(camX * 0.12) % 240;
      for (let rx = off1 - 240; rx < W + 240; rx += 240) {
        ctx.beginPath();
        ctx.moveTo(rx, 200); ctx.lineTo(rx + 60, 72); ctx.lineTo(rx + 125, 135);
        ctx.lineTo(rx + 185, 58); ctx.lineTo(rx + 240, 200); ctx.closePath(); ctx.fill();
        // Snow-kissed peaks
        ctx.fillStyle = '#8ad3d6';
        ctx.beginPath(); ctx.moveTo(rx + 60, 72); ctx.lineTo(rx + 46, 95); ctx.lineTo(rx + 74, 93); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(rx + 185, 58); ctx.lineTo(rx + 170, 84); ctx.lineTo(rx + 200, 82); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#193b54';
      }

      // Animated waterfalls in midground (0.25x parallax)
      const off2 = -(camX * 0.25) % 320;
      for (let rx = off2 - 320; rx < W + 320; rx += 320) {
        px(ctx, rx + 110, 96, 36, 174, '#38bdf8');
        for (let wy = 0; wy < 174; wy += 12) {
          const sy = 96 + ((wy + tick * 2) % 174);
          px(ctx, rx + 114, sy, 10, 5, '#e0f7ff');
          px(ctx, rx + 128, sy + 4, 12, 4, '#bae6fd');
        }
        // Misty rock cliff flanking waterfall
        px(ctx, rx + 76, 100, 34, 170, '#1e3a34');
        px(ctx, rx + 146, 106, 40, 164, '#1e3a34');
      }

      // Deep jungle tree silhouettes (0.45x parallax)
      const off3 = -(camX * 0.45) % 140;
      for (let rx = off3 - 140; rx < W + 140; rx += 140) {
        px(ctx, rx + 26, 122, 16, 148, '#172e24');
        ctx.fillStyle = '#13422c';
        ctx.beginPath(); ctx.arc(rx + 34, 118, 36, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1c633f';
        ctx.beginPath(); ctx.arc(rx + 28, 110, 22, 0, Math.PI * 2); ctx.fill();
        px(ctx, rx + 98, 138, 14, 132, '#13261e');
        ctx.fillStyle = '#0e3623';
        ctx.beginPath(); ctx.arc(rx + 104, 136, 32, 0, Math.PI * 2); ctx.fill();
      }

      // Animated shimmering river at very bottom
      px(ctx, 0, 244, W, 26, '#0d3b66');
      for (let wx = 0; wx < W; wx += 28) {
        const shift = ((wx - Math.floor(camX * 0.8) + tick) % W + W) % W;
        px(ctx, shift, 249, 14, 2, '#56cfe1');
        px(ctx, (shift + 12) % W, 257, 10, 2, '#90e0ef');
      }
    } else if (stageId === 2) {
      // Stage 2: Iron War Foundry
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#12151f');
      bg.addColorStop(0.55, '#1d2433');
      bg.addColorStop(1, '#3d1610');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Glowing molten furnace windows (0.18x parallax)
      const off1 = -(camX * 0.18) % 160;
      const glow = 0.7 + 0.3 * Math.sin(tick * 0.08);
      for (let rx = off1 - 160; rx < W + 160; rx += 160) {
        px(ctx, rx + 24, 48, 84, 150, '#161b26');
        ctx.fillStyle = `rgba(255, 100, 20, ${0.35 * glow})`;
        ctx.fillRect(rx + 32, 60, 68, 126);
        px(ctx, rx + 42, 130, 48, 54, '#ff7b00');
        px(ctx, rx + 50, 150, 32, 34, '#ffea00');
      }

      // Steel support girders & crossbeams (0.4x parallax)
      const off2 = -(camX * 0.4) % 120;
      for (let rx = off2 - 120; rx < W + 120; rx += 120) {
        px(ctx, rx + 12, 0, 16, H, '#252e3d');
        px(ctx, rx + 15, 0, 4, H, '#3a485e');
        px(ctx, rx, 70, 120, 8, '#1e2633');
        px(ctx, rx, 160, 120, 8, '#1e2633');
      }
      // Molten slag pit at bottom
      px(ctx, 0, 250, W, 20, '#d9480f');
      for (let wx = 0; wx < W; wx += 32) {
        const s = ((wx + tick) % W + W) % W;
        px(ctx, s, 253, 16, 4, '#ffbe0b');
      }
    } else {
      // Stage 3: The Alien Core
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#14051f');
      bg.addColorStop(0.5, '#240b36');
      bg.addColorStop(1, '#3b0a2c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Pulsing biomechanical ribs & glowing veins (0.25x parallax)
      const off1 = -(camX * 0.25) % 120;
      const pulse = 0.5 + 0.5 * Math.sin(tick * 0.09);
      for (let rx = off1 - 120; rx < W + 120; rx += 120) {
        ctx.fillStyle = '#3c1359';
        ctx.beginPath();
        ctx.ellipse(rx + 60, 135, 42, 125, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1a0629';
        ctx.beginPath();
        ctx.ellipse(rx + 60, 135, 24, 105, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 60, 140, ${0.25 + 0.35 * pulse})`;
        ctx.fillRect(rx + 18, 0, 4, H);
      }

      // Glowing bio-acid pool at bottom
      px(ctx, 0, 252, W, 18, '#5a189a');
      for (let wx = 0; wx < W; wx += 26) {
        const s = ((wx + Math.floor(tick * 0.8)) % W + W) % W;
        px(ctx, s, 254, 12, 3, '#c77dff');
      }
    }
  }

  // ---- Textured Platform & Hazard Rendering ----
  function drawPlatform(ctx, pl, stageId, tick) {
    if (pl.destroyed) return;
    const x = Math.round(pl.x);
    const y = Math.round(pl.y);
    const w = Math.round(pl.w);
    const h = Math.round(pl.h);

    if (pl.bridge) {
      // Exploding Jungle Suspension Bridge segment!
      px(ctx, x, y, w, 12, '#6b3e26');
      px(ctx, x, y, w, 3, '#b5651d');
      for (let bx = x + 4; bx < x + w - 4; bx += 10) {
        px(ctx, bx, y + 3, 6, 7, '#8d5524');
      }
      // Flashing red dynamite charge underneath when triggered!
      if (pl.armed) {
        px(ctx, x + w / 2 - 4, y + 10, 8, 6, Math.floor(tick / 3) % 2 ? '#ff2a4b' : '#ffea00');
      }
      return;
    }

    if (stageId === 1) {
      // Lush moss-topped rocky cliff / jungle catwalk
      px(ctx, x, y, w, h, '#4a3525');
      px(ctx, x, y, w, 5, '#2ecc71');
      px(ctx, x, y + 4, w, 3, '#1e8449');
      for (let rx = x + 6; rx < x + w - 8; rx += 18) {
        px(ctx, rx, y + 9, 10, Math.min(8, h - 10), '#38271b');
      }
    } else if (stageId === 2) {
      // Riveted industrial steel beam / moving lift
      const col = pl.moving ? '#d97706' : '#475569';
      const hi = pl.moving ? '#fcd34d' : '#94a3b8';
      px(ctx, x, y, w, h, '#1e293b');
      px(ctx, x, y, w, 4, hi);
      px(ctx, x, y + 4, w, Math.min(8, h - 4), col);
      for (let rx = x + 8; rx < x + w - 6; rx += 16) {
        px(ctx, rx, y + 6, 3, 3, '#0f172a');
      }
    } else {
      // Organic alien hive bone/flesh platform
      px(ctx, x, y, w, h, '#3c096c');
      px(ctx, x, y, w, 5, '#c77dff');
      px(ctx, x, y + 4, w, 3, '#7b2cbf');
      for (let rx = x + 8; rx < x + w - 8; rx += 20) {
        px(ctx, rx, y + 8, 12, Math.min(6, h - 9), '#ff4d8d');
      }
    }
  }

  return {
    px, drawPlayer, drawEnemy, drawPowerPod, drawCapsule,
    drawBullet, drawBoss, drawBackground, drawPlatform,
  };
})();
