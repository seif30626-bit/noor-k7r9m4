(() => {
  "use strict";

  const bgAudio = document.getElementById("bg-music");
  const poemAudio = document.getElementById("poem-audio");
  const memoryAudio = document.getElementById("memory-audio");
  const btn = document.getElementById("sound-toggle");
  if (!bgAudio || !btn) return;

  const BG_TARGET_VOL = 0.78;
  const BG_MEMORY_DUCK = 0.13;
  bgAudio.volume = BG_TARGET_VOL;
  if (poemAudio) poemAudio.volume = 1.0;
  if (memoryAudio) memoryAudio.volume = 1.0;

  let bgWanted = false;
  let poemMode = false;
  let memoryMode = false;
  let fadeTimer = 0;

  function fadeVolume(el, target, durationMs, onDone) {
    clearInterval(fadeTimer);
    if (!el) {
      if (onDone) onDone();
      return;
    }
    const startVol = el.volume;
    const t0 = performance.now();
    const stepMs = 30;
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / Math.max(1, durationMs));
      el.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * k));
      if (k >= 1) {
        clearInterval(fadeTimer);
        if (onDone) onDone();
      }
    }, stepMs);
  }

  function isAnyPlaying() {
    if (poemMode && poemAudio) {
      return !poemAudio.paused && !poemAudio.muted;
    }
    if (memoryMode && memoryAudio) {
      return (!memoryAudio.paused && !memoryAudio.muted) || (!bgAudio.paused && !bgAudio.muted);
    }
    return !bgAudio.paused && !bgAudio.muted;
  }

  function syncUI() {
    const playing = isAnyPlaying();
    btn.classList.toggle("is-playing", playing);
    btn.setAttribute("aria-pressed", String(playing));
    btn.setAttribute("aria-label", playing ? "إيقاف الصوت" : "تشغيل الموسيقى");
  }

  async function toggleAudio() {
    if (poemMode && poemAudio) {
      if (poemAudio.muted) {
        poemAudio.muted = false;
        if (poemAudio.paused) {
          try { await poemAudio.play(); } catch (_e) {}
        }
      } else {
        poemAudio.muted = true;
      }
      syncUI();
      return;
    }

    if (memoryMode && memoryAudio) {
      const currentlyOn = (!memoryAudio.paused && !memoryAudio.muted) || (!bgAudio.paused && !bgAudio.muted);
      if (currentlyOn) {
        memoryAudio.muted = true;
        if (!bgAudio.paused) bgAudio.muted = true;
      } else {
        memoryAudio.muted = false;
        if (memoryAudio.paused && !memoryAudio.ended) {
          try { await memoryAudio.play(); } catch (_e) {}
        }
        if (bgWanted) {
          bgAudio.muted = false;
          bgAudio.volume = BG_MEMORY_DUCK;
          if (bgAudio.paused) {
            try { await bgAudio.play(); } catch (_e) {}
          }
        }
      }
      syncUI();
      return;
    }

    if (bgAudio.paused) {
      bgWanted = true;
      bgAudio.muted = false;
      bgAudio.volume = BG_TARGET_VOL;
      try {
        await bgAudio.play();
      } catch (_err) {
        // Browser blocked until explicit gesture
      }
    } else {
      bgWanted = false;
      bgAudio.pause();
    }
    syncUI();
  }

  function unlockElement(el) {
    if (!el) return;
    try {
      el.muted = true;
      const p = el.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          el.pause();
          el.currentTime = 0;
          el.muted = false;
        }).catch(() => {
          el.muted = false;
        });
      } else {
        el.pause();
        el.currentTime = 0;
        el.muted = false;
      }
    } catch (_e) {
      el.muted = false;
    }
  }

  // Unlock poem & memories audio on iOS/mobile inside the envelope tap gesture
  function armPoemAudio() {
    unlockElement(poemAudio);
  }

  function armMemoryAudio() {
    unlockElement(memoryAudio);
  }

  function beginPoemMode() {
    poemMode = true;
    memoryMode = false;
    if (!bgAudio.paused) {
      bgWanted = true;
      fadeVolume(bgAudio, 0, 520, () => {
        try { bgAudio.pause(); } catch (_e) {}
        bgAudio.volume = BG_TARGET_VOL;
        syncUI();
      });
    } else {
      syncUI();
    }
  }

  function endPoemMode(skipBgRestore) {
    poemMode = false;
    if (poemAudio) {
      poemAudio.muted = false;
    }
    if (!skipBgRestore && bgWanted && !memoryMode) {
      bgAudio.volume = 0.02;
      bgAudio.muted = false;
      const p = bgAudio.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          fadeVolume(bgAudio, BG_TARGET_VOL, 750, syncUI);
          syncUI();
        }).catch(syncUI);
      } else {
        fadeVolume(bgAudio, BG_TARGET_VOL, 750, syncUI);
        syncUI();
      }
    } else {
      syncUI();
    }
  }

  function beginMemoryMode() {
    poemMode = false;
    memoryMode = true;
    if (bgWanted) {
      bgAudio.muted = false;
      bgAudio.volume = 0.01;
      const p = bgAudio.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          fadeVolume(bgAudio, BG_MEMORY_DUCK, 700, syncUI);
          syncUI();
        }).catch(syncUI);
      } else {
        fadeVolume(bgAudio, BG_MEMORY_DUCK, 700, syncUI);
        syncUI();
      }
    } else {
      syncUI();
    }
  }

  function endMemoryMode() {
    memoryMode = false;
    if (memoryAudio) memoryAudio.muted = false;
    if (bgWanted) {
      bgAudio.muted = false;
      if (bgAudio.paused) {
        bgAudio.volume = 0.05;
        const p = bgAudio.play();
        if (p && typeof p.then === "function") {
          p.then(() => fadeVolume(bgAudio, BG_TARGET_VOL, 650, syncUI)).catch(syncUI);
        } else {
          fadeVolume(bgAudio, BG_TARGET_VOL, 650, syncUI);
        }
      } else {
        fadeVolume(bgAudio, BG_TARGET_VOL, 650, syncUI);
      }
    } else {
      syncUI();
    }
  }

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleAudio();
  });

  bgAudio.addEventListener("play", syncUI);
  bgAudio.addEventListener("pause", syncUI);
  bgAudio.addEventListener("ended", syncUI);

  if (poemAudio) {
    poemAudio.addEventListener("play", syncUI);
    poemAudio.addEventListener("pause", syncUI);
    poemAudio.addEventListener("ended", syncUI);
  }

  if (memoryAudio) {
    memoryAudio.addEventListener("play", syncUI);
    memoryAudio.addEventListener("pause", syncUI);
    memoryAudio.addEventListener("ended", syncUI);
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "m" || e.key === "M") {
      toggleAudio();
    }
  });

  window.__tulipAudio = {
    armPoemAudio,
    armMemoryAudio,
    beginPoemMode,
    endPoemMode,
    beginMemoryMode,
    endMemoryMode,
    syncUI,
  };

  syncUI();
})();
