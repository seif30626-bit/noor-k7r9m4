(() => {
  "use strict";

  const bgAudio = document.getElementById("bg-music");
  const poemAudio = document.getElementById("poem-audio");
  const btn = document.getElementById("sound-toggle");
  if (!bgAudio || !btn) return;

  const BG_TARGET_VOL = 0.78;
  bgAudio.volume = BG_TARGET_VOL;
  if (poemAudio) poemAudio.volume = 1.0;

  let bgWanted = false;
  let poemMode = false;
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

  // Unlock poem audio on mobile/desktop inside a user gesture before delayed playback
  function armPoemAudio() {
    if (!poemAudio) return;
    try {
      poemAudio.muted = true;
      const p = poemAudio.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          poemAudio.pause();
          poemAudio.currentTime = 0;
          poemAudio.muted = false;
        }).catch(() => {
          poemAudio.muted = false;
        });
      } else {
        poemAudio.pause();
        poemAudio.currentTime = 0;
        poemAudio.muted = false;
      }
    } catch (_e) {
      poemAudio.muted = false;
    }
  }

  function beginPoemMode() {
    poemMode = true;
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

  function endPoemMode() {
    poemMode = false;
    if (poemAudio) {
      poemAudio.muted = false;
    }
    if (bgWanted) {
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

  window.addEventListener("keydown", (e) => {
    if (e.key === "m" || e.key === "M") {
      toggleAudio();
    }
  });

  window.__tulipAudio = {
    armPoemAudio,
    beginPoemMode,
    endPoemMode,
    syncUI,
  };

  syncUI();
})();
