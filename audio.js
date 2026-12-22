(() => {
  "use strict";

  const bgAudio = document.getElementById("bg-music");
  const poemAudio = document.getElementById("poem-audio");
  const memoryAudio = document.getElementById("memory-audio");
  const btn = document.getElementById("sound-toggle");
  if (!bgAudio || !btn) return;

  const BG_TARGET_VOL = 0.78;
  const BG_VOICE_DUCK_RATIO = 0.5;
  const BG_VOICE_DUCK = Number((BG_TARGET_VOL * BG_VOICE_DUCK_RATIO).toFixed(4));

  bgAudio.volume = BG_TARGET_VOL;
  if (poemAudio) poemAudio.volume = 1.0;
  if (memoryAudio) memoryAudio.volume = 1.0;

  let bgWanted = false;
  let poemMode = false;
  let memoryMode = false;
  let poemReciting = false;
  let fadeTimer = 0;
  let currentBgLevel = BG_TARGET_VOL;

  // Web Audio GainNode makes smooth ducking work on iOS Safari (where HTMLAudioElement.volume is read-only)
  let audioCtx = null;
  let bgSourceNode = null;
  let bgGainNode = null;

  function ensureBgGain() {
    if (bgGainNode) {
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return true;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    try {
      audioCtx = new Ctx();
      bgSourceNode = audioCtx.createMediaElementSource(bgAudio);
      bgGainNode = audioCtx.createGain();
      bgAudio.volume = 1.0;
      bgGainNode.gain.setValueAtTime(currentBgLevel, audioCtx.currentTime);
      bgSourceNode.connect(bgGainNode);
      bgGainNode.connect(audioCtx.destination);
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return true;
    } catch (_e) {
      bgGainNode = null;
      return false;
    }
  }

  function setBgLevelImmediate(level) {
    clearInterval(fadeTimer);
    const clamped = Math.max(0, Math.min(1, level));
    currentBgLevel = clamped;
    if (bgGainNode && audioCtx) {
      const now = audioCtx.currentTime;
      bgGainNode.gain.cancelScheduledValues(now);
      bgGainNode.gain.setValueAtTime(clamped, now);
    } else {
      bgAudio.volume = clamped;
    }
  }

  function fadeBgLevel(target, durationMs, onDone) {
    clearInterval(fadeTimer);
    const clampedTarget = Math.max(0, Math.min(1, target));
    const ms = Math.max(1, durationMs);

    if (bgGainNode && audioCtx) {
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      const now = audioCtx.currentTime;
      const startVal = bgGainNode.gain.value;
      bgGainNode.gain.cancelScheduledValues(now);
      bgGainNode.gain.setValueAtTime(startVal, now);
      bgGainNode.gain.linearRampToValueAtTime(clampedTarget, now + ms / 1000);
      currentBgLevel = clampedTarget;
      if (onDone) {
        fadeTimer = setTimeout(() => {
          onDone();
        }, ms + 20);
      }
      return;
    }

    const startVol = bgAudio.volume;
    const t0 = performance.now();
    const stepMs = 30;
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      const val = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * k));
      bgAudio.volume = val;
      currentBgLevel = val;
      if (k >= 1) {
        clearInterval(fadeTimer);
        if (onDone) onDone();
      }
    }, stepMs);
  }

  function isMemoryVoicePlaying() {
    return Boolean(
      memoryMode &&
      memoryAudio &&
      !memoryAudio.paused &&
      !memoryAudio.muted &&
      !memoryAudio.ended
    );
  }

  function desiredBgLevel() {
    return isMemoryVoicePlaying() ? BG_VOICE_DUCK : BG_TARGET_VOL;
  }

  function syncBgDuck(durationMs) {
    if (poemMode || !bgWanted || bgAudio.paused || bgAudio.muted) return;
    const target = desiredBgLevel();
    const defaultMs = target < currentBgLevel ? 320 : 650;
    fadeBgLevel(target, typeof durationMs === "number" ? durationMs : defaultMs);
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
          ensureBgGain();
          bgAudio.muted = false;
          setBgLevelImmediate(desiredBgLevel());
          if (bgAudio.paused) {
            try { await bgAudio.play(); } catch (_e) {}
          }
          syncBgDuck(280);
        }
      }
      syncUI();
      return;
    }

    if (bgAudio.paused) {
      bgWanted = true;
      ensureBgGain();
      bgAudio.muted = false;
      setBgLevelImmediate(BG_TARGET_VOL);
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

  // Unlock only poem audio on iOS/mobile inside the envelope tap gesture;
  // never start or pre-play memoryAudio until the Memories photos open.
  function armPoemAudio() {
    if (!poemAudio) return;
    poemReciting = false;
    try {
      poemAudio.muted = true;
      const p = poemAudio.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          if (!poemReciting) {
            poemAudio.pause();
            poemAudio.currentTime = 0;
          }
          poemAudio.muted = false;
        }).catch(() => {
          poemAudio.muted = false;
        });
      } else {
        if (!poemReciting) {
          poemAudio.pause();
          poemAudio.currentTime = 0;
        }
        poemAudio.muted = false;
      }
    } catch (_e) {
      poemAudio.muted = false;
    }
  }

  function markPoemReciting() {
    poemReciting = true;
    if (poemAudio) poemAudio.muted = false;
  }

  function beginPoemMode() {
    poemMode = true;
    memoryMode = false;
    if (memoryAudio) {
      try {
        memoryAudio.pause();
        memoryAudio.currentTime = 0;
      } catch (_e) {}
    }
    if (!bgAudio.paused) {
      bgWanted = true;
      fadeBgLevel(0, 520, () => {
        try { bgAudio.pause(); } catch (_e) {}
        setBgLevelImmediate(BG_TARGET_VOL);
        syncUI();
      });
    } else {
      syncUI();
    }
  }

  function endPoemMode(skipBgRestore) {
    poemMode = false;
    poemReciting = false;
    if (poemAudio) {
      poemAudio.muted = false;
    }
    if (!skipBgRestore && bgWanted && !memoryMode) {
      ensureBgGain();
      setBgLevelImmediate(0.02);
      bgAudio.muted = false;
      const p = bgAudio.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          fadeBgLevel(BG_TARGET_VOL, 750, syncUI);
          syncUI();
        }).catch(syncUI);
      } else {
        fadeBgLevel(BG_TARGET_VOL, 750, syncUI);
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
      ensureBgGain();
      bgAudio.muted = false;
      setBgLevelImmediate(0.01);
      const p = bgAudio.play();
      const target = desiredBgLevel();
      if (p && typeof p.then === "function") {
        p.then(() => {
          fadeBgLevel(desiredBgLevel(), 600, syncUI);
          syncUI();
        }).catch(syncUI);
      } else {
        fadeBgLevel(target, 600, syncUI);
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
      ensureBgGain();
      bgAudio.muted = false;
      if (bgAudio.paused) {
        setBgLevelImmediate(0.05);
        const p = bgAudio.play();
        if (p && typeof p.then === "function") {
          p.then(() => fadeBgLevel(BG_TARGET_VOL, 650, syncUI)).catch(syncUI);
        } else {
          fadeBgLevel(BG_TARGET_VOL, 650, syncUI);
        }
      } else {
        fadeBgLevel(BG_TARGET_VOL, 650, syncUI);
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
    memoryAudio.addEventListener("play", () => {
      syncBgDuck(300);
      syncUI();
    });
    memoryAudio.addEventListener("playing", () => {
      syncBgDuck(260);
      syncUI();
    });
    memoryAudio.addEventListener("pause", () => {
      syncBgDuck(600);
      syncUI();
    });
    memoryAudio.addEventListener("ended", () => {
      syncBgDuck(750);
      syncUI();
    });
    memoryAudio.addEventListener("volumechange", () => {
      syncBgDuck(300);
      syncUI();
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "m" || e.key === "M") {
      toggleAudio();
    }
  });

  window.__tulipAudio = {
    armPoemAudio,
    markPoemReciting,
    beginPoemMode,
    endPoemMode,
    beginMemoryMode,
    endMemoryMode,
    syncUI,
    getBgLevel: () => (bgGainNode ? Number(bgGainNode.gain.value.toFixed(4)) : Number(bgAudio.volume.toFixed(4))),
    getTargets: () => ({ normal: BG_TARGET_VOL, ducked: BG_VOICE_DUCK }),
  };

  syncUI();
})();
