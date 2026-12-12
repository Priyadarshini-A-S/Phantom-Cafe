/* Ghost Café: anonymous gossip with random coffee usernames, replies and reactions.
 * Endpoints: GET /api/gossip/alias, GET/POST /api/gossip/posts,
 *            POST /api/gossip/posts/{id}/replies, POST /api/gossip/{posts|replies}/{id}/reactions
 */
(() => {
    "use strict";
    const { $, escapeHtml, timeAgo, storage } = window.CB;
    const { say, cycle, rooms, sowBeans } = window.CB.ui;
    const WHISP_LINES = [
        "Psst… you've got something to spill?",
        "We promise we won't tell. Probably.",
        "The espresso isn't the only thing getting stronger around here.",
        "Pull up a chair. What's the tea?",
        "What happens over coffee stays over coffee."
    ];
    const NOTE_TILTS = [-1.6, 1.2, -0.6, 1.8, -1.2, 0.8];

    const REACTIONS = [
        { key: "coffee", emoji: "☕", label: "Coffee" },
        { key: "fire", emoji: "🔥", label: "Spicy" },
        { key: "laugh", emoji: "😂", label: "Funny" },
        { key: "heart", emoji: "🫶", label: "Aww" },
        { key: "wow", emoji: "😮", label: "No way" }
    ];
    const GHOST_TINTS = ["#F6D6D0", "#FAE7A8", "#D8E5EC", "#E4E9CF", "#E6DFEF", "#F8D1AE", "#D6E4BC"];

    const state = {
        alias: storage.get("cb.alias", null),
        mine: new Set(storage.get("cb.mine", [])),       // ids of posts/replies written in this browser ("p12", "r40")
        reacted: storage.get("cb.reacted", {}),          // {"p12:fire": true}
        posts: [],
        sort: "new",
        open: new Set(),                                 // post ids with the thread expanded
        busy: false
    };

    // ---------- Little ghost avatar (colour from the alias) ----------
    function hash(s) {
        let h = 0;
        for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
        return h;
    }
    function ghostSvg(alias) {
        const tint = GHOST_TINTS[hash(alias) % GHOST_TINTS.length];
        const tilt = (hash(alias + "t") % 3) - 1;
        return `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="20" r="19" fill="${tint}" stroke="#3A2317" stroke-width="2"/>
            <path d="M11 31 V18 a9 9 0 0 1 18 0 V31 l-3 -2.5 -3 2.5 -3 -2.5 -3 2.5 -3 -2.5z" fill="#FFF8EC" stroke="#3A2317" stroke-width="1.8" stroke-linejoin="round" transform="rotate(${tilt * 6} 20 22)"/>
            <ellipse cx="17" cy="19" rx="1.4" ry="2" fill="#3A2317"/><ellipse cx="23" cy="19" rx="1.4" ry="2" fill="#3A2317"/></svg>`;
    }

    // ---------- Alias ----------
    async function newAlias() {
        try {
            const res = await fetch("/api/gossip/alias", { headers: { Accept: "application/json" } });
            if (!res.ok) throw new Error();
            const data = await res.json();
            setAlias(data.alias);
        } catch {
            setAlias(state.alias || "SleepyGhost7");
        }
    }
    function setAlias(alias) {
        state.alias = alias;
        storage.set("cb.alias", alias);
        $("myAlias").textContent = alias;
        $("myAvatar").innerHTML = ghostSvg(alias);
    }

    // ---------- Feed ----------
    async function loadFeed(quiet) {
        if (!quiet && !state.posts.length) $("gossipStatus").textContent = "Listening at the café tables…";
        try {
            const res = await fetch("/api/gossip/posts", { headers: { Accept: "application/json" } });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            state.posts = Array.isArray(data) ? data : [];
            $("gossipStatus").textContent = "";
            renderFeed();
        } catch (err) {
            $("gossipStatus").innerHTML = `The gossip corner didn't load (${escapeHtml(err.message)}). <button type="button" class="link-btn" id="gossipRetry">Try again</button>`;
            $("gossipRetry").addEventListener("click", () => loadFeed());
        }
    }

    const total = (r) => (r ? REACTIONS.reduce((s, x) => s + (Number(r[x.key]) || 0), 0) : 0);

    function reactionsHtml(kind, id, reactions) {
        return `<div class="reacts" role="group" aria-label="Reactions">` + REACTIONS.map((r) => {
            const on = !!state.reacted[`${kind}${id}:${r.key}`];
            const n = Number(reactions && reactions[r.key]) || 0;
            return `<button type="button" class="react${on ? " is-on" : ""}" data-kind="${kind}" data-id="${id}" data-react="${r.key}"
                aria-pressed="${on}" aria-label="${r.label}, ${n}"><span aria-hidden="true">${r.emoji}</span>${n ? `<b>${n}</b>` : ""}</button>`;
        }).join("") + `</div>`;
    }

    function replyHtml(r) {
        const mine = state.mine.has(`r${r.id}`);
        return `<li class="reply${mine ? " is-mine" : ""}">
            <span class="ghost-avatar small">${ghostSvg(r.alias)}</span>
            <div class="reply-body">
                <p class="who"><strong>${escapeHtml(r.alias)}</strong>${mine ? ' <span class="you">you</span>' : ""} <time datetime="${escapeHtml(r.createdAt)}">${escapeHtml(timeAgo(r.createdAt))}</time></p>
                <p class="text">${escapeHtml(r.content)}</p>
                ${reactionsHtml("r", r.id, r.reactions)}
            </div>
        </li>`;
    }

    function postHtml(p) {
        const mine = state.mine.has(`p${p.id}`);
        const replies = p.replies || [];
        const open = state.open.has(p.id);
        return `<li class="post${mine ? " is-mine" : ""}" data-post="${p.id}" style="--tilt:${NOTE_TILTS[p.id % NOTE_TILTS.length]}deg">
            <span class="pin" aria-hidden="true"></span>
            <div class="post-head">
                <span class="ghost-avatar">${ghostSvg(p.alias)}</span>
                <p class="who"><strong>${escapeHtml(p.alias)}</strong>${mine ? ' <span class="you">you</span>' : ""}
                    <time datetime="${escapeHtml(p.createdAt)}">${escapeHtml(timeAgo(p.createdAt))}</time></p>
            </div>
            <p class="text">${escapeHtml(p.content)}</p>
            <div class="post-foot">
                ${reactionsHtml("p", p.id, p.reactions)}
                <button type="button" class="link-btn reply-toggle" data-toggle="${p.id}" aria-expanded="${open}">
                    ${replies.length ? `${replies.length} ${replies.length === 1 ? "reply" : "replies"}` : "Reply"}
                </button>
            </div>
            <div class="thread" ${open ? "" : "hidden"}>
                <ul class="replies">${replies.map(replyHtml).join("")}</ul>
                <form class="reply-form" data-reply="${p.id}" novalidate>
                    <label class="sr-only" for="reply-${p.id}">Reply anonymously</label>
                    <input id="reply-${p.id}" type="text" maxlength="200" placeholder="Reply as ${escapeHtml(state.alias || "a ghost")}…" autocomplete="off">
                    <button type="submit" class="btn btn-small">Reply</button>
                </form>
            </div>
        </li>`;
    }

    function renderFeed() {
        const list = state.posts.slice();
        if (state.sort === "hot") {
            list.sort((a, b) => (total(b.reactions) + 2 * (b.replies || []).length) - (total(a.reactions) + 2 * (a.replies || []).length));
        }
        $("feedEmpty").hidden = list.length > 0;
        $("feed").innerHTML = list.map(postHtml).join("");
    }

    // ---------- Writing ----------
    async function post(event) {
        event.preventDefault();
        const box = $("gossipText");
        const content = box.value.trim();
        if (!content) { $("gossipHint").textContent = "Write something first. Even ghosts need words."; box.focus(); return; }
        if (state.busy) return;
        state.busy = true;
        $("gossipPost").disabled = true;
        $("gossipHint").textContent = "";
        try {
            const res = await fetch("/api/gossip/posts", {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify({ alias: state.alias, content })
            });
            if (!res.ok) throw new Error(await errorText(res));
            const saved = await res.json();
            remember(`p${saved.id}`);
            say($("whispSays"), "Ooh, juicy! Pinned it. Your secret's safe with us… mostly.");
            if (saved.alias !== state.alias) setAlias(saved.alias);
            state.posts.unshift({ ...saved, replies: [] });
            box.value = "";
            $("gossipCount").textContent = "0";
            renderFeed();
            const el = document.querySelector(`[data-post="${saved.id}"]`);
            if (el) { el.classList.add("just-posted"); }
        } catch (err) {
            $("gossipHint").textContent = err.message;
        } finally {
            state.busy = false;
            $("gossipPost").disabled = false;
        }
    }

    async function reply(postId, input) {
        const content = input.value.trim();
        if (!content) { input.focus(); return; }
        input.disabled = true;
        try {
            const res = await fetch(`/api/gossip/posts/${encodeURIComponent(postId)}/replies`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify({ alias: state.alias, content })
            });
            if (!res.ok) throw new Error(await errorText(res));
            const saved = await res.json();
            remember(`r${saved.id}`);
            const p = state.posts.find((x) => String(x.id) === String(postId));
            if (p) (p.replies = p.replies || []).push(saved);
            state.open.add(Number(postId));
            renderFeed();
            const next = $(`reply-${postId}`);
            if (next) next.focus();
        } catch (err) {
            input.disabled = false;
            input.setCustomValidity(err.message);
            input.reportValidity();
            setTimeout(() => input.setCustomValidity(""), 2500);
        }
    }

    async function react(btn) {
        const { kind, id, react: key } = btn.dataset;
        const mark = `${kind}${id}:${key}`;
        const active = !state.reacted[mark];
        // optimistic update
        const target = kind === "p"
            ? state.posts.find((p) => String(p.id) === id)
            : state.posts.flatMap((p) => p.replies || []).find((r) => String(r.id) === id);
        if (!target) return;
        target.reactions = target.reactions || {};
        target.reactions[key] = Math.max(0, (Number(target.reactions[key]) || 0) + (active ? 1 : -1));
        if (active) state.reacted[mark] = true; else delete state.reacted[mark];
        storage.set("cb.reacted", state.reacted);
        renderFeed();
        try {
            const url = kind === "p" ? `/api/gossip/posts/${id}/reactions` : `/api/gossip/replies/${id}/reactions`;
            const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify({ reaction: key, active })
            });
            if (!res.ok) throw new Error(await errorText(res));
            target.reactions = await res.json();
            renderFeed();
        } catch (err) {
            // roll back
            target.reactions[key] = Math.max(0, (Number(target.reactions[key]) || 0) + (active ? -1 : 1));
            if (active) delete state.reacted[mark]; else state.reacted[mark] = true;
            storage.set("cb.reacted", state.reacted);
            renderFeed();
            $("gossipStatus").textContent = err.message;
        }
    }

    async function errorText(res) {
        if (res.status === 429) return "Whoa, slow down! Sip your coffee and try again in a minute.";
        try {
            const data = await res.json();
            if (data && (data.message || data.detail)) return data.message || data.detail;
        } catch { /* not JSON */ }
        return `The café server answered with HTTP ${res.status}. Try again in a moment.`;
    }

    function remember(key) {
        state.mine.add(key);
        storage.set("cb.mine", [...state.mine].slice(-300));
    }

    // ---------- Wire up ----------
    function init() {
        if (state.alias) setAlias(state.alias); else newAlias();
        sowBeans($("beanSky"), window.innerWidth < 600 ? 8 : 14);
        let stopWhisp = () => {};
        rooms.on("gossip", {
            open: () => {
                say($("whispSays"), WHISP_LINES[0]);
                stopWhisp = cycle($("whispSays"), WHISP_LINES, 6500);
                loadFeed(true);
            },
            close: () => stopWhisp()
        });
        $("shuffleAlias").addEventListener("click", newAlias);
        $("composer").addEventListener("submit", post);
        $("gossipText").addEventListener("input", (e) => {
            $("gossipCount").textContent = String(e.target.value.length);
            $("gossipHint").textContent = "";
        });
        $("gossipRefresh").addEventListener("click", () => loadFeed());
        document.querySelectorAll("#gossip [data-sort]").forEach((b) => b.addEventListener("click", () => {
            state.sort = b.dataset.sort;
            document.querySelectorAll("#gossip [data-sort]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
            renderFeed();
        }));
        $("feed").addEventListener("click", (e) => {
            const r = e.target.closest(".react");
            if (r) { react(r); return; }
            const t = e.target.closest("[data-toggle]");
            if (t) {
                const id = Number(t.dataset.toggle);
                if (state.open.has(id)) state.open.delete(id); else state.open.add(id);
                renderFeed();
                if (state.open.has(id)) { const inp = $(`reply-${id}`); if (inp) inp.focus(); }
            }
        });
        $("feed").addEventListener("submit", (e) => {
            const f = e.target.closest("[data-reply]");
            if (!f) return;
            e.preventDefault();
            reply(f.dataset.reply, f.querySelector("input"));
        });

        loadFeed();
        // Quietly refresh every 45s while the tab is visible (skips while someone is typing a reply).
        setInterval(() => {
            const typing = document.activeElement && document.activeElement.closest && document.activeElement.closest(".reply-form, #composer");
            if (!document.hidden && !typing && rooms.current === "gossip") loadFeed(true);
        }, 45000);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();
