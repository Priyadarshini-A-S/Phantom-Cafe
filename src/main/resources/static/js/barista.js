/* Coffee Barista: brewing by mood (Bean) and by song (Tempo).
 * Endpoints (unchanged):
 *   POST /coffee/nickname {mood, story}            -> {nickname}   (story never stored)
 *   GET  /coffee?mood&temperature&nickname         -> plain text    (saved, id in X-Recommendation-Id)
 *   GET  /api/music/search?q=                      -> [track]
 *   POST /coffee/song {song, trackId, provider, temperature} -> {id, nickname, recommendation, track}
 */
(() => {
    "use strict";
    const CB = window.CB;
    const {
        MOODS, TEMPS, BARISTA_LINES, SPILL_COPY, FACTS,
        $, reducedMotion, escapeHtml, moodLabel, tempInfo, localNickname, tintOf, cupFace, recipeHtml, pick
    } = CB;
    const { say, rooms, brewScene } = CB.ui;

    const BEAN_THOUGHTS = [
        "Hmm… a pinch of cardamom? Yes. Definitely yes.",
        "Don't tell anyone, but I talk to the espresso machine.",
        "Frothing with feeling…",
        "Good coffee can't be rushed. Neither can ghosts.",
        "I'm adding a little extra love. It's free."
    ];
    const TEMPO_THOUGHTS = [
        "This song has main-character energy. Definitely needs a caramel latte.",
        "A little chaotic, a little sweet. Sounds like a mocha to me.",
        "This beat deserves something bold.",
        "Music tastes better with coffee. Scientifically? Don't ask.",
        "Nodding along… and tamping the espresso in time."
    ];
    const TEMPO_LINES = [
        "Drop the song that's living rent-free in your head. I'll turn its vibe into a cup.",
        "Your music taste, but make it coffee.",
        "Tell me the beat. I'll bring the brew."
    ];
    const SONG_EXAMPLES = [
        "Kesariya Arijit Singh",
        "Espresso Sabrina Carpenter",
        "Blinding Lights The Weeknd",
        "Naatu Naatu",
        "Clair de Lune Debussy"
    ];

    const state = {
        mood: null, temp: "any", songTemp: "any",
        track: null, suggestions: [], activeSuggestion: -1, searchTimer: null, searchSeq: 0,
        busy: false
    };

    // ------------------------------------------------------------ views inside a room
    function showView(prefix, which) {
        const form = $(`${prefix}Form`);
        form.hidden = which !== "form";
        $(`${prefix}Brewing`).hidden = which !== "brewing";
        $(`${prefix}Result`).hidden = which !== "result";
        const content = form.closest(".room-content");
        if (content) content.scrollTop = 0;
    }

    // ------------------------------------------------------------ mood form
    function renderMoods() {
        $("moodGrid").innerHTML = MOODS.map((m) => `
            <label class="mood-card" style="--tint:${tintOf(m.key)}">
                <input type="radio" name="mood" value="${escapeHtml(m.key)}" class="sr-only">
                <span class="mood-face">${cupFace(m.key)}</span>
                <span class="mood-name">${escapeHtml(m.label)}</span>
                <span class="mood-desc">${escapeHtml(m.desc)}</span>
            </label>`).join("");
        $("moodGrid").addEventListener("change", (e) => {
            if (e.target.name === "mood") selectMood(e.target.value);
        });
    }

    function renderTemps() {
        const pills = (name, current) => TEMPS.map((t) => `
            <label class="pill">
                <input type="radio" name="${name}" value="${t.value}" class="sr-only" ${t.value === current ? "checked" : ""}>
                <span>${escapeHtml(t.label)}</span>
            </label>`).join("");
        $("tempRow").innerHTML = pills("temperature", state.temp);
        $("songTempRow").innerHTML = pills("songTemperature", state.songTemp);
        $("tempRow").addEventListener("change", (e) => { if (e.target.name === "temperature") state.temp = e.target.value; });
        $("songTempRow").addEventListener("change", (e) => { if (e.target.name === "songTemperature") state.songTemp = e.target.value; });
    }

    function selectMood(key) {
        state.mood = key;
        $("moodHint").textContent = "";
        say($("beanSays"), BARISTA_LINES[key] || BARISTA_LINES.idle);
        configureSpill(key);
    }

    function configureSpill(mood) {
        const heavy = ["stressed", "anxious", "sad"].includes(mood);
        const copy = heavy ? SPILL_COPY.heavy : SPILL_COPY.light;
        $("spillTitle").textContent = copy.title;
        $("spillSub").textContent = copy.sub;
        $("spill").hidden = false;
        $("spill").classList.toggle("spill--heavy", heavy);
        setSpillOpen(mood === "stressed" || ($("story").value.trim() !== "" && !$("spillBox").hidden));
    }

    function setSpillOpen(open) {
        $("spillBox").hidden = !open;
        $("spillToggle").hidden = open;
        $("spillToggle").setAttribute("aria-expanded", String(open));
    }

    // ------------------------------------------------------------ song search + turntable
    function renderExamples() {
        $("songExamples").innerHTML = SONG_EXAMPLES
            .map((s) => `<button type="button" class="chip-btn" data-song="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join("");
        $("songExamples").addEventListener("click", (e) => {
            const b = e.target.closest("[data-song]");
            if (!b) return;
            $("songInput").value = b.dataset.song;
            clearTrack();
            searchSongs(b.dataset.song, true);
        });
    }

    function onSongInput() {
        clearTrack();
        clearTimeout(state.searchTimer);
        const q = $("songInput").value.trim();
        if (q.length < 3) { closeSuggest(); return; }
        state.searchTimer = setTimeout(() => searchSongs(q, false), 450);
    }

    async function searchSongs(q, autoPickFirst) {
        const seq = ++state.searchSeq;
        $("songHint").textContent = "Flipping through the records…";
        try {
            const res = await fetch(`/api/music/search?q=${encodeURIComponent(q)}`, { headers: { Accept: "application/json" } });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const list = await res.json();
            if (seq !== state.searchSeq) return;
            state.suggestions = Array.isArray(list) ? list.slice(0, 5) : [];
            if (!state.suggestions.length) {
                closeSuggest();
                $("songHint").textContent = "No exact match. That's fine: I'll brew from the name you typed.";
                return;
            }
            if (autoPickFirst) { pickTrack(state.suggestions[0]); return; }
            renderSuggest();
            $("songHint").textContent = "Pick a suggestion to put the record on the turntable.";
        } catch {
            if (seq !== state.searchSeq) return;
            closeSuggest();
            $("songHint").textContent = "The record shelf is offline right now. I can still brew from the name you typed.";
        }
    }

    function renderSuggest() {
        const ul = $("songSuggest");
        state.activeSuggestion = -1;
        ul.innerHTML = state.suggestions.map((t, i) => `
            <li role="option" id="sugg-${i}" class="suggest-item" data-index="${i}" aria-selected="false">
                ${t.coverUrl ? `<img src="${escapeHtml(t.coverUrl)}" alt="" loading="lazy">` : `<span class="suggest-noimg">♪</span>`}
                <span class="suggest-text"><strong>${escapeHtml(t.title)}</strong><span>${escapeHtml(t.artist)}${t.album ? ` (${escapeHtml(t.album)})` : ""}</span></span>
            </li>`).join("");
        ul.hidden = false;
        $("songInput").setAttribute("aria-expanded", "true");
    }

    function closeSuggest() {
        $("songSuggest").hidden = true;
        $("songInput").setAttribute("aria-expanded", "false");
        $("songInput").removeAttribute("aria-activedescendant");
    }

    function moveActive(dir) {
        const n = state.suggestions.length;
        if (!n || $("songSuggest").hidden) return;
        state.activeSuggestion = (state.activeSuggestion + dir + n) % n;
        document.querySelectorAll(".suggest-item").forEach((li, i) => li.setAttribute("aria-selected", String(i === state.activeSuggestion)));
        $("songInput").setAttribute("aria-activedescendant", `sugg-${state.activeSuggestion}`);
    }

    function pickTrack(track) {
        state.track = track;
        closeSuggest();
        $("songInput").value = `${track.title} ${track.artist}`;
        $("recordLabel").src = track.coverUrl || "/logo-mark.png";
        $("npTitle").textContent = track.title;
        $("npArtist").textContent = track.artist;
        $("previewBtn").hidden = !track.previewUrl;
        $("turntable").classList.add("has-record");
        $("songHint").textContent = "Record's on. Play a preview or brew it straight away.";
        say($("tempoSays"), `Ooh, "${track.title}"! Good taste. Hit brew when you're ready.`);
        stopPreview();
    }

    function clearTrack() {
        if (!state.track) return;
        state.track = null;
        $("recordLabel").src = "/logo-mark.png";
        $("npTitle").textContent = "No record yet";
        $("npArtist").textContent = "Type a song to pick one";
        $("previewBtn").hidden = true;
        $("turntable").classList.remove("has-record");
        stopPreview();
    }

    // ------------------------------------------------------------ preview audio
    const audio = () => $("previewAudio");
    let playingBtn = null;

    function togglePreview(url, btn) {
        const a = audio();
        if (playingBtn === btn && !a.paused) { stopPreview(); return; }
        stopPreview();
        if (!url) return;
        a.src = url;
        a.volume = 0.7;
        a.play().then(() => {
            playingBtn = btn;
            btn.setAttribute("aria-pressed", "true");
            btn.textContent = "Pause preview";
            document.body.classList.add("is-playing");
        }).catch(() => { btn.textContent = "Preview unavailable"; });
    }

    function stopPreview() {
        const a = audio();
        if (a && !a.paused) a.pause();
        document.body.classList.remove("is-playing");
        if (playingBtn) {
            playingBtn.setAttribute("aria-pressed", "false");
            playingBtn.textContent = playingBtn.id === "previewBtn" ? "Play 30s preview" : "Play preview";
            playingBtn = null;
        }
    }

    // ------------------------------------------------------------ requests
    const httpError = (status) => new Error(`The server answered with HTTP ${status}. Check the Spring Boot console: it's usually the Gemini key, the quota, or MySQL.`);
    const networkError = () => new Error("I couldn't reach the server. Check that the Spring Boot app is still running, then try again.");

    async function fetchNickname(mood, story) {
        try {
            const res = await fetch("/coffee/nickname", {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify({ mood, story })
            });
            if (!res.ok) return localNickname(mood);
            const data = await res.json();
            return (data && typeof data.nickname === "string" && data.nickname.trim()) || localNickname(mood);
        } catch {
            return localNickname(mood);
        }
    }

    async function brewMood(event) {
        if (event) event.preventDefault();
        if (state.busy) return;
        if (!state.mood) {
            $("moodHint").textContent = "Pick a mood first so I know what to brew.";
            say($("beanSays"), "Psst, pick a mood card first! I can't read minds. Mostly.");
            const first = document.querySelector("#moodGrid input");
            if (first) first.focus();
            return;
        }
        const mood = state.mood;
        const temperature = state.temp;
        const story = $("spillBox").hidden ? "" : $("story").value.trim().slice(0, 400);

        state.busy = true;
        showView("mood", "brewing");
        say($("beanSays"), "On it! Watch the magic. Well, the coffee.");
        const scene = brewScene($("moodBrewing"), { ghostSrc: "/coffee-ghost1-cut.png", thoughts: BEAN_THOUGHTS });
        scene.start();
        try {
            // Nickname first (the private story stops here), then the coffee is saved together with it.
            const nickname = await fetchNickname(mood, story);
            $("story").value = "";
            $("storyCount").textContent = "0";
            let res;
            try {
                res = await fetch(`/coffee?mood=${encodeURIComponent(mood)}&temperature=${encodeURIComponent(temperature)}&nickname=${encodeURIComponent(nickname)}`);
            } catch { throw networkError(); }
            if (!res.ok) throw httpError(res.status);
            const text = await res.text();
            if (!text.trim()) throw new Error("The barista came back with an empty cup. Try again in a moment.");
            const id = res.headers.get("X-Recommendation-Id");
            await scene.finish();                          // only after the real answer arrived
            renderResult($("moodResult"), { text, id, mood, temperature, nickname, track: null, again: "mood" });
            showView("mood", "result");
            say($("beanSays"), `Order up, ${nickname}! Made with extra ghostly love.`);
            CB.events.dispatchEvent(new CustomEvent("brewed", { detail: { id } }));
        } catch (err) {
            scene.fail(err.message);
            say($("beanSays"), "Oh no, the machine sputtered! Let's try that again.");
            addRetry($("moodBrewing"), "mood");
        } finally {
            state.busy = false;
        }
    }

    async function brewSong(event) {
        if (event) event.preventDefault();
        if (state.busy) return;
        const typed = $("songInput").value.trim();
        if (!state.track && typed.length < 2) {
            $("songHint").textContent = "Type a song name first (title and artist work best).";
            say($("tempoSays"), "Hey DJ, I need a song first!");
            $("songInput").focus();
            return;
        }
        stopPreview();
        closeSuggest();
        const temperature = state.songTemp;
        state.busy = true;
        showView("song", "brewing");
        say($("tempoSays"), "Ooh, this one's a vibe. Brewing to the beat!");
        const scene = brewScene($("songBrewing"), { ghostSrc: "/coffee-ghost2-cut.png", thoughts: TEMPO_THOUGHTS });
        scene.start();
        try {
            let res;
            try {
                res = await fetch("/coffee/song", {
                    method: "POST",
                    headers: { "Content-Type": "application/json", Accept: "application/json" },
                    body: JSON.stringify({
                        song: typed,
                        trackId: state.track ? state.track.id : null,
                        provider: state.track ? state.track.provider : null,
                        temperature
                    })
                });
            } catch { throw networkError(); }
            if (res.status === 400) throw new Error("Type a song name first (title and artist work best).");
            if (!res.ok) throw httpError(res.status);
            const data = await res.json();
            await scene.finish();
            renderResult($("songResult"), {
                text: data.recommendation || "",
                id: data.id,
                mood: "music",
                temperature,
                nickname: data.nickname || localNickname("music"),
                track: data.track || state.track || { title: typed, artist: "" },
                again: "song"
            });
            showView("song", "result");
            say($("tempoSays"), "That's a banger of a brew, if I say so myself.");
            CB.events.dispatchEvent(new CustomEvent("brewed", { detail: { id: data.id } }));
        } catch (err) {
            scene.fail(err.message);
            say($("tempoSays"), "Record scratch! Something went wrong. Let's spin it again.");
            addRetry($("songBrewing"), "song");
        } finally {
            state.busy = false;
        }
    }

    function addRetry(container, kind) {
        const box = document.createElement("div");
        box.className = "brew-retry";
        box.innerHTML = `<button type="button" class="btn btn-primary">Try again</button><button type="button" class="btn btn-ghost">Back to my order</button>`;
        const [again, back] = box.querySelectorAll("button");
        again.addEventListener("click", () => (kind === "song" ? brewSong() : brewMood()));
        back.addEventListener("click", () => showView(kind, "form"));
        container.querySelector(".brew-scene").appendChild(box);
        again.focus();
    }

    // ------------------------------------------------------------ result card (shared)
    /** Tempo (or, without BPM, the genre) decides how strong the cup is. */
    function shotsFor(bpm, genres) {
        if (bpm) {
            if (bpm < 90) return { n: 1, label: "Mellow, 1 shot" };
            if (bpm < 125) return { n: 2, label: "Steady, 2 shots" };
            return { n: 3, label: "Rocket fuel, 3 shots" };
        }
        const g = (genres || []).join(" ").toLowerCase();
        if (!g) return null;
        if (/(classical|jazz|ambient|soundtrack|devotional|ghazal|sufi|acoustic|lo-?fi|new age|folk|singer)/.test(g)) return { n: 1, label: "Mellow, 1 shot" };
        if (/(hip|rap|dance|electronic|edm|rock|metal|punk|house|techno|reggaeton|k-pop)/.test(g)) return { n: 3, label: "Rocket fuel, 3 shots" };
        return { n: 2, label: "Steady, 2 shots" };
    }

    function chips(mood, temperature, dateStr) {
        const t = tempInfo(temperature);
        return `<li class="chip chip-mood" style="--tint:${tintOf(mood)}">${escapeHtml(moodLabel(mood))}</li>` +
            `<li class="chip chip-temp">${escapeHtml(t.label)}</li>` +
            (dateStr ? `<li class="chip chip-date">${escapeHtml(dateStr)}</li>` : "");
    }

    function trackStrip(track) {
        if (!track || !track.title) return "";
        const tags = [];
        (track.genres || []).slice(0, 2).forEach((g) => tags.push(`<li class="chip">${escapeHtml(g)}</li>`));
        if (track.bpm) tags.push(`<li class="chip">${escapeHtml(Math.round(track.bpm))} BPM</li>`);
        if (track.releaseDate) tags.push(`<li class="chip">${escapeHtml(String(track.releaseDate).slice(0, 4))}</li>`);
        const s = shotsFor(track.bpm, track.genres);
        return `<div class="track-strip">
            <img src="${escapeHtml(track.coverUrl || "/logo-mark.png")}" alt="" class="track-cover">
            <div class="track-info">
                <p class="track-title">${escapeHtml(track.title)}</p>
                <p class="track-artist">${escapeHtml([track.artist, track.album].filter(Boolean).join(", "))}</p>
                <ul class="chips">${tags.join("")}</ul>
                ${s ? `<p class="shots"><span class="shot-cups">${"☕".repeat(s.n)}</span> ${escapeHtml(s.label)}</p>` : ""}
            </div>
            <div class="track-actions">
                ${track.previewUrl ? `<button type="button" class="btn btn-small btn-cream" data-preview="${escapeHtml(track.previewUrl)}" aria-pressed="false">Play preview</button>` : ""}
                ${track.link ? `<a class="link-btn link-btn--light" href="${escapeHtml(track.link)}" target="_blank" rel="noopener noreferrer">${track.provider === "deezer" ? "Open in Deezer" : "Open in Apple Music"}</a>` : ""}
            </div>
        </div>`;
    }

    /** Café menu card. Used by both rooms (and the journal reuses recipeHtml). */
    function renderResult(container, { text, id, mood, temperature, nickname, track, again }) {
        const { name, html } = recipeHtml(text, track ? "Why it matches the song" : "Why it matches your mood");
        const t = tempInfo(temperature);
        const photo = Math.random() < 0.5 ? t.img : t.alt;
        container.innerHTML = `
            <article class="menu-card pop" style="--tint:${tintOf(mood)}" tabindex="-1" aria-labelledby="mc-${again}">
                ${trackStrip(track)}
                <header class="menu-head">
                    <p class="order-for">Order for <strong>${escapeHtml(nickname)}</strong></p>
                    <h3 id="mc-${again}">${escapeHtml(name)}</h3>
                    <ul class="chips">${chips(mood, temperature)}</ul>
                </header>
                <div class="menu-body">
                    <figure class="polaroid">
                        <img src="${escapeHtml(photo)}" alt="">
                        <figcaption>${escapeHtml(track ? `${t.cap}, to the beat` : t.cap)}</figcaption>
                    </figure>
                    <div class="recipe-text">${html}</div>
                </div>
                <p class="fact"><span aria-hidden="true">✦</span> ${escapeHtml(pick(FACTS))}</p>
                <footer class="menu-actions">
                    ${id ? `<p class="saved-stamp">Saved to the journal, cup #${escapeHtml(id)}</p>` : ""}
                    <button type="button" class="btn btn-primary" data-again>${again === "song" ? "Spin another song" : "Brew another!"}</button>
                    <button type="button" class="btn btn-ghost" data-journal>See it in the journal</button>
                    <button type="button" class="btn btn-ghost" data-close-room>Back to the café</button>
                </footer>
            </article>`;
        const card = container.querySelector(".menu-card");
        const prev = container.querySelector("[data-preview]");
        if (prev) prev.addEventListener("click", () => togglePreview(prev.dataset.preview, prev));
        container.querySelector("[data-again]").addEventListener("click", () => resetRoom(again));
        container.querySelector("[data-journal]").addEventListener("click", () => rooms.open("diary"));
        container.querySelector("[data-close-room]").addEventListener("click", () => rooms.close());
        card.focus({ preventScroll: true });
    }

    function resetRoom(kind) {
        stopPreview();
        if (kind === "mood") {
            state.mood = null;
            document.querySelectorAll("#moodGrid input").forEach((i) => { i.checked = false; });
            $("spill").hidden = true;
            say($("beanSays"), "Round two? I love a regular. How are you feeling now?");
        } else {
            $("songInput").value = "";
            clearTrack();
            say($("tempoSays"), pick(TEMPO_LINES));
        }
        showView(kind, "form");
    }

    // ------------------------------------------------------------ wire up
    function init() {
        renderMoods();
        renderTemps();
        renderExamples();

        $("moodForm").addEventListener("submit", brewMood);
        $("songForm").addEventListener("submit", brewSong);

        $("spillToggle").addEventListener("click", () => { setSpillOpen(true); $("story").focus(); });
        $("spillSkip").addEventListener("click", () => {
            $("story").value = "";
            $("storyCount").textContent = "0";
            setSpillOpen(false);
        });
        $("story").addEventListener("input", (e) => { $("storyCount").textContent = String(e.target.value.length); });

        const input = $("songInput");
        input.addEventListener("input", onSongInput);
        input.addEventListener("keydown", (e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); moveActive(1); }
            else if (e.key === "ArrowUp") { e.preventDefault(); moveActive(-1); }
            else if (e.key === "Escape" && !$("songSuggest").hidden) { e.stopPropagation(); closeSuggest(); }
            else if (e.key === "Enter" && !$("songSuggest").hidden && state.activeSuggestion >= 0) {
                e.preventDefault();
                pickTrack(state.suggestions[state.activeSuggestion]);
            }
        });
        $("songSuggest").addEventListener("mousedown", (e) => {
            const li = e.target.closest(".suggest-item");
            if (!li) return;
            e.preventDefault();
            pickTrack(state.suggestions[Number(li.dataset.index)]);
        });
        input.addEventListener("blur", () => setTimeout(closeSuggest, 120));
        $("previewBtn").addEventListener("click", () => state.track && togglePreview(state.track.previewUrl, $("previewBtn")));
        audio().addEventListener("ended", stopPreview);

        rooms.on("mood", {
            open: () => { if (!state.busy && $("moodResult").hidden && $("moodBrewing").hidden) say($("beanSays"), "Welcome back, human! What's happening in that little head of yours today?"); },
            close: stopPreview
        });
        rooms.on("song", {
            open: () => { if (!state.busy && $("songResult").hidden && $("songBrewing").hidden) say($("tempoSays"), pick(TEMPO_LINES)); },
            close: stopPreview
        });
    }

    CB.events = CB.events || new EventTarget();
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();
