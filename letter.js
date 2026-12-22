(() => {
  "use strict";

  const stage = document.getElementById("stage");
  const poetBackdrop = document.getElementById("poet-backdrop");
  const poetFxCanvas = document.getElementById("poet-fx");
  const envelopeLayer = document.getElementById("envelope-layer");
  const envelopeBtn = document.getElementById("envelope-btn");
  const paperLayer = document.getElementById("paper-layer");
  const poemTextEl = document.getElementById("poem-text");
  const poemAudio = document.getElementById("poem-audio");
  const replayTools = document.getElementById("replay-tools");
  const reopenBtn = document.getElementById("reopen-letter");
  const replayAllBtn = document.getElementById("replay-all");

  if (!stage || !envelopeBtn || !poemTextEl || !poemAudio) return;

  // Measured word-by-word timestamps (seconds from start of assets/poem_voice.mp3)
  const POEM_LINES = [
    [
      { text: "لو", at: 0.32 },
      { text: "مال", at: 0.50 },
      { text: "قلبي", at: 0.94, accent: true },
      { text: "عن", at: 1.28 },
      { text: "هواكِ", at: 1.66, accent: true },
      { text: "نزعتهُ", at: 1.98 },
    ],
    [
      { text: "وشريتُ", at: 2.72, accent: true },
      { text: "قلباً", at: 3.16, accent: true },
      { text: "في", at: 3.38 },
      { text: "هواكِ", at: 3.55, accent: true },
      { text: "يذوبُ", at: 3.88, accent: true },
    ],
    [
      { text: "ولكن", at: 5.00 },
      { text: "لي", at: 5.66 },
      { text: "قلبٌ", at: 5.95, accent: true },
      { text: "قد", at: 6.48 },
      { text: "تملّكهُ", at: 6.92, accent: true },
      { text: "الهوى", at: 7.42 },
    ],
    [
      { text: "من", at: 7.98 },
      { text: "قال", at: 8.24, accent: true },
      { text: "أني", at: 8.54 },
      { text: "عن", at: 8.86 },
      { text: "هواكِ", at: 9.08, accent: true },
      { text: "أتوبُ", at: 9.45, accent: true },
    ],
  ];

  // Bouquet finishes its full 15s cycle (4s bloom + 10.5s full sway like n3r8q7k4) -> letter appears immediately
  const CODE_RETIRE_AT = 13.8;
  const ENVELOPE_AT = 14.5;
  const POEM_END_AT = 11.25;

  // Build word spans inside semantic lines
  const wordNodes = [];
  (function buildPoemDOM() {
    poemTextEl.innerHTML = "";
    POEM_LINES.forEach((line, lineIdx) => {
      const lineEl = document.createElement("span");
      lineEl.className = "pline" + (lineIdx === 2 ? " couplet-break" : "");
      line.forEach((entry, wIdx) => {
        const sp = document.createElement("span");
        sp.className = "w" + (entry.accent ? " accent" : "");
        sp.textContent = entry.text;
        wordNodes.push({ el: sp, at: entry.at });
        lineEl.appendChild(sp);
        if (wIdx < line.length - 1) {
          lineEl.appendChild(document.createTextNode(" "));
        }
      });
      poemTextEl.appendChild(lineEl);
    });
  })();

  /* ── Atmospheric Rain & Rising Golden Embers Canvas ──────── */
  const fxCtx = poetFxCanvas ? poetFxCanvas.getContext("2d") : null;
  let fxRunning = false;
  let fxRaf = 0;
  let fxW = 0;
  let fxH = 0;
  let fxLast = 0;
  const drops = [];
  const sparks = [];
  let sparkSprite = null;

  function getSparkSprite() {
    if (sparkSprite) return sparkSprite;
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 32;
    const gctx = c.getContext("2d");
    const g = gctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255, 240, 174, 1)");
    g.addColorStop(0.38, "rgba(248, 190, 74, 0.48)");
    g.addColorStop(1, "rgba(248, 170, 48, 0)");
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, 32, 32);
    sparkSprite = c;
    return c;
  }

  function initPoetFx() {
    if (!poetFxCanvas || !fxCtx) return;
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxW = Math.max(320, Math.round(rect.width));
    fxH = Math.max(560, Math.round(rect.height));
    poetFxCanvas.width = Math.round(fxW * dpr);
    poetFxCanvas.height = Math.round(fxH * dpr);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drops.length = 0;
    for (let i = 0; i < 68; i++) {
      drops.push({
        x: Math.random() * (fxW + 80) - 40,
        y: Math.random() * fxH,
        len: 14 + Math.random() * 22,
        speed: 360 + Math.random() * 280,
        alpha: 0.08 + Math.random() * 0.16,
      });
    }

    sparks.length = 0;
    for (let i = 0; i < 34; i++) {
      sparks.push({
        x: Math.random() * fxW,
        y: Math.random() * fxH,
        r: 1.0 + Math.random() * 2.2,
        vy: 16 + Math.random() * 34,
        vx: (Math.random() - 0.5) * 14,
        phase: Math.random() * Math.PI * 2,
        twinkle: 2.2 + Math.random() * 3.0,
      });
    }
  }

  function startPoetFx() {
    if (!fxCtx) return;
    initPoetFx();
    fxRunning = true;
    fxLast = performance.now();
    cancelAnimationFrame(fxRaf);

    function step(now) {
      if (!fxRunning) return;
      const dt = Math.min((now - fxLast) / 1000, 0.06);
      fxLast = now;

      fxCtx.clearRect(0, 0, fxW, fxH);

      // Slanted fine rain streaks
      fxCtx.lineWidth = 1;
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        d.y += d.speed * dt;
        d.x += d.speed * 0.12 * dt;
        if (d.y > fxH + d.len) {
          d.y = -d.len - Math.random() * 40;
          d.x = Math.random() * (fxW + 80) - 60;
        }
        fxCtx.strokeStyle = `rgba(210, 222, 232, ${d.alpha.toFixed(3)})`;
        fxCtx.beginPath();
        fxCtx.moveTo(d.x, d.y);
        fxCtx.lineTo(d.x + d.len * 0.12, d.y + d.len);
        fxCtx.stroke();
      }

      // Rising warm golden fireflies / embers
      const tSec = now * 0.001;
      const spr = getSparkSprite();
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        s.y -= s.vy * dt;
        s.x += (s.vx + Math.sin(tSec * 1.4 + s.phase) * 9) * dt;
        if (s.y < -12) {
          s.y = fxH + 10 + Math.random() * 30;
          s.x = Math.random() * fxW;
        }
        if (s.x < -10) s.x = fxW + 10;
        if (s.x > fxW + 10) s.x = -10;

        const glow = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tSec * s.twinkle + s.phase));
        const sz = s.r * 7.6;
        fxCtx.globalAlpha = 0.92 * glow;
        fxCtx.drawImage(spr, s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
      }
      fxCtx.globalAlpha = 1;

      fxRaf = requestAnimationFrame(step);
    }

    fxRaf = requestAnimationFrame(step);
  }

  function stopPoetFx() {
    fxRunning = false;
    cancelAnimationFrame(fxRaf);
    if (fxCtx) fxCtx.clearRect(0, 0, fxW, fxH);
  }

  /* ── Letter & Synchronized Poetry Lifecycle ──────────────── */
  let codeRetired = false;
  let envShown = false;
  let envOpened = false;
  let verseStarted = false;
  let verseFinished = false;
  let closingStarted = false;
  let litCount = 0;
  let verseClockStart = 0;
  let audioLive = false;

  let watchRaf = 0;
  let verseRaf = 0;
  const timers = [];

  function later(fn, ms) {
    const id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function clearTimers() {
    while (timers.length) clearTimeout(timers.pop());
    cancelAnimationFrame(verseRaf);
  }

  function resetWords() {
    litCount = 0;
    for (let i = 0; i < wordNodes.length; i++) {
      wordNodes[i].el.classList.remove("on");
    }
  }

  function lightUpTo(tSec) {
    while (litCount < wordNodes.length && wordNodes[litCount].at <= tSec) {
      wordNodes[litCount].el.classList.add("on");
      litCount++;
    }
  }

  function lightAllWords() {
    for (let i = litCount; i < wordNodes.length; i++) {
      wordNodes[i].el.classList.add("on");
    }
    litCount = wordNodes.length;
  }

  function retireCode() {
    if (codeRetired) return;
    codeRetired = true;
    stage.classList.add("code-retired");
  }

  function showEnvelope() {
    if (envShown) return;
    retireCode();
    envShown = true;
    stage.classList.remove("env-open", "paper-up", "env-closing", "env-done");
    stage.classList.add("env-show");
    envelopeLayer.setAttribute("aria-hidden", "false");
    replayTools.setAttribute("aria-hidden", "true");
  }

  function openEnvelope() {
    if (envOpened || !envShown) return;
    envOpened = true;
    verseStarted = false;
    verseFinished = false;
    closingStarted = false;
    resetWords();

    // Unlock ONLY poem audio inside the envelope tap; keep memory voice strictly stopped
    const memEl = document.getElementById("memory-audio");
    if (memEl) {
      try {
        memEl.pause();
        memEl.currentTime = 0;
      } catch (_e) {}
    }
    if (window.__tulipAudio) {
      window.__tulipAudio.armPoemAudio();
      window.__tulipAudio.beginPoemMode();
    }

    stage.classList.add("env-open");
    envelopeLayer.setAttribute("aria-hidden", "true");

    later(() => {
      startPoetFx();
      stage.classList.add("paper-up");
      if (poetBackdrop) poetBackdrop.setAttribute("aria-hidden", "false");
      paperLayer.setAttribute("aria-hidden", "false");
      later(() => {
        if (window.__tulipControl && window.__tulipControl.setBackgroundPaused) {
          window.__tulipControl.setBackgroundPaused(true);
        }
      }, 1100);
    }, 500);

    later(() => {
      startRecitation();
    }, 1050);
  }

  function startRecitation() {
    if (verseStarted) return;
    verseStarted = true;
    audioLive = false;

    const memEl = document.getElementById("memory-audio");
    if (memEl) {
      try {
        memEl.pause();
        memEl.currentTime = 0;
      } catch (_e) {}
    }
    if (window.__tulipAudio && window.__tulipAudio.markPoemReciting) {
      window.__tulipAudio.markPoemReciting();
    }

    try {
      poemAudio.pause();
      poemAudio.currentTime = 0;
      poemAudio.muted = false;
      poemAudio.volume = 1.0;
    } catch (_e) {}

    const p = poemAudio.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        audioLive = true;
        if (window.__tulipAudio) window.__tulipAudio.syncUI();
      }).catch(() => {
        audioLive = false;
      });
    }

    verseClockStart = performance.now();
    tickVerse();
  }

  function tickVerse() {
    cancelAnimationFrame(verseRaf);
    if (verseFinished) return;

    const dur = poemAudio.duration;
    const t = audioLive && isFinite(dur) && dur > 1.0 && !poemAudio.paused
      ? poemAudio.currentTime
      : (performance.now() - verseClockStart) / 1000.0;

    lightUpTo(t);

    if (t >= POEM_END_AT || (audioLive && poemAudio.ended)) {
      finishRecitation();
      return;
    }
    verseRaf = requestAnimationFrame(tickVerse);
  }

  function fadeOutPoemAudio(ms) {
    const startVol = poemAudio.volume;
    const t0 = performance.now();
    const iv = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / Math.max(1, ms));
      poemAudio.volume = Math.max(0, startVol * (1 - k));
      if (k >= 1) {
        clearInterval(iv);
        try {
          poemAudio.pause();
          poemAudio.currentTime = 0;
        } catch (_e) {}
        poemAudio.volume = 1.0;
      }
    }, 30);
  }

  function finishRecitation() {
    if (verseFinished) return;
    verseFinished = true;
    cancelAnimationFrame(verseRaf);
    lightAllWords();

    // Hold briefly on the full glowing poem in the rain & sparks, then close the letter
    later(() => {
      if (!poemAudio.paused) fadeOutPoemAudio(700);
    }, 750);

    later(() => {
      closeLetter();
    }, 1600);
  }

  function closeLetter() {
    if (closingStarted) return;
    closingStarted = true;

    if (window.__tulipControl && window.__tulipControl.setBackgroundPaused) {
      window.__tulipControl.setBackgroundPaused(false);
    }

    // 1. Fold the letter sheet down and fade out the poet's rain/sparks backdrop
    stage.classList.remove("paper-up");
    paperLayer.setAttribute("aria-hidden", "true");
    if (poetBackdrop) poetBackdrop.setAttribute("aria-hidden", "true");

    // 2. Bring the envelope back and close its flap + rose wax seal shut
    later(() => {
      stage.classList.add("env-closing");
    }, 420);

    later(() => {
      stage.classList.remove("env-open");
    }, 580);

    // 3. Fade the sealed envelope away, revealing the calm swaying bouquet + replay buttons
    later(() => {
      stopPoetFx();
      stage.classList.remove("env-show", "env-closing");
      stage.classList.add("env-done");
      replayTools.setAttribute("aria-hidden", "false");
      envShown = false;
      envOpened = false;
      try {
        poemAudio.pause();
        poemAudio.currentTime = 0;
      } catch (_e) {}
      const hasMemories = Boolean(window.__tulipMemories && window.__tulipMemories.open);
      if (window.__tulipAudio) {
        window.__tulipAudio.endPoemMode(hasMemories);
      }
      if (hasMemories) {
        later(() => {
          window.__tulipMemories.open(0);
        }, 380);
      }
    }, 1750);
  }

  function reopenLetter() {
    clearTimers();
    if (window.__tulipMemories && window.__tulipMemories.close) {
      window.__tulipMemories.close();
    }
    if (window.__tulipAudio) {
      window.__tulipAudio.armPoemAudio();
    }
    envShown = false;
    envOpened = false;
    verseStarted = false;
    verseFinished = false;
    closingStarted = false;
    resetWords();
    showEnvelope();
    later(() => {
      openEnvelope();
    }, 120);
  }

  function restartAll() {
    clearTimers();
    stopPoetFx();
    if (window.__tulipMemories && window.__tulipMemories.close) {
      window.__tulipMemories.close();
    }
    if (window.__tulipControl && window.__tulipControl.setBackgroundPaused) {
      window.__tulipControl.setBackgroundPaused(false);
    }
    codeRetired = false;
    envShown = false;
    envOpened = false;
    verseStarted = false;
    verseFinished = false;
    closingStarted = false;
    audioLive = false;
    resetWords();

    try {
      poemAudio.pause();
      poemAudio.currentTime = 0;
      poemAudio.volume = 1.0;
    } catch (_e) {}

    stage.classList.remove("code-retired", "env-show", "env-open", "paper-up", "env-closing", "env-done");
    envelopeLayer.setAttribute("aria-hidden", "true");
    paperLayer.setAttribute("aria-hidden", "true");
    if (poetBackdrop) poetBackdrop.setAttribute("aria-hidden", "true");
    replayTools.setAttribute("aria-hidden", "true");

    if (window.__tulipAudio) {
      window.__tulipAudio.endPoemMode();
    }
    startWatcher();
  }

  function startWatcher() {
    cancelAnimationFrame(watchRaf);
    function poll() {
      const sec = window.__tulipControl && window.__tulipControl.getSeconds
        ? window.__tulipControl.getSeconds()
        : 0;

      if (!codeRetired && sec >= CODE_RETIRE_AT) {
        retireCode();
      }
      if (!envShown && !envOpened && !stage.classList.contains("env-done") && sec >= ENVELOPE_AT) {
        showEnvelope();
        return;
      }
      watchRaf = requestAnimationFrame(poll);
    }
    watchRaf = requestAnimationFrame(poll);
  }

  poemAudio.addEventListener("ended", () => {
    if (verseStarted && !verseFinished) {
      finishRecitation();
    }
  });

  envelopeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openEnvelope();
  });

  if (reopenBtn) {
    reopenBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      reopenLetter();
    });
  }

  if (replayAllBtn) {
    replayAllBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (window.__tulipControl && window.__tulipControl.restart) {
        window.__tulipControl.restart();
      } else {
        restartAll();
      }
    });
  }

  window.addEventListener("resize", () => {
    if (fxRunning) initPoetFx();
  });

  window.__letterRestart = restartAll;
  window.__letterReopen = reopenLetter;

  // Optional query parameter (?env=1) for quick preview of the sealed envelope
  const params = new URLSearchParams(window.location.search);
  if (params.get("memories") === "1") {
    codeRetired = true;
    envShown = false;
    envOpened = false;
  } else if (params.get("env") === "1") {
    later(() => {
      if (window.__tulipControl && window.__tulipControl.seek) {
        window.__tulipControl.seek(6.0);
      }
      showEnvelope();
    }, 350);
  } else {
    startWatcher();
  }
})();
