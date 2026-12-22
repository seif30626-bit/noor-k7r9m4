(() => {
  "use strict";

  const audio = document.getElementById("bg-music");
  const btn = document.getElementById("sound-toggle");
  if (!audio || !btn) return;

  audio.volume = 0.85;

  function syncUI() {
    const playing = !audio.paused && !audio.muted;
    btn.classList.toggle("is-playing", playing);
    btn.setAttribute("aria-pressed", String(playing));
    btn.setAttribute("aria-label", playing ? "إيقاف الموسيقى" : "تشغيل الموسيقى");
  }

  async function toggleAudio() {
    if (audio.paused) {
      audio.muted = false;
      try {
        await audio.play();
      } catch (_err) {
        // Ignore browser autoplay rejection until explicit user gesture succeeds
      }
    } else {
      audio.pause();
    }
    syncUI();
  }

  btn.addEventListener("click", () => {
    toggleAudio();
  });

  audio.addEventListener("play", syncUI);
  audio.addEventListener("pause", syncUI);
  audio.addEventListener("ended", syncUI);

  window.addEventListener("keydown", (e) => {
    if (e.key === "m" || e.key === "M") {
      toggleAudio();
    }
  });

  syncUI();
})();
