/* Zeikou — comms site logic
   - videos: /api/videos (RSS proxy) + /data/videos.json fallback
   - ONE permanent player shell that morphs full ⇄ mini:
     the iframe never moves in the DOM, so minimize/expand never restarts the song
*/
(() => {
  "use strict";

  const CHANNEL_URL = "https://www.youtube.com/@zeikouch";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const prefersReducedMotion = () => reduceMotion.matches;
  const grid = document.getElementById("video-grid");
  const feedNote = document.getElementById("feed-note");
  const playbackToggle = document.getElementById("playback-toggle");

  const root = document.getElementById("player-root");
  const backdrop = document.getElementById("player-backdrop");
  const stage = document.getElementById("ps-stage");
  const frameBox = document.getElementById("ps-frame");
  const thumb = document.getElementById("ps-thumb");
  const title = document.getElementById("ps-title");
  const miniTitle = document.getElementById("ps-mini-title");
  const miniMode = document.getElementById("ps-mini-mode");
  const miniInfo = document.getElementById("ps-mini-info");

  const psCur = document.getElementById("ps-cur");
  const psDur = document.getElementById("ps-dur");
  const psTrack = document.getElementById("ps-track");
  const psFill = document.getElementById("ps-fill");
  const psKnob = document.getElementById("ps-knob");

  /* ---------------- state ---------------- */
  let mode = localStorage.getItem("zeikou-mode") || "video";
  let category = localStorage.getItem("zeikou-category") || "covers";
  let shuffleOn = localStorage.getItem("zeikou-shuffle") === "1";
  let videos = [];
  let allVideos = [];
  let current = null;
  let player = null;
  let apiReady = false;
  let pendingId = null;
  let isPlaying = false;
  let shellBuilt = false;
  let duration = 0;
  let seekTimer = null;
  let dragging = false;

  /* ---------------- stars ---------------- */
  const stars = document.getElementById("stars");
  const starCount = Math.min(80, Math.floor(window.innerWidth / 14));
  for (let i = 0; i < starCount; i++) {
    const s = document.createElement("i");
    const size = Math.random() * 2.2 + 0.8;
    s.style.width = size + "px";
    s.style.height = size + "px";
    s.style.left = Math.random() * 100 + "%";
    s.style.top = Math.random() * 100 + "%";
    s.style.animationDelay = (Math.random() * 3).toFixed(2) + "s";
    s.style.animationDuration = (2.4 + Math.random() * 2.4).toFixed(2) + "s";
    if (Math.random() < 0.18) s.classList.add("star-pink");
    stars.appendChild(s);
  }

  /* ---------------- yt iframe api ----------------
     Do not load YouTube's widget on page load. The player is opt-in, so keep
     the initial page free of the iframe API and its compositor work. */
  let ytRequested = false;
  function requestYouTubeApi() {
    if (ytRequested || apiReady) return;
    ytRequested = true;
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    document.head.appendChild(tag);
  }
  window.onYouTubeIframeAPIReady = () => { apiReady = true; flushPending(); };

  function buildShell() {
    if (shellBuilt) return;
    shellBuilt = true;
    const holder = document.createElement("div");
    holder.id = "yt-player";
    frameBox.appendChild(holder);
  }

  function ensurePlayer(videoId) {
    if (!apiReady) {
      pendingId = videoId;
      requestYouTubeApi();
      return;
    }
    buildShell();
    if (player) {
      player.loadVideoById(videoId);
      player.playVideo();
      return;
    }
    player = new YT.Player("yt-player", {
      videoId,
      playerVars: { autoplay: 1, rel: 0, playsinline: 1, modestbranding: 1 },
      events: {
        onReady: (e) => { e.target.playVideo(); startSeekLoop(); },
        onStateChange: (e) => {
          isPlaying = e.data === YT.PlayerState.PLAYING;
          updatePlayIcons();
          syncCards();
          if (e.data === YT.PlayerState.ENDED) playNext();
          if (e.data === YT.PlayerState.PLAYING) duration = e.target.getDuration() || duration;
        },
      },
    });
  }
  function flushPending() {
    if (pendingId) { const id = pendingId; pendingId = null; ensurePlayer(id); }
  }

  /* ---------------- seek / progress ---------------- */
  function fmtTime(sec) {
    if (!sec || isNaN(sec) || sec < 0) sec = 0;
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function paintProgress(cur, dur) {
    const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
    psFill.style.width = pct + "%";
    psKnob.style.left = pct + "%";
    psCur.textContent = fmtTime(cur);
    psDur.textContent = fmtTime(dur);
  }

  function startSeekLoop() {
    if (seekTimer) return;
    seekTimer = setInterval(() => {
      if (!player || !player.getCurrentTime) return;
      if (dragging) return;
      try {
        const cur = player.getCurrentTime() || 0;
        duration = player.getDuration() || duration;
        paintProgress(cur, duration);
      } catch (e) { /* iframe not ready */ }
    }, 500);
  }

  /* drag / click to seek */
  function seekFromEvent(e) {
    const rect = psTrack.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const ratio = Math.min(1, Math.max(0, x / rect.width));
    return ratio;
  }
  function applySeek(ratio) {
    if (!duration) return;
    const t = ratio * duration;
    paintProgress(t, duration);
    if (player && player.seekTo) player.seekTo(t, true);
  }
  function onSeekStart(e) {
    if (!player) return;
    dragging = true;
    psTrack.classList.add("is-active");
    const move = (ev) => { applySeekPreview(seekFromEvent(ev)); };
    const up = (ev) => {
      dragging = false;
      psTrack.classList.remove("is-active");
      applySeek(seekFromEvent(ev.changedTouches ? ev.changedTouches[0] : ev));
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up);
  }
  function applySeekPreview(ratio) {
    if (!duration) return;
    paintProgress(ratio * duration, duration);
  }
  psTrack.addEventListener("pointerdown", onSeekStart);
  psTrack.addEventListener("touchstart", onSeekStart, { passive: true });

  /* ---------------- transport ---------------- */
  function updatePlayIcons() {
    [document.getElementById("ps-play"), document.getElementById("pm-play")].forEach((btn) => {
      if (!btn) return;
      const icon = btn.querySelector(".play-toggle path");
      if (icon) icon.setAttribute("d", isPlaying
        ? "M4 2h3v12H4zM9 2h3v12H9z"
        : "M5.2 3.05v9.9c0 .55.6.88 1.05.6l7.2-4.95a.72.72 0 0 0 0-1.2l-7.2-4.95a.72.72 0 0 0-1.05.6z");
      btn.setAttribute("aria-label", isPlaying ? "pause" : "play");
    });
  }

  function togglePlay() {
    if (!player) return;
    if (isPlaying) player.pauseVideo(); else player.playVideo();
  }

  function idx() { return videos.findIndex((v) => current && v.id === current.id); }

  function playNext() {
    if (!videos.length || !current) return;
    if (shuffleOn && videos.length > 1) {
      const pool = videos.filter((v) => v.id !== current.id);
      playVideo(pool[Math.floor(Math.random() * pool.length)]);
    } else {
      playVideo(videos[(idx() + 1) % videos.length]);
    }
  }
  function playPrev() {
    if (!videos.length || !current) return;
    if (player && player.getCurrentTime && player.getCurrentTime() > 4) {
      player.seekTo(0, true);
      return;
    }
    if (shuffleOn && videos.length > 1) {
      const pool = videos.filter((v) => v.id !== current.id);
      playVideo(pool[Math.floor(Math.random() * pool.length)]);
    } else {
      playVideo(videos[(idx() - 1 + videos.length) % videos.length]);
    }
  }

  function toggleShuffle() {
    shuffleOn = !shuffleOn;
    localStorage.setItem("zeikou-shuffle", shuffleOn ? "1" : "0");
    [document.getElementById("ps-shuffle")].forEach((b) => b && b.classList.toggle("is-active", shuffleOn));
  }
  const shuffleBtn = document.getElementById("ps-shuffle");
  if (shuffleBtn) shuffleBtn.classList.toggle("is-active", shuffleOn);

  /* ---------------- data ---------------- */
  function fmtDur(sec) {
    if (!sec) return "";
    const m = Math.floor(sec / 60), s = Math.round(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }
  function fmtDate(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  }
  function thumbCandidates(v) {
    const candidates = [];
    const local = (v.thumb || "").trim();
    if (local.startsWith("/assets/")) candidates.push(local);
    if (v.id) {
      candidates.push(`https://i.ytimg.com/vi/${v.id}/sddefault.jpg`);
      candidates.push(`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`);
    }
    return [...new Set(candidates)];
  }

  function localThumb(v) {
    return thumbCandidates(v)[0] || "";
  }

  function bindThumbFallback(img, video) {
    const candidates = thumbCandidates(video);
    let index = Math.max(0, candidates.indexOf(img.src));
    img.addEventListener("error", () => {
      index += 1;
      if (index < candidates.length) img.src = candidates[index];
    });
  }

  async function loadVideos() {
    let fallback = [];
    try {
      const r2 = await fetch("/data/videos.json", { cache: "default" });
      if (r2.ok) fallback = await r2.json();
    } catch (e) { /* ignore */ }
    const fb = {};
    (Array.isArray(fallback) ? fallback : []).forEach((v) => { fb[v.id] = v; });

    let data = null, live = false;
    try {
      const r = await fetch("/api/videos", { cache: "default" });
      if (r.ok) {
        const j = await r.json();
        live = !!j.live;
        data = j.videos || [];
      }
    } catch (e) { /* fallthrough */ }

    if (!Array.isArray(data) || !data.length) {
      data = fallback;
      feedNote.hidden = false;
    } else {
      data = data.map((v) => Object.assign({}, v, {
        duration: v.duration || (fb[v.id] && fb[v.id].duration) || null,
        thumb: (fb[v.id] && fb[v.id].thumb) || v.thumb,
      }));
      if (!live) feedNote.hidden = false;
    }
    allVideos = Array.isArray(data) ? data : [];
    applyCategory();
  }

  function applyCategory() {
    videos = allVideos.filter((v) => (v.category || "covers") === category);
    document.querySelectorAll("[data-category]").forEach((b) => {
      b.classList.toggle("is-on", b.dataset.category === category);
    });
    const hasCards = grid.querySelector(".vcard");
    if (!hasCards) { render(); return; }
    grid.classList.add("is-switching");
    window.setTimeout(() => {
      render();
      requestAnimationFrame(() => grid.classList.remove("is-switching"));
    }, 150);
  }

  function render() {
    grid.innerHTML = "";
    if (!videos.length) {
      grid.innerHTML = '<div class="grid-skeleton">nothing here yet. <a href="' + CHANNEL_URL + '" target="_blank" rel="noopener">open the channel</a></div>';
      return;
    }
    videos.forEach((v) => {
      const card = document.createElement("article");
      card.className = "vcard reveal in";
      card.dataset.videoId = v.id;
      card.setAttribute("role", "button");
      card.tabIndex = 0;
      card.classList.toggle("is-playing", !!(current && current.id === v.id));
      const icon = cardIcon(v);
      card.innerHTML = `
        <div class="vcard-thumb">
          <img src="${localThumb(v)}" alt="" loading="lazy"/>
          <div class="vcard-play"><span>${icon}</span></div>
        </div>
        <div class="vcard-body">
          <p class="vcard-title">${escapeHtml(v.title)}</p>
          <div class="vcard-meta">
            ${v.duration ? `<span>${fmtDur(v.duration)}</span>` : ""}
            ${v.views ? `<span>${v.views.toLocaleString()} plays</span>` : ""}
            ${v.published ? `<span>${fmtDate(v.published)}</span>` : ""}
          </div>
        </div>`;
      const thumb = card.querySelector(".vcard-thumb img");
      if (thumb) bindThumbFallback(thumb, v);
      const open = () => playVideo(v, "full", card);
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
      grid.appendChild(card);
    });
  }

  function cardIcon(v) {
    if (current && current.id === v.id) return isPlaying ? "❚❚" : "▶";
    return mode === "audio" ? "♪" : "▶";
  }

  /* Repaint only what changed. render() wipes grid.innerHTML and rebuilds every
     card, so a play or a stop looked like the page had reloaded: thumbnails
     blinked and the reveal transition replayed on cards that never moved. */
  function syncCards() {
    grid.querySelectorAll(".vcard[data-video-id]").forEach((card) => {
      const v = videos.find((x) => x.id === card.dataset.videoId);
      if (!v) return;
      card.classList.toggle("is-playing", !!(current && current.id === v.id));
      const glyph = card.querySelector(".vcard-play span");
      if (glyph) glyph.textContent = cardIcon(v);
    });
  }

  /* The box the shell should grow out of, or shrink back into. Null when that
     card is not on screen, which is the cue to fade in place instead. */
  function cardRectFor(v) {
    if (!v) return null;
    const el = grid.querySelector('.vcard[data-video-id="' + CSS.escape(v.id) + '"] .vcard-thumb');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > window.innerHeight) return null;
    return r;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------------- player shell (full ⇄ mini) ----------------
     FLIP morph: measure the settled box, apply the destination layout, then
     animate the exact inverse geometry. This avoids height:auto/keyframe
     overshoot and keeps the iframe mounted in the same DOM node. */
  function paintState(state) {
    root.dataset.state = state;
    root.hidden = state === "closed";
    document.body.classList.toggle("has-player", state !== "closed");
    document.body.classList.toggle("has-mini", state === "mini");
    document.body.classList.toggle("player-full", state === "full");
    const inFull = state === "full";
    const inMini = state === "mini";
    document.getElementById("ps-minimize").classList.toggle("is-disabled", !inFull);
    document.getElementById("ps-maximize").classList.toggle("is-disabled", !inMini);
  }

  const MORPH_EASE = "cubic-bezier(.22,.61,.36,1)";

  function baseTransform(state) {
    return state === "full" ? "translate(-50%, -50%)" : "translate(0, 0)";
  }

  function clearMorph(shell, animation) {
    if (shell.getAnimations().includes(animation)) animation.cancel();
    shell.style.transform = "";
    shell.style.transition = "";
    shell.style.transformOrigin = "";
    shell.style.opacity = "";
  }

  function inverseOf(from, to, base) {
    const sx = to.width ? from.width / to.width : 1;
    const sy = to.height ? from.height / to.height : 1;
    return base + " translate(" + (from.left - to.left) + "px, " + (from.top - to.top) + "px)" +
           " scale(" + sx + ", " + sy + ")";
  }

  function setState(state, origin) {
    const previous = root.dataset.state;
    const shell = root.querySelector(".player-shell");
    const docked = previous === "full" || previous === "mini";

    /* Opening: grow out of the card that was clicked rather than cutting in. */
    if (shell && !docked && state === "full" && origin && !prefersReducedMotion()) {
      shell.getAnimations().forEach((a) => a.cancel());
      shell.style.transition = "none";
      shell.style.transformOrigin = "0 0";
      paintState(state);
      const to = shell.getBoundingClientRect();
      const base = baseTransform(state);
      const start = inverseOf(origin, to, base);
      shell.style.transform = start;
      const animation = shell.animate(
        [{ transform: start, opacity: 0.35 }, { transform: base, opacity: 1 }],
        { duration: 460, easing: MORPH_EASE, fill: "forwards" },
      );
      animation.finished.catch(() => {}).finally(() => clearMorph(shell, animation));
      return;
    }

    const canMorph = shell && docked && (state === "full" || state === "mini") &&
      previous !== state && !prefersReducedMotion();
    if (!canMorph) {
      paintState(state);
      return;
    }

    const from = shell.getBoundingClientRect();
    shell.getAnimations().forEach((animation) => animation.cancel());
    shell.style.transition = "none";
    shell.style.transformOrigin = "0 0";
    paintState(state);
    const to = shell.getBoundingClientRect();
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    const sx = to.width ? from.width / to.width : 1;
    const sy = to.height ? from.height / to.height : 1;
    const base = baseTransform(state);
    const startTransform = `${base} translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
    const endTransform = base;
    shell.style.transform = startTransform;
    const animation = shell.animate(
      [{ transform: startTransform }, { transform: endTransform }],
      { duration: 520, easing: "cubic-bezier(.22,.61,.36,1)", fill: "forwards" },
    );
    animation.finished.catch(() => {}).finally(() => clearMorph(shell, animation));
  }

  /* Closing: shrink back into the card it came from, or fade down in place when
     that card is gone. paintState("closed") only runs after the shell has
     finished moving, so the overlay never snaps out from under the pointer. */
  function closePlayer(target) {
    const shell = root.querySelector(".player-shell");
    const previous = root.dataset.state;
    if (!shell || previous === "closed" || prefersReducedMotion()) {
      paintState("closed");
      return;
    }
    const from = shell.getBoundingClientRect();
    const base = baseTransform(previous);
    shell.getAnimations().forEach((a) => a.cancel());
    shell.style.transition = "none";
    shell.style.transformOrigin = "0 0";
    root.classList.add("is-closing");

    const end = target ? inverseOf(target, from, base) : base + " scale(.94)";
    const animation = shell.animate(
      [{ transform: base, opacity: 1 }, { transform: end, opacity: 0 }],
      { duration: 340, easing: "cubic-bezier(.4,0,.7,.3)", fill: "forwards" },
    );
    animation.finished.catch(() => {}).finally(() => {
      root.classList.remove("is-closing");
      paintState("closed");
      clearMorph(shell, animation);
    });
  }

  function applyVideoUI(v) {
    title.textContent = v.title;
    miniTitle.textContent = v.title;
    thumb.src = localThumb(v);
    thumb.alt = v.title;
    duration = v.duration || 0;
    paintProgress(0, duration);
    document.title = `▶ ${v.title}`;
  }

  function playVideo(v, state, originEl) {
    const sameVideo = current && current.id === v.id;
    const source = originEl ? originEl.querySelector(".vcard-thumb") : null;
    const originRect = source ? source.getBoundingClientRect() : null;
    current = v;
    applyVideoUI(v);
    if (!sameVideo) ensurePlayer(v.id);
    const newState = state || (root.dataset.state === "mini" ? "mini" : "full");
    setState(newState, originRect);
    syncCards();
  }

  function minimize() { if (current && root.dataset.state === "full") setState("mini"); }
  function expand() { if (current && root.dataset.state === "mini") setState("full"); }

  function stopAll() {
    const target = cardRectFor(current);
    if (player && player.stopVideo) player.stopVideo();
    isPlaying = false;
    current = null;
    closePlayer(target);
    updatePlayIcons();
    document.title = "Zeikou · vocal covers & mixing";
    syncCards();
  }

  /* ---------------- wiring ---------------- */
  document.getElementById("ps-minimize").addEventListener("click", minimize);
  document.getElementById("ps-maximize").addEventListener("click", expand);
  document.getElementById("ps-close").addEventListener("click", stopAll);
  document.getElementById("ps-play").addEventListener("click", togglePlay);
  document.getElementById("ps-prev").addEventListener("click", playPrev);
  document.getElementById("ps-next").addEventListener("click", playNext);
  document.getElementById("ps-shuffle").addEventListener("click", toggleShuffle);
  document.getElementById("pm-play").addEventListener("click", togglePlay);
  document.getElementById("pm-next").addEventListener("click", playNext);
  miniInfo.addEventListener("click", expand);
  /* Tapping the mini player anywhere expands it. The transport buttons sit
     inside the same bar, so they have to keep their own clicks. */
  const miniHit = document.getElementById("ps-mini-hit");
  if (miniHit) miniHit.addEventListener("click", expand);
  document.querySelector(".ps-minibar").addEventListener("click", (e) => {
    if (e.target.closest(".ps-mini-controls")) return;
    expand();
  });
  backdrop.addEventListener("click", minimize);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && root.dataset.state === "full") minimize();
  });

  /* ---------------- modes ---------------- */
  function applyModeUI() {
    const audio = mode === "audio";
    stage.classList.toggle("audio-mode", audio);
    miniMode.textContent = audio ? "audio only" : "video";
    if (playbackToggle) {
      playbackToggle.dataset.mode = audio ? "audio" : "video";
      playbackToggle.setAttribute("aria-pressed", String(audio));
      playbackToggle.setAttribute("aria-label", audio ? "switch to video" : "switch to audio only");
      playbackToggle.title = audio ? "switch to video" : "switch to audio only";
    }
    document.querySelectorAll(".mode-toggle").forEach((g) => {
      g.querySelectorAll(".chip").forEach((c) => {
        const m = c.dataset.mode || c.dataset.pmode;
        c.classList.toggle("is-on", m === mode);
      });
    });
  }
  if (playbackToggle) playbackToggle.addEventListener("click", () => {
    mode = mode === "audio" ? "video" : "audio";
    localStorage.setItem("zeikou-mode", mode);
    applyModeUI();
    syncCards();
  });
  document.querySelectorAll("[data-category]").forEach((b) => {
    b.addEventListener("click", () => {
      category = b.dataset.category;
      localStorage.setItem("zeikou-category", category);
      applyCategory();
    });
  });

  document.querySelectorAll(".mode-toggle").forEach((g) => {
    g.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      const m = btn.dataset.mode || btn.dataset.pmode;
      if (m === mode) return;
      mode = m;
      localStorage.setItem("zeikou-mode", mode);
      applyModeUI();
      syncCards();
    });
  });

  /* ---------------- request form ---------------- */
  const form = document.getElementById("request-form");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const get = (k) => (fd.get(k) || "").toString().trim();
    const subject = `[mix request] from ${get("name") || "anonymous"}`;
    const body = [
      `name: ${get("name")}`,
      `contact: ${get("contact")}`,
      `deadline: ${get("deadline") || "flexible"}`,
      `references: ${get("refs") || "-"}`,
      ``,
      `brief:`,
      get("brief"),
      ``,
      `(sent from the zeikou site)`
    ].join("\n");
    window.location.href = `mailto:zeikou.uta@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });

  /* ---------------- request dialog ----------------
     Openers carry data-open-request="open" or "toggle"; anything with
     data-close-request dismisses. Escape is handled in the capture phase and
     stops there while the dialog is up, so it never also reaches the player's
     own Escape handler. */
  const reqRoot = document.getElementById("request-modal");
  const reqCard = reqRoot ? reqRoot.querySelector(".req-card") : null;
  let reqOpen = false;
  let lastFocus = null;

  function paintRequest(animate) {
    if (!reqRoot) return;
    reqRoot.hidden = !reqOpen;
    reqRoot.dataset.open = reqOpen ? "1" : "0";
    document.body.classList.toggle("has-dialog", reqOpen);
    reqRoot.style.animation = "none";
    if (reqCard) reqCard.style.animation = "none";
    if (!reqOpen || !animate || prefersReducedMotion()) return;
    void reqRoot.offsetWidth;
    reqRoot.style.animation = "modal-fade .28s ease";
    if (reqCard) reqCard.style.animation = "modal-rise .5s cubic-bezier(.16,1,.3,1)";
  }

  function openRequest() {
    if (reqOpen) return;
    lastFocus = document.activeElement;
    reqOpen = true;
    paintRequest(true);
    const first = reqRoot && reqRoot.querySelector("input, textarea");
    if (first) first.focus({ preventScroll: true });
  }
  function closeRequest() {
    if (!reqOpen) return;
    reqOpen = false;
    paintRequest(true);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }

  document.addEventListener("click", (e) => {
    const opener = e.target.closest("[data-open-request]");
    if (opener) {
      e.preventDefault();
      if (opener.getAttribute("data-open-request") === "toggle" && reqOpen) closeRequest();
      else openRequest();
      return;
    }
    if (e.target.closest("[data-close-request]")) { e.preventDefault(); closeRequest(); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && reqOpen) { e.stopPropagation(); closeRequest(); }
  }, true);
  paintRequest(false);

  /* ---------------- faq accordion ----------------
     One panel open at a time. The details stay open and data-open drives the
     CSS, so the height tween runs on grid-template-rows with no measuring.
     gsap only adds a ping-pong accent and every tween lands back on the
     resting value, so the panel reads correctly with or without it. */
  const faqRoot = document.getElementById("faq-list");
  if (faqRoot) {
    const items = Array.prototype.slice.call(faqRoot.querySelectorAll(".faq-item"));
    items.forEach((d) => {
      d.open = true;
      d.dataset.open = "false";
      const summary = d.querySelector("summary");
      if (summary) summary.setAttribute("aria-expanded", "false");
    });

    const paintFaq = (d, open) => {
      d.open = true;
      d.dataset.open = open ? "true" : "false";
      const summary = d.querySelector("summary");
      if (summary) summary.setAttribute("aria-expanded", open ? "true" : "false");
      const g = window.gsap;
      if (!open || !g || prefersReducedMotion()) return;
      const label = d.querySelector(".faq-label");
      const rail = d.querySelector(".faq-rail");
      if (label) g.to(label, { x: 5, duration: 0.22, repeat: 1, yoyo: true, ease: "sine.inOut", overwrite: true });
      if (rail) g.to(rail, { opacity: 0.45, duration: 0.28, repeat: 1, yoyo: true, ease: "sine.inOut", overwrite: true });
    };

    faqRoot.addEventListener("click", (e) => {
      const summary = e.target.closest("summary");
      if (!summary || !faqRoot.contains(summary)) return;
      e.preventDefault();
      const d = summary.closest(".faq-item");
      if (!d) return;
      const willOpen = d.dataset.open !== "true";
      items.forEach((o) => { if (o !== d && o.dataset.open === "true") paintFaq(o, false); });
      paintFaq(d, willOpen);
    });
  }

  /* ---------------- scroll reveal ---------------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach((el, i) => {
    el.style.transitionDelay = (i % 3) * 60 + "ms";
    io.observe(el);
  });

  /* ---------------- cursor glow ----------------
     Animate only while the pointer is moving. A permanent RAF here used to
     consume a frame budget even when the glow was invisible on touch devices. */
  const glow = document.createElement("div");
  glow.className = "cursor-glow";
  document.body.appendChild(glow);
  let gx = -500, gy = -500, tx = -500, ty = -500;
  let glowRaf = 0;
  let glowActive = false;
  const animateGlow = () => {
    gx += (tx - gx) * 0.12;
    gy += (ty - gy) * 0.12;
    glow.style.transform = `translate(${gx - 160}px, ${gy - 160}px)`;
    const settled = Math.abs(tx - gx) < 0.5 && Math.abs(ty - gy) < 0.5;
    if (!settled && !document.hidden && !document.body.classList.contains("player-full")) {
      glowRaf = requestAnimationFrame(animateGlow);
    } else {
      glowRaf = 0;
      glowActive = false;
    }
  };
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    tx = e.clientX; ty = e.clientY;
    if (!glowActive && !document.hidden && !document.body.classList.contains("player-full")) {
      glowActive = true;
      if (!glowRaf) glowRaf = requestAnimationFrame(animateGlow);
    }
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && glowRaf) cancelAnimationFrame(glowRaf);
    glowRaf = 0;
    glowActive = false;
  });

  /* ---------------- hero parallax ---------------- */
  const heroAvatar = document.querySelector(".hero-avatar-wrap");
  window.addEventListener("scroll", () => {
    if (!heroAvatar) return;
    const y = window.scrollY;
    if (y < 700) heroAvatar.style.translate = `0 ${y * 0.12}px`;
  }, { passive: true });

  applyModeUI();
  loadVideos();
})();
