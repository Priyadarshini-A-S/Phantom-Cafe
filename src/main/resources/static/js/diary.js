/* Coffee Barista: Mocha's brew journal (real history from MySQL) + the cups-brewed counter.
 * Endpoints (unchanged): GET /api/recommendations, GET /api/recommendations/{id}
 */
(() => {
    "use strict";
    const CB = window.CB;
    const { $, escapeHtml, moodLabel, tempInfo, historyNickname, formatDate, tintOf, cupFace, parseRecipe, recipeHtml, snippetOf } = CB;
    const { say, rooms } = CB.ui;

    const MOCHA_LINES = [
        "Every cup, every mood, every little moment. I wrote them all down.",
        "Remember that coffee you loved last Tuesday? I've got receipts.",
        "I keep the receipts. Sentimental? Me? Absolutely."
    ];

    const state = { history: [], filter: "all", selected: null, loaded: false };
    const isSong = (rec) => rec.source === "song" || String(rec.mood).toLowerCase() === "music";

    async function load(highlightId) {
        const status = $("memStatus");
        if (!state.history.length) status.textContent = "Mocha is dusting off the journal…";
        try {
            const res = await fetch("/api/recommendations", { headers: { Accept: "application/json" } });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            if (!Array.isArray(data)) throw new Error("unexpected response");
            state.history = data.slice().sort((a, b) => {
                const ta = Date.parse(a.createdAt) || 0, tb = Date.parse(b.createdAt) || 0;
                return tb - ta || (Number(b.id) || 0) - (Number(a.id) || 0);
            });
            state.loaded = true;
            status.textContent = "";
            if (highlightId) state.selected = String(highlightId);
            renderCount();
            renderList();
            if (state.selected) renderDetail(state.history.find((r) => String(r.id) === state.selected));
        } catch (err) {
            status.innerHTML = `The journal didn't open (${escapeHtml(err.message)}). <button type="button" class="link-btn" id="memRetry">Try again</button>`;
            $("memRetry").addEventListener("click", () => load(highlightId));
            $("cupsCount").textContent = "?";
        }
    }

    function renderCount() {
        const n = state.history.length;
        $("cupsCount").textContent = String(n);
        $("cupsLabel").textContent = n === 1 ? "cup brewed in this café" : "cups brewed in this café";
        $("diaryCount").textContent = n ? `${n} ${n === 1 ? "page" : "pages"}` : "";
    }

    function filtered() {
        if (state.filter === "all") return state.history;
        return state.history.filter((r) => (state.filter === "song") === isSong(r));
    }

    function renderList() {
        const list = filtered();
        const empty = list.length === 0;
        $("memEmpty").hidden = !empty;
        $("memShelf").hidden = empty;
        $("memEmptyTitle").textContent = state.history.length === 0 ? "No cups in the journal yet." : "Nothing on these pages yet.";
        $("memEmptyText").textContent = state.filter === "song"
            ? "Brew a coffee from a song and its album cover will land here."
            : "Brew your first coffee and Mocha will write it down here.";

        $("memShelf").innerHTML = list.map((rec) => {
            const song = isSong(rec);
            const name = parseRecipe(rec.recommendation).name;
            const art = song && rec.coverUrl
                ? `<img class="entry-cover" src="${escapeHtml(rec.coverUrl)}" alt="" loading="lazy">`
                : `<span class="entry-face">${cupFace(rec.mood)}</span>`;
            const context = song && rec.songTitle
                ? `♪ ${escapeHtml(rec.songTitle)}${rec.songArtist ? `, ${escapeHtml(rec.songArtist)}` : ""}`
                : `${escapeHtml(moodLabel(rec.mood))}, ${escapeHtml(tempInfo(rec.temperature).label.toLowerCase())}`;
            const active = String(rec.id) === state.selected;
            return `<li>
                <button type="button" class="entry${active ? " is-active" : ""}" data-id="${escapeHtml(rec.id)}" style="--tint:${tintOf(rec.mood)}" aria-current="${active}">
                    ${art}
                    <span class="entry-text">
                        <span class="entry-name">${escapeHtml(name)}</span>
                        <span class="entry-context">${context}</span>
                        <span class="entry-date">${escapeHtml(formatDate(rec.createdAt))}</span>
                    </span>
                </button>
            </li>`;
        }).join("");
    }

    function renderDetail(rec) {
        const box = $("diaryDetail");
        if (!rec) return;
        const song = isSong(rec);
        const { name, html } = recipeHtml(rec.recommendation, song ? "Why it matched the song" : "Why it matched the mood");
        const t = tempInfo(rec.temperature);
        box.innerHTML = `
            <div class="page" style="--tint:${tintOf(rec.mood)}">
                <button type="button" class="link-btn page-back" data-back>All pages</button>
                <p class="page-date">${escapeHtml(formatDate(rec.createdAt))}</p>
                ${song && rec.songTitle ? `<div class="page-song">
                    <img src="${escapeHtml(rec.coverUrl || "/logo-mark.png")}" alt="" class="track-cover">
                    <div><p class="track-title">${escapeHtml(rec.songTitle)}</p><p class="track-artist">${escapeHtml(rec.songArtist || "")}</p></div>
                </div>` : ""}
                <p class="order-for">Brewed for <strong>${escapeHtml(historyNickname(rec))}</strong></p>
                <h3 class="page-title">${escapeHtml(name)}</h3>
                <ul class="chips">
                    <li class="chip chip-mood" style="--tint:${tintOf(rec.mood)}">${escapeHtml(moodLabel(rec.mood))}</li>
                    <li class="chip chip-temp">${escapeHtml(t.label)}</li>
                </ul>
                <div class="recipe-text">${html}</div>
            </div>`;
        box.classList.add("has-page");
        box.scrollTop = 0;
        box.querySelector("[data-back]").addEventListener("click", () => {
            box.classList.remove("has-page");
            const btn = document.querySelector(`.entry[data-id="${CSS.escape(String(rec.id))}"]`);
            if (btn) btn.focus();
        });
        say($("mochaSays"), song
            ? `Ahh, the ${rec.songTitle || "music"} cup. Good times.`
            : `${moodLabel(rec.mood)} day, ${tempInfo(rec.temperature).label.toLowerCase()} coffee. I remember it well.`);
    }

    async function select(id) {
        state.selected = String(id);
        renderList();
        const cached = state.history.find((r) => String(r.id) === state.selected);
        if (cached) renderDetail(cached);
        try {
            const res = await fetch(`/api/recommendations/${encodeURIComponent(id)}`, { headers: { Accept: "application/json" } });
            if (res.ok) renderDetail(await res.json());
            else if (!cached) $("diaryDetail").innerHTML = `<p class="status-line">This page seems to have been torn out (HTTP ${res.status}).</p>`;
        } catch {
            if (!cached) $("diaryDetail").innerHTML = `<p class="status-line">Couldn't open this page. Is the server running?</p>`;
        }
    }

    function init() {
        $("memShelf").addEventListener("click", (e) => {
            const b = e.target.closest(".entry");
            if (b) select(b.dataset.id);
        });
        document.querySelectorAll("#room-diary [data-filter]").forEach((b) => b.addEventListener("click", () => {
            state.filter = b.dataset.filter;
            document.querySelectorAll("#room-diary [data-filter]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
            renderList();
        }));
        rooms.on("diary", {
            open: () => {
                say($("mochaSays"), MOCHA_LINES[Math.floor(Math.random() * MOCHA_LINES.length)]);
                load(state.selected);
            }
        });
        CB.events.addEventListener("brewed", (e) => load(e.detail && e.detail.id));
        load();
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();
