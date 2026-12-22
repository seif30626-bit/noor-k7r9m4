(() => {
  "use strict";

  const stage = document.getElementById("stage");
  const layer = document.getElementById("memories-layer");
  const viewport = document.getElementById("memories-viewport");
  const track = document.getElementById("memories-track");
  const captionEl = document.getElementById("mem-caption");
  const counterEl = document.getElementById("mem-counter");
  const progressHost = document.getElementById("mem-progress-segments");
  const dotsHost = document.getElementById("mem-dots");
  const prevBtn = document.getElementById("mem-prev");
  const nextBtn = document.getElementById("mem-next");
  const voiceBtn = document.getElementById("mem-voice-btn");
  const voiceLabel = document.getElementById("mem-voice-label");
  const memoryAudio = document.getElementById("memory-audio");

  const reopenLetterBtn = document.getElementById("mem-reopen-letter");
  const replayMemBtn = document.getElementById("mem-replay");
  const replayAllBtn = document.getElementById("mem-replay-all");
  const openMemoriesTool = document.getElementById("open-memories");

  if (!stage || !layer || !track || !captionEl || !memoryAudio) return;

  // Each memory frame synced to the exact spoken timestamps in assets/memories/noor_voice.mp3
  // Easy to extend with more photos, videos, captions, or individual audio clips later.
  const MEMORIES = [
    {
      type: "video",
      src: "./assets/memories/mem_01.mp4",
      poster: "./assets/memories/mem_01_poster.jpg",
      objectPosition: "50% 24%",
      start: 0.0,
      end: 6.32,
      caption: "بحبك وبحبك أوي يا نور، وأتمنى تفضلي دايماً معايا",
    },
    {
      type: "image",
      src: "./assets/memories/mem_02.jpg",
      objectPosition: "50% 42%",
      start: 6.32,
      end: 10.84,
      caption: "وده حاجة بسيطة مني.. كل سنة وإنتي طيبة",
    },
    {
      type: "image",
      src: "./assets/memories/mem_03.jpg",
      objectPosition: "50% 40%",
      start: 10.84,
      end: 18.88,
      caption: "كان الوقت اللي قضيناه سوا حاسس نفسي بالأمان، وأنا مبسوط جداً جداً جداً",
    },
    {
      type: "image",
      src: "./assets/memories/mem_04.jpg",
      objectPosition: "50% 52%",
      start: 18.88,
      end: 29.16,
      caption: "وأتمنى تفضلي معايا وأفضل حاسس إني مطمئن، ونكرر كل لحظات السعادة دي",
    },
    {
      type: "video",
      src: "./assets/memories/mem_05.mp4",
      poster: "./assets/memories/mem_05_poster.jpg",
      objectPosition: "50% 45%",
      start: 29.16,
      end: 31.74,
      caption: "كل سنة وإنتي طيبة، وسنة سعيدة عليكي",
    },
    {
      type: "finale",
      start: 31.74,
      end: 35.50,
      caption: "بحبك، بحبك، بحبك قوي يا نور",
      words: [
        { text: "بحبك،", at: 32.15, line: 0, accent: false },
        { text: "بحبك،", at: 32.60, line: 0, accent: false },
        { text: "بحبك", at: 33.00, line: 1, accent: true },
        { text: "قوي", at: 33.48, line: 1, accent: true },
        { text: "يا", at: 33.68, line: 1, accent: true },
        { text: "نور", at: 33.80, line: 1, accent: true },
      ],
    },
  ];

  const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function toArabicDigits(n) {
    return String(n).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)]);
  }

  let isOpen = false;
  let activeIndex = 0;
  let audioLive = false;
  let pendingSeekSec = null;
  let fallbackClockStart = 0;
  let fallbackOffset = 0;
  let fallbackRunning = false;
  let syncRaf = 0;

  const slideEls = [];
  const videoEls = [];
  const finaleWordEls = [];
  const dotEls = [];
  const segFillEls = [];

  function buildSlider() {
    track.innerHTML = "";
    dotsHost.innerHTML = "";
    progressHost.innerHTML = "";
    slideEls.length = 0;
    videoEls.length = 0;
    finaleWordEls.length = 0;
    dotEls.length = 0;
    segFillEls.length = 0;

    MEMORIES.forEach((item, idx) => {
      // Top segmented progress bar
      const seg = document.createElement("div");
      seg.className = "mem-seg";
      const fill = document.createElement("div");
      fill.className = "mem-seg-fill";
      seg.appendChild(fill);
      progressHost.appendChild(seg);
      segFillEls.push(fill);

      // Frame slide
      const slide = document.createElement("figure");
      slide.className = "mem-slide";
      slide.setAttribute("data-index", String(idx));

      const frame = document.createElement("div");
      frame.className = "mem-frame";

      if (item.type === "video") {
        const vid = document.createElement("video");
        vid.className = "mem-media";
        vid.src = item.src;
        if (item.poster) vid.poster = item.poster;
        vid.muted = true;
        vid.loop = true;
        vid.playsInline = true;
        vid.setAttribute("playsinline", "");
        vid.setAttribute("webkit-playsinline", "");
        vid.preload = "metadata";
        vid.style.objectPosition = item.objectPosition || "50% 50%";
        frame.appendChild(vid);
        videoEls[idx] = vid;
      } else if (item.type === "finale") {
        const card = document.createElement("div");
        card.className = "mem-finale";
        card.setAttribute("dir", "rtl");
        card.setAttribute("lang", "ar");

        const glow = document.createElement("span");
        glow.className = "mem-finale-glow";
        glow.setAttribute("aria-hidden", "true");
        card.appendChild(glow);

        const heart = document.createElement("div");
        heart.className = "mem-finale-heart";
        heart.setAttribute("aria-hidden", "true");
        heart.innerHTML =
          '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
          '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>' +
          "</svg>";
        card.appendChild(heart);

        const ornTop = document.createElement("span");
        ornTop.className = "mem-finale-ornament";
        ornTop.setAttribute("aria-hidden", "true");
        card.appendChild(ornTop);

        const wordsHost = document.createElement("div");
        wordsHost.className = "mem-finale-words";

        const linesMap = new Map();
        const wordPairs = [];
        (item.words || []).forEach((w) => {
          let lineEl = linesMap.get(w.line);
          if (!lineEl) {
            lineEl = document.createElement("div");
            lineEl.className = "mem-finale-line" + (w.accent ? " is-accent" : "");
            linesMap.set(w.line, lineEl);
            wordsHost.appendChild(lineEl);
          }
          const span = document.createElement("span");
          span.className = "fw" + (w.accent ? " accent" : "");
          span.textContent = w.text;
          lineEl.appendChild(span);
          wordPairs.push({ el: span, at: w.at });
        });
        finaleWordEls[idx] = wordPairs;

        card.appendChild(wordsHost);

        const ornBot = document.createElement("span");
        ornBot.className = "mem-finale-ornament";
        ornBot.setAttribute("aria-hidden", "true");
        card.appendChild(ornBot);

        frame.appendChild(card);
        videoEls[idx] = null;
      } else {
        const img = document.createElement("img");
        img.className = "mem-media";
        img.src = item.src;
        img.alt = item.caption;
        img.loading = idx === 0 ? "eager" : "lazy";
        img.style.objectPosition = item.objectPosition || "50% 50%";
        frame.appendChild(img);
        videoEls[idx] = null;
      }

      slide.appendChild(frame);
      track.appendChild(slide);
      slideEls.push(slide);

      // Interactive dot
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "mem-dot";
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-label", `الذكرى ${toArabicDigits(idx + 1)}`);
      dot.addEventListener("click", (e) => {
        e.stopPropagation();
        jumpToFrame(idx, true);
      });
      dotsHost.appendChild(dot);
      dotEls.push(dot);
    });
  }

  function updateVoiceButtonUI() {
    if (!voiceBtn || !voiceLabel) return;
    const playing = !memoryAudio.paused && !memoryAudio.muted && !memoryAudio.ended;
    voiceBtn.classList.toggle("is-playing", playing);
    voiceBtn.setAttribute("aria-pressed", String(playing));
    if (playing) {
      voiceLabel.textContent = "الصوت شغال";
    } else if (memoryAudio.ended) {
      voiceLabel.textContent = "أعد الصوت";
    } else {
      voiceLabel.textContent = "اسمع الصوت";
    }
    if (window.__tulipAudio) window.__tulipAudio.syncUI();
  }

  function setCaption(text) {
    captionEl.classList.remove("caption-in");
    // Trigger reflow for crisp soft-bloom entrance on every slide switch
    void captionEl.offsetWidth;
    captionEl.textContent = text;
    captionEl.classList.add("caption-in");
  }

  function syncFinaleWords(tSec, showAll) {
    const pairs = finaleWordEls[activeIndex];
    if (!pairs || !pairs.length) return;
    for (let i = 0; i < pairs.length; i++) {
      const shouldLight = showAll || tSec >= pairs[i].at;
      pairs[i].el.classList.toggle("on", shouldLight);
    }
  }

  function activateSlideVisuals(idx) {
    activeIndex = Math.max(0, Math.min(MEMORIES.length - 1, idx));
    track.style.transform = `translate3d(${-activeIndex * 100}%, 0, 0)`;

    slideEls.forEach((el, i) => {
      const active = i === activeIndex;
      el.classList.toggle("is-active", active);
      const vid = videoEls[i];
      if (vid) {
        if (active && isOpen) {
          try {
            vid.currentTime = 0;
            const p = vid.play();
            if (p && typeof p.catch === "function") p.catch(() => {});
          } catch (_e) {}
        } else {
          try { vid.pause(); } catch (_e) {}
        }
      }
    });

    dotEls.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === activeIndex);
      dot.setAttribute("aria-selected", String(i === activeIndex));
    });

    if (counterEl) {
      counterEl.textContent = `${toArabicDigits(activeIndex + 1)} / ${toArabicDigits(MEMORIES.length)}`;
    }

    if (prevBtn) prevBtn.disabled = activeIndex === 0;
    if (nextBtn) nextBtn.disabled = activeIndex === MEMORIES.length - 1;

    setCaption(MEMORIES[activeIndex].caption);
    const playingNow = !memoryAudio.paused && !memoryAudio.ended;
    syncFinaleWords(memoryAudio.currentTime || MEMORIES[activeIndex].start, !playingNow && !fallbackRunning);
  }

  function updateProgressBars(tSec) {
    for (let i = 0; i < MEMORIES.length; i++) {
      const item = MEMORIES[i];
      const fill = segFillEls[i];
      if (!fill) continue;
      if (tSec >= item.end) {
        fill.style.width = "100%";
      } else if (tSec <= item.start) {
        fill.style.width = "0%";
      } else {
        const pct = ((tSec - item.start) / Math.max(0.1, item.end - item.start)) * 100;
        fill.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
      }
    }
  }

  function indexForTime(tSec) {
    for (let i = 0; i < MEMORIES.length; i++) {
      if (tSec < MEMORIES[i].end) return i;
    }
    return MEMORIES.length - 1;
  }

  function startAudioAt(sec) {
    fallbackRunning = false;
    const target = Math.max(0, sec);
    pendingSeekSec = target;
    try {
      if (memoryAudio.readyState >= 1) {
        memoryAudio.currentTime = target;
      }
      memoryAudio.muted = false;
      memoryAudio.volume = 1.0;
    } catch (_e) {}

    const p = memoryAudio.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        audioLive = true;
        fallbackRunning = false;
        if (pendingSeekSec !== null && Math.abs(memoryAudio.currentTime - pendingSeekSec) > 0.35) {
          try { memoryAudio.currentTime = pendingSeekSec; } catch (_e) {}
        }
        updateVoiceButtonUI();
      }).catch(() => {
        audioLive = false;
        pendingSeekSec = null;
        fallbackOffset = target;
        fallbackClockStart = performance.now();
        fallbackRunning = true;
        updateVoiceButtonUI();
      });
    } else {
      audioLive = true;
      updateVoiceButtonUI();
    }
  }

  function tickSync() {
    cancelAnimationFrame(syncRaf);
    if (!isOpen) return;

    let t = MEMORIES[activeIndex].start;
    const playingAudio = audioLive && !memoryAudio.paused && !memoryAudio.ended;

    if (playingAudio) {
      t = memoryAudio.currentTime;
      if (pendingSeekSec !== null) {
        if (Math.abs(t - pendingSeekSec) < 0.45) {
          pendingSeekSec = null;
        } else {
          if (memoryAudio.readyState >= 1) {
            try { memoryAudio.currentTime = pendingSeekSec; } catch (_e) {}
          }
          t = pendingSeekSec;
        }
      }
      const targetIdx = indexForTime(t);
      if (targetIdx !== activeIndex) {
        activateSlideVisuals(targetIdx);
      }
      updateProgressBars(t);
      syncFinaleWords(t, false);
    } else if (memoryAudio.ended) {
      updateProgressBars(MEMORIES[MEMORIES.length - 1].end);
      syncFinaleWords(MEMORIES[MEMORIES.length - 1].end, true);
    } else if (fallbackRunning) {
      t = fallbackOffset + (performance.now() - fallbackClockStart) / 1000.0;
      const lastEnd = MEMORIES[MEMORIES.length - 1].end;
      if (t >= lastEnd) {
        fallbackRunning = false;
        updateProgressBars(lastEnd);
        syncFinaleWords(lastEnd, true);
      } else {
        const targetIdx = indexForTime(t);
        if (targetIdx !== activeIndex) {
          activateSlideVisuals(targetIdx);
        }
        updateProgressBars(t);
        syncFinaleWords(t, false);
      }
    } else {
      updateProgressBars(memoryAudio.currentTime || MEMORIES[activeIndex].start);
      syncFinaleWords(memoryAudio.currentTime || MEMORIES[activeIndex].start, true);
    }

    syncRaf = requestAnimationFrame(tickSync);
  }

  function jumpToFrame(idx, syncAudio) {
    const clamped = Math.max(0, Math.min(MEMORIES.length - 1, idx));
    const item = MEMORIES[clamped];
    activateSlideVisuals(clamped);
    updateProgressBars(item.start);

    if (syncAudio) {
      const shouldPlay = !memoryAudio.paused || memoryAudio.ended || fallbackRunning;
      try {
        memoryAudio.currentTime = item.start;
      } catch (_e) {}
      if (shouldPlay) {
        startAudioAt(item.start);
      } else {
        fallbackOffset = item.start;
        fallbackClockStart = performance.now();
      }
    }
  }

  function openMemories(startIndex) {
    if (isOpen) {
      if (typeof startIndex === "number") jumpToFrame(startIndex, true);
      return;
    }
    isOpen = true;
    const startIdx = typeof startIndex === "number" ? startIndex : 0;

    if (window.__tulipAudio && window.__tulipAudio.beginMemoryMode) {
      window.__tulipAudio.beginMemoryMode();
    }
    if (window.__tulipControl && window.__tulipControl.setBackgroundPaused) {
      window.__tulipControl.setBackgroundPaused(true);
    }

    stage.classList.add("memories-open");
    layer.setAttribute("aria-hidden", "false");

    activateSlideVisuals(startIdx);
    updateProgressBars(MEMORIES[startIdx].start);
    startAudioAt(MEMORIES[startIdx].start);
    tickSync();
  }

  function closeMemories() {
    if (!isOpen) return;
    isOpen = false;
    fallbackRunning = false;
    cancelAnimationFrame(syncRaf);

    try {
      memoryAudio.pause();
      memoryAudio.currentTime = 0;
    } catch (_e) {}

    videoEls.forEach((vid) => {
      if (vid) {
        try { vid.pause(); } catch (_e) {}
      }
    });

    stage.classList.remove("memories-open");
    layer.setAttribute("aria-hidden", "true");
    updateVoiceButtonUI();

    if (window.__tulipAudio && window.__tulipAudio.endMemoryMode) {
      window.__tulipAudio.endMemoryMode();
    }
    if (window.__tulipControl && window.__tulipControl.setBackgroundPaused) {
      window.__tulipControl.setBackgroundPaused(false);
    }
  }

  function toggleVoice() {
    if (!memoryAudio.paused && !memoryAudio.ended) {
      memoryAudio.pause();
      fallbackRunning = false;
      updateVoiceButtonUI();
      return;
    }
    if (memoryAudio.ended || memoryAudio.currentTime >= MEMORIES[MEMORIES.length - 1].end - 0.15) {
      jumpToFrame(0, true);
      startAudioAt(0);
    } else {
      startAudioAt(memoryAudio.currentTime || MEMORIES[activeIndex].start);
    }
  }

  function replayMemories() {
    activateSlideVisuals(0);
    updateProgressBars(0);
    startAudioAt(0);
    tickSync();
  }

  // Touch swipe support on mobile
  let touchStartX = 0;
  let touchStartY = 0;
  if (viewport) {
    viewport.addEventListener("touchstart", (e) => {
      if (!isOpen || !e.touches.length) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });

    viewport.addEventListener("touchend", (e) => {
      if (!isOpen || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0 && activeIndex < MEMORIES.length - 1) {
          jumpToFrame(activeIndex + 1, true);
        } else if (dx > 0 && activeIndex > 0) {
          jumpToFrame(activeIndex - 1, true);
        }
      }
    }, { passive: true });
  }

  if (prevBtn) {
    prevBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (activeIndex > 0) jumpToFrame(activeIndex - 1, true);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (activeIndex < MEMORIES.length - 1) jumpToFrame(activeIndex + 1, true);
    });
  }

  if (voiceBtn) {
    voiceBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleVoice();
    });
  }

  if (replayMemBtn) {
    replayMemBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      replayMemories();
    });
  }

  if (reopenLetterBtn) {
    reopenLetterBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeMemories();
      if (window.__letterReopen) window.__letterReopen();
    });
  }

  if (replayAllBtn) {
    replayAllBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeMemories();
      if (window.__tulipControl && window.__tulipControl.restart) {
        window.__tulipControl.restart();
      } else if (window.__letterRestart) {
        window.__letterRestart();
      }
    });
  }

  if (openMemoriesTool) {
    openMemoriesTool.addEventListener("click", (e) => {
      e.stopPropagation();
      openMemories(0);
    });
  }

  window.addEventListener("keydown", (e) => {
    if (!isOpen) return;
    if (e.key === "ArrowRight" && activeIndex < MEMORIES.length - 1) {
      jumpToFrame(activeIndex + 1, true);
    } else if (e.key === "ArrowLeft" && activeIndex > 0) {
      jumpToFrame(activeIndex - 1, true);
    } else if (e.key === " ") {
      e.preventDefault();
      toggleVoice();
    }
  });

  memoryAudio.addEventListener("play", () => {
    if (!isOpen) {
      try {
        memoryAudio.pause();
        memoryAudio.currentTime = 0;
      } catch (_e) {}
      return;
    }
    updateVoiceButtonUI();
  });
  memoryAudio.addEventListener("pause", updateVoiceButtonUI);
  memoryAudio.addEventListener("loadedmetadata", () => {
    if (pendingSeekSec !== null) {
      try { memoryAudio.currentTime = pendingSeekSec; } catch (_e) {}
    }
  });
  memoryAudio.addEventListener("ended", () => {
    audioLive = false;
    pendingSeekSec = null;
    updateProgressBars(MEMORIES[MEMORIES.length - 1].end);
    syncFinaleWords(MEMORIES[MEMORIES.length - 1].end, true);
    updateVoiceButtonUI();
  });

  buildSlider();

  window.__tulipMemories = {
    open: openMemories,
    close: closeMemories,
    goTo: (idx) => jumpToFrame(idx, true),
    replay: replayMemories,
    isOpen: () => isOpen,
    count: MEMORIES.length,
  };

  // Optional quick preview query (?memories=1)
  const params = new URLSearchParams(window.location.search);
  if (params.get("memories") === "1") {
    setTimeout(() => {
      stage.classList.add("code-retired", "env-done");
      openMemories(0);
    }, 280);
  }
})();
