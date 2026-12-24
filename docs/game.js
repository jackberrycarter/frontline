// Frontline — Core 16-bit Run-and-Gun Game Engine
// Fixed 60Hz simulation, 480x270 pixel-art canvas, 1P/2P local co-op,
// PS5/Xbox Gamepad + Keyboard, 8-way aim, 5 weapons + 2-slot swap, Konami Code.

(() => {
  const W = 480;
  const H = 270;
  const GRAVITY = 0.34;
  const MAX_FALL = 6.2;

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // ---- HUD & Overlay DOM refs ----
  const elHudP1Lives = document.getElementById('hud-p1-lives');
  const elHudP1Hp = document.getElementById('hud-p1-hp');
  const elHudP1Wep = document.getElementById('hud-p1-wep');
  const elHudP1Score = document.getElementById('hud-p1-score');
  const elHudP2Block = document.getElementById('hud-p2-block');
  const elHudP2Lives = document.getElementById('hud-p2-lives');
  const elHudP2Hp = document.getElementById('hud-p2-hp');
  const elHudP2Wep = document.getElementById('hud-p2-wep');
  const elHudStage = document.getElementById('hud-stage');
  const elHudBossBar = document.getElementById('hud-boss-bar');
  const elHudBossName = document.getElementById('hud-boss-name');
  const elHudBossFill = document.getElementById('hud-boss-fill');
  const elPadStatus = document.getElementById('pad-status');
  const elOverlay = document.getElementById('screen-overlay');
  const elStageWrap = document.getElementById('stage-wrap');
  const elBtnMute = document.getElementById('btn-mute');
  const elBtnCrt = document.getElementById('btn-crt');
  const elBtnPause = document.getElementById('btn-pause');
  const elBtnControls = document.getElementById('btn-controls');

  const WEAPON_NAMES = {
    R: 'RIFLE',
    S: 'SPREAD',
    M: 'MACHINE',
    L: 'LASER',
    F: 'FLAME',
    H: 'HOMING',
  };

  // ---- Persistent High Scores ----
  const HS_KEY = 'frontline_highscores_v1';
  function loadHighScores() {
    try {
      const raw = localStorage.getItem(HS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed.slice(0, 8);
      }
    } catch {}
    return [
      { initials: 'DAD', score: 42000, rank: 'S', mode: 'ARCADE' },
      { initials: 'JST', score: 31500, rank: 'A', mode: 'ARCADE' },
      { initials: 'ACE', score: 22400, rank: 'B', mode: 'CLASSIC' },
      { initials: 'CMD', score: 15000, rank: 'B', mode: 'ARCADE' },
      { initials: 'FOX', score: 9500, rank: 'C', mode: 'ARCADE' },
    ];
  }
  function saveHighScore(entry) {
    const list = loadHighScores();
    list.push(entry);
    list.sort((a, b) => b.score - a.score);
    const trimmed = list.slice(0, 8);
    try { localStorage.setItem(HS_KEY, JSON.stringify(trimmed)); } catch {}
    return trimmed;
  }

  // ---- Game State ----
  const state = {
    screen: 'title', // title | stage_intro | playing | paused | stage_clear | continue | gameover | victory
    playersCount: 1,
    classicMode: false, // false = Arcade (3 HP), true = Classic (1-Hit)
    startStage: 1,
    konamiActive: false,
    konamiFlash: 0,
    crtOn: false,
    controlsOpen: false,

    stageId: 1,
    stage: null,
    camX: 0,
    tick: 0,
    hitStop: 0,
    shake: 0,
    introTimer: 0,
    clearTimer: 0,
    continuesLeft: 3,
    continueCountdown: 10,
    continueTick: 0,
    bossExplodeTimer: 0,
    runStartTime: 0,
    runElapsedSec: 0,
    totalDeaths: 0,
    totalKills: 0,
    stagesCleared: 0,
    initials: ['D', 'A', 'D'],
    initialsPos: 0,
    scoreSaved: false,
    menuIdx: 0,

    players: [],
    enemies: [],
    bullets: [],
    pods: [],
    capsules: [],
    particles: [],
    floatTexts: [],
    acidDrops: [],
  };

  // ---- Input Manager (Keyboard + PS5/Xbox Gamepads) ----
  const keysDown = new Set();
  const keysJustPressed = new Set();
  const padPrevButtons = [[], []];
  const padPrevDirs = [{ u: false, d: false, l: false, r: false }, { u: false, d: false, l: false, r: false }];

  // Konami Code sequence: Up Up Down Down Left Right Left Right B A
  const KONAMI_SEQ = ['U', 'U', 'D', 'D', 'L', 'R', 'L', 'R', 'B', 'A'];
  let konamiBuf = [];

  function pushKonamiToken(tok) {
    if (state.screen !== 'title') return;
    konamiBuf.push(tok);
    if (konamiBuf.length > KONAMI_SEQ.length) konamiBuf.shift();
    if (konamiBuf.length === KONAMI_SEQ.length && KONAMI_SEQ.every((v, i) => konamiBuf[i] === v)) {
      if (!state.konamiActive) {
        state.konamiActive = true;
        state.konamiFlash = 180;
        SFX.init();
        SFX.sfxKonami();
        renderOverlay();
      }
      konamiBuf = [];
    }
  }

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      if (state.screen !== 'gameover' && state.screen !== 'victory') e.preventDefault();
    }
    if (!keysDown.has(code)) {
      keysJustPressed.add(code);
      SFX.init();
      // Feed Konami code on title screen
      if (state.screen === 'title') {
        if (code === 'ArrowUp' || code === 'KeyW') pushKonamiToken('U');
        else if (code === 'ArrowDown' || code === 'KeyS') pushKonamiToken('D');
        else if (code === 'ArrowLeft' || code === 'KeyA') pushKonamiToken('L');
        else if (code === 'ArrowRight' || code === 'KeyD') pushKonamiToken('R');
        else if (code === 'KeyB') pushKonamiToken('B');
        // Note: KeyA already mapped above, so check special case when buffer needs 'A' at end!
        if (code === 'KeyA' && konamiBuf.length >= 9 && konamiBuf[konamiBuf.length - 2] === 'B') {
          konamiBuf[konamiBuf.length - 1] = 'A';
          if (KONAMI_SEQ.every((v, i) => konamiBuf[i] === v)) {
            state.konamiActive = true;
            state.konamiFlash = 180;
            SFX.sfxKonami();
            renderOverlay();
            konamiBuf = [];
          }
        }
      }
      handleMenuKey(code);
    }
    keysDown.add(code);
  });

  window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
  });

  function pollGamepads() {
    const raw = navigator.getGamepads ? navigator.getGamepads() : [];
    const pads = [];
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] && raw[i].connected) pads.push(raw[i]);
    }
    if (pads.length >= 2) {
      elPadStatus.textContent = `2 GAMEPADS READY`;
      elPadStatus.classList.add('ready');
    } else if (pads.length === 1) {
      elPadStatus.textContent = `GAMEPAD READY`;
      elPadStatus.classList.add('ready');
    } else {
      elPadStatus.textContent = `KEYBOARD + GAMEPAD`;
      elPadStatus.classList.remove('ready');
    }

    // Detect edges on pad 0 for menu navigation & Konami code
    pads.slice(0, 2).forEach((pad, idx) => {
      const prevB = padPrevButtons[idx];
      const prevD = padPrevDirs[idx];
      const bPressed = (n) => pad.buttons[n] && pad.buttons[n].pressed;
      const bJust = (n) => bPressed(n) && !prevB[n];

      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      const dU = bPressed(12) || ay < -0.5;
      const dD = bPressed(13) || ay > 0.5;
      const dL = bPressed(14) || ax < -0.5;
      const dR = bPressed(15) || ax > 0.5;

      if (idx === 0) {
        if (dU && !prevD.u) { SFX.init(); pushKonamiToken('U'); handleMenuKey('ArrowUp'); }
        if (dD && !prevD.d) { SFX.init(); pushKonamiToken('D'); handleMenuKey('ArrowDown'); }
        if (dL && !prevD.l) { SFX.init(); pushKonamiToken('L'); handleMenuKey('ArrowLeft'); }
        if (dR && !prevD.r) { SFX.init(); pushKonamiToken('R'); handleMenuKey('ArrowRight'); }
        if (bJust(1)) { SFX.init(); pushKonamiToken('B'); } // Circle / B
        if (bJust(0)) {
          SFX.init();
          if (state.screen === 'title' && konamiBuf.length >= 9 && konamiBuf[konamiBuf.length - 1] === 'B') {
            pushKonamiToken('A');
          } else {
            handleMenuKey('Enter');
          }
        }
        if (bJust(9)) { SFX.init(); handleMenuKey('Escape'); } // Start / Options
      }

      // Save current pad state into snapshot on pad for player reading
      pad._just = [];
      for (let i = 0; i < pad.buttons.length; i++) {
        pad._just[i] = bJust(i);
        prevB[i] = bPressed(i);
      }
      prevD.u = dU; prevD.d = dD; prevD.l = dL; prevD.r = dR;
    });

    return pads;
  }

  function getPlayerInput(playerId, pads) {
    const inp = { left: false, right: false, up: false, down: false, shoot: false, shootJust: false, jump: false, jumpJust: false, aimLock: false, swapJust: false, startJust: false };
    const is2P = state.playersCount === 2;

    if (playerId === 1) {
      inp.left = keysDown.has('KeyA') || (!is2P && keysDown.has('ArrowLeft'));
      inp.right = keysDown.has('KeyD') || (!is2P && keysDown.has('ArrowRight'));
      inp.up = keysDown.has('KeyW') || (!is2P && keysDown.has('ArrowUp'));
      inp.down = keysDown.has('KeyS') || (!is2P && keysDown.has('ArrowDown'));
      inp.shoot = keysDown.has('KeyZ') || keysDown.has('KeyJ') || keysDown.has('KeyF') || (!is2P && keysDown.has('Space'));
      inp.shootJust = keysJustPressed.has('KeyZ') || keysJustPressed.has('KeyJ') || keysJustPressed.has('KeyF') || (!is2P && keysJustPressed.has('Space'));
      inp.jump = keysDown.has('KeyX') || keysDown.has('KeyK') || keysDown.has('KeyG') || (is2P && keysDown.has('Space'));
      inp.jumpJust = keysJustPressed.has('KeyX') || keysJustPressed.has('KeyK') || keysJustPressed.has('KeyG') || (is2P && keysJustPressed.has('Space'));
      inp.aimLock = keysDown.has('KeyC') || keysDown.has('KeyL') || keysDown.has('ShiftLeft') || keysDown.has('KeyH');
      inp.swapJust = keysJustPressed.has('KeyV') || keysJustPressed.has('KeyQ') || keysJustPressed.has('Tab') || keysJustPressed.has('KeyE');
      inp.startJust = keysJustPressed.has('Enter');
    } else {
      // Player 2 keyboard: Arrow keys + Numpad / punctuation OR IJKL + U/O/Y
      inp.left = keysDown.has('ArrowLeft') || keysDown.has('KeyJ');
      inp.right = keysDown.has('ArrowRight') || keysDown.has('KeyL');
      inp.up = keysDown.has('ArrowUp') || keysDown.has('KeyI');
      inp.down = keysDown.has('ArrowDown') || keysDown.has('KeyK');
      inp.shoot = keysDown.has('Numpad1') || keysDown.has('Slash') || keysDown.has('Comma') || keysDown.has('KeyU');
      inp.shootJust = keysJustPressed.has('Numpad1') || keysJustPressed.has('Slash') || keysJustPressed.has('Comma') || keysJustPressed.has('KeyU');
      inp.jump = keysDown.has('Numpad2') || keysDown.has('Period') || keysDown.has('KeyO');
      inp.jumpJust = keysJustPressed.has('Numpad2') || keysJustPressed.has('Period') || keysJustPressed.has('KeyO');
      inp.aimLock = keysDown.has('Numpad3') || keysDown.has('ShiftRight') || keysDown.has('KeyM');
      inp.swapJust = keysJustPressed.has('Numpad0') || keysJustPressed.has('Quote') || keysJustPressed.has('KeyY');
      inp.startJust = keysJustPressed.has('NumpadEnter') || keysJustPressed.has('Backspace');
    }

    const pad = pads[playerId - 1];
    if (pad) {
      const b = (n) => !!(pad.buttons[n] && pad.buttons[n].pressed);
      const bj = (n) => !!(pad._just && pad._just[n]);
      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      if (b(14) || ax < -0.35) inp.left = true;
      if (b(15) || ax > 0.35) inp.right = true;
      if (b(12) || ay < -0.38) inp.up = true;
      if (b(13) || ay > 0.38) inp.down = true;
      if (b(2) || b(5) || b(7)) inp.shoot = true;
      if (bj(2) || bj(5) || bj(7)) inp.shootJust = true;
      if (b(0)) inp.jump = true;
      if (bj(0)) inp.jumpJust = true;
      if (b(4) || b(6)) inp.aimLock = true;
      if (bj(3) || bj(1)) inp.swapJust = true;
      if (bj(9)) inp.startJust = true;
    }

    return inp;
  }

  // ---- Menu & Overlay Navigation ----
  function handleMenuKey(code) {
    if (state.controlsOpen) {
      if (code === 'Escape' || code === 'Enter') {
        state.controlsOpen = false;
        renderOverlay();
      }
      return;
    }
    if (state.screen === 'playing') {
      if (code === 'Escape' || code === 'KeyP') {
        state.screen = 'paused';
        renderOverlay();
      }
      return;
    }
    if (state.screen === 'paused') {
      if (code === 'Escape' || code === 'KeyP' || code === 'Enter') {
        state.screen = 'playing';
        renderOverlay();
      }
      return;
    }
    if (state.screen === 'title') {
      if (code === 'ArrowUp' || code === 'KeyW') {
        state.menuIdx = (state.menuIdx + 4) % 5;
        SFX.sfxSwap();
        renderOverlay();
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        state.menuIdx = (state.menuIdx + 1) % 5;
        SFX.sfxSwap();
        renderOverlay();
      } else if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA' || code === 'KeyD') {
        const dir = (code === 'ArrowRight' || code === 'KeyD') ? 1 : -1;
        if (state.menuIdx === 1) { state.playersCount = state.playersCount === 1 ? 2 : 1; SFX.sfxSwap(); renderOverlay(); }
        else if (state.menuIdx === 2) { state.classicMode = !state.classicMode; SFX.sfxSwap(); renderOverlay(); }
        else if (state.menuIdx === 3) { state.startStage = ((state.startStage - 1 + dir + 3) % 3) + 1; SFX.sfxSwap(); renderOverlay(); }
      } else if (code === 'Enter' || code === 'Space') {
        if (state.menuIdx === 0) startNewRun();
        else if (state.menuIdx === 1) { state.playersCount = state.playersCount === 1 ? 2 : 1; SFX.sfxSwap(); renderOverlay(); }
        else if (state.menuIdx === 2) { state.classicMode = !state.classicMode; SFX.sfxSwap(); renderOverlay(); }
        else if (state.menuIdx === 3) { state.startStage = (state.startStage % 3) + 1; SFX.sfxSwap(); renderOverlay(); }
        else if (state.menuIdx === 4) { state.controlsOpen = true; renderOverlay(); }
      }
      return;
    }
    if (state.screen === 'continue') {
      if (code === 'Enter' || code === 'Space') useContinue();
      return;
    }
    if (state.screen === 'gameover' || state.screen === 'victory') {
      if (!state.scoreSaved) {
        if (code === 'ArrowUp' || code === 'KeyW') cycleInitial(1);
        else if (code === 'ArrowDown' || code === 'KeyS') cycleInitial(-1);
        else if (code === 'ArrowRight' || code === 'KeyD') { state.initialsPos = Math.min(2, state.initialsPos + 1); renderOverlay(); }
        else if (code === 'ArrowLeft' || code === 'KeyA') { state.initialsPos = Math.max(0, state.initialsPos - 1); renderOverlay(); }
        else if (code === 'Enter') confirmInitials();
        else if (code.startsWith('Key') && code.length === 4) {
          state.initials[state.initialsPos] = code[3];
          if (state.initialsPos < 2) state.initialsPos++;
          renderOverlay();
        }
      } else if (code === 'Enter' || code === 'Space') {
        goToTitle();
      }
    }
  }

  function cycleInitial(delta) {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const cur = alphabet.indexOf(state.initials[state.initialsPos]);
    state.initials[state.initialsPos] = alphabet[(cur + delta + alphabet.length) % alphabet.length];
    SFX.sfxSwap();
    renderOverlay();
  }

  function confirmInitials() {
    if (state.scoreSaved) return;
    const totalScore = state.players.reduce((s, p) => s + p.score, 0);
    saveHighScore({
      initials: state.initials.join(''),
      score: totalScore,
      rank: computeRank(),
      mode: state.classicMode ? 'CLASSIC' : 'ARCADE',
    });
    state.scoreSaved = true;
    SFX.sfxPowerup();
    renderOverlay();
  }

  // ---- Player Creation & Stage Loading ----
  function makePlayer(id, x, y) {
    const lives = state.konamiActive ? 30 : 3;
    const maxHp = state.classicMode ? 1 : 3;
    return {
      id,
      x, y,
      vx: 0, vy: 0,
      facing: 1,
      aimX: 1, aimY: 0,
      onGround: false,
      coyote: 0,
      jumpBuf: 0,
      dropTimer: 0,
      prone: false,
      aimLock: false,
      anim: 0,
      lives,
      hp: maxHp,
      maxHp,
      alive: true,
      respawnTimer: 0,
      invuln: 90,
      barrier: 0,
      rapid: false,
      weapons: ['R', null],
      activeSlot: 0,
      fireCd: 0,
      muzzleTimer: 0,
      score: 0,
    };
  }

  function startNewRun() {
    SFX.init();
    state.stageId = state.startStage;
    state.continuesLeft = 3;
    state.totalDeaths = 0;
    state.totalKills = 0;
    state.stagesCleared = 0;
    state.runStartTime = performance.now();
    state.scoreSaved = false;
    state.initialsPos = 0;
    state.players = [makePlayer(1, 56, 150)];
    if (state.playersCount === 2) {
      state.players.push(makePlayer(2, 96, 150));
    }
    loadStage(state.stageId, true);
  }

  function loadStage(stageId, showIntro = true) {
    state.stageId = stageId;
    state.stage = Levels.getStage(stageId);
    state.camX = 0;
    state.enemies = [];
    state.bullets = [];
    state.pods = [];
    state.capsules = [];
    state.particles = [];
    state.floatTexts = [];
    state.acidDrops = [];
    state.bossExplodeTimer = 0;

    state.players.forEach((p, idx) => {
      if (p.alive || p.lives > 0) {
        p.alive = true;
        p.x = 56 + idx * 36;
        p.y = 140;
        p.vx = 0; p.vy = 0;
        p.facing = 1;
        p.hp = p.maxHp;
        p.invuln = 90;
        p.respawnTimer = 0;
      }
    });

    if (showIntro) {
      state.screen = 'stage_intro';
      state.introTimer = 115;
    } else {
      state.screen = 'playing';
    }
    SFX.playMusic(state.stage.music);
    updateHud();
    renderOverlay();
  }

  function goToTitle() {
    state.screen = 'title';
    state.stage = Levels.getStage(1);
    state.camX = 0;
    SFX.playMusic('title');
    renderOverlay();
  }

  function useContinue() {
    if (state.continuesLeft <= 0) return;
    state.continuesLeft--;
    state.players.forEach((p, idx) => {
      p.lives = state.konamiActive ? 30 : 3;
      p.hp = p.maxHp;
      p.alive = true;
      p.respawnTimer = 0;
      p.invuln = 150;
      p.weapons = ['R', null];
      p.activeSlot = 0;
      p.rapid = false;
      p.x = Math.max(48, state.camX + 68 + idx * 32);
      p.y = 70;
      p.vx = 0; p.vy = 0;
    });
    state.screen = 'playing';
    SFX.sfxPowerup();
    SFX.playMusic(state.stage.boss && state.stage.boss.active ? 'boss' : state.stage.music);
    renderOverlay();
  }

  // ---- Particles & Floating Arcade Text ----
  function spawnExplosion(x, y, count = 14, big = false) {
    const colors = big
      ? ['#ffffff', '#ffea00', '#ff7b00', '#ff2a4b', '#475569']
      : ['#ffffff', '#ffea00', '#ff6d00', '#ff2a4b'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (big ? 1.0 : 0.6) + Math.random() * (big ? 3.8 : 2.6);
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (big ? 0.6 : 0.3),
        life: (big ? 24 : 15) + Math.floor(Math.random() * 14),
        maxLife: 36,
        size: big ? 3 + Math.random() * 4 : 2 + Math.random() * 3,
        color: colors[i % colors.length],
      });
    }
    if (big) state.shake = Math.max(state.shake, 10);
    else state.shake = Math.max(state.shake, 3);
  }

  function spawnFloatText(x, y, text, color = '#ffea00') {
    state.floatTexts.push({ x, y, text, color, life: 48 });
  }

  // ---- Shooting & All 5 Iconic Weapons ----
  function fireWeapon(p) {
    const wep = p.weapons[p.activeSlot] || 'R';
    const rapidMult = p.rapid ? 0.72 : 1.0;
    const baseCd = { R: 12, M: 6, S: 15, L: 17, F: 14, H: 18 }[wep] || 12;
    p.fireCd = Math.max(4, Math.round(baseCd * rapidMult));
    p.muzzleTimer = 4;

    const dirX = p.aimX;
    const dirY = p.aimY;
    const baseAng = Math.atan2(dirY, dirX);
    const muzzleX = p.x + Math.cos(baseAng) * 14;
    const muzzleY = p.y - (p.prone ? 6 : 18) + Math.sin(baseAng) * 12;

    SFX.sfxShoot(wep);

    if (wep === 'S') {
      // 5-way Spread Gun fan!
      const spreads = [-0.34, -0.17, 0, 0.17, 0.34];
      spreads.forEach((off) => {
        const a = baseAng + off;
        state.bullets.push({
          owner: p.id, weapon: 'S', x: muzzleX, y: muzzleY,
          vx: Math.cos(a) * 6.4, vy: Math.sin(a) * 6.4, dmg: 1.5, life: 68,
        });
      });
    } else if (wep === 'L') {
      // Piercing Electric Laser (slices straight through enemies & shields!)
      state.bullets.push({
        owner: p.id, weapon: 'L', x: muzzleX, y: muzzleY,
        vx: Math.cos(baseAng) * 9.5, vy: Math.sin(baseAng) * 9.5,
        dmg: 4.5, pierce: true, hitIds: new Set(), life: 65,
      });
    } else if (wep === 'F') {
      // Spiraling Flame Plasma Wave
      state.bullets.push({
        owner: p.id, weapon: 'F', x: muzzleX, y: muzzleY,
        vx: Math.cos(baseAng) * 4.6, vy: Math.sin(baseAng) * 4.6,
        baseVx: Math.cos(baseAng) * 4.6, baseVy: Math.sin(baseAng) * 4.6,
        age: 0, dmg: 3.5, pierceShield: true, life: 76,
      });
    } else if (wep === 'H') {
      // Twin Homing Seeker Missiles
      [-0.22, 0.22].forEach((off) => {
        const a = baseAng + off;
        state.bullets.push({
          owner: p.id, weapon: 'H', x: muzzleX, y: muzzleY,
          vx: Math.cos(a) * 4.8, vy: Math.sin(a) * 4.8,
          dmg: 2.6, homing: true, life: 95,
        });
      });
    } else if (wep === 'M') {
      state.bullets.push({
        owner: p.id, weapon: 'M', x: muzzleX, y: muzzleY,
        vx: Math.cos(baseAng) * 7.6, vy: Math.sin(baseAng) * 7.6, dmg: 1.8, life: 68,
      });
    } else {
      state.bullets.push({
        owner: p.id, weapon: 'R', x: muzzleX, y: muzzleY,
        vx: Math.cos(baseAng) * 7.0, vy: Math.sin(baseAng) * 7.0, dmg: 1.6, life: 68,
      });
    }
  }

  function applyPowerup(p, kind) {
    SFX.sfxPowerup();
    p.score += 500;
    if (kind === 'R') {
      p.rapid = true;
      spawnFloatText(p.x, p.y - 34, 'RAPID FIRE!', '#ffd24c');
    } else if (kind === 'B') {
      p.barrier = 720; // 12 seconds of barrier invincibility
      spawnFloatText(p.x, p.y - 34, 'BARRIER!', '#38bdf8');
    } else {
      // Weapon pickup into 2-slot carry system
      const otherSlot = 1 - p.activeSlot;
      if (p.weapons[p.activeSlot] === 'R') {
        p.weapons[p.activeSlot] = kind;
      } else if (p.weapons[otherSlot] === null) {
        p.weapons[otherSlot] = kind;
        p.activeSlot = otherSlot;
      } else if (p.weapons[p.activeSlot] === kind || p.weapons[otherSlot] === kind) {
        p.score += 500;
      } else {
        p.weapons[p.activeSlot] = kind;
      }
      spawnFloatText(p.x, p.y - 34, `${WEAPON_NAMES[kind]} GUN!`, '#ffea00');
    }
  }

  function damagePlayer(p, instantPit = false) {
    if (!p.alive) return;
    if (!instantPit && (p.invuln > 0 || p.barrier > 0)) return;

    if (!instantPit && p.hp > 1) {
      p.hp--;
      p.invuln = 78;
      state.hitStop = 4;
      state.shake = Math.max(state.shake, 5);
      SFX.sfxPlayerHit();
      spawnExplosion(p.x, p.y - 14, 10, false);
      return;
    }

    // Lose a life
    p.hp = 0;
    p.alive = false;
    p.lives--;
    state.totalDeaths++;
    state.hitStop = 6;
    state.shake = Math.max(state.shake, 8);
    SFX.sfxPlayerDie();
    spawnExplosion(p.x, p.y - 14, 22, true);

    // Contra III rule: dying drops ONLY active gun back to Rifle, keeps backup!
    p.weapons[p.activeSlot] = 'R';
    p.rapid = false;
    p.barrier = 0;

    if (p.lives > 0) {
      p.respawnTimer = 65;
    } else {
      p.respawnTimer = 0;
    }
  }

  // ---- Enemy Factory & AI ----
  let nextEnemyId = 1;
  function spawnEnemy(sp) {
    const hpMap = {
      runner: 2, sniper: 3, shield: 8, turret: 9,
      drone: 5, mech: 18, alien_runner: 4, alien_pod: 10,
    };
    state.enemies.push({
      id: nextEnemyId++,
      type: sp.type,
      x: sp.x,
      y: sp.y,
      vx: sp.type === 'runner' ? -1.45 : sp.type === 'alien_runner' ? -1.95 : 0,
      vy: 0,
      facing: -1,
      hp: hpMap[sp.type] || 3,
      maxHp: hpMap[sp.type] || 3,
      hitFlash: 0,
      fireTimer: 40 + Math.floor(Math.random() * 45),
      aimAngle: Math.PI,
      seed: Math.random() * 10,
      baseY: sp.y,
    });
  }

  function nearestAlivePlayer(x, y) {
    let best = null, bestD = 1e9;
    for (const p of state.players) {
      if (!p.alive) continue;
      const d = Math.hypot(p.x - x, (p.y - 14) - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function fireEnemyOrb(x, y, ang, speed = 2.6, radius = 3.5) {
    state.bullets.push({
      enemy: true, x, y,
      vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      radius, life: 220,
    });
  }

  // ---- Boss Update State Machines ----
  function updateBoss(boss) {
    if (!boss || !boss.active) return;
    boss.timer++;
    if (boss.hitFlash > 0) boss.hitFlash--;
    const tgt = nearestAlivePlayer(boss.x, boss.y);

    if (boss.kind === 'wall') {
      // Stage 1 Boss: Armored Defense Wall
      const cannonsAlive = boss.parts.filter(pt => pt.hp > 0);
      if (cannonsAlive.length === 0 && boss.phase === 1) {
        boss.phase = 2;
        spawnFloatText(boss.x - 10, boss.y - 44, 'CORE EXPOSED!', '#ff3344');
        SFX.sfxExplode(true);
      }
      for (const pt of cannonsAlive) {
        if (pt.hitFlash > 0) pt.hitFlash--;
        pt.fireTimer--;
        if (pt.fireTimer <= 0 && tgt) {
          pt.fireTimer = 68;
          const a = Math.atan2((tgt.y - 14) - pt.y, tgt.x - (pt.x - 18));
          fireEnemyOrb(pt.x - 22, pt.y, a, 2.5);
          fireEnemyOrb(pt.x - 22, pt.y, a + 0.22, 2.2);
          fireEnemyOrb(pt.x - 22, pt.y, a - 0.22, 2.2);
        }
      }
      // Phase 2 Core fires rapid aimed waves
      if (boss.phase === 2 && boss.timer % 52 === 0 && tgt) {
        const a = Math.atan2((tgt.y - 14) - boss.y, tgt.x - boss.x);
        [-0.3, -0.15, 0, 0.15, 0.3].forEach(off => fireEnemyOrb(boss.x + 8, boss.y, a + off, 2.75, 4));
      }
      // Occasional reinforcement runner
      boss.sniperTimer--;
      if (boss.sniperTimer <= 0 && state.enemies.length < 2) {
        boss.sniperTimer = 230;
        spawnEnemy({ type: 'runner', x: state.camX + 390, y: 220 });
      }
    } else if (boss.kind === 'mech') {
      // Stage 2 Boss: Goliath Assault Mech
      if (boss.hp <= boss.maxHp * 0.5 && boss.phase === 1) {
        boss.phase = 2;
        spawnFloatText(boss.x - 30, boss.y - 60, 'OVERDRIVE!', '#ff3344');
        SFX.sfxExplode(true);
      }
      // Heavy stomping patrol
      const pace = boss.phase === 2 ? 0.03 : 0.018;
      boss.x = boss.baseX - 42 + Math.sin(boss.timer * pace) * 42;

      // Shoulder missile salvos
      boss.missileTimer--;
      if (boss.missileTimer <= 0 && tgt) {
        boss.missileTimer = boss.phase === 2 ? 62 : 90;
        const a = Math.atan2((tgt.y - 14) - (boss.y - 32), tgt.x - boss.x);
        fireEnemyOrb(boss.x - 34, boss.y - 32, a - 0.18, 2.6, 4);
        fireEnemyOrb(boss.x - 34, boss.y - 32, a, 2.9, 4);
        fireEnemyOrb(boss.x + 28, boss.y - 32, a + 0.18, 2.6, 4);
      }

      // Telegraphed sweeping chest laser beam!
      boss.laserTimer--;
      if (boss.laserTimer <= 0 && boss.laserCharge === 0) {
        boss.laserCharge = boss.phase === 2 ? 42 : 55;
        boss.laserFire = 0;
        boss.laserTimer = boss.phase === 2 ? 150 : 205;
      }
      if (boss.laserCharge > 0) {
        boss.laserCharge--;
        if (boss.laserCharge === 0) {
          boss.laserFire = 45;
          SFX.sfxShoot('L');
          state.shake = Math.max(state.shake, 7);
        }
      }
      if (boss.laserFire > 0) {
        boss.laserFire--;
        const beamY = boss.y + 8;
        for (const p of state.players) {
          if (!p.alive) continue;
          const pTop = p.y - (p.prone ? 10 : 28);
          const pBot = p.y;
          if (p.x < boss.x && beamY + 6 > pTop && beamY - 6 < pBot) {
            damagePlayer(p);
          }
        }
      }
    } else if (boss.kind === 'overmind') {
      // Stage 3 Boss: The Hive Overmind
      if (boss.hp <= boss.maxHp * 0.5 && boss.phase === 1) {
        boss.phase = 2;
        spawnFloatText(boss.x - 40, boss.y - 76, 'HIVE MELTDOWN!', '#ff4d8d');
        SFX.sfxExplode(true);
      }
      boss.orbTimer--;
      if (boss.orbTimer <= 0) {
        boss.orbTimer = boss.phase === 2 ? 32 : 48;
        boss.spiralAngle += 0.38;
        const count = boss.phase === 2 ? 6 : 4;
        for (let i = 0; i < count; i++) {
          const a = Math.PI + (i - (count - 1) / 2) * 0.34 + Math.sin(boss.spiralAngle) * 0.25;
          fireEnemyOrb(boss.x - 18, boss.y, a, boss.phase === 2 ? 2.85 : 2.35, 4);
        }
      }
      boss.spawnTimer--;
      if (boss.spawnTimer <= 0 && state.enemies.length < 3) {
        boss.spawnTimer = boss.phase === 2 ? 130 : 180;
        spawnEnemy({ type: 'alien_runner', x: boss.x - 36, y: 224 });
      }
    }
  }

  function killBoss(boss) {
    boss.hp = 0;
    boss.active = false;
    state.bullets = state.bullets.filter(b => !b.enemy);
    state.enemies = [];
    state.players.forEach(p => { if (p.alive) p.score += 5000; });
    state.bossExplodeTimer = 110;
    state.shake = 14;
    SFX.sfxExplode(true);
  }

  // ---- Main 60Hz Fixed Simulation Step ----
  function stepSimulation() {
    const pads = pollGamepads();
    state.tick++;

    if (state.konamiFlash > 0) state.konamiFlash--;

    if (state.screen === 'stage_intro') {
      state.introTimer--;
      if (state.introTimer <= 0) {
        state.screen = 'playing';
        renderOverlay();
      }
      keysJustPressed.clear();
      return;
    }

    if (state.screen === 'continue') {
      state.continueTick++;
      if (state.continueTick >= 60) {
        state.continueTick = 0;
        state.continueCountdown--;
        if (state.continueCountdown <= 0) {
          state.runElapsedSec = Math.round((performance.now() - state.runStartTime) / 1000);
          state.screen = 'gameover';
          SFX.stopMusic();
        }
        renderOverlay();
      }
      keysJustPressed.clear();
      return;
    }

    if (state.screen === 'stage_clear') {
      state.clearTimer--;
      if (state.clearTimer <= 0) {
        if (state.stageId < 3) {
          loadStage(state.stageId + 1, true);
        } else {
          state.runElapsedSec = Math.round((performance.now() - state.runStartTime) / 1000);
          state.screen = 'victory';
          SFX.sfxVictory();
          renderOverlay();
        }
      }
      keysJustPressed.clear();
      return;
    }

    if (state.screen !== 'playing') {
      keysJustPressed.clear();
      return;
    }

    if (state.hitStop > 0) {
      state.hitStop--;
      keysJustPressed.clear();
      return;
    }

    if (state.shake > 0) state.shake *= 0.86;
    if (state.shake < 0.3) state.shake = 0;

    const st = state.stage;

    // 1. Update moving platforms & armed exploding bridges
    for (const pl of st.platforms) {
      if (pl.destroyed) continue;
      if (pl.moving) {
        pl.prevX = pl.x;
        pl.prevY = pl.y;
        pl.x = pl.baseX + Math.sin(state.tick * pl.speed + pl.phase) * pl.moveX;
        pl.y = pl.baseY + Math.sin(state.tick * pl.speed + pl.phase) * pl.moveY;
        pl.dx = pl.x - pl.prevX;
        pl.dy = pl.y - pl.prevY;
      } else {
        pl.dx = 0; pl.dy = 0;
      }
      if (pl.bridge && pl.armed) {
        pl.armTimer--;
        if (pl.armTimer <= 0) {
          pl.destroyed = true;
          SFX.sfxBridgeBoom();
          spawnExplosion(pl.x + pl.w / 2, pl.y + 4, 18, true);
        }
      }
    }

    // 2. Update Stage Hazards (Foundry Laser Gates + Alien Acid Drips)
    for (const hz of st.hazards) {
      if (hz.type === 'acid_drip') {
        if ((state.tick + hz.offset) % hz.period === 0 && hz.x > state.camX - 30 && hz.x < state.camX + W + 30) {
          state.acidDrops.push({ x: hz.x, y: 12, vy: 2.2 });
        }
      }
    }
    for (let i = state.acidDrops.length - 1; i >= 0; i--) {
      const d = state.acidDrops[i];
      d.vy = Math.min(5.2, d.vy + 0.12);
      d.y += d.vy;
      if (d.y > H) { state.acidDrops.splice(i, 1); continue; }
      for (const p of state.players) {
        if (!p.alive) continue;
        if (Math.abs(p.x - d.x) < 9 && d.y > p.y - 26 && d.y < p.y) {
          damagePlayer(p);
          state.acidDrops.splice(i, 1);
          break;
        }
      }
    }

    // 3. Update Players (movement, 8-way aim, platforms, co-op catch-up & life borrow)
    const alivePlayers = state.players.filter(p => p.alive);
    for (const p of state.players) {
      const inp = getPlayerInput(p.id, pads);

      // Life-borrowing in 2P Co-Op!
      if (!p.alive && p.lives <= 0 && inp.startJust && state.players.length === 2) {
        const partner = state.players.find(o => o.id !== p.id);
        if (partner && partner.alive && partner.lives > 1) {
          partner.lives--;
          p.lives = 1;
          p.alive = true;
          p.hp = p.maxHp;
          p.x = partner.x;
          p.y = Math.max(40, partner.y - 36);
          p.vx = 0; p.vy = 0;
          p.invuln = 120;
          SFX.sfxPowerup();
          spawnFloatText(p.x, p.y - 30, 'LIFE BORROWED!', '#50fa7b');
        }
      }

      if (!p.alive) {
        if (p.respawnTimer > 0) {
          p.respawnTimer--;
          if (p.respawnTimer === 0 && p.lives > 0) {
            p.alive = true;
            p.hp = p.maxHp;
            const partner = state.players.find(o => o.id !== p.id && o.alive);
            p.x = partner ? partner.x : Math.max(40, state.camX + 75);
            p.y = 48;
            p.vx = 0; p.vy = 0;
            p.invuln = 120;
          }
        }
        continue;
      }

      if (p.invuln > 0) p.invuln--;
      if (p.barrier > 0) p.barrier--;
      if (p.fireCd > 0) p.fireCd--;
      if (p.muzzleTimer > 0) p.muzzleTimer--;
      if (p.dropTimer > 0) p.dropTimer--;
      if (p.jumpBuf > 0) p.jumpBuf--;
      if (inp.jumpJust) p.jumpBuf = 6;

      // Weapon swap
      if (inp.swapJust && p.weapons[1]) {
        p.activeSlot = 1 - p.activeSlot;
        SFX.sfxSwap();
        spawnFloatText(p.x, p.y - 34, WEAPON_NAMES[p.weapons[p.activeSlot]], '#38bdf8');
      }

      const hDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const vDir = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
      if (hDir !== 0) p.facing = hDir;

      p.aimLock = inp.aimLock;
      p.prone = p.onGround && inp.down && hDir === 0 && !p.aimLock;

      // 8-way aim vector
      if (p.prone) {
        p.aimX = p.facing; p.aimY = 0;
      } else if (vDir !== 0) {
        if (hDir !== 0) {
          p.aimX = hDir; p.aimY = vDir;
        } else if (vDir < 0 || !p.onGround || p.aimLock) {
          p.aimX = 0; p.aimY = vDir;
        } else {
          p.aimX = p.facing; p.aimY = 0;
        }
      } else {
        p.aimX = p.facing; p.aimY = 0;
      }

      // Horizontal run (halted when Aim-Lock held or prone)
      const moveSpeed = 2.25;
      if (p.aimLock || p.prone) {
        p.vx = 0;
      } else {
        p.vx = hDir * moveSpeed;
        if (hDir !== 0 && p.onGround) p.anim++;
      }

      // Jump OR Down+Jump drop-through thin platforms
      if (p.onGround) p.coyote = 5;
      else if (p.coyote > 0) p.coyote--;

      if (p.jumpBuf > 0 && p.coyote > 0) {
        if (inp.down && p.standingPlatform && p.standingPlatform.thin) {
          p.dropTimer = 14;
          p.onGround = false;
          p.coyote = 0;
          p.y += 4;
        } else {
          p.vy = -6.55;
          p.onGround = false;
          p.coyote = 0;
          SFX.sfxJump();
        }
        p.jumpBuf = 0;
      }

      // Apply gravity & platform riding
      if (p.onGround && p.standingPlatform && !p.standingPlatform.destroyed) {
        p.x += p.standingPlatform.dx || 0;
        p.y += p.standingPlatform.dy || 0;
      }
      const prevY = p.y;
      p.x += p.vx;
      p.vy = Math.min(MAX_FALL, p.vy + GRAVITY);
      p.y += p.vy;

      // Clamp to camera viewport horizontal bounds
      const maxX = st.boss && st.boss.active && st.boss.kind === 'wall' ? st.boss.x - 10 : state.camX + W - 12;
      if (p.x < state.camX + 12) p.x = state.camX + 12;
      if (p.x > maxX) p.x = maxX;
      if (p.x > st.width - 14) p.x = st.width - 14;

      // Landing on platforms
      p.onGround = false;
      p.standingPlatform = null;
      if (p.vy >= 0) {
        for (const pl of st.platforms) {
          if (pl.destroyed) continue;
          if (pl.thin && p.dropTimer > 0) continue;
          if (p.x + 6 > pl.x && p.x - 6 < pl.x + pl.w) {
            if (prevY <= pl.y + 6 && p.y >= pl.y) {
              p.y = pl.y;
              p.vy = 0;
              p.onGround = true;
              p.standingPlatform = pl;
              // Arm exploding jungle bridge segments as you cross!
              if (pl.bridge && !pl.armed) {
                pl.armed = true;
                pl.armTimer = 26;
              }
              break;
            }
          }
        }
      }

      // Check Foundry Laser Gates
      for (const hz of st.hazards) {
        if (hz.type === 'laser_gate') {
          const cycle = (state.tick + hz.offset) % hz.period;
          const active = cycle >= hz.period * 0.62;
          if (active && Math.abs(p.x - hz.x) < 8 && p.y > hz.y1 && p.y - 26 < hz.y2) {
            damagePlayer(p);
          }
        }
      }

      // Pit / river / lava fall death
      if (p.y > H + 16) {
        damagePlayer(p, true);
        continue;
      }

      // Autofire + Tap Speed Boost
      if (inp.shootJust && p.fireCd > 3) p.fireCd = Math.min(p.fireCd, 2);
      if ((inp.shoot || inp.shootJust) && p.fireCd <= 0) {
        fireWeapon(p);
      }
    }

    // Co-op safe catch-up teleport if trailing player falls behind lead camera
    if (state.players.length === 2) {
      const [p1, p2] = state.players;
      if (p1.alive && p2.alive) {
        const lead = p1.x >= p2.x ? p1 : p2;
        const trail = lead === p1 ? p2 : p1;
        if (trail.x < state.camX + 16 && lead.x - trail.x > 340) {
          trail.x = lead.x - 24;
          trail.y = Math.max(40, lead.y - 24);
          trail.vy = 0;
          trail.invuln = Math.max(trail.invuln, 75);
          spawnFloatText(trail.x, trail.y - 28, 'WARP!', '#38bdf8');
        }
      }
    }

    // Check if ALL players are completely out of lives
    const anyLeft = state.players.some(p => p.alive || p.lives > 0);
    if (!anyLeft) {
      if (state.continuesLeft > 0) {
        state.screen = 'continue';
        state.continueCountdown = 10;
        state.continueTick = 0;
      } else {
        state.runElapsedSec = Math.round((performance.now() - state.runStartTime) / 1000);
        state.screen = 'gameover';
        SFX.stopMusic();
      }
      renderOverlay();
      keysJustPressed.clear();
      return;
    }

    // 4. Forward-scrolling Contra Camera & Boss Trigger
    let leadX = state.camX;
    for (const p of state.players) {
      if (p.alive && p.x > leadX) leadX = p.x;
    }
    const targetCam = Math.min(st.width - W, Math.max(state.camX, leadX - W * 0.42));
    if (!st.boss.active) {
      state.camX += (targetCam - state.camX) * 0.16;
      if (state.camX >= st.bossLockX - 8 && st.boss.hp > 0 && state.bossExplodeTimer === 0) {
        state.camX = st.bossLockX;
        st.boss.active = true;
        SFX.playMusic('boss');
        spawnFloatText(state.camX + W / 2, 72, `WARNING: ${st.boss.name}`, '#ff3344');
      }
    } else {
      state.camX = st.bossLockX;
    }

    // 5. Trigger Enemy Spawns & Flying Power-Up Pods
    for (const sp of st.spawns) {
      if (!sp.done && state.camX + W * 0.55 >= sp.triggerX) {
        sp.done = true;
        spawnEnemy(sp);
      }
    }
    for (const pod of st.powerPods) {
      if (!pod.done && state.camX + W * 0.45 >= pod.triggerX) {
        pod.done = true;
        state.pods.push({
          x: state.camX - 18,
          y: pod.y,
          baseY: pod.y,
          vx: 2.05,
          kind: pod.kind,
          age: 0,
        });
      }
    }

    // 6. Update Power-Up Pods & Dropped Capsules
    for (let i = state.pods.length - 1; i >= 0; i--) {
      const pod = state.pods[i];
      pod.age++;
      pod.x += pod.vx;
      pod.y = pod.baseY + Math.sin(pod.age * 0.08) * 18;
      if (pod.x > state.camX + W + 40) state.pods.splice(i, 1);
    }
    for (let i = state.capsules.length - 1; i >= 0; i--) {
      const c = state.capsules[i];
      c.vy = Math.min(3.5, c.vy + 0.18);
      c.x += c.vx;
      c.vx *= 0.96;
      const prevY = c.y;
      c.y += c.vy;
      for (const pl of st.platforms) {
        if (pl.destroyed) continue;
        if (c.x > pl.x && c.x < pl.x + pl.w && prevY <= pl.y && c.y + 8 >= pl.y) {
          c.y = pl.y - 8;
          c.vy = 0;
          break;
        }
      }
      if (c.y > H + 20 || c.x < state.camX - 40) { state.capsules.splice(i, 1); continue; }
      for (const p of state.players) {
        if (!p.alive) continue;
        if (Math.abs(p.x - c.x) < 18 && Math.abs((p.y - 14) - c.y) < 20) {
          applyPowerup(p, c.kind);
          state.capsules.splice(i, 1);
          break;
        }
      }
    }

    // 7. Update Enemies
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.hitFlash > 0) e.hitFlash--;
      const tgt = nearestAlivePlayer(e.x, e.y - 14);
      if (tgt && e.type !== 'runner' && e.type !== 'alien_runner') {
        e.facing = tgt.x >= e.x ? 1 : -1;
      }

      if (e.type === 'runner' || e.type === 'alien_runner') {
        e.x += e.vx;
        e.vy = Math.min(MAX_FALL, e.vy + GRAVITY);
        const prevY = e.y;
        e.y += e.vy;
        let grounded = false;
        for (const pl of st.platforms) {
          if (pl.destroyed) continue;
          if (e.x > pl.x && e.x < pl.x + pl.w && prevY <= pl.y + 5 && e.y >= pl.y) {
            e.y = pl.y; e.vy = 0; grounded = true; break;
          }
        }
        // Alien runners leap aggressively!
        if (e.type === 'alien_runner' && grounded && Math.random() < 0.025) {
          e.vy = -5.4;
        }
        e.facing = e.vx >= 0 ? 1 : -1;
      } else if (e.type === 'drone') {
        e.x -= 0.75;
        e.y = e.baseY + Math.sin(state.tick * 0.07 + e.seed) * 18;
      } else if (e.type === 'mech') {
        if (tgt && Math.abs(tgt.x - e.x) > 95) {
          e.x += Math.sign(tgt.x - e.x) * 0.65;
        }
      }

      // Enemy firing
      if (tgt && e.x > state.camX - 10 && e.x < state.camX + W + 15) {
        e.fireTimer--;
        const a = Math.atan2((tgt.y - 14) - (e.y - 14), tgt.x - e.x);
        e.aimAngle = a;
        if (e.fireTimer <= 0) {
          if (e.type === 'sniper' || e.type === 'shield') {
            fireEnemyOrb(e.x + e.facing * 10, e.y - 17, a, 2.5);
            e.fireTimer = 78;
          } else if (e.type === 'turret') {
            fireEnemyOrb(e.x, e.y - 9, a, 2.4);
            e.fireTimer = 72;
          } else if (e.type === 'drone') {
            fireEnemyOrb(e.x, e.y + 4, a, 2.35);
            e.fireTimer = 82;
          } else if (e.type === 'mech') {
            fireEnemyOrb(e.x + e.facing * 14, e.y - 22, a - 0.14, 2.6, 4);
            fireEnemyOrb(e.x + e.facing * 14, e.y - 22, a + 0.14, 2.6, 4);
            e.fireTimer = 88;
          } else if (e.type === 'alien_pod') {
            fireEnemyOrb(e.x, e.y - 12, a, 2.25);
            fireEnemyOrb(e.x, e.y - 12, a - 0.25, 2.0);
            fireEnemyOrb(e.x, e.y - 12, a + 0.25, 2.0);
            e.fireTimer = 95;
          }
        }
      }

      // Contact damage with players
      for (const p of state.players) {
        if (!p.alive) continue;
        const ew = e.type === 'mech' ? 16 : 11;
        const eh = e.type === 'mech' ? 32 : 24;
        if (Math.abs(p.x - e.x) < ew + 5 && p.y > e.y - eh && p.y - (p.prone ? 10 : 26) < e.y) {
          damagePlayer(p);
        }
      }

      if (e.x < state.camX - 70 || e.y > H + 40) {
        state.enemies.splice(i, 1);
      }
    }

    // 8. Update Boss OR Boss Death Sequence
    if (st.boss.active) {
      updateBoss(st.boss);
    } else if (state.bossExplodeTimer > 0) {
      state.bossExplodeTimer--;
      if (state.bossExplodeTimer % 8 === 0) {
        spawnExplosion(
          st.boss.x + (Math.random() - 0.5) * 80,
          st.boss.y + (Math.random() - 0.5) * 90,
          16, true
        );
        SFX.sfxExplode(false);
      }
      if (state.bossExplodeTimer === 0) {
        state.stagesCleared++;
        state.screen = 'stage_clear';
        state.clearTimer = 175;
        SFX.sfxStageClear();
        renderOverlay();
      }
    }

    // 9. Update Bullets & Hit Detection
    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      b.life--;

      // Flame wave spiral motion
      if (b.weapon === 'F') {
        b.age++;
        const perpX = -b.baseVy * 0.55;
        const perpY = b.baseVx * 0.55;
        const s = Math.cos(b.age * 0.45);
        b.vx = b.baseVx + perpX * s;
        b.vy = b.baseVy + perpY * s;
      }

      // Homing missile steering toward nearest live enemy or boss
      if (b.homing) {
        let tx = null, ty = null, bd = 260;
        for (const e of state.enemies) {
          const d = Math.hypot(e.x - b.x, (e.y - 14) - b.y);
          if (d < bd) { bd = d; tx = e.x; ty = e.y - 14; }
        }
        if (st.boss.active) {
          const targets = st.boss.parts && st.boss.parts.some(pt => pt.hp > 0)
            ? st.boss.parts.filter(pt => pt.hp > 0)
            : [{ x: st.boss.x, y: st.boss.y }];
          for (const bt of targets) {
            const d = Math.hypot(bt.x - b.x, bt.y - b.y);
            if (d < bd) { bd = d; tx = bt.x; ty = bt.y; }
          }
        }
        if (tx !== null) {
          const desired = Math.atan2(ty - b.y, tx - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextA = cur + Math.max(-0.14, Math.min(0.14, diff));
          const spd = 5.2;
          b.vx = Math.cos(nextA) * spd;
          b.vy = Math.sin(nextA) * spd;
        }
      }

      b.x += b.vx;
      b.y += b.vy;

      if (b.life <= 0 || b.x < state.camX - 30 || b.x > state.camX + W + 30 || b.y < -20 || b.y > H + 20) {
        state.bullets.splice(i, 1);
        continue;
      }

      if (b.enemy) {
        // Check hit on players
        let hitP = false;
        for (const p of state.players) {
          if (!p.alive) continue;
          const pTop = p.y - (p.prone ? 10 : 27);
          const pHalfW = p.prone ? 11 : 6;
          if (b.x > p.x - pHalfW && b.x < p.x + pHalfW && b.y > pTop && b.y < p.y - 2) {
            damagePlayer(p);
            hitP = true;
            break;
          }
        }
        if (hitP) state.bullets.splice(i, 1);
        continue;
      }

      // Player bullet vs Power-Up Pods
      let consumed = false;
      for (let pi = state.pods.length - 1; pi >= 0; pi--) {
        const pod = state.pods[pi];
        if (Math.abs(b.x - pod.x) < 16 && Math.abs(b.y - pod.y) < 12) {
          SFX.sfxExplode(false);
          spawnExplosion(pod.x, pod.y, 12, false);
          state.capsules.push({ x: pod.x, y: pod.y, vx: 1.4, vy: -3.2, kind: pod.kind });
          state.pods.splice(pi, 1);
          if (!b.pierce) consumed = true;
          break;
        }
      }
      if (consumed) { state.bullets.splice(i, 1); continue; }

      // Player bullet vs Enemies
      for (let ei = state.enemies.length - 1; ei >= 0; ei--) {
        const e = state.enemies[ei];
        if (b.pierce && b.hitIds.has(e.id)) continue;
        const ew = e.type === 'mech' ? 18 : 13;
        const eh = e.type === 'mech' ? 36 : 28;
        if (Math.abs(b.x - e.x) < ew && b.y > e.y - eh && b.y < e.y + 2) {
          // Riot shield blocks non-piercing frontal hits!
          const fromFront = e.type === 'shield' && Math.sign(b.vx) !== e.facing && b.y > e.y - 25;
          if (fromFront && !b.pierce && !b.pierceShield) {
            SFX.sfxArmorClang();
            spawnExplosion(b.x, b.y, 4, false);
            consumed = true;
            break;
          }
          e.hp -= b.dmg;
          e.hitFlash = 4;
          if (b.pierce) b.hitIds.add(e.id);
          else consumed = true;

          if (e.hp <= 0) {
            const owner = state.players.find(p => p.id === b.owner);
            const pts = e.type === 'mech' ? 800 : e.type === 'turret' || e.type === 'shield' ? 400 : 200;
            if (owner) owner.score += pts;
            state.totalKills++;
            SFX.sfxExplode(e.type === 'mech');
            spawnExplosion(e.x, e.y - 14, e.type === 'mech' ? 22 : 12, e.type === 'mech');
            state.enemies.splice(ei, 1);
          } else {
            SFX.sfxHit();
          }
          if (consumed) break;
        }
      }
      if (consumed) { state.bullets.splice(i, 1); continue; }

      // Player bullet vs Active Boss
      if (st.boss.active) {
        const boss = st.boss;
        const owner = state.players.find(p => p.id === b.owner);
        if (boss.kind === 'wall') {
          let hitPart = false;
          for (const pt of boss.parts) {
            if (pt.hp <= 0) continue;
            if (Math.abs(b.x - pt.x) < 22 && Math.abs(b.y - pt.y) < 14) {
              pt.hp -= b.dmg;
              pt.hitFlash = 4;
              hitPart = true;
              if (pt.hp <= 0) {
                SFX.sfxExplode(true);
                spawnExplosion(pt.x, pt.y, 20, true);
                if (owner) owner.score += 1000;
              } else SFX.sfxHit();
              break;
            }
          }
          if (!hitPart && b.x > boss.x + 4 && b.x < boss.x + 46 && Math.abs(b.y - boss.y) < 28) {
            const coreOpen = boss.phase === 2 || boss.parts.every(p => p.hp <= 0);
            if (coreOpen) {
              boss.hp -= b.dmg;
              boss.hitFlash = 4;
              SFX.sfxHit();
              if (boss.hp <= 0) killBoss(boss);
            } else {
              SFX.sfxArmorClang();
            }
            hitPart = true;
          }
          if (hitPart && !b.pierce) { state.bullets.splice(i, 1); continue; }
        } else if (boss.kind === 'mech') {
          if (Math.abs(b.x - boss.x) < 34 && b.y > boss.y - 46 && b.y < boss.y + 34) {
            boss.hp -= b.dmg;
            boss.hitFlash = 4;
            SFX.sfxHit();
            if (boss.hp <= 0) killBoss(boss);
            if (!b.pierce) { state.bullets.splice(i, 1); continue; }
          }
        } else if (boss.kind === 'overmind') {
          if (Math.abs(b.x - (boss.x + 10)) < 36 && Math.abs(b.y - boss.y) < 48) {
            boss.hp -= b.dmg;
            boss.hitFlash = 4;
            SFX.sfxHit();
            if (boss.hp <= 0) killBoss(boss);
            if (!b.pierce) { state.bullets.splice(i, 1); continue; }
          }
        }
      }
    }

    // 10. Particles & Float Texts
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.06;
      pt.life--;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floatTexts.length - 1; i >= 0; i--) {
      const ft = state.floatTexts[i];
      ft.y -= 0.45;
      ft.life--;
      if (ft.life <= 0) state.floatTexts.splice(i, 1);
    }

    updateHud();
    keysJustPressed.clear();
  }

  // ---- Canvas Render ----
  function renderFrame() {
    const st = state.stage || Levels.getStage(1);
    const sx = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    const sy = state.shake ? (Math.random() - 0.5) * state.shake : 0;

    ctx.save();
    ctx.translate(Math.round(sx), Math.round(sy));

    // 1. Parallax Background
    const bgCam = state.screen === 'title' ? state.tick * 0.65 : state.camX;
    Sprites.drawBackground(ctx, st.id, bgCam, state.tick);

    if (state.screen !== 'title') {
      ctx.save();
      ctx.translate(-Math.round(state.camX), 0);

      // 2. Platforms & Exploding Bridges
      for (const pl of st.platforms) {
        if (pl.x + pl.w < state.camX - 20 || pl.x > state.camX + W + 20) continue;
        Sprites.drawPlatform(ctx, pl, st.id, state.tick);
      }

      // 3. Stage Hazards (Laser Gates & Acid Drips)
      for (const hz of st.hazards) {
        if (hz.type === 'laser_gate') {
          const cycle = (state.tick + hz.offset) % hz.period;
          const warn = cycle >= hz.period * 0.45 && cycle < hz.period * 0.62;
          const active = cycle >= hz.period * 0.62;
          Sprites.px(ctx, hz.x - 5, hz.y1 - 6, 10, 6, '#94a3b8');
          Sprites.px(ctx, hz.x - 5, hz.y2, 10, 6, '#94a3b8');
          if (warn && Math.floor(state.tick / 3) % 2 === 0) {
            Sprites.px(ctx, hz.x - 1, hz.y1, 2, hz.y2 - hz.y1, '#ffd24c');
          } else if (active) {
            Sprites.px(ctx, hz.x - 4, hz.y1, 8, hz.y2 - hz.y1, '#ff2a4b');
            Sprites.px(ctx, hz.x - 1, hz.y1, 2, hz.y2 - hz.y1, '#ffffff');
          }
        }
      }
      for (const d of state.acidDrops) {
        ctx.fillStyle = '#a855f7';
        ctx.beginPath(); ctx.arc(d.x, d.y, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e9d5ff';
        ctx.beginPath(); ctx.arc(d.x, d.y - 1, 2, 0, Math.PI * 2); ctx.fill();
      }

      // 4. Boss
      Sprites.drawBoss(ctx, st.boss, state.tick);

      // 5. Power-Up Pods & Capsules
      for (const pod of state.pods) Sprites.drawPowerPod(ctx, pod, state.tick);
      for (const cap of state.capsules) Sprites.drawCapsule(ctx, cap, state.tick);

      // 6. Enemies
      for (const e of state.enemies) Sprites.drawEnemy(ctx, e, state.tick);

      // 7. Players
      for (const p of state.players) {
        if (p.alive) Sprites.drawPlayer(ctx, p, state.tick);
      }

      // 8. Bullets
      for (const b of state.bullets) Sprites.drawBullet(ctx, b, state.tick);

      // 9. Explosions & Particles
      for (const pt of state.particles) {
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x - pt.size / 2), Math.round(pt.y - pt.size / 2), Math.ceil(pt.size), Math.ceil(pt.size));
      }

      // 10. Floating arcade callouts
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      for (const ft of state.floatTexts) {
        ctx.fillStyle = '#000';
        ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
      }

      ctx.restore();

      // 2P Life-borrow prompt banner inside canvas bottom
      if (state.players.length === 2) {
        const dead = state.players.find(p => !p.alive && p.lives <= 0);
        const live = state.players.find(p => p.alive && p.lives > 1);
        if (dead && live && Math.floor(state.tick / 20) % 2 === 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.75)';
          ctx.fillRect(92, H - 28, 296, 20);
          ctx.fillStyle = '#50fa7b';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`P${dead.id}: PRESS START / ENTER TO BORROW LIFE`, W / 2, H - 15);
        }
      }
    }

    ctx.restore();
  }

  // ---- Crisp Large External HUD Updater ----
  function updateHud() {
    const p1 = state.players[0];
    if (p1) {
      elHudP1Lives.textContent = `x${Math.max(0, p1.lives)}`;
      elHudP1Hp.innerHTML = state.classicMode
        ? `<span class="tag-classic">1-HIT</span>`
        : Array.from({ length: p1.maxHp }, (_, i) => `<span class="heart ${i < p1.hp ? 'on' : ''}">♥</span>`).join('');
      const w0 = p1.weapons[0] || 'R';
      const w1 = p1.weapons[1];
      elHudP1Wep.innerHTML =
        `<span class="wep-pill ${p1.activeSlot === 0 ? 'active' : ''}">${w0} ${WEAPON_NAMES[w0]}</span>` +
        (w1 ? `<span class="wep-pill ${p1.activeSlot === 1 ? 'active' : ''}">${w1} ${WEAPON_NAMES[w1]}</span>` : '') +
        (p1.rapid ? `<span class="wep-pill rapid">R+</span>` : '');
      elHudP1Score.textContent = String(p1.score).padStart(6, '0');
    }

    const p2 = state.players[1];
    if (p2) {
      elHudP2Block.classList.remove('hidden');
      elHudP2Lives.textContent = `x${Math.max(0, p2.lives)}`;
      elHudP2Hp.innerHTML = state.classicMode
        ? `<span class="tag-classic">1-HIT</span>`
        : Array.from({ length: p2.maxHp }, (_, i) => `<span class="heart ${i < p2.hp ? 'on' : ''}">♥</span>`).join('');
      const w0 = p2.weapons[0] || 'R';
      const w1 = p2.weapons[1];
      elHudP2Wep.innerHTML =
        `<span class="wep-pill ${p2.activeSlot === 0 ? 'active' : ''}">${w0}</span>` +
        (w1 ? `<span class="wep-pill ${p2.activeSlot === 1 ? 'active' : ''}">${w1}</span>` : '');
    } else {
      elHudP2Block.classList.add('hidden');
    }

    const st = state.stage;
    if (st) {
      elHudStage.textContent = st.name;
      if (st.boss && st.boss.active) {
        elHudBossBar.classList.remove('hidden');
        elHudBossName.textContent = st.boss.name;
        const pct = Math.max(0, Math.min(100, (st.boss.hp / st.boss.maxHp) * 100));
        elHudBossFill.style.width = `${pct}%`;
      } else {
        elHudBossBar.classList.add('hidden');
      }
    }
  }

  function computeRank() {
    const score = state.players.reduce((s, p) => s + p.score, 0);
    if (state.screen === 'victory' && state.totalDeaths <= 2 && score >= 18000) return 'S';
    if (state.screen === 'victory' || score >= 14000) return 'A';
    if (score >= 7000) return 'B';
    return 'C';
  }

  // ---- Crisp Large Readable Overlays ----
  function renderOverlay() {
    if (state.controlsOpen) {
      elOverlay.className = 'overlay visible';
      elOverlay.innerHTML = `
        <div class="panel controls-panel">
          <h2>CONTROLS &amp; WEAPONS</h2>
          <div class="ctrl-grid">
            <div class="ctrl-col">
              <h3>PLAYER 1 (KEYBOARD)</h3>
              <p><strong>Move / 8-Way Aim:</strong> WASD or Arrow Keys</p>
              <p><strong>Shoot (Hold Autofire):</strong> Z / J / F / Space</p>
              <p><strong>Jump / Drop Down:</strong> X / K / G (Down + Jump drops through ledges)</p>
              <p><strong>Aim-Lock (Stand &amp; Aim):</strong> C / L / Left Shift</p>
              <p><strong>Swap 2nd Weapon:</strong> V / Q / E / Tab</p>
            </div>
            <div class="ctrl-col">
              <h3>PS5 / XBOX GAMEPAD &amp; 2P CO-OP</h3>
              <p><strong>Move &amp; Aim:</strong> Left Stick or D-Pad</p>
              <p><strong>Shoot:</strong> Square/X or R1/RB or R2</p>
              <p><strong>Jump:</strong> Cross/A &nbsp;·&nbsp; <strong>Aim-Lock:</strong> L1/LB</p>
              <p><strong>Swap Weapon:</strong> Triangle/Y or Circle/B</p>
              <p><strong>2P Keyboard:</strong> Arrows + Numpad 1/2/3/0 (or IJKL + U/O/M/Y)</p>
            </div>
          </div>
          <div class="wep-legend">
            <span><strong>[S]</strong> 5-Way Spread</span>
            <span><strong>[M]</strong> Machine Gun</span>
            <span><strong>[L]</strong> Piercing Laser</span>
            <span><strong>[F]</strong> Flame Spiral</span>
            <span><strong>[H]</strong> Homing Missiles</span>
            <span><strong>[R]</strong> Rapid Fire</span>
            <span><strong>[B]</strong> Barrier Shield</span>
          </div>
          <button class="big-btn primary" id="ov-close-ctrl">BACK TO GAME</button>
        </div>`;
      document.getElementById('ov-close-ctrl').onclick = () => { state.controlsOpen = false; renderOverlay(); };
      return;
    }

    if (state.screen === 'playing') {
      elOverlay.className = 'overlay';
      elOverlay.innerHTML = '';
      return;
    }

    elOverlay.className = 'overlay visible';

    if (state.screen === 'title') {
      const stageLabels = ['1 · EMERALD JUNGLE', '2 · IRON WAR FOUNDRY', '3 · THE ALIEN CORE'];
      const scores = loadHighScores().slice(0, 5);
      elOverlay.innerHTML = `
        <div class="title-layout">
          <div class="title-left">
            <div class="arcade-badge">16-BIT RUN &amp; GUN ARCADE</div>
            <h1 class="game-logo">FRONTLINE</h1>
            ${state.konamiActive ? `<div class="konami-banner">★ KONAMI CODE ACTIVE — 30 LIVES! ★</div>` : ''}
            <div class="menu-list">
              <button class="menu-item ${state.menuIdx === 0 ? 'selected' : ''}" data-act="start">▶ START MISSION</button>
              <button class="menu-item ${state.menuIdx === 1 ? 'selected' : ''}" data-act="players">PLAYERS: <span>${state.playersCount === 1 ? '1P SOLO' : '2P LOCAL CO-OP'}</span></button>
              <button class="menu-item ${state.menuIdx === 2 ? 'selected' : ''}" data-act="mode">DIFFICULTY: <span>${state.classicMode ? 'CLASSIC (1-HIT)' : 'ARCADE (3-HIT HP)'}</span></button>
              <button class="menu-item ${state.menuIdx === 3 ? 'selected' : ''}" data-act="stage">STAGE SELECT: <span>${stageLabels[state.startStage - 1]}</span></button>
              <button class="menu-item ${state.menuIdx === 4 ? 'selected' : ''}" data-act="controls">CONTROLS &amp; WEAPONS</button>
            </div>
            <div class="title-foot">© 2026 FRONTLINE · BY DAD · KEYBOARD &amp; PS5/XBOX GAMEPAD READY</div>
          </div>
          <div class="title-right">
            <h3>TOP COMMANDOS</h3>
            <div class="hs-list">
              ${scores.map((s, idx) => `
                <div class="hs-row">
                  <span class="hs-pos">${idx + 1}.</span>
                  <span class="hs-init">${s.initials}</span>
                  <span class="hs-score">${String(s.score).padStart(6, '0')}</span>
                  <span class="hs-rank rank-${s.rank}">${s.rank}</span>
                </div>`).join('')}
            </div>
            <div class="secret-hint">TIP: TRY A CLASSIC 1987 CODE ON THIS SCREEN...</div>
          </div>
        </div>`;

      elOverlay.querySelectorAll('.menu-item').forEach((btn) => {
        btn.onclick = () => {
          SFX.init();
          const a = btn.dataset.act;
          if (a === 'start') startNewRun();
          else if (a === 'players') { state.playersCount = state.playersCount === 1 ? 2 : 1; state.menuIdx = 1; SFX.sfxSwap(); renderOverlay(); }
          else if (a === 'mode') { state.classicMode = !state.classicMode; state.menuIdx = 2; SFX.sfxSwap(); renderOverlay(); }
          else if (a === 'stage') { state.startStage = (state.startStage % 3) + 1; state.menuIdx = 3; SFX.sfxSwap(); renderOverlay(); }
          else if (a === 'controls') { state.controlsOpen = true; renderOverlay(); }
        };
      });
      return;
    }

    if (state.screen === 'stage_intro') {
      elOverlay.innerHTML = `
        <div class="panel banner-panel">
          <div class="sub-kicker">GET READY COMMANDO</div>
          <h2 class="stage-title">${state.stage.name}</h2>
          <p class="stage-sub">${state.stage.subtitle}</p>
        </div>`;
      return;
    }

    if (state.screen === 'paused') {
      elOverlay.innerHTML = `
        <div class="panel small-panel">
          <h2>PAUSED</h2>
          <div class="btn-row">
            <button class="big-btn primary" id="ov-resume">RESUME</button>
            <button class="big-btn" id="ov-restart">RESTART STAGE</button>
            <button class="big-btn" id="ov-quit">TITLE SCREEN</button>
          </div>
        </div>`;
      document.getElementById('ov-resume').onclick = () => { state.screen = 'playing'; renderOverlay(); };
      document.getElementById('ov-restart').onclick = () => loadStage(state.stageId, true);
      document.getElementById('ov-quit').onclick = goToTitle;
      return;
    }

    if (state.screen === 'stage_clear') {
      elOverlay.innerHTML = `
        <div class="panel banner-panel">
          <div class="sub-kicker">BOSS DESTROYED</div>
          <h2 class="stage-title">STAGE ${state.stageId} CLEAR!</h2>
          <p class="stage-sub">${state.stageId < 3 ? 'ADVANCING TO NEXT SECTOR...' : 'ESCAPING THE ALIEN CORE...'}</p>
        </div>`;
      return;
    }

    if (state.screen === 'continue') {
      elOverlay.innerHTML = `
        <div class="panel small-panel">
          <h2>CONTINUE?</h2>
          <div class="countdown-num">${state.continueCountdown}</div>
          <p class="stage-sub">CREDITS REMAINING: ${state.continuesLeft}</p>
          <div class="btn-row">
            <button class="big-btn primary" id="ov-cont">INSERT CREDIT (ENTER)</button>
            <button class="big-btn" id="ov-end">END RUN</button>
          </div>
        </div>`;
      document.getElementById('ov-cont').onclick = useContinue;
      document.getElementById('ov-end').onclick = () => {
        state.runElapsedSec = Math.round((performance.now() - state.runStartTime) / 1000);
        state.screen = 'gameover';
        SFX.stopMusic();
        renderOverlay();
      };
      return;
    }

    if (state.screen === 'gameover' || state.screen === 'victory') {
      const won = state.screen === 'victory';
      const totalScore = state.players.reduce((s, p) => s + p.score, 0);
      const rank = computeRank();
      const mins = Math.floor(state.runElapsedSec / 60);
      const secs = String(state.runElapsedSec % 60).padStart(2, '0');
      elOverlay.innerHTML = `
        <div class="panel end-panel">
          <div class="sub-kicker">${won ? 'MISSION ACCOMPLISHED — EARTH IS SAVED!' : 'MISSION FAILED'}</div>
          <h2 class="stage-title ${won ? 'win-text' : 'lose-text'}">${won ? 'VICTORY!' : 'GAME OVER'}</h2>
          <div class="stats-row">
            <div class="stat-box"><span>SCORE</span><strong>${totalScore.toLocaleString()}</strong></div>
            <div class="stat-box"><span>TIME</span><strong>${mins}:${secs}</strong></div>
            <div class="stat-box"><span>DEATHS</span><strong>${state.totalDeaths}</strong></div>
            <div class="stat-box"><span>RANK</span><strong class="rank-${rank}">${rank}</strong></div>
          </div>
          ${!state.scoreSaved ? `
            <div class="initials-box">
              <p>ENTER YOUR ARCADE INITIALS:</p>
              <div class="init-slots">
                ${state.initials.map((ch, idx) => `
                  <button class="init-char ${idx === state.initialsPos ? 'active' : ''}" data-idx="${idx}">${ch}</button>
                `).join('')}
              </div>
              <div class="btn-row">
                <button class="big-btn" id="ov-up">▲ LETTER</button>
                <button class="big-btn" id="ov-dn">▼ LETTER</button>
                <button class="big-btn primary" id="ov-save">SAVE HIGH SCORE</button>
              </div>
            </div>
          ` : `
            <p class="saved-msg">★ SCORE RECORDED AS ${state.initials.join('')}! ★</p>
            <div class="btn-row">
              <button class="big-btn primary" id="ov-playagain">PLAY AGAIN</button>
              <button class="big-btn" id="ov-title">TITLE SCREEN</button>
            </div>
          `}
        </div>`;

      if (!state.scoreSaved) {
        elOverlay.querySelectorAll('.init-char').forEach(btn => {
          btn.onclick = () => { state.initialsPos = Number(btn.dataset.idx); renderOverlay(); };
        });
        document.getElementById('ov-up').onclick = () => cycleInitial(1);
        document.getElementById('ov-dn').onclick = () => cycleInitial(-1);
        document.getElementById('ov-save').onclick = confirmInitials;
      } else {
        document.getElementById('ov-playagain').onclick = startNewRun;
        document.getElementById('ov-title').onclick = goToTitle;
      }
    }
  }

  // ---- Top/Bottom Utility Buttons ----
  elBtnMute.onclick = () => {
    SFX.init();
    const m = SFX.toggleMute();
    elBtnMute.textContent = m ? 'SOUND: OFF' : 'SOUND: ON';
    elBtnMute.classList.toggle('off', m);
  };
  elBtnCrt.onclick = () => {
    state.crtOn = !state.crtOn;
    elStageWrap.classList.toggle('crt-on', state.crtOn);
    elBtnCrt.textContent = state.crtOn ? 'CRT: ON' : 'CRT: OFF';
  };
  elBtnPause.onclick = () => {
    if (state.screen === 'playing') { state.screen = 'paused'; renderOverlay(); }
    else if (state.screen === 'paused') { state.screen = 'playing'; renderOverlay(); }
  };
  elBtnControls.onclick = () => {
    state.controlsOpen = !state.controlsOpen;
    renderOverlay();
  };

  // ---- Demo / Verification Hooks (?demo=stage1|stage2|stage3|boss1|boss2|boss3) ----
  function checkDemoHook() {
    const params = new URLSearchParams(window.location.search);
    const demo = params.get('demo');
    if (!demo) return;
    if (demo === 'stage1' || demo === 'stage2' || demo === 'stage3') {
      const sid = Number(demo.slice(5));
      state.startStage = sid;
      state.playersCount = params.get('coop') === '2' ? 2 : 1;
      startNewRun();
      loadStage(sid, false);
      const p1 = state.players[0];
      p1.invuln = 0;
      p1.weapons = ['S', 'L'];
      p1.activeSlot = 0;
      p1.score = sid === 1 ? 4800 : sid === 2 ? 12400 : 24600;
      const startX = sid === 1 ? 520 : sid === 2 ? 1480 : 965;
      state.camX = startX - 125;
      p1.x = startX; p1.y = sid === 1 ? 212 : sid === 2 ? 216 : 218;
      if (state.players[1]) {
        state.players[1].invuln = 0;
        state.players[1].x = startX - 44;
        state.players[1].y = 158;
        state.players[1].weapons = ['H', 'F'];
      }
      // Run ticks so enemies, pods & Spread fan bullets fill the frame cleanly
      for (let k = 0; k < 20; k++) {
        if (k === 14) fireWeapon(p1);
        stepSimulation();
      }
      fireWeapon(p1);
      stepSimulation();
      stepSimulation();
    } else if (demo === 'boss1' || demo === 'boss2' || demo === 'boss3') {
      const sid = Number(demo.slice(4));
      state.startStage = sid;
      state.playersCount = params.get('coop') === '2' ? 2 : 1;
      startNewRun();
      loadStage(sid, false);
      const st = state.stage;
      state.camX = st.bossLockX;
      st.boss.active = true;
      const p1 = state.players[0];
      p1.invuln = 0;
      p1.x = st.bossLockX + 95;
      p1.y = 220;
      p1.weapons = sid === 1 ? ['S', 'M'] : sid === 2 ? ['L', 'H'] : ['S', 'F'];
      p1.score = sid * 11200;
      if (state.players[1]) {
        state.players[1].invuln = 0;
        state.players[1].x = st.bossLockX + 55;
        state.players[1].y = 156;
        state.players[1].weapons = ['F', 'L'];
      }
      for (let k = 0; k < 26; k++) {
        if (k % 10 === 0) fireWeapon(p1);
        stepSimulation();
      }
      if (sid === 2) {
        st.boss.laserFire = 65;
        fireWeapon(p1);
        if (state.players[1]) fireWeapon(state.players[1]);
      } else {
        fireWeapon(p1);
      }
      stepSimulation();
      stepSimulation();
    }
  }

  // Expose tiny read-only test handle for automated playtesting
  window.__FRONTLINE = {
    getState: () => ({
      screen: state.screen,
      stageId: state.stageId,
      konamiActive: state.konamiActive,
      players: state.players.map(p => ({ id: p.id, x: Math.round(p.x), y: Math.round(p.y), lives: p.lives, hp: p.hp, weapons: p.weapons, activeSlot: p.activeSlot, score: p.score })),
      enemiesCount: state.enemies.length,
      bossActive: !!(state.stage && state.stage.boss && state.stage.boss.active),
      bossHp: state.stage && state.stage.boss ? state.stage.boss.hp : 0,
    }),
    startNewRun,
    loadStage,
    triggerKonami: () => KONAMI_SEQ.forEach(t => pushKonamiToken(t)),
  };

  // ---- Main Fixed-Timestep Loop (60Hz) ----
  let lastTime = performance.now();
  let accum = 0;
  const STEP_MS = 1000 / 60;

  function loop(now) {
    const dt = Math.min(100, now - lastTime);
    lastTime = now;
    accum += dt;
    while (accum >= STEP_MS) {
      stepSimulation();
      accum -= STEP_MS;
    }
    renderFrame();
    requestAnimationFrame(loop);
  }

  // Boot
  state.stage = Levels.getStage(1);
  renderOverlay();
  checkDemoHook();
  updateHud();
  requestAnimationFrame(loop);
})();
