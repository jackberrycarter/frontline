// Frontline — Hand-Crafted 3-Stage Campaign & Multi-Phase Boss Definitions
// Internal resolution: 480x270. Ground baseline ~ y=224, river/pit death below y=268.

window.Levels = (() => {
  function makeBridge(startX, y, segments, segW = 36) {
    const out = [];
    for (let i = 0; i < segments; i++) {
      out.push({
        x: startX + i * segW,
        y,
        w: segW,
        h: 12,
        thin: false,
        bridge: true,
        armed: false,
        armTimer: 0,
        destroyed: false,
      });
    }
    return out;
  }

  function buildStage1() {
    const platforms = [
      // Opening jungle cliff
      { x: 0, y: 212, w: 540, h: 58 },
      { x: 150, y: 158, w: 130, h: 12, thin: true },
      { x: 310, y: 118, w: 150, h: 12, thin: true },
      { x: 430, y: 168, w: 96, h: 12, thin: true },

      // First chain-exploding suspension bridge (540..720)
      ...makeBridge(540, 212, 5, 36),

      // Mid-jungle multi-tier waterfall zone
      { x: 720, y: 212, w: 460, h: 58 },
      { x: 760, y: 158, w: 120, h: 12, thin: true },
      { x: 910, y: 114, w: 150, h: 12, thin: true },
      { x: 1050, y: 162, w: 115, h: 12, thin: true },

      // Canyon stepping ledges over river
      { x: 1225, y: 186, w: 92, h: 14, thin: true },
      { x: 1345, y: 144, w: 110, h: 14, thin: true },
      { x: 1480, y: 184, w: 105, h: 14, thin: true },

      // Second jungle ridge + sniper towers
      { x: 1615, y: 212, w: 410, h: 58 },
      { x: 1660, y: 156, w: 130, h: 12, thin: true },
      { x: 1825, y: 112, w: 150, h: 12, thin: true },
      { x: 1920, y: 164, w: 95, h: 12, thin: true },

      // Second chain-exploding suspension bridge (2025..2241)
      ...makeBridge(2025, 212, 6, 36),

      // Fortress approach & fortified hillside
      { x: 2241, y: 212, w: 679, h: 58 },
      { x: 2300, y: 160, w: 135, h: 12, thin: true },
      { x: 2475, y: 120, w: 145, h: 12, thin: true },
      { x: 2660, y: 160, w: 130, h: 12, thin: true },

      // Boss Arena: Armored Defense Wall (2920..3400)
      { x: 2920, y: 220, w: 480, h: 50 },
      { x: 2980, y: 164, w: 96, h: 12, thin: true },
      { x: 3110, y: 124, w: 96, h: 12, thin: true },
    ];

    const spawns = [
      // Opening rush & first sniper
      { triggerX: 220, type: 'runner', x: 510, y: 212 },
      { triggerX: 250, type: 'runner', x: 540, y: 212 },
      { triggerX: 300, type: 'sniper', x: 385, y: 118 },
      { triggerX: 400, type: 'turret', x: 480, y: 212 },

      // Bridge defense
      { triggerX: 600, type: 'runner', x: 760, y: 212 },
      { triggerX: 650, type: 'sniper', x: 820, y: 158 },

      // Waterfall tier ambush
      { triggerX: 820, type: 'turret', x: 890, y: 212 },
      { triggerX: 880, type: 'sniper', x: 980, y: 114 },
      { triggerX: 930, type: 'runner', x: 1150, y: 212 },
      { triggerX: 980, type: 'runner', x: 1170, y: 212 },
      { triggerX: 1040, type: 'sniper', x: 1110, y: 162 },

      // River canyon snipers & turrets
      { triggerX: 1200, type: 'sniper', x: 1400, y: 144 },
      { triggerX: 1320, type: 'sniper', x: 1530, y: 184 },

      // Second ridge
      { triggerX: 1550, type: 'turret', x: 1710, y: 212 },
      { triggerX: 1620, type: 'runner', x: 1960, y: 212 },
      { triggerX: 1680, type: 'sniper', x: 1900, y: 112 },
      { triggerX: 1750, type: 'turret', x: 1965, y: 212 },
      { triggerX: 1850, type: 'runner', x: 2010, y: 212 },

      // Second exploding bridge scramble
      { triggerX: 2040, type: 'sniper', x: 2350, y: 160 },
      { triggerX: 2120, type: 'runner', x: 2320, y: 212 },

      // Fortress approach gauntlet
      { triggerX: 2280, type: 'turret', x: 2430, y: 212 },
      { triggerX: 2360, type: 'sniper', x: 2545, y: 120 },
      { triggerX: 2420, type: 'runner', x: 2740, y: 212 },
      { triggerX: 2480, type: 'runner', x: 2790, y: 212 },
      { triggerX: 2560, type: 'turret', x: 2710, y: 212 },
      { triggerX: 2640, type: 'sniper', x: 2730, y: 160 },
      { triggerX: 2740, type: 'turret', x: 2850, y: 212 },
    ];

    const powerPods = [
      { triggerX: 190, kind: 'M', y: 68 },
      { triggerX: 740, kind: 'S', y: 64 },
      { triggerX: 1360, kind: 'R', y: 62 },
      { triggerX: 1890, kind: 'B', y: 68 },
      { triggerX: 2520, kind: 'L', y: 64 },
      { triggerX: 2820, kind: 'S', y: 68 },
    ];

    return {
      id: 1,
      name: 'STAGE 1: EMERALD JUNGLE',
      subtitle: 'BREACH THE FORTRESS WALL',
      music: 'stage1',
      width: 3400,
      bossLockX: 2920,
      platforms,
      hazards: [],
      spawns,
      powerPods,
      boss: {
        kind: 'wall',
        name: 'ARMORED DEFENSE WALL',
        x: 3290,
        y: 148,
        hp: 160,
        maxHp: 160,
        phase: 1,
        active: false,
        hitFlash: 0,
        timer: 0,
        sniperTimer: 210,
        parts: [
          { name: 'UPPER CANNON', x: 3308, y: 92, w: 30, h: 18, hp: 55, maxHp: 55, hitFlash: 0, fireTimer: 60 },
          { name: 'LOWER CANNON', x: 3308, y: 192, w: 30, h: 18, hp: 55, maxHp: 55, hitFlash: 0, fireTimer: 95 },
        ],
      },
    };
  }

  function buildStage2() {
    const platforms = [
      // Foundry entrance catwalk
      { x: 0, y: 216, w: 460, h: 54 },
      { x: 140, y: 160, w: 130, h: 12, thin: true },
      { x: 310, y: 112, w: 120, h: 12, thin: true },

      // Horizontal moving lift over molten slag (470..650)
      { x: 520, y: 194, w: 74, h: 12, thin: true, moving: true, baseX: 525, baseY: 194, moveX: 48, moveY: 0, speed: 0.032, phase: 0 },

      // Steel furnace deck 1
      { x: 660, y: 216, w: 470, h: 54 },
      { x: 700, y: 158, w: 140, h: 12, thin: true },
      { x: 880, y: 112, w: 150, h: 12, thin: true },
      { x: 1000, y: 164, w: 115, h: 12, thin: true },

      // Twin vertical lifts (1160..1410)
      { x: 1170, y: 160, w: 72, h: 12, thin: true, moving: true, baseX: 1170, baseY: 160, moveX: 0, moveY: 42, speed: 0.036, phase: 0 },
      { x: 1295, y: 150, w: 72, h: 12, thin: true, moving: true, baseX: 1295, baseY: 150, moveX: 0, moveY: 44, speed: 0.036, phase: Math.PI },

      // Heavy assembly hall (shield troopers + laser gates)
      { x: 1420, y: 216, w: 560, h: 54 },
      { x: 1480, y: 158, w: 150, h: 12, thin: true },
      { x: 1680, y: 116, w: 160, h: 12, thin: true },
      { x: 1840, y: 164, w: 120, h: 12, thin: true },

      // Slag bridge & moving shuttle
      { x: 2020, y: 186, w: 80, h: 12, thin: true },
      { x: 2150, y: 164, w: 76, h: 12, thin: true, moving: true, baseX: 2175, baseY: 164, moveX: 50, moveY: 0, speed: 0.035, phase: 1.2 },

      // Mini-mech gauntlet
      { x: 2310, y: 216, w: 810, h: 54 },
      { x: 2370, y: 158, w: 130, h: 12, thin: true },
      { x: 2560, y: 118, w: 150, h: 12, thin: true },
      { x: 2770, y: 160, w: 140, h: 12, thin: true },
      { x: 2940, y: 120, w: 120, h: 12, thin: true },

      // Boss Arena: Goliath Assault Mech (3120..3600)
      { x: 3120, y: 224, w: 480, h: 46 },
      { x: 3165, y: 156, w: 92, h: 12, thin: true },
      { x: 3305, y: 112, w: 92, h: 12, thin: true },
    ];

    const hazards = [
      // Pulsing foundry laser gates (safe / warning / active)
      { type: 'laser_gate', x: 850, y1: 118, y2: 216, period: 160, offset: 0 },
      { type: 'laser_gate', x: 1640, y1: 122, y2: 216, period: 150, offset: 50 },
      { type: 'laser_gate', x: 2530, y1: 124, y2: 216, period: 150, offset: 90 },
      { type: 'laser_gate', x: 2910, y1: 126, y2: 216, period: 140, offset: 20 },
    ];

    const spawns = [
      { triggerX: 180, type: 'shield', x: 400, y: 216 },
      { triggerX: 240, type: 'drone', x: 430, y: 92 },
      { triggerX: 340, type: 'sniper', x: 370, y: 112 },

      { triggerX: 600, type: 'drone', x: 760, y: 88 },
      { triggerX: 680, type: 'shield', x: 920, y: 216 },
      { triggerX: 740, type: 'turret', x: 1050, y: 216 },
      { triggerX: 840, type: 'sniper', x: 950, y: 112 },
      { triggerX: 920, type: 'drone', x: 1110, y: 96 },

      { triggerX: 1150, type: 'drone', x: 1360, y: 86 },
      { triggerX: 1340, type: 'shield', x: 1540, y: 216 },
      { triggerX: 1440, type: 'mech', x: 1750, y: 216 },
      { triggerX: 1560, type: 'sniper', x: 1760, y: 116 },
      { triggerX: 1680, type: 'drone', x: 1930, y: 92 },
      { triggerX: 1760, type: 'shield', x: 1920, y: 216 },

      { triggerX: 2010, type: 'drone', x: 2240, y: 96 },
      { triggerX: 2240, type: 'shield', x: 2450, y: 216 },
      { triggerX: 2340, type: 'turret', x: 2620, y: 216 },
      { triggerX: 2440, type: 'mech', x: 2740, y: 216 },
      { triggerX: 2560, type: 'drone', x: 2820, y: 88 },
      { triggerX: 2680, type: 'sniper', x: 2840, y: 160 },
      { triggerX: 2780, type: 'mech', x: 3010, y: 216 },
      { triggerX: 2860, type: 'shield', x: 3050, y: 216 },
    ];

    const powerPods = [
      { triggerX: 210, kind: 'L', y: 64 },
      { triggerX: 760, kind: 'F', y: 62 },
      { triggerX: 1390, kind: 'H', y: 66 },
      { triggerX: 1950, kind: 'B', y: 62 },
      { triggerX: 2580, kind: 'S', y: 64 },
      { triggerX: 2980, kind: 'R', y: 66 },
    ];

    return {
      id: 2,
      name: 'STAGE 2: IRON WAR FOUNDRY',
      subtitle: 'DESTROY THE GOLIATH MECH',
      music: 'stage2',
      width: 3600,
      bossLockX: 3120,
      platforms,
      hazards,
      spawns,
      powerPods,
      boss: {
        kind: 'mech',
        name: 'GOLIATH ASSAULT MECH',
        x: 3495,
        y: 160,
        baseX: 3485,
        hp: 240,
        maxHp: 240,
        phase: 1,
        active: false,
        hitFlash: 0,
        timer: 0,
        missileTimer: 85,
        laserTimer: 190,
        laserCharge: 0,
        laserFire: 0,
        parts: [],
      },
    };
  }

  function buildStage3() {
    const platforms = [
      // Hive cavern entry
      { x: 0, y: 218, w: 480, h: 52 },
      { x: 140, y: 162, w: 135, h: 12, thin: true },
      { x: 320, y: 118, w: 130, h: 12, thin: true },

      // Bio-acid cavern stepping bones
      { x: 520, y: 190, w: 88, h: 12, thin: true },
      { x: 645, y: 148, w: 96, h: 12, thin: true },
      { x: 775, y: 186, w: 92, h: 12, thin: true },

      // Brood chamber 1
      { x: 905, y: 218, w: 540, h: 52 },
      { x: 950, y: 158, w: 140, h: 12, thin: true },
      { x: 1135, y: 112, w: 155, h: 12, thin: true },
      { x: 1310, y: 162, w: 115, h: 12, thin: true },

      // Organic floating islands over acid pit
      { x: 1490, y: 182, w: 90, h: 12, thin: true },
      { x: 1620, y: 142, w: 96, h: 12, thin: true, moving: true, baseX: 1620, baseY: 142, moveX: 0, moveY: 30, speed: 0.032, phase: 0 },
      { x: 1760, y: 178, w: 96, h: 12, thin: true },

      // Nest corridor
      { x: 1900, y: 218, w: 580, h: 52 },
      { x: 1960, y: 158, w: 140, h: 12, thin: true },
      { x: 2145, y: 114, w: 155, h: 12, thin: true },
      { x: 2335, y: 160, w: 125, h: 12, thin: true },

      // Final hive ridge
      { x: 2520, y: 186, w: 92, h: 12, thin: true },
      { x: 2655, y: 218, w: 465, h: 52 },
      { x: 2710, y: 156, w: 130, h: 12, thin: true },
      { x: 2885, y: 118, w: 140, h: 12, thin: true },

      // Boss Arena: The Hive Overmind (3120..3600)
      { x: 3120, y: 224, w: 480, h: 46 },
      { x: 3165, y: 164, w: 88, h: 12, thin: true },
      { x: 3290, y: 120, w: 88, h: 12, thin: true },
    ];

    const hazards = [
      // Dripping green/magenta bio-acid from ceiling
      { type: 'acid_drip', x: 370, period: 110, offset: 0 },
      { type: 'acid_drip', x: 1080, period: 100, offset: 35 },
      { type: 'acid_drip', x: 1535, period: 115, offset: 20 },
      { type: 'acid_drip', x: 2100, period: 95, offset: 50 },
      { type: 'acid_drip', x: 2390, period: 105, offset: 15 },
      { type: 'acid_drip', x: 2820, period: 95, offset: 40 },
    ];

    const spawns = [
      { triggerX: 160, type: 'alien_runner', x: 450, y: 218 },
      { triggerX: 230, type: 'alien_pod', x: 385, y: 118 },
      { triggerX: 280, type: 'alien_runner', x: 470, y: 218 },

      { triggerX: 540, type: 'alien_pod', x: 695, y: 148 },
      { triggerX: 640, type: 'drone', x: 840, y: 84 },

      { triggerX: 880, type: 'alien_pod', x: 1020, y: 218 },
      { triggerX: 940, type: 'alien_runner', x: 1260, y: 218 },
      { triggerX: 990, type: 'alien_runner', x: 1320, y: 218 },
      { triggerX: 1050, type: 'alien_pod', x: 1210, y: 112 },
      { triggerX: 1180, type: 'alien_pod', x: 1365, y: 162 },

      { triggerX: 1460, type: 'drone', x: 1710, y: 88 },
      { triggerX: 1620, type: 'alien_pod', x: 1805, y: 178 },

      { triggerX: 1860, type: 'alien_runner', x: 2160, y: 218 },
      { triggerX: 1920, type: 'alien_pod', x: 2030, y: 158 },
      { triggerX: 2010, type: 'alien_runner', x: 2300, y: 218 },
      { triggerX: 2080, type: 'alien_pod', x: 2220, y: 114 },
      { triggerX: 2180, type: 'alien_pod', x: 2410, y: 218 },
      { triggerX: 2260, type: 'alien_runner', x: 2450, y: 218 },

      { triggerX: 2560, type: 'alien_pod', x: 2770, y: 156 },
      { triggerX: 2640, type: 'alien_runner', x: 2940, y: 218 },
      { triggerX: 2720, type: 'alien_pod', x: 2955, y: 118 },
      { triggerX: 2790, type: 'alien_runner', x: 3040, y: 218 },
      { triggerX: 2860, type: 'alien_pod', x: 3055, y: 218 },
    ];

    const powerPods = [
      { triggerX: 180, kind: 'S', y: 64 },
      { triggerX: 720, kind: 'H', y: 62 },
      { triggerX: 1320, kind: 'F', y: 66 },
      { triggerX: 1880, kind: 'B', y: 62 },
      { triggerX: 2460, kind: 'L', y: 64 },
      { triggerX: 2940, kind: 'S', y: 64 },
    ];

    return {
      id: 3,
      name: 'STAGE 3: THE ALIEN CORE',
      subtitle: 'ANNIHILATE THE HIVE OVERMIND',
      music: 'stage3',
      width: 3600,
      bossLockX: 3120,
      platforms,
      hazards,
      spawns,
      powerPods,
      boss: {
        kind: 'overmind',
        name: 'THE HIVE OVERMIND',
        x: 3495,
        y: 136,
        hp: 290,
        maxHp: 290,
        phase: 1,
        active: false,
        hitFlash: 0,
        timer: 0,
        orbTimer: 55,
        spawnTimer: 165,
        spiralAngle: 0,
        parts: [],
      },
    };
  }

  function getStage(id) {
    if (id === 2) return buildStage2();
    if (id === 3) return buildStage3();
    return buildStage1();
  }

  return { getStage };
})();
