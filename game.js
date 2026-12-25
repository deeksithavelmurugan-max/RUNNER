(() => {
  "use strict";

  // Virtual (logical) game resolution (16:9)
  const CONFIG = {
    width: 960,
    height: 540,
    maxDeltaSeconds: 0.05, // Clamp dt to prevent instability after tab switches
    padding: 16,           // Margin around the canvas inside the viewport
  };

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not initialize 2D canvas context.");
  }

  const state = {
    running: false,
    rafId: null,
    lastTime: 0,
    elapsed: 0,
    fps: 0,
    frameCount: 0,
    fpsTimer: 0,
    scale: 1,
    dpr: 1,
  };

  /**
   * Resize the canvas to fit the viewport while preserving the logical aspect
   * ratio and keeping drawing crisp on high-DPI displays.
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

    // Map drawing operations directly to logical coordinates
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * Update game state for the current frame.
   * @param {number} dt Delta time in seconds (clamped).
   */
  function update(dt) {
    state.elapsed += dt;

    // Update FPS counter roughly twice per second
    state.frameCount += 1;
    state.fpsTimer += dt;
    if (state.fpsTimer >= 0.5) {
      state.fps = Math.round(state.frameCount / state.fpsTimer);
      state.frameCount = 0;
      state.fpsTimer = 0;
    }
  }

  /**
   * Render the current frame in logical coordinates (CONFIG.width x CONFIG.height).
   */
  function render() {
    const { width, height } = CONFIG;

    // Clear background
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, width, height);

    // Subtle reference grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;
    const gridSize = 40;
    ctx.beginPath();
    for (let x = gridSize; x < width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = gridSize; y < height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Animated indicator showing the requestAnimationFrame loop is active
    const orbitX = width / 2 + Math.cos(state.elapsed * 2) * 140;
    const orbitY = height / 2 + Math.sin(state.elapsed * 2) * 32;

    ctx.beginPath();
    ctx.arc(orbitX, orbitY, 10, 0, Math.PI * 2);
    ctx.fillStyle = "#38bdf8";
    ctx.fill();

    // Centered status text
    ctx.fillStyle = "#e6edf3";
    ctx.font = "600 28px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("HTML5 2D Canvas Ready", width / 2, height / 2 - 70);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "14px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Logical: ${width}×${height}  |  Scale: ${Math.round(state.scale * 100)}%  |  DPR: ${state.dpr}  |  FPS: ${state.fps}`,
      width / 2,
      height / 2 + 80
    );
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

  // Event listeners
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("beforeunload", stop);

  // Initialize and run
  resizeCanvas();
  render();
  start();
})();
