(() => {
  "use strict";

  const STORAGE_KEY = "novadha_portfolio_v2";
  const PORTFOLIO = window.NOVADHA_PORTFOLIO_DATA;

  const GRADIENT_PALETTE = [
    "linear-gradient(135deg, #0f766e 0%, #312e81 100%)",
    "linear-gradient(135deg, #2e1d5e 0%, #0f172a 100%)",
    "linear-gradient(135deg, #7f1d1d 0%, #1e1b4b 100%)",
    "linear-gradient(135deg, #4c1d95 0%, #831843 100%)",
    "linear-gradient(135deg, #1e3a8a 0%, #311042 100%)"
  ];

  const state = {
    songs: [],
    favorites: new Set(),
    filter: "all",
    search: "",
    sort: "newest",
    viewMode: "grid", // "grid" | "list"
    currentSongId: null,
    dockCollapsed: false,
    toastTimer: null
  };

  const el = {
    heroBgBlur: document.getElementById("hero-bg-blur"),
    artistPhoto: document.getElementById("artist-photo"),
    artistPhotoFallback: document.getElementById("artist-photo-fallback"),
    artistListeners: document.getElementById("artist-listeners"),
    artistBio: document.getElementById("artist-bio"),
    artistTags: document.getElementById("artist-tags"),
    artistSpotifyLink: document.getElementById("artist-spotify-link"),
    statTotalSongs: document.getElementById("stat-total-songs"),
    statTotalCollabs: document.getElementById("stat-total-collabs"),
    statFavorites: document.getElementById("stat-favorites"),
    featuredRelease: document.getElementById("featured-release"),
    embedSection: document.getElementById("spotify-embed-section"),
    embedContainer: document.getElementById("spotify-embed-container"),
    embedLabel: document.getElementById("embed-label"),
    btnCloseEmbed: document.getElementById("btn-close-embed"),
    btnToggleArtistEmbed: document.getElementById("btn-toggle-artist-embed"),
    btnPlayLatest: document.getElementById("btn-play-latest"),
    btnShufflePlay: document.getElementById("btn-shuffle-play"),
    songContainer: document.getElementById("song-container"),
    tracklistHeader: document.getElementById("tracklist-header"),
    emptyState: document.getElementById("empty-state"),
    searchInput: document.getElementById("search-input"),
    btnClearSearch: document.getElementById("btn-clear-search"),
    filterPills: document.querySelectorAll(".pill"),
    sortSelect: document.getElementById("sort-select"),
    btnViewGrid: document.getElementById("btn-view-grid"),
    btnViewList: document.getElementById("btn-view-list"),
    btnResetFilters: document.getElementById("btn-reset-filters"),
    collaboratorsGrid: document.getElementById("collaborators-grid"),
    // Player Dock
    playerDock: document.getElementById("player-dock"),
    playerNowLabel: document.getElementById("player-now-label"),
    playerEmbedSlot: document.getElementById("player-embed-slot"),
    btnPrev: document.getElementById("btn-prev"),
    btnNext: document.getElementById("btn-next"),
    playerFavBtn: document.getElementById("player-fav-btn"),
    playerSpotifyOpen: document.getElementById("player-spotify-open"),
    btnToggleDock: document.getElementById("btn-toggle-dock"),
    // Modal
    modalBackdrop: document.getElementById("modal-backdrop"),
    btnOpenModal: document.getElementById("btn-open-spotify-modal"),
    btnCloseModal: document.getElementById("btn-close-modal"),
    btnCancelAdd: document.getElementById("btn-cancel-add"),
    formAddSong: document.getElementById("form-add-song"),
    inputSpotifyUrl: document.getElementById("input-spotify-url"),
    btnFetchOembed: document.getElementById("btn-fetch-oembed"),
    inputTitle: document.getElementById("input-title"),
    inputArtists: document.getElementById("input-artists"),
    inputAlbum: document.getElementById("input-album"),
    inputDate: document.getElementById("input-date"),
    inputDuration: document.getElementById("input-duration"),
    inputRole: document.getElementById("input-role"),
    inputCoverUrl: document.getElementById("input-cover-url"),
    // Footer & Toast
    btnExportJson: document.getElementById("btn-export-json"),
    btnResetData: document.getElementById("btn-reset-data"),
    toast: document.getElementById("toast")
  };

  function parseSpotifyResource(url) {
    if (!url || typeof url !== "string") return null;
    const match = url.trim().match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|artist|playlist)\/([a-zA-Z0-9]+)/i);
    if (!match) return null;
    return { type: match[1].toLowerCase(), id: match[2] };
  }

  function buildMonogram(title) {
    const words = String(title || "N").trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return words[0].slice(0, 2).toUpperCase();
  }

  function parseDurationToSeconds(str) {
    if (!str) return 150;
    const match = str.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return 150;
    return Number(match[1]) * 60 + Number(match[2]);
  }

  function showToast(message) {
    clearTimeout(state.toastTimer);
    el.toast.textContent = message;
    el.toast.classList.remove("hidden");
    state.toastTimer = setTimeout(() => {
      el.toast.classList.add("hidden");
    }, 2600);
  }

  // Persistence
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.songs) && parsed.songs.length > 0) {
          const existingIds = new Set(parsed.songs.map((s) => s.id));
          const missing = PORTFOLIO.songs.filter((s) => !existingIds.has(s.id));
          state.songs = [...structuredClone(missing), ...parsed.songs];
        } else {
          state.songs = structuredClone(PORTFOLIO.songs);
        }
        state.favorites = new Set(Array.isArray(parsed.favorites) ? parsed.favorites : []);
        state.viewMode = parsed.viewMode === "list" ? "list" : "grid";
        return;
      }
    } catch (_) {}

    state.songs = structuredClone(PORTFOLIO.songs);
    state.favorites = new Set(["6uRdJetmLKLAHs11YHPWvd", "7gjb9Y4qJmVpeCwZILgPfD"]);
    state.viewMode = "grid";
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          songs: state.songs,
          favorites: Array.from(state.favorites),
          viewMode: state.viewMode
        })
      );
    } catch (_) {}
  }

  // Hero & Spotlight Rendering
  function renderArtistHero() {
    const artist = PORTFOLIO.artist;
    if (artist.profileImageUrl) {
      el.heroBgBlur.style.backgroundImage = `url("${artist.profileImageUrl}")`;
      el.artistPhoto.src = artist.profileImageUrl;
    }
    el.artistPhoto.addEventListener("error", () => {
      el.artistPhoto.classList.add("hidden");
      el.artistPhotoFallback.classList.remove("hidden");
    });

    el.artistListeners.textContent = artist.monthlyListeners;
    el.artistBio.textContent = artist.bio;
    el.artistSpotifyLink.href = artist.spotifyUrl;

    el.artistTags.innerHTML = "";
    artist.tags.forEach((tag) => {
      const span = document.createElement("span");
      span.className = "tag";
      span.textContent = tag;
      el.artistTags.appendChild(span);
    });
  }

  function renderFeaturedRelease() {
    const latest = state.songs[0];
    if (!latest) {
      el.featuredRelease.classList.add("hidden");
      return;
    }

    el.featuredRelease.innerHTML = "";

    const coverWrap = document.createElement("div");
    coverWrap.className = "featured-cover-wrap";
    coverWrap.style.background = latest.gradient || GRADIENT_PALETTE[0];
    if (latest.coverUrl) {
      const img = document.createElement("img");
      img.src = latest.coverUrl;
      img.alt = `Sampul album ${latest.title}`;
      img.referrerPolicy = "no-referrer";
      img.addEventListener("error", () => {
        img.remove();
        coverWrap.textContent = latest.monogram || buildMonogram(latest.title);
      });
      coverWrap.appendChild(img);
    } else {
      coverWrap.textContent = latest.monogram || buildMonogram(latest.title);
    }

    const info = document.createElement("div");
    const kicker = document.createElement("div");
    kicker.className = "featured-kicker";
    kicker.innerHTML = '<span class="live-dot"></span><span>Rilisan Terbaru di Spotify</span>';

    const title = document.createElement("h2");
    title.className = "featured-title";
    title.textContent = latest.title;

    const meta = document.createElement("div");
    meta.className = "featured-meta";
    meta.textContent = `${latest.artists} • ${latest.releaseType} • ${latest.releaseDateLabel || latest.releaseDate} • ${latest.durationLabel}`;

    info.append(kicker, title, meta);

    const actions = document.createElement("div");
    actions.className = "featured-actions";

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "btn btn-spotify";
    playBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5v14l11-7z"/></svg><span>Putar Sekarang</span>';
    playBtn.addEventListener("click", () => playSong(latest.id));

    const albumBtn = document.createElement("a");
    albumBtn.className = "btn btn-ghost";
    albumBtn.href = latest.albumUrl || latest.spotifyUrl;
    albumBtn.target = "_blank";
    albumBtn.rel = "noopener noreferrer";
    albumBtn.textContent = "Lihat Album ↗";

    actions.append(playBtn, albumBtn);
    el.featuredRelease.append(coverWrap, info, actions);
  }

  // Filtering & Sorting
  function getVisibleSongs() {
    const q = state.search.trim().toLowerCase();
    const normalize = (str) =>
      String(str || "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .replace(/\s+/g, " ")
        .trim();

    const filtered = state.songs.filter((song) => {
      if (state.filter === "lead" && song.role !== "lead") return false;
      if (state.filter === "collab" && song.role !== "collab") return false;
      if (state.filter === "2026" && Number(song.year) !== 2026) return false;
      if (state.filter === "2025" && Number(song.year) !== 2025) return false;
      if (state.filter === "favorites" && !state.favorites.has(song.id)) return false;

      if (q) {
        const haystack = normalize([
          song.title,
          song.artists,
          song.album,
          song.releaseDate,
          song.releaseDateLabel,
          song.copyright
        ].join(" "));
        const tokens = normalize(q).split(" ").filter(Boolean);
        if (!tokens.every((token) => haystack.includes(token))) return false;
      }
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (state.sort === "newest") {
        return String(b.releaseDate).localeCompare(String(a.releaseDate));
      }
      if (state.sort === "oldest") {
        return String(a.releaseDate).localeCompare(String(b.releaseDate));
      }
      if (state.sort === "popular") {
        return (b.playsCount || 0) - (a.playsCount || 0);
      }
      if (state.sort === "title-asc") {
        return a.title.localeCompare(b.title, "id", { sensitivity: "base" });
      }
      if (state.sort === "duration-desc") {
        return (b.durationSeconds || 0) - (a.durationSeconds || 0);
      }
      return 0;
    });

    return sorted;
  }

  // SVG Icon Builder
  function createSvgIcon(type) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");

    if (type === "play") {
      svg.setAttribute("fill", "currentColor");
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", "M8 5v14l11-7z");
      svg.appendChild(p);
    } else if (type === "heart") {
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z");
      svg.appendChild(p);
    } else if (type === "heart-filled") {
      svg.setAttribute("fill", "currentColor");
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z");
      svg.appendChild(p);
    } else if (type === "external") {
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3");
      svg.appendChild(p);
    }
    return svg;
  }

  function createCoverElement(song, className, fallbackIdx) {
    const wrap = document.createElement("div");
    wrap.className = className;
    wrap.style.background = song.gradient || GRADIENT_PALETTE[fallbackIdx % GRADIENT_PALETTE.length];

    if (song.coverUrl) {
      const img = document.createElement("img");
      img.className = className === "card-art-wrap" ? "card-art-img" : "cover-thumb-img";
      img.src = song.coverUrl;
      img.alt = `Cover ${song.title}`;
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      img.addEventListener("error", () => {
        img.remove();
        wrap.appendChild(document.createTextNode(song.monogram || buildMonogram(song.title)));
      });
      wrap.appendChild(img);
    } else {
      wrap.textContent = song.monogram || buildMonogram(song.title);
    }
    return wrap;
  }

  function createActionButtons(song) {
    const wrap = document.createElement("div");
    wrap.className = "song-actions";

    const isFav = state.favorites.has(song.id);
    const favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.className = `btn-icon ${isFav ? "is-fav" : ""}`;
    favBtn.title = isFav ? "Hapus dari Favorit" : "Tambah ke Favorit";
    favBtn.appendChild(createSvgIcon(isFav ? "heart-filled" : "heart"));
    favBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFavorite(song.id);
    });
    wrap.appendChild(favBtn);

    if (song.spotifyUrl) {
      const openLink = document.createElement("a");
      openLink.className = "btn-icon";
      openLink.href = song.spotifyUrl;
      openLink.target = "_blank";
      openLink.rel = "noopener noreferrer";
      openLink.title = "Buka di Spotify";
      openLink.appendChild(createSvgIcon("external"));
      openLink.addEventListener("click", (e) => e.stopPropagation());
      wrap.appendChild(openLink);
    }

    return wrap;
  }

  function renderSongs() {
    const visible = getVisibleSongs();
    el.songContainer.innerHTML = "";

    const isGrid = state.viewMode === "grid";
    el.songContainer.className = isGrid ? "song-grid" : "song-list";
    el.tracklistHeader.classList.toggle("hidden", isGrid || visible.length === 0);
    el.emptyState.classList.toggle("hidden", visible.length > 0);

    el.btnViewGrid.classList.toggle("active", isGrid);
    el.btnViewList.classList.toggle("active", !isGrid);

    visible.forEach((song, idx) => {
      const isActive = state.currentSongId === song.id;

      if (isGrid) {
        const card = document.createElement("article");
        card.className = `song-card ${isActive ? "is-active" : ""}`;
        card.addEventListener("click", () => playSong(song.id));

        const art = createCoverElement(song, "card-art-wrap", idx);

        const typeChip = document.createElement("span");
        typeChip.className = "card-type-chip";
        typeChip.textContent = song.releaseType;
        art.appendChild(typeChip);

        if (song.playsLabel) {
          const playsChip = document.createElement("span");
          playsChip.className = "card-plays-chip";
          playsChip.textContent = song.playsLabel;
          art.appendChild(playsChip);
        }

        const fab = document.createElement("button");
        fab.type = "button";
        fab.className = "card-play-fab";
        fab.title = `Putar ${song.title}`;
        fab.appendChild(createSvgIcon("play"));
        fab.addEventListener("click", (e) => {
          e.stopPropagation();
          playSong(song.id);
        });
        art.appendChild(fab);

        const meta = document.createElement("div");
        meta.className = "card-meta";

        const titleEl = document.createElement("div");
        titleEl.className = "song-title";
        titleEl.textContent = song.title;

        const artistsEl = document.createElement("div");
        artistsEl.className = "song-artists";
        artistsEl.textContent = song.artists;

        const dateEl = document.createElement("div");
        dateEl.className = "song-date";
        dateEl.textContent = `${song.album} • ${song.releaseDateLabel || song.releaseDate}`;

        meta.append(titleEl, artistsEl, dateEl);

        const footer = document.createElement("div");
        footer.className = "card-footer";
        const dur = document.createElement("span");
        dur.textContent = song.durationLabel || "—";
        footer.append(dur, createActionButtons(song));

        card.append(art, meta, footer);
        el.songContainer.appendChild(card);
        return;
      }

      // List Row
      const row = document.createElement("div");
      row.className = `song-row ${isActive ? "is-active" : ""}`;
      row.addEventListener("click", () => playSong(song.id));

      const indexWrap = document.createElement("div");
      indexWrap.className = "song-index-wrap";

      const indexNum = document.createElement("span");
      indexNum.className = "row-index-num";
      indexNum.textContent = String(idx + 1);

      const playIcon = document.createElement("span");
      playIcon.className = "row-play-icon";
      playIcon.appendChild(createSvgIcon("play"));

      const eq = document.createElement("span");
      eq.className = "eq-bars";
      eq.innerHTML = "<span></span><span></span><span></span>";

      indexWrap.append(indexNum, playIcon, eq);

      const main = document.createElement("div");
      main.className = "song-main";
      const thumb = createCoverElement(song, "cover-thumb", idx);

      const titles = document.createElement("div");
      titles.className = "song-titles";

      const titleLine = document.createElement("div");
      titleLine.className = "song-title-line";
      const titleText = document.createElement("span");
      titleText.className = "song-title";
      titleText.textContent = song.title;
      const badge = document.createElement("span");
      badge.className = "badge-type";
      badge.textContent = song.releaseType;
      titleLine.append(titleText, badge);

      const artistsText = document.createElement("div");
      artistsText.className = "song-artists";
      artistsText.textContent = song.playsCount
        ? `${song.artists} • ${song.playsLabel}`
        : song.artists;

      titles.append(titleLine, artistsText);
      main.append(thumb, titles);

      const albumCol = document.createElement("div");
      albumCol.className = "song-album";
      albumCol.textContent = song.album;

      const dateCol = document.createElement("div");
      dateCol.className = "song-date";
      dateCol.textContent = song.releaseDateLabel || song.releaseDate;

      const actionsCol = createActionButtons(song);

      const durCol = document.createElement("div");
      durCol.className = "song-duration";
      durCol.textContent = song.durationLabel || "—";

      row.append(indexWrap, main, albumCol, dateCol, actionsCol, durCol);
      el.songContainer.appendChild(row);
    });

    updateStats();
  }

  function renderCollaborators() {
    el.collaboratorsGrid.innerHTML = "";
    PORTFOLIO.collaborators.forEach((c) => {
      const card = document.createElement("div");
      card.className = "collab-card";

      const filterBtn = document.createElement("button");
      filterBtn.type = "button";
      filterBtn.className = "collab-filter-btn";
      filterBtn.title = `Filter lagu bersama ${c.name}`;
      filterBtn.addEventListener("click", () => {
        state.filter = "all";
        updateFilterPills();
        state.search = c.name;
        el.searchInput.value = c.name;
        el.btnClearSearch.classList.remove("hidden");
        renderSongs();
        el.songContainer.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });

      const avatar = document.createElement("div");
      avatar.className = "collab-avatar";
      avatar.textContent = c.name.slice(0, 2).toUpperCase();

      const info = document.createElement("div");
      info.style.minWidth = "0";
      const name = document.createElement("div");
      name.className = "collab-name";
      name.textContent = c.name;
      const role = document.createElement("div");
      role.className = "collab-role";
      role.textContent = c.role;
      info.append(name, role);
      filterBtn.append(avatar, info);

      const ext = document.createElement("a");
      ext.className = "btn-icon";
      ext.href = c.spotifyUrl;
      ext.target = "_blank";
      ext.rel = "noopener noreferrer";
      ext.title = `Profil Spotify ${c.name}`;
      ext.appendChild(createSvgIcon("external"));

      card.append(filterBtn, ext);
      el.collaboratorsGrid.appendChild(card);
    });
  }

  function updateStats() {
    const collabsCount = state.songs.filter((s) => s.role === "collab" || s.artists.includes(",")).length;
    el.statTotalSongs.textContent = String(state.songs.length);
    el.statTotalCollabs.textContent = String(collabsCount);
    el.statFavorites.textContent = String(state.favorites.size);
  }

  function updateFilterPills() {
    el.filterPills.forEach((pill) => {
      pill.classList.toggle("active", pill.dataset.filter === state.filter);
    });
  }

  // Playable Spotify Track Dock
  function getCurrentSong() {
    return state.songs.find((s) => s.id === state.currentSongId) || state.songs[0] || null;
  }

  function mountTrackInDock(song, autoplay = true) {
    if (!song) return;
    state.currentSongId = song.id;

    el.playerNowLabel.textContent = `Memutar: ${song.title} — ${song.artists}`;
    el.playerSpotifyOpen.href = song.spotifyUrl || PORTFOLIO.artist.spotifyUrl;

    const isFav = state.favorites.has(song.id);
    el.playerFavBtn.classList.toggle("is-fav", isFav);
    el.playerFavBtn.textContent = isFav ? "♥ Favorit" : "♡ Favorit";

    const parsed = parseSpotifyResource(song.spotifyUrl);
    el.playerEmbedSlot.innerHTML = "";
    if (parsed) {
      const iframe = document.createElement("iframe");
      const autoParam = autoplay ? "&autoplay=1" : "";
      iframe.src = `https://open.spotify.com/embed/${parsed.type}/${parsed.id}?utm_source=generator&theme=0${autoParam}`;
      iframe.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
      iframe.title = `Spotify Player - ${song.title}`;
      el.playerEmbedSlot.appendChild(iframe);
    }

    if (state.dockCollapsed) {
      state.dockCollapsed = false;
      el.playerDock.classList.remove("is-collapsed");
    }

    renderSongs();
  }

  function playSong(songId) {
    const song = state.songs.find((s) => s.id === songId);
    if (!song) return;
    mountTrackInDock(song, true);
  }

  function playRelative(offset) {
    const visible = getVisibleSongs();
    const list = visible.length > 0 ? visible : state.songs;
    if (list.length === 0) return;

    const currentIdx = list.findIndex((s) => s.id === state.currentSongId);
    const nextIdx = currentIdx === -1
      ? 0
      : (currentIdx + offset + list.length) % list.length;

    mountTrackInDock(list[nextIdx], true);
  }

  function toggleArtistEmbed() {
    const isHidden = el.embedSection.classList.contains("hidden");
    if (!isHidden) {
      el.embedSection.classList.add("hidden");
      el.embedContainer.innerHTML = "";
      return;
    }

    const parsed = parseSpotifyResource(PORTFOLIO.artist.spotifyUrl);
    if (!parsed) return;
    const iframe = document.createElement("iframe");
    iframe.src = `https://open.spotify.com/embed/${parsed.type}/${parsed.id}?utm_source=generator&theme=0`;
    iframe.height = "352";
    iframe.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
    iframe.loading = "lazy";

    el.embedContainer.innerHTML = "";
    el.embedContainer.appendChild(iframe);
    el.embedSection.classList.remove("hidden");
    el.embedSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function toggleFavorite(songId) {
    if (state.favorites.has(songId)) {
      state.favorites.delete(songId);
      showToast("Dihapus dari Favorit");
    } else {
      state.favorites.add(songId);
      showToast("Ditambahkan ke Favorit ♥");
    }
    saveState();

    const current = getCurrentSong();
    if (current && current.id === songId) {
      const isFav = state.favorites.has(songId);
      el.playerFavBtn.classList.toggle("is-fav", isFav);
      el.playerFavBtn.textContent = isFav ? "♥ Favorit" : "♡ Favorit";
    }
    renderSongs();
  }

  // Modal & oEmbed Helper
  function openModal() {
    el.modalBackdrop.classList.remove("hidden");
  }

  function closeModal() {
    el.modalBackdrop.classList.add("hidden");
  }

  async function fetchSpotifyOembed() {
    const url = el.inputSpotifyUrl.value.trim();
    if (!parseSpotifyResource(url)) {
      showToast("Masukkan URL Spotify track yang valid terlebih dahulu.");
      return;
    }

    el.btnFetchOembed.disabled = true;
    el.btnFetchOembed.textContent = "Memuat...";
    try {
      const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`);
      if (!res.ok) throw new Error("Gagal mengambil metadata");
      const data = await res.json();
      if (data.title && !el.inputTitle.value.trim()) {
        el.inputTitle.value = data.title;
      }
      if (data.thumbnail_url && !el.inputCoverUrl.value.trim()) {
        el.inputCoverUrl.value = data.thumbnail_url;
      }
      if (!el.inputArtists.value.trim()) {
        el.inputArtists.value = "novadha";
      }
      showToast("Judul & cover album resmi Spotify berhasil diambil!");
    } catch (_) {
      showToast("Tidak bisa mengambil oEmbed otomatis; isi manual saja.");
    } finally {
      el.btnFetchOembed.disabled = false;
      el.btnFetchOembed.textContent = "Ambil Info & Cover";
    }
  }

  function bindEvents() {
    el.searchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      el.btnClearSearch.classList.toggle("hidden", !state.search);
      renderSongs();
    });

    el.btnClearSearch.addEventListener("click", () => {
      state.search = "";
      el.searchInput.value = "";
      el.btnClearSearch.classList.add("hidden");
      renderSongs();
      el.searchInput.focus();
    });

    el.filterPills.forEach((pill) => {
      pill.addEventListener("click", () => {
        state.filter = pill.dataset.filter;
        updateFilterPills();
        renderSongs();
      });
    });

    el.sortSelect.addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderSongs();
    });

    el.btnViewGrid.addEventListener("click", () => {
      state.viewMode = "grid";
      saveState();
      renderSongs();
    });

    el.btnViewList.addEventListener("click", () => {
      state.viewMode = "list";
      saveState();
      renderSongs();
    });

    el.btnResetFilters.addEventListener("click", () => {
      state.filter = "all";
      state.search = "";
      el.searchInput.value = "";
      el.btnClearSearch.classList.add("hidden");
      updateFilterPills();
      renderSongs();
    });

    el.btnPlayLatest.addEventListener("click", () => {
      if (state.songs[0]) playSong(state.songs[0].id);
    });

    el.btnShufflePlay.addEventListener("click", () => {
      const visible = getVisibleSongs();
      if (visible.length === 0) return;
      const pick = visible[Math.floor(Math.random() * visible.length)];
      playSong(pick.id);
      showToast(`Putar acak: ${pick.title}`);
    });

    el.btnToggleArtistEmbed.addEventListener("click", toggleArtistEmbed);
    el.btnCloseEmbed.addEventListener("click", () => {
      el.embedSection.classList.add("hidden");
      el.embedContainer.innerHTML = "";
    });

    // Player Dock
    el.btnPrev.addEventListener("click", () => playRelative(-1));
    el.btnNext.addEventListener("click", () => playRelative(1));
    el.playerFavBtn.addEventListener("click", () => {
      const song = getCurrentSong();
      if (song) toggleFavorite(song.id);
    });
    el.btnToggleDock.addEventListener("click", () => {
      state.dockCollapsed = !state.dockCollapsed;
      el.playerDock.classList.toggle("is-collapsed", state.dockCollapsed);
    });

    // Modal
    el.btnOpenModal.addEventListener("click", openModal);
    el.btnCloseModal.addEventListener("click", closeModal);
    el.btnCancelAdd.addEventListener("click", closeModal);
    el.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === el.modalBackdrop) closeModal();
    });
    el.btnFetchOembed.addEventListener("click", fetchSpotifyOembed);

    el.formAddSong.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = el.inputTitle.value.trim();
      const artists = el.inputArtists.value.trim();
      if (!title || !artists) return;

      const spotifyUrl = el.inputSpotifyUrl.value.trim();
      const parsed = parseSpotifyResource(spotifyUrl);
      const dateRaw = el.inputDate.value.trim() || "2026-12-03";
      const yearMatch = dateRaw.match(/(20\d{2})/);
      const durLabel = el.inputDuration.value.trim() || "—";

      const newSong = {
        id: parsed ? parsed.id : `custom-${Date.now()}`,
        title,
        artists,
        role: el.inputRole.value === "collab" ? "collab" : "lead",
        releaseType: "Single",
        album: el.inputAlbum.value.trim() || "Single",
        releaseDate: dateRaw,
        releaseDateLabel: dateRaw,
        year: yearMatch ? Number(yearMatch[1]) : 2026,
        durationLabel: durLabel,
        durationSeconds: parseDurationToSeconds(durLabel),
        playsCount: null,
        playsLabel: "Custom",
        copyright: "© novadha",
        spotifyUrl,
        albumUrl: spotifyUrl,
        coverUrl: el.inputCoverUrl.value.trim(),
        gradient: GRADIENT_PALETTE[state.songs.length % GRADIENT_PALETTE.length],
        monogram: buildMonogram(title)
      };

      state.songs.unshift(newSong);
      saveState();
      renderFeaturedRelease();
      renderSongs();
      el.formAddSong.reset();
      closeModal();
      showToast(`"${title}" ditambahkan ke portofolio!`);
      if (parsed) {
        mountTrackInDock(newSong, true);
      }
    });

    // Footer
    el.btnExportJson.addEventListener("click", () => {
      const payload = JSON.stringify({
        artist: PORTFOLIO.artist,
        songs: state.songs
      }, null, 2);
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "novadha-portfolio.json";
      a.click();
      URL.revokeObjectURL(url);
      showToast("File novadha-portfolio.json diunduh.");
    });

    el.btnResetData.addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY);
      loadState();
      renderFeaturedRelease();
      renderSongs();
      if (state.songs[0]) {
        mountTrackInDock(state.songs[0], false);
      }
      showToast("Portofolio dikembalikan ke data awal Spotify.");
    });

    document.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (e.key === "/" && !typing) {
        e.preventDefault();
        el.searchInput.focus();
      } else if (e.key === "Escape") {
        closeModal();
      }
    });
  }

  function init() {
    loadState();
    renderArtistHero();
    renderFeaturedRelease();
    renderCollaborators();
    bindEvents();
    renderSongs();
    if (state.songs[0]) {
      mountTrackInDock(state.songs[0], false);
    }
  }

  init();
})();
