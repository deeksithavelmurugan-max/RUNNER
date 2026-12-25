(() => {
  "use strict";

  // Virtual (logical) game resolution (16:9)
  const CONFIG = {
    width: 960,
    height: 540,
    maxDeltaSeconds: 0.05,
    padding: 16,
  };

  // Consistent visual palette: high-contrast, readable sci-fi tones
  const PALETTE = {
    bgTop: "#070b14",
    bgMid: "#0f172a",
    bgBottom: "#17253e",
    cyan: "#38bdf8",
    cyanBright: "#7dd3fc",
    teal: "#2dd4bf",
    violet: "#8b5cf6",
    amber: "#fbbf24",
    metalLight: "#475569",
    metalMid: "#1e293b",
    metalDark: "#0f172a",
    suitWhite: "#f1f5f9",
    suitShade: "#cbd5e1",
    suitDark: "#334155",
    visor: "#0b1120",
    danger: "#f43f5e",
    dangerBright: "#fda4af",
    text: "#e6edf3",
    textMuted: "#94a3b8",
  };

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not initialize 2D canvas context.");
  }

  // Deterministic pseudo-random helper for stable decorative layout
  function seededRandom(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  const rand = seededRandom(4207);

  // Scene entities
  const stars = Array.from({ length: 85 }, () => ({
    x: rand() * CONFIG.width,
    y: rand() * (CONFIG.height * 0.85),
    radius: 0.6 + rand() * 1.6,
    phase: rand() * Math.PI * 2,
    speed: 0.8 + rand() * 1.8,
  }));

  const dustMotes = Array.from({ length: 28 }, () => ({
    x: rand() * CONFIG.width,
    y: rand() * CONFIG.height,
    vy: -8 - rand() * 16,
    vx: -4 + rand() * 8,
    radius: 1 + rand() * 2,
    alpha: 0.2 + rand() * 0.45,
    color: rand() > 0.35 ? PALETTE.cyan : PALETTE.violet,
  }));

  // Mid-ground silhouetted towers / orbital structures
  const skylineTowers = [
    { x: 40, w: 54, h: 170, beacon: true, beaconPhase: 0.2 },
    { x: 108, w: 38, h: 120, beacon: false, beaconPhase: 0 },
    { x: 210, w: 72, h: 215, beacon: true, beaconPhase: 1.4 },
    { x: 300, w: 46, h: 135, beacon: false, beaconPhase: 0 },
    { x: 470, w: 64, h: 190, beacon: true, beaconPhase: 2.8 },
    { x: 550, w: 44, h: 145, beacon: false, beaconPhase: 0 },
    { x: 690, w: 80, h: 235, beacon: true, beaconPhase: 4.1 },
    { x: 788, w: 48, h: 155, beacon: false, beaconPhase: 0 },
    { x: 865, w: 58, h: 195, beacon: true, beaconPhase: 5.2 },
  ];

  // Challenging single-screen platform layout with narrow landing pads & ceiling rails
  const platforms = [
    // Compact grounded launch deck
    { x: 40, y: 424, w: 150, h: 24, type: "solid", accent: PALETTE.cyan, bobAmp: 0, bobSpeed: 0, bobPhase: 0 },
    // Narrow stepping hover pad 1
    { x: 245, y: 342, w: 100, h: 20, type: "hover", accent: PALETTE.teal, bobAmp: 5, bobSpeed: 1.5, bobPhase: 0.4 },
    // Narrow mid hover pad 2 (checkpoint hub)
    { x: 485, y: 330, w: 105, h: 20, type: "hover", accent: PALETTE.cyan, bobAmp: 5, bobSpeed: 1.4, bobPhase: 1.9 },
    // Narrow goal landing pad
    { x: 785, y: 310, w: 125, h: 22, type: "hover", accent: PALETTE.teal, bobAmp: 4, bobSpeed: 1.3, bobPhase: 2.7 },
    // Narrow inverted ceiling rail 1
    { x: 345, y: 112, w: 145, h: 18, type: "inverted", accent: PALETTE.violet, bobAmp: 0, bobSpeed: 0, bobPhase: 0 },
    // Narrow inverted ceiling bridge 2
    { x: 615, y: 108, w: 120, h: 18, type: "inverted", accent: PALETTE.violet, bobAmp: 0, bobSpeed: 0, bobPhase: 0 },
  ];

  // Vertical gravity flux columns
  const fluxColumns = [
    { x: 365, y: 130, w: 48, h: 288, direction: -1, color: PALETTE.violet },
    { x: 635, y: 150, w: 44, h: 260, direction: 1, color: PALETTE.cyan },
  ];

  // Floating gravity orbs (decorative focal points)
  const gravityOrbs = [
    { x: 232, y: 215, r: 9, color: PALETTE.violet, phase: 0.5 },
    { x: 518, y: 306, r: 10, color: PALETTE.teal, phase: 1.8 },
    { x: 762, y: 242, r: 11, color: PALETTE.cyan, phase: 3.1 },
  ];

  // Collectible energy shards (reward precise gravity-switch timing)
  const collectibles = [
    { x: 295, y: 300, r: 9, collected: false, phase: 0.2 }, // Above narrow hover pad 1
    { x: 368, y: 162, r: 9, collected: false, phase: 0.9 }, // Ceiling rail 1 entry
    { x: 468, y: 162, r: 9, collected: false, phase: 1.6 }, // Ceiling rail 1 exit
    { x: 540, y: 292, r: 9, collected: false, phase: 2.3 }, // Above mid hover pad 2
    { x: 675, y: 158, r: 9, collected: false, phase: 3.1 }, // Underside of ceiling bridge 2
    { x: 808, y: 270, r: 9, collected: false, phase: 3.9 }, // Final approach to goal
  ];

  // Checkpoints (respawn points after activating)
  const checkpoints = [
    { x: 515, y: 330, platformIndex: 2, gravityDir: 1, activated: false, label: "CP-1" },
    { x: 645, y: 126, platformIndex: 5, gravityDir: -1, activated: false, label: "CP-2" },
  ];

  // Predictable moving blocker obstacles (horizontal & vertical timing gates)
  const movingObstacles = [
    // Vertical patrol drone guarding gap 1
    { x: 208, y: 270, w: 20, h: 58, axis: "y", amp: 68, speed: 1.45, phase: 0.0 },
    // Vertical patrol drone guarding the mid-to-ceiling transition
    { x: 458, y: 220, w: 20, h: 62, axis: "y", amp: 70, speed: 1.65, phase: 1.1 },
    // Horizontal patrol blocker guarding the final drop to the goal pad
    { x: 735, y: 210, w: 58, h: 18, axis: "x", amp: 52, speed: 1.8, phase: 0.7 },
  ];

  function getMovingObstacleRect(obs) {
    const offset = Math.sin(state.elapsed * obs.speed + obs.phase) * obs.amp;
    const x = obs.axis === "x" ? obs.x + offset : obs.x;
    const y = obs.axis === "y" ? obs.y + offset : obs.y;
    return { x, y, w: obs.w, h: obs.h };
  }

  // Goal beacon on the narrow right landing pad
  const goal = {
    x: 855,
    y: 310,
    r: 18,
  };

  // Player character state (positioned on the compact launch deck)
  const player = {
    x: 110,
    y: 424, // Foot/anchor Y (bottom of player when gravity is down, top when up)
    width: 32,
    height: 50,
    vx: 0,
    vy: 0,
    maxSpeed: 260,
    acceleration: 1600,
    deceleration: 1350,
    gravityDir: 1,       // 1 = downward, -1 = upward
    gravityForce: 1400,
    maxFallSpeed: 680,
    grounded: true,
    platform: null,      // Currently occupied platform (for smooth riding)
    flipVisual: 1,       // Smoothly interpolates between 1 and -1 for sprite flip
    flipCooldown: 0,
    squashX: 1,          // Squash & stretch animation scales
    squashY: 1,
    facing: 1,
    tilt: 0,
    walkCycle: 0,
    hoverOffset: 0,
    thrusterParticles: [],
  };

  // Visual feedback effects for gravity switching
  const effects = {
    ripples: [],
    flashAlpha: 0,
    flashColor: PALETTE.cyan,
    indicatorSpin: 0,
  };

  // Procedural Web Audio API sound effects (zero external assets required)
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playGravityFlipSound(newDir) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "triangle";

    if (newDir === -1) {
      // Rising sci-fi sweep for upward gravity
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.16);
    } else {
      // Falling sci-fi sweep for downward gravity
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.16);
    }

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  function playLandSound(impactSpeed) {
    const ac = ensureAudio();
    if (!ac || impactSpeed < 120) return;
    const now = ac.currentTime;
    const vol = Math.min(0.12, (impactSpeed / 680) * 0.12);

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.08);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  function playLoseSound() {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.32);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  function playCollectSound() {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.12);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  function playCheckpointSound() {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.setValueAtTime(570, now + 0.08);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  function resetGame(fullReset = false) {
    state.gameOver = false;
    state.levelComplete = false;

    if (fullReset || !state.activeCheckpoint) {
      state.hasMoved = false;
      state.hasFlipped = false;
      state.score = 0;
      state.activeCheckpoint = null;
      for (const c of collectibles) c.collected = false;
      for (const cp of checkpoints) cp.activated = false;
      player.x = 110;
      player.y = platforms[0].y;
      player.gravityDir = 1;
      player.flipVisual = 1;
      player.platform = platforms[0];
      effects.indicatorSpin = 0;
    } else {
      // Respawn at the latest activated checkpoint
      const cp = state.activeCheckpoint;
      const plat = platforms[cp.platformIndex];
      const platY = getPlatformY(plat);
      player.x = cp.x;
      player.y = cp.gravityDir === 1 ? platY : platY + plat.h;
      player.gravityDir = cp.gravityDir;
      player.flipVisual = cp.gravityDir;
      player.platform = plat;
      effects.indicatorSpin = cp.gravityDir === 1 ? 0 : Math.PI;
    }

    player.vx = 0;
    player.vy = 0;
    player.flipCooldown = 0;
    player.grounded = true;
    player.squashX = 1;
    player.squashY = 1;
    player.facing = 1;
    player.tilt = 0;
    player.thrusterParticles.length = 0;
    effects.ripples.length = 0;
    effects.flashAlpha = 0;
  }

  function triggerWinState() {
    if (state.levelComplete || state.gameOver) return;
    state.levelComplete = true;
    player.vx = 0;
    player.vy = 0;
    const centerY = player.y - player.gravityDir * (player.height * 0.5);
    effects.ripples.push({ x: goal.x, y: goal.y - 26, r: 10, maxR: 130, life: 0, maxLife: 0.5, color: PALETTE.teal });
    effects.flashAlpha = 0.22;
    effects.flashColor = PALETTE.teal;
    playGravityFlipSound(-1);
  }

  function triggerLoseState() {
    if (state.gameOver) return;
    state.gameOver = true;
    player.vx = 0;
    player.vy = 0;
    const centerY = player.y - player.gravityDir * (player.height * 0.5);
    effects.ripples.push({ x: player.x, y: centerY, r: 10, maxR: 120, life: 0, maxLife: 0.45, color: PALETTE.danger });
    effects.flashAlpha = 0.28;
    effects.flashColor = PALETTE.danger;
    playLoseSound();

    for (let i = 0; i < 20; i++) {
      const angle = (Math.PI * 2 * i) / 20 + Math.random() * 0.2;
      const speed = 70 + Math.random() * 140;
      player.thrusterParticles.push({
        x: player.x,
        y: centerY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        radius: 2.5 + Math.random() * 2.5,
      });
    }
  }

  // World ceiling & floor Y positions so the player stays inside the arena
  const ARENA = {
    ceilingY: 16,
    floorY: CONFIG.height - 16,
  };

  // Stationary spike hazards (combined floor, ceiling, and edge traps)
  // dir: -1 points UP (mounted on floor/top of platform), 1 points DOWN (mounted on ceiling/underside)
  const hazards = [
    // Arena floor spike strips covering the gaps
    { x: 225, y: ARENA.floorY, w: 145, h: 22, dir: -1, platformIndex: null, phase: 0.2 },
    { x: 415, y: ARENA.floorY, w: 165, h: 22, dir: -1, platformIndex: null, phase: 1.1 },
    { x: 630, y: ARENA.floorY, w: 175, h: 22, dir: -1, platformIndex: null, phase: 1.9 },
    // Arena ceiling spike strips covering the gaps
    { x: 120, y: ARENA.ceilingY, w: 160, h: 22, dir: 1, platformIndex: null, phase: 0.6 },
    { x: 505, y: ARENA.ceilingY, w: 95, h: 22, dir: 1, platformIndex: null, phase: 1.5 },
    { x: 760, y: ARENA.ceilingY, w: 145, h: 22, dir: 1, platformIndex: null, phase: 2.4 },
    // Underside trap on inverted ceiling rail 1 (requires careful landing on edges)
    { x: 400, y: 0, w: 42, h: 18, dir: 1, platformIndex: 4, phase: 2.8 },
  ];

  function getHazardRect(h) {
    let baseY = h.y;
    if (h.platformIndex !== null) {
      const plat = platforms[h.platformIndex];
      const platY = getPlatformY(plat);
      baseY = h.dir === -1 ? platY : platY + plat.h;
    }
    const top = h.dir === -1 ? baseY - h.h : baseY;
    const bottom = h.dir === -1 ? baseY : baseY + h.h;
    return { x: h.x, y: top, w: h.w, h: h.h, baseY, top, bottom };
  }

  function getPlatformY(plat) {
    return plat.y + (plat.bobAmp ? Math.sin(state.elapsed * plat.bobSpeed + plat.bobPhase) * plat.bobAmp : 0);
  }

  /**
   * Return the player's axis-aligned bounding box (AABB) in world coordinates.
   * When gravityDir === 1, player.y is the bottom (feet).
   * When gravityDir === -1, player.y is the top (feet on ceiling).
   */
  function getPlayerBounds(x = player.x, y = player.y, gravityDir = player.gravityDir) {
    const halfW = player.width * 0.5 - 2; // Slight horizontal inset for forgiving edges
    const top = gravityDir === 1 ? y - player.height : y;
    const bottom = gravityDir === 1 ? y : y + player.height;
    return {
      left: x - halfW,
      right: x + halfW,
      top,
      bottom,
      halfW,
    };
  }

  function flipGravity(targetDir = null) {
    if (!player.grounded || player.flipCooldown > 0) return;

    const nextDir = targetDir === null ? -player.gravityDir : targetDir;
    if (nextDir === player.gravityDir) return;

    player.gravityDir = nextDir;
    state.hasFlipped = true;
    player.grounded = false;
    player.platform = null;
    player.vy = nextDir * 110; // Crisp initial impulse in the new gravity direction
    player.vx *= 0.85;         // Slight horizontal damping prevents uncontrolled drift
    player.flipCooldown = 0.18;
    player.squashX = 0.78;
    player.squashY = 1.24;

    // Trigger shockwave ripple, subtle screen flash, and audio cue
    const centerY = player.y - player.gravityDir * (player.height * 0.5);
    const color = nextDir === 1 ? PALETTE.cyan : PALETTE.violet;
    effects.ripples.push({ x: player.x, y: centerY, r: 10, maxR: 92, life: 0, maxLife: 0.36, color });
    effects.flashAlpha = 0.14;
    effects.flashColor = color;
    playGravityFlipSound(nextDir);

    // Burst of gravity-flip particles
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
      const speed = 60 + Math.random() * 90;
      player.thrusterParticles.push({
        x: player.x,
        y: centerY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.2,
        radius: 2.5 + Math.random() * 2,
      });
    }
  }

  // Responsive keyboard input state
  const keys = {
    left: false,
    right: false,
  };

  function handleKeyDown(e) {
    if (state.gameOver || state.levelComplete) {
      if (e.code === "KeyR" || e.code === "Enter" || e.code === "Space") {
        if (!e.repeat) resetGame(state.levelComplete);
        e.preventDefault();
      }
      return;
    }

    if (e.code === "ArrowLeft" || e.code === "KeyA") {
      keys.left = true;
      e.preventDefault();
    } else if (e.code === "ArrowRight" || e.code === "KeyD") {
      keys.right = true;
      e.preventDefault();
    } else if (e.code === "Space" || e.code === "ArrowUp") {
      if (!e.repeat) flipGravity();
      e.preventDefault();
    } else if (e.code === "KeyW") {
      if (!e.repeat) flipGravity(-1);
      e.preventDefault();
    } else if (e.code === "ArrowDown" || e.code === "KeyS") {
      if (!e.repeat) flipGravity(1);
      e.preventDefault();
    }
  }

  function handleKeyUp(e) {
    if (e.code === "ArrowLeft" || e.code === "KeyA") {
      keys.left = false;
    } else if (e.code === "ArrowRight" || e.code === "KeyD") {
      keys.right = false;
    }
  }

  function resetKeys() {
    keys.left = false;
    keys.right = false;
  }

  const state = {
    running: false,
    gameOver: false,
    levelComplete: false,
    hasMoved: false,
    hasFlipped: false,
    score: 0,
    activeCheckpoint: null,
    rafId: null,
    lastTime: 0,
    elapsed: 0,
    fps: 0,
    frameCount: 0,
    fpsTimer: 0,
    scale: 1,
    dpr: 1,
    spawnTimer: 0,
  };

  /**
   * Resize the canvas to fit the viewport while preserving aspect ratio
   * and keeping drawing crisp on high-DPI displays.
   */
  function resizeCanvas() {
    const availableWidth = Math.max(1, window.innerWidth - CONFIG.padding * 2);
    const availableHeight = Math.max(1, window.innerHeight - CONFIG.padding * 2);

    const scaleX = availableWidth / CONFIG.width;
    const scaleY = availableHeight / CONFIG.height;
    const scale = Math.min(scaleX, scaleY);

    const displayWidth = Math.floor(CONFIG.width * scale);
    const displayHeight = Math.floor(CONFIG.height * scale);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    state.scale = scale;
    state.dpr = dpr;

    canvas.style.width = `${displayWidth}px`;
    canvas.style.height = `${displayHeight}px`;
    canvas.width = Math.floor(CONFIG.width * dpr);
    canvas.height = Math.floor(CONFIG.height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * Update animations and ambient particles.
   * @param {number} dt Delta time in seconds (clamped).
   */
  function update(dt) {
    state.elapsed += dt;

    // FPS tracking
    state.frameCount += 1;
    state.fpsTimer += dt;
    if (state.fpsTimer >= 0.5) {
      state.fps = Math.round(state.frameCount / state.fpsTimer);
      state.frameCount = 0;
      state.fpsTimer = 0;
    }

    // Drift ambient dust motes
    for (const mote of dustMotes) {
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt;
      if (mote.y < -10) {
        mote.y = CONFIG.height + 10;
        mote.x = rand() * CONFIG.width;
      }
      if (mote.x < -10) mote.x = CONFIG.width + 10;
      if (mote.x > CONFIG.width + 10) mote.x = -10;
    }

    // Update gravity flip cooldown, smooth visual inversion, and squash & stretch
    if (player.flipCooldown > 0) {
      player.flipCooldown = Math.max(0, player.flipCooldown - dt);
    }
    player.flipVisual += (player.gravityDir - player.flipVisual) * Math.min(1, dt * 14);
    player.squashX += (1 - player.squashX) * Math.min(1, dt * 12);
    player.squashY += (1 - player.squashY) * Math.min(1, dt * 12);

    // Smoothly rotate HUD gravity indicator arrow (0 = down, PI = up)
    const targetSpin = player.gravityDir === 1 ? 0 : Math.PI;
    effects.indicatorSpin += (targetSpin - effects.indicatorSpin) * Math.min(1, dt * 12);

    // Fade screen flash & expand gravity shockwave ripples
    if (effects.flashAlpha > 0) {
      effects.flashAlpha = Math.max(0, effects.flashAlpha - dt * 0.55);
    }
    for (let i = effects.ripples.length - 1; i >= 0; i--) {
      const rp = effects.ripples[i];
      rp.life += dt;
      const t = rp.life / rp.maxLife;
      rp.r = 10 + (rp.maxR - 10) * (1 - Math.pow(1 - t, 3));
      if (rp.life >= rp.maxLife) {
        effects.ripples.splice(i, 1);
      }
    }

    // Update particles even during end states
    if (state.gameOver || state.levelComplete) {
      for (let i = player.thrusterParticles.length - 1; i >= 0; i--) {
        const p = player.thrusterParticles[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life >= p.maxLife) {
          player.thrusterParticles.splice(i, 1);
        }
      }
      return;
    }

    // Horizontal movement input with smooth acceleration & deceleration
    const inputDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);

    if (inputDir !== 0) {
      state.hasMoved = true;
      player.vx += inputDir * player.acceleration * dt;
      if (player.vx > player.maxSpeed) player.vx = player.maxSpeed;
      if (player.vx < -player.maxSpeed) player.vx = -player.maxSpeed;
      player.facing = inputDir;
    } else {
      const decelAmount = player.deceleration * dt;
      if (Math.abs(player.vx) <= decelAmount) {
        player.vx = 0;
      } else {
        player.vx -= Math.sign(player.vx) * decelAmount;
      }
    }

    // Apply horizontal velocity and resolve side collisions with solid platforms
    const prevX = player.x;
    player.x += player.vx * dt;
    const halfWidth = player.width * 0.5;
    if (player.x < halfWidth) {
      player.x = halfWidth;
      player.vx = 0;
    } else if (player.x > CONFIG.width - halfWidth) {
      player.x = CONFIG.width - halfWidth;
      player.vx = 0;
    }

    // Horizontal AABB collision pass against all platforms
    for (const plat of platforms) {
      const platY = getPlatformY(plat);
      const platBottom = platY + plat.h;
      const box = getPlayerBounds(player.x, player.y, player.gravityDir);

      const overlapsY = box.bottom > platY + 3 && box.top < platBottom - 3;
      const overlapsX = box.right > plat.x && box.left < plat.x + plat.w;

      if (overlapsX && overlapsY) {
        if (player.x > prevX) {
          // Moving right: push flush against left side of platform
          player.x = plat.x - box.halfW;
        } else if (player.x < prevX) {
          // Moving left: push flush against right side of platform
          player.x = plat.x + plat.w + box.halfW;
        }
        player.vx = 0;
      }
    }

    // Apply gravity force in the active direction
    const prevBox = getPlayerBounds(player.x, player.y, player.gravityDir);
    player.vy += player.gravityDir * player.gravityForce * dt;
    if (player.vy > player.maxFallSpeed) player.vy = player.maxFallSpeed;
    if (player.vy < -player.maxFallSpeed) player.vy = -player.maxFallSpeed;
    player.y += player.vy * dt;

    // Vertical AABB collision pass with solid platforms, floor, and ceiling
    const wasGrounded = player.grounded;
    const impactVy = Math.abs(player.vy);
    const wasOnPlatform = player.platform;
    player.grounded = false;
    player.platform = null;
    let box = getPlayerBounds(player.x, player.y, player.gravityDir);

    for (const plat of platforms) {
      const platY = getPlatformY(plat);
      const platBottom = platY + plat.h;
      const overlapsX = box.right > plat.x && box.left < plat.x + plat.w;
      if (!overlapsX) continue;

      if (player.vy >= 0 && prevBox.bottom <= platY + 8 && box.bottom >= platY) {
        // Colliding with the top surface of a platform
        player.y = player.gravityDir === 1 ? platY : platY - player.height;
        player.vy = 0;
        if (player.gravityDir === 1) {
          player.grounded = true;
          player.platform = plat;
        }
        box = getPlayerBounds(player.x, player.y, player.gravityDir);
      } else if (player.vy <= 0 && prevBox.top >= platBottom - 8 && box.top <= platBottom) {
        // Colliding with the bottom surface (ceiling) of a platform
        player.y = player.gravityDir === -1 ? platBottom : platBottom + player.height;
        player.vy = 0;
        if (player.gravityDir === -1) {
          player.grounded = true;
          player.platform = plat;
        }
        box = getPlayerBounds(player.x, player.y, player.gravityDir);
      }
    }

    // Keep player glued smoothly to bobbing hover platforms when walking across them
    if (!player.grounded && wasOnPlatform && Math.abs(player.vy) < 40) {
      const platY = getPlatformY(wasOnPlatform);
      const platBottom = platY + wasOnPlatform.h;
      if (box.right > wasOnPlatform.x && box.left < wasOnPlatform.x + wasOnPlatform.w) {
        const snapDist = 10;
        if (player.gravityDir === 1 && Math.abs(box.bottom - platY) <= snapDist) {
          player.y = platY;
          player.vy = 0;
          player.grounded = true;
          player.platform = wasOnPlatform;
        } else if (player.gravityDir === -1 && Math.abs(box.top - platBottom) <= snapDist) {
          player.y = platBottom;
          player.vy = 0;
          player.grounded = true;
          player.platform = wasOnPlatform;
        }
      }
    }

    // Arena floor and ceiling solid boundaries
    box = getPlayerBounds(player.x, player.y, player.gravityDir);
    if (box.bottom >= ARENA.floorY) {
      player.y = player.gravityDir === 1 ? ARENA.floorY : ARENA.floorY - player.height;
      player.vy = 0;
      if (player.gravityDir === 1) {
        player.grounded = true;
        player.platform = null;
      }
    }
    if (box.top <= ARENA.ceilingY) {
      player.y = player.gravityDir === -1 ? ARENA.ceilingY : ARENA.ceilingY + player.height;
      player.vy = 0;
      if (player.gravityDir === -1) {
        player.grounded = true;
        player.platform = null;
      }
    }

    // Subtle squash & audio thud on landing
    if (player.grounded && !wasGrounded && impactVy > 130) {
      player.squashX = 1.22;
      player.squashY = 0.8;
      playLandSound(impactVy);
    }

    // Hazard collision detection (forgiving inset hitbox around spikes)
    box = getPlayerBounds(player.x, player.y, player.gravityDir);
    for (const h of hazards) {
      const rect = getHazardRect(h);
      const insetX = 4;
      const insetY = 3;
      const hitX = box.right > rect.x + insetX && box.left < rect.x + rect.w - insetX;
      const hitY = box.bottom > rect.y + insetY && box.top < rect.bottom - insetY;
      if (hitX && hitY) {
        triggerLoseState();
        return;
      }
    }

    // Moving blocker collision detection (forgiving inset)
    for (const obs of movingObstacles) {
      const rect = getMovingObstacleRect(obs);
      const inset = 3;
      const hitX = box.right > rect.x + inset && box.left < rect.x + rect.w - inset;
      const hitY = box.bottom > rect.y + inset && box.top < rect.y + rect.h - inset;
      if (hitX && hitY) {
        triggerLoseState();
        return;
      }
    }

    // Check goal beacon collision on the right landing pad
    const goalY = getPlatformY(platforms[3]) - 26;
    const dx = player.x - goal.x;
    const dy = (player.y - player.gravityDir * (player.height * 0.5)) - goalY;
    if (Math.hypot(dx, dy) < goal.r + 18) {
      triggerWinState();
      return;
    }

    // Check collectible energy shard pickups
    const pCenterY = player.y - player.gravityDir * (player.height * 0.5);
    for (const c of collectibles) {
      if (c.collected) continue;
      if (Math.hypot(player.x - c.x, pCenterY - c.y) < c.r + 18) {
        c.collected = true;
        state.score += 100;
        playCollectSound();
        effects.ripples.push({ x: c.x, y: c.y, r: 6, maxR: 48, life: 0, maxLife: 0.28, color: PALETTE.amber });
      }
    }

    // Check checkpoint activation
    for (const cp of checkpoints) {
      if (cp.activated) continue;
      const plat = platforms[cp.platformIndex];
      const platY = getPlatformY(plat);
      const cpY = cp.gravityDir === 1 ? platY - 22 : platY + plat.h + 22;
      if (Math.hypot(player.x - cp.x, pCenterY - cpY) < 30) {
        cp.activated = true;
        state.activeCheckpoint = cp;
        playCheckpointSound();
        effects.ripples.push({ x: cp.x, y: cpY, r: 6, maxR: 60, life: 0, maxLife: 0.34, color: PALETTE.teal });
      }
    }

    // Smooth visual tilt & stride cycle based on velocity
    const speedRatio = Math.abs(player.vx) / player.maxSpeed;
    const targetTilt = (player.vx / player.maxSpeed) * 0.14 * player.gravityDir;
    player.tilt += (targetTilt - player.tilt) * Math.min(1, dt * 12);

    if (player.grounded && speedRatio > 0.05) {
      player.walkCycle += dt * (6 + speedRatio * 8);
      player.hoverOffset = Math.sin(player.walkCycle * 2) * 1.4;
    } else if (player.grounded) {
      player.hoverOffset = Math.sin(state.elapsed * 2.8) * 2.0;
    } else {
      player.hoverOffset = 0;
    }

    // Spawn anti-gravity thruster particles behind the player
    const spawnInterval = speedRatio > 0.1 || !player.grounded ? 0.032 : 0.055;
    state.spawnTimer += dt;
    if (state.spawnTimer >= spawnInterval) {
      state.spawnTimer = 0;
      player.thrusterParticles.push({
        x: player.x - player.facing * 12 + (Math.random() - 0.5) * 4,
        y: player.y - player.gravityDir * (18 - player.hoverOffset),
        vx: -player.facing * (14 + speedRatio * 48 + Math.random() * 14),
        vy: player.gravityDir * (14 + Math.random() * 18),
        life: 0,
        maxLife: 0.4 + Math.random() * 0.25,
        radius: 2.2 + speedRatio * 1.4 + Math.random() * 1.8,
      });
    }

    for (let i = player.thrusterParticles.length - 1; i >= 0; i--) {
      const p = player.thrusterParticles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life >= p.maxLife) {
        player.thrusterParticles.splice(i, 1);
      }
    }
  }

  /**
   * Draw sky gradient, nebula glows, stars, and distant orbital structures.
   */
  function drawBackground() {
    const { width, height } = CONFIG;

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, PALETTE.bgTop);
    sky.addColorStop(0.55, PALETTE.bgMid);
    sky.addColorStop(1, PALETTE.bgBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Subtle nebula glow pools
    const nebula1 = ctx.createRadialGradient(220, 120, 20, 220, 120, 260);
    nebula1.addColorStop(0, "rgba(139, 92, 246, 0.14)");
    nebula1.addColorStop(1, "rgba(139, 92, 246, 0)");
    ctx.fillStyle = nebula1;
    ctx.fillRect(0, 0, width, height);

    const nebula2 = ctx.createRadialGradient(740, 200, 30, 740, 200, 310);
    nebula2.addColorStop(0, "rgba(56, 189, 248, 0.14)");
    nebula2.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = nebula2;
    ctx.fillRect(0, 0, width, height);

    // Twinkling starfield
    for (const s of stars) {
      const twinkle = 0.45 + 0.55 * Math.sin(state.elapsed * s.speed + s.phase);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Distant orbital ring arc
    ctx.save();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.10)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 1.15, 580, Math.PI * 1.16, Math.PI * 1.84);
    ctx.stroke();

    ctx.strokeStyle = "rgba(139, 92, 246, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 1.15, 610, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
    ctx.restore();

    // Distant megastructure planet / station sphere
    const planetX = 760;
    const planetY = 128;
    const planetR = 56;
    const planetGrad = ctx.createRadialGradient(
      planetX - 18,
      planetY - 18,
      8,
      planetX,
      planetY,
      planetR
    );
    planetGrad.addColorStop(0, "rgba(125, 211, 252, 0.25)");
    planetGrad.addColorStop(0.55, "rgba(30, 41, 59, 0.7)");
    planetGrad.addColorStop(1, "rgba(15, 23, 42, 0.95)");
    ctx.fillStyle = planetGrad;
    ctx.beginPath();
    ctx.arc(planetX, planetY, planetR, 0, Math.PI * 2);
    ctx.fill();

    // Thin planetary ring
    ctx.save();
    ctx.translate(planetX, planetY);
    ctx.rotate(-0.22);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 88, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Mid-ground silhouetted skyline
    for (const tower of skylineTowers) {
      const topY = height - tower.h;
      ctx.fillStyle = "#0c1425";
      ctx.fillRect(tower.x, topY, tower.w, tower.h);

      // Subtle rim highlight on tower top
      ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
      ctx.fillRect(tower.x, topY, tower.w, 2);

      // Vertical window strips
      ctx.fillStyle = "rgba(148, 163, 184, 0.08)";
      for (let wy = topY + 16; wy < height - 12; wy += 18) {
        ctx.fillRect(tower.x + 8, wy, tower.w - 16, 4);
      }

      // Pulsing aviation/station beacon
      if (tower.beacon) {
        const pulse = 0.35 + 0.65 * Math.abs(Math.sin(state.elapsed * 1.5 + tower.beaconPhase));
        ctx.fillStyle = PALETTE.cyan;
        ctx.globalAlpha = pulse * 0.9;
        ctx.beginPath();
        ctx.arc(tower.x + tower.w / 2, topY - 4, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // Subtle atmospheric horizon haze
    const haze = ctx.createLinearGradient(0, height - 150, 0, height);
    haze.addColorStop(0, "rgba(15, 23, 42, 0)");
    haze.addColorStop(1, "rgba(56, 189, 248, 0.08)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, height - 150, width, 150);

    // Subtle technical grid near bottom
    ctx.strokeStyle = "rgba(148, 163, 184, 0.05)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 60) {
      ctx.moveTo(x, height - 90);
      ctx.lineTo(x, height);
    }
    for (let y = height - 90; y <= height; y += 30) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }

  /**
   * Draw vertical gravity flux streams (decorative energy columns).
   */
  function drawFluxColumns() {
    for (const col of fluxColumns) {
      const grad = ctx.createLinearGradient(col.x, col.y, col.x + col.w, col.y);
      const isViolet = col.color === PALETTE.violet;
      const rgb = isViolet ? "139, 92, 246" : "56, 189, 248";

      grad.addColorStop(0, `rgba(${rgb}, 0)`);
      grad.addColorStop(0.5, `rgba(${rgb}, 0.12)`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);

      ctx.fillStyle = grad;
      ctx.fillRect(col.x, col.y, col.w, col.h);

      // Animated chevrons showing gravity pull direction
      ctx.strokeStyle = `rgba(${rgb}, 0.28)`;
      ctx.lineWidth = 1.5;
      const spacing = 44;
      const scroll = (state.elapsed * 38) % spacing;

      for (let i = 0; i < Math.ceil(col.h / spacing) + 1; i++) {
        const offset = col.direction < 0 ? spacing - scroll : scroll;
        const cy = col.y + i * spacing + offset - spacing * 0.5;
        if (cy < col.y + 8 || cy > col.y + col.h - 8) continue;

        const midX = col.x + col.w / 2;
        const dirY = col.direction < 0 ? -7 : 7;
        ctx.beginPath();
        ctx.moveTo(midX - 10, cy - dirY);
        ctx.lineTo(midX, cy);
        ctx.lineTo(midX + 10, cy - dirY);
        ctx.stroke();
      }
    }
  }

  /**
   * Draw floating anti-gravity orbs with pulsing concentric rings.
   */
  function drawGravityOrbs() {
    for (const orb of gravityOrbs) {
      const y = orb.y + Math.sin(state.elapsed * 2.2 + orb.phase) * 6;
      const pulse = 1 + 0.18 * Math.sin(state.elapsed * 3.1 + orb.phase);

      // Outer glow
      const glow = ctx.createRadialGradient(orb.x, y, 2, orb.x, y, orb.r * 3.2);
      glow.addColorStop(0, orb.color + "88");
      glow.addColorStop(1, orb.color + "00");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(orb.x, y, orb.r * 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting ring
      ctx.strokeStyle = orb.color + "aa";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.ellipse(orb.x, y, orb.r * 1.9 * pulse, orb.r * 0.7, state.elapsed * 0.9 + orb.phase, 0, Math.PI * 2);
      ctx.stroke();

      // Core sphere
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(orb.x, y, orb.r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = orb.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(orb.x, y, orb.r * 0.92, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /**
   * Draw metallic futuristic platforms with glowing anti-gravity emitters.
   */
  function drawPlatforms() {
    // Subtle glowing arena ceiling & floor gravity rails
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(0, 0, CONFIG.width, ARENA.ceilingY);
    ctx.fillRect(0, ARENA.floorY, CONFIG.width, CONFIG.height - ARENA.floorY);

    ctx.fillStyle = player.gravityDir === -1 ? PALETTE.violet : "rgba(139, 92, 246, 0.35)";
    ctx.fillRect(0, ARENA.ceilingY - 2, CONFIG.width, 2);

    ctx.fillStyle = player.gravityDir === 1 ? PALETTE.cyan : "rgba(56, 189, 248, 0.35)";
    ctx.fillRect(0, ARENA.floorY, CONFIG.width, 2);

    for (const plat of platforms) {
      const y = getPlatformY(plat);

      // Support pillar for grounded launch deck
      if (plat.type === "solid") {
        ctx.fillStyle = "#162033";
        ctx.fillRect(plat.x + 28, y + plat.h, 24, CONFIG.height - (y + plat.h));
        ctx.fillRect(plat.x + plat.w - 52, y + plat.h, 24, CONFIG.height - (y + plat.h));

        // Subtle vertical accent lights on pillars
        ctx.fillStyle = plat.accent + "66";
        ctx.fillRect(plat.x + 38, y + plat.h + 12, 4, CONFIG.height - (y + plat.h) - 24);
        ctx.fillRect(plat.x + plat.w - 42, y + plat.h + 12, 4, CONFIG.height - (y + plat.h) - 24);
      }

      // Hover thruster glow underneath floating platforms
      if (plat.type === "hover") {
        const ventPositions = [plat.x + 34, plat.x + plat.w - 34];
        const flicker = 0.75 + 0.25 * Math.sin(state.elapsed * 9 + plat.bobPhase);
        for (const vx of ventPositions) {
          const glow = ctx.createRadialGradient(vx, y + plat.h + 6, 2, vx, y + plat.h + 6, 28 * flicker);
          glow.addColorStop(0, plat.accent + "88");
          glow.addColorStop(1, plat.accent + "00");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(vx, y + plat.h + 6, 28 * flicker, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Main platform body
      const bodyGrad = ctx.createLinearGradient(plat.x, y, plat.x, y + plat.h);
      bodyGrad.addColorStop(0, "#334155");
      bodyGrad.addColorStop(0.35, PALETTE.metalMid);
      bodyGrad.addColorStop(1, PALETTE.metalDark);
      ctx.fillStyle = bodyGrad;

      ctx.beginPath();
      ctx.roundRect(plat.x, y, plat.w, plat.h, 5);
      ctx.fill();

      // Subtle border
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Glowing gravity-rail strip (bottom for inverted, top for normal)
      const stripY = plat.type === "inverted" ? y + plat.h - 4 : y + 1;
      ctx.fillStyle = plat.accent;
      ctx.shadowColor = plat.accent;
      ctx.shadowBlur = 10;
      ctx.fillRect(plat.x + 12, stripY, plat.w - 24, 3);
      ctx.shadowBlur = 0;

      // Panel seam ticks for industrial sci-fi detail
      ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
      for (let sx = plat.x + 48; sx < plat.x + plat.w - 24; sx += 48) {
        ctx.fillRect(sx, y + 6, 2, plat.h - 10);
      }
    }
  }

  /**
   * Draw the futuristic player character ("GRAV-01") with idle hover & thruster glow.
   */
  function drawPlayer() {
    const px = player.x;
    const baseY = player.y;
    const accent = player.gravityDir === 1 ? PALETTE.cyan : PALETTE.violet;
    const bodyY = baseY - player.gravityDir * (26 - player.hoverOffset);

    // Contact shadow on the active floor/ceiling when grounded
    if (player.grounded) {
      const shadowScale = 1 - Math.abs(player.hoverOffset) / 20;
      ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
      ctx.beginPath();
      ctx.ellipse(px, baseY - player.gravityDir * 1, 16 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      const footGlow = ctx.createRadialGradient(px, baseY - player.gravityDir * 2, 1, px, baseY - player.gravityDir * 2, 22);
      footGlow.addColorStop(0, player.gravityDir === 1 ? "rgba(56, 189, 248, 0.25)" : "rgba(139, 92, 246, 0.28)");
      footGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = footGlow;
      ctx.beginPath();
      ctx.arc(px, baseY - player.gravityDir * 2, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thruster exhaust particles
    for (const p of player.thrusterParticles) {
      const t = 1 - p.life / p.maxLife;
      ctx.globalAlpha = t * 0.75;
      ctx.fillStyle = player.gravityDir === 1 ? (t > 0.5 ? PALETTE.cyanBright : PALETTE.teal) : PALETTE.violet;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * t, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(px, bodyY);
    ctx.rotate(player.tilt);
    ctx.scale(player.facing * player.squashX, player.flipVisual * player.squashY);

    // Back anti-gravity thruster pack
    ctx.fillStyle = PALETTE.suitDark;
    ctx.beginPath();
    ctx.roundRect(-16, -6, 9, 18, 3);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-14, 10, 5, 3);

    // Animated legs / boots
    const speedRatio = Math.abs(player.vx) / player.maxSpeed;
    const stride = Math.sin(player.walkCycle) * 5 * speedRatio;

    ctx.fillStyle = PALETTE.suitShade;
    ctx.beginPath();
    ctx.roundRect(-8 + stride, 12, 6, 12, 3);
    ctx.roundRect(2 - stride, 12, 6, 12, 3);
    ctx.fill();

    ctx.fillStyle = PALETTE.suitDark;
    ctx.fillRect(-9 + stride, 20, 8, 4);
    ctx.fillRect(1 - stride, 20, 8, 4);

    // Torso
    ctx.fillStyle = PALETTE.suitWhite;
    ctx.beginPath();
    ctx.roundRect(-10, -8, 20, 22, 7);
    ctx.fill();

    // Glowing gravity core on chest
    const corePulse = 0.75 + 0.25 * Math.sin(state.elapsed * 4.5);
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10 * corePulse;
    ctx.beginPath();
    ctx.arc(2, 2, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Helmet
    ctx.fillStyle = PALETTE.suitWhite;
    ctx.beginPath();
    ctx.roundRect(-10, -25, 21, 18, 8);
    ctx.fill();

    // Dark curved visor
    ctx.fillStyle = PALETTE.visor;
    ctx.beginPath();
    ctx.roundRect(-1, -21, 13, 10, 4);
    ctx.fill();

    // Glowing visor eye strip
    ctx.fillStyle = PALETTE.cyanBright;
    ctx.shadowColor = PALETTE.cyan;
    ctx.shadowBlur = 8;
    ctx.fillRect(1, -17, 9, 2.5);
    ctx.shadowBlur = 0;

    // Small antenna fin
    ctx.strokeStyle = PALETTE.suitShade;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -24);
    ctx.lineTo(-10, -31);
    ctx.stroke();

    ctx.fillStyle = PALETTE.teal;
    ctx.beginPath();
    ctx.arc(-10, -31, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Draw foreground ambient dust motes.
   */
  function drawDustMotes() {
    for (const mote of dustMotes) {
      ctx.globalAlpha = mote.alpha;
      ctx.fillStyle = mote.color;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Minimal, readable HUD overlay with visual gravity direction indicator.
   */
  function drawHUD() {
    const accent = player.gravityDir === 1 ? PALETTE.cyan : PALETTE.violet;

    // Expanding gravity shockwave ripples
    for (const rp of effects.ripples) {
      const alpha = (1 - rp.life / rp.maxLife) * 0.65;
      ctx.save();
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2.5 * (1 - rp.life / rp.maxLife) + 0.5;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle tinted screen flash on gravity flip
    if (effects.flashAlpha > 0) {
      ctx.save();
      ctx.fillStyle = effects.flashColor;
      ctx.globalAlpha = effects.flashAlpha;
      ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
      ctx.restore();
    }

    ctx.save();
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = PALETTE.textMuted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("SECTOR 01", 22, 18);

    // Visual gravity direction indicator badge (top-center)
    const badgeW = 148;
    const badgeH = 30;
    const badgeX = (CONFIG.width - badgeW) * 0.5;
    const badgeY = 12;

    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 15);
    ctx.fill();
    ctx.stroke();

    // Rotating gravity arrow icon inside the badge
    ctx.save();
    ctx.translate(badgeX + 22, badgeY + badgeH * 0.5);
    ctx.rotate(effects.indicatorSpin);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 6);
    ctx.moveTo(-4.5, 1.5);
    ctx.lineTo(0, 6);
    ctx.lineTo(4.5, 1.5);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = PALETTE.text;
    ctx.font = "600 12px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(player.gravityDir === 1 ? "GRAVITY: DOWN" : "GRAVITY: UP", badgeX + 38, badgeY + badgeH * 0.5 + 0.5);

    ctx.fillStyle = PALETTE.textMuted;
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    const collectedCount = collectibles.filter((c) => c.collected).length;
    ctx.fillStyle = PALETTE.amber;
    ctx.fillText(`SHARDS ${collectedCount}/${collectibles.length}  •  ${state.score}`, CONFIG.width - 96, 18);
    ctx.fillStyle = PALETTE.textMuted;
    ctx.fillText(`${state.fps} FPS`, CONFIG.width - 22, 18);

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(148, 163, 184, 0.75)";
    ctx.font = "500 12px system-ui, -apple-system, sans-serif";
    ctx.fillText("CONTROLS: ← → / A D  MOVE  •  SPACE / ↑  FLIP GRAVITY", 22, CONFIG.height - 40);
    ctx.restore();
  }

  /**
   * Draw stationary spike hazards with pulsing neon glow animations.
   */
  function drawHazards() {
    for (const h of hazards) {
      const rect = getHazardRect(h);
      const pulse = 0.65 + 0.35 * Math.sin(state.elapsed * 5.2 + h.phase);
      const spikeW = 14;
      const count = Math.max(2, Math.floor(rect.w / spikeW));
      const actualW = rect.w / count;

      // Glowing danger base strip
      ctx.save();
      ctx.fillStyle = PALETTE.danger;
      ctx.shadowColor = PALETTE.danger;
      ctx.shadowBlur = 12 * pulse;
      const stripY = h.dir === -1 ? rect.baseY - 3 : rect.baseY;
      ctx.fillRect(rect.x, stripY, rect.w, 3);
      ctx.shadowBlur = 0;

      // Individual metallic-crimson spikes
      for (let i = 0; i < count; i++) {
        const sx = rect.x + i * actualW;
        const midX = sx + actualW * 0.5;
        const tipY = h.dir === -1 ? rect.baseY - rect.h : rect.baseY + rect.h;

        const spikeGrad = ctx.createLinearGradient(midX, rect.baseY, midX, tipY);
        spikeGrad.addColorStop(0, "#881337");
        spikeGrad.addColorStop(0.55, PALETTE.danger);
        spikeGrad.addColorStop(1, PALETTE.dangerBright);

        ctx.fillStyle = spikeGrad;
        ctx.beginPath();
        ctx.moveTo(sx + 1, rect.baseY);
        ctx.lineTo(midX, tipY);
        ctx.lineTo(sx + actualW - 1, rect.baseY);
        ctx.closePath();
        ctx.fill();

        // Pulsing energy glint at each spike tip
        ctx.fillStyle = `rgba(255, 241, 242, ${0.45 + 0.55 * pulse})`;
        ctx.beginPath();
        ctx.arc(midX, tipY - h.dir * 2, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /**
   * Draw predictable moving blocker obstacles with visible travel rails.
   */
  function drawMovingObstacles() {
    for (const obs of movingObstacles) {
      const rect = getMovingObstacleRect(obs);
      const pulse = 0.65 + 0.35 * Math.sin(state.elapsed * 6 + obs.phase);

      ctx.save();
      // Visible dashed guide rail showing full movement path
      ctx.strokeStyle = "rgba(244, 63, 94, 0.25)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      if (obs.axis === "y") {
        const cx = obs.x + obs.w * 0.5;
        ctx.moveTo(cx, obs.y - obs.amp + obs.h * 0.5);
        ctx.lineTo(cx, obs.y + obs.amp + obs.h * 0.5);
      } else {
        const cy = obs.y + obs.h * 0.5;
        ctx.moveTo(obs.x - obs.amp + obs.w * 0.5, cy);
        ctx.lineTo(obs.x + obs.amp + obs.w * 0.5, cy);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving blocker body
      ctx.fillStyle = "#1e1b2e";
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 2;
      ctx.shadowColor = PALETTE.danger;
      ctx.shadowBlur = 10 * pulse;
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 5);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Glowing core stripe
      ctx.fillStyle = PALETTE.dangerBright;
      ctx.globalAlpha = 0.7 + 0.3 * pulse;
      if (obs.axis === "y") {
        ctx.fillRect(rect.x + rect.w * 0.5 - 2, rect.y + 10, 4, rect.h - 20);
      } else {
        ctx.fillRect(rect.x + 10, rect.y + rect.h * 0.5 - 2, rect.w - 20, 4);
      }
      ctx.restore();
    }
  }

  /**
   * Draw collectible energy shards and checkpoint pylons.
   */
  function drawCollectiblesAndCheckpoints() {
    // Checkpoints
    for (const cp of checkpoints) {
      const plat = platforms[cp.platformIndex];
      const platY = getPlatformY(plat);
      const baseY = cp.gravityDir === 1 ? platY : platY + plat.h;
      const topY = baseY - cp.gravityDir * 36;
      const color = cp.activated ? PALETTE.teal : "#64748b";

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cp.x, baseY);
      ctx.lineTo(cp.x, topY);
      ctx.stroke();

      ctx.fillStyle = color;
      if (cp.activated) {
        ctx.shadowColor = PALETTE.teal;
        ctx.shadowBlur = 12;
      }
      ctx.beginPath();
      ctx.arc(cp.x, topY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.font = "600 9px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = cp.activated ? PALETTE.teal : "rgba(148, 163, 184, 0.7)";
      ctx.textAlign = "center";
      ctx.textBaseline = cp.gravityDir === 1 ? "bottom" : "top";
      ctx.fillText(cp.label, cp.x, topY - cp.gravityDir * 10);
      ctx.restore();
    }

    // Collectible energy shards
    for (const c of collectibles) {
      if (c.collected) continue;
      const y = c.y + Math.sin(state.elapsed * 3.2 + c.phase) * 4;

      ctx.save();
      ctx.translate(c.x, y);
      ctx.rotate(state.elapsed * 1.4 + c.phase);

      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
      glow.addColorStop(0, "rgba(251, 191, 36, 0.5)");
      glow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = PALETTE.amber;
      ctx.beginPath();
      ctx.moveTo(0, -c.r);
      ctx.lineTo(c.r * 0.72, 0);
      ctx.lineTo(0, c.r);
      ctx.lineTo(-c.r * 0.72, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#fef3c7";
      ctx.beginPath();
      ctx.moveTo(0, -c.r * 0.45);
      ctx.lineTo(c.r * 0.3, 0);
      ctx.lineTo(0, c.r * 0.45);
      ctx.lineTo(-c.r * 0.3, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Draw the training level goal beacon and brief in-world control hints.
   */
  function drawTrainingGuides() {
    // Goal beacon hovering above the narrow right landing pad
    const platY = getPlatformY(platforms[3]);
    const gy = platY - 28 + Math.sin(state.elapsed * 2.5) * 4;
    const pulse = 1 + 0.14 * Math.sin(state.elapsed * 3.8);

    ctx.save();
    const glow = ctx.createRadialGradient(goal.x, gy, 4, goal.x, gy, 46 * pulse);
    glow.addColorStop(0, "rgba(45, 212, 191, 0.45)");
    glow.addColorStop(1, "rgba(45, 212, 191, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(goal.x, gy, 46 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = PALETTE.teal;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(goal.x, gy, goal.r * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#f0fdfa";
    ctx.beginPath();
    ctx.arc(goal.x, gy, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = "600 11px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = PALETTE.teal;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("GOAL", goal.x, gy - 26);

    // Subtle in-world training prompts
    ctx.font = "600 12px system-ui, -apple-system, sans-serif";
    ctx.textBaseline = "middle";

    // Prompt 1: Move
    ctx.fillStyle = state.hasMoved ? "rgba(148, 163, 184, 0.35)" : "rgba(226, 232, 240, 0.85)";
    ctx.fillText("← → / A D  MOVE", 115, 360);

    // Prompt 2: Flip Gravity
    ctx.fillStyle = state.hasFlipped ? "rgba(167, 139, 250, 0.45)" : "rgba(196, 181, 253, 0.92)";
    ctx.fillText("SPACE / ↑  FLIP GRAVITY", 345, 224);

    // Prompt 3: Hazard warning
    ctx.fillStyle = "rgba(253, 164, 175, 0.72)";
    ctx.fillText("TIME YOUR FLIPS", 680, ARENA.floorY - 38);

    ctx.restore();
  }

  /**
   * Render the full scene in logical coordinates.
   */
  function render() {
    drawBackground();
    drawFluxColumns();
    drawGravityOrbs();
    drawPlatforms();
    drawHazards();
    drawMovingObstacles();
    drawCollectiblesAndCheckpoints();
    drawTrainingGuides();
    drawPlayer();
    drawDustMotes();
    drawHUD();

    // Level complete overlay card
    if (state.levelComplete) {
      ctx.save();
      ctx.fillStyle = "rgba(7, 11, 20, 0.62)";
      ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

      const cardW = 360;
      const cardH = 148;
      const cardX = (CONFIG.width - cardW) * 0.5;
      const cardY = (CONFIG.height - cardH) * 0.5;

      ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
      ctx.strokeStyle = PALETTE.teal;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PALETTE.teal;
      ctx.font = "700 26px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("TRAINING COMPLETE", CONFIG.width * 0.5, cardY + 46);

      const collectedCount = collectibles.filter((c) => c.collected).length;
      ctx.fillStyle = PALETTE.textMuted;
      ctx.font = "500 14px system-ui, -apple-system, sans-serif";
      ctx.fillText(`Score: ${state.score}  •  Shards: ${collectedCount}/${collectibles.length}`, CONFIG.width * 0.5, cardY + 80);

      ctx.fillStyle = PALETTE.text;
      ctx.font = "600 13px system-ui, -apple-system, sans-serif";
      ctx.fillText("Press R or SPACE to Replay", CONFIG.width * 0.5, cardY + 114);
      ctx.restore();
    }

    // Lose state overlay card
    if (state.gameOver) {
      ctx.save();
      ctx.fillStyle = "rgba(7, 11, 20, 0.65)";
      ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

      const cardW = 360;
      const cardH = 148;
      const cardX = (CONFIG.width - cardW) * 0.5;
      const cardY = (CONFIG.height - cardH) * 0.5;

      ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PALETTE.danger;
      ctx.font = "700 28px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("SYSTEM BREACH", CONFIG.width * 0.5, cardY + 46);

      ctx.fillStyle = PALETTE.textMuted;
      ctx.font = "500 14px system-ui, -apple-system, sans-serif";
      ctx.fillText("Hazard contact detected", CONFIG.width * 0.5, cardY + 80);

      ctx.fillStyle = PALETTE.text;
      ctx.font = "600 13px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        state.activeCheckpoint ? "Press R or SPACE to Respawn at Checkpoint" : "Press R or SPACE to Restart",
        CONFIG.width * 0.5,
        cardY + 114
      );
      ctx.restore();
    }
  }

  /**
   * Main game loop driven by requestAnimationFrame.
   * @param {number} timestamp High-resolution timestamp in ms.
   */
  function gameLoop(timestamp) {
    if (!state.running) return;

    const rawDt = (timestamp - state.lastTime) / 1000;
    state.lastTime = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), CONFIG.maxDeltaSeconds);

    update(dt);
    render();

    state.rafId = requestAnimationFrame(gameLoop);
  }

  function start() {
    if (state.running) return;
    state.running = true;
    state.lastTime = performance.now();
    state.rafId = requestAnimationFrame(gameLoop);
  }

  function stop() {
    state.running = false;
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", resetKeys);
  window.addEventListener("beforeunload", stop);

  resizeCanvas();
  render();
  start();
})();
