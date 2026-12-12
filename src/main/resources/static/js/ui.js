/* Coffee Barista: reusable UI pieces (no business logic in here).
 *   CB.ui.say(el, text)            speech bubble with a little pop
 *   CB.ui.cycle(el, lines, ms)     rotate a bubble through lines
 *   CB.ui.rooms                    open/close feature rooms (hash, Esc, focus, back button)
 *   CB.ui.brewScene(el, options)   coffee-making animation tied to a real request
 *   CB.ui.sowBeans(el, n)          floating coffee beans
 */
(() => {
    "use strict";
    const { $, reducedMotion, escapeHtml } = window.CB;

    // ------------------------------------------------------------ speech bubbles
    function say(el, text) {
        if (!el) return;
        el.classList.remove("say");
        void el.offsetWidth; // restart the pop animation
        el.textContent = text;
        el.classList.add("say");
    }

    /** Rotates a bubble through lines. Returns a stop() function. */
    function cycle(el, lines, ms = 7000, startDelay = 0) {
        if (!el || !lines || lines.length < 2) return () => {};
        let i = Math.max(0, lines.indexOf(el.textContent));
        let timer = null;
        const tick = () => { i = (i + 1) % lines.length; say(el, lines[i]); };
        const start = setTimeout(() => { tick(); timer = setInterval(tick, ms); }, ms + startDelay);
        return () => { clearTimeout(start); clearInterval(timer); };
    }

    // ------------------------------------------------------------ ghost images
    /** Whisp (coffee-ghost4) may not be in the project yet: try .jpg, then .png, then the logo ghost. */
    function wireGhostFallbacks() {
        document.querySelectorAll('img[data-ghost="whisp"]').forEach((img) => {
            const tries = ["/coffee-ghost4-cut.png", "/coffee-ghost4.png", "/logo-mark.png"];
            img.addEventListener("error", function onErr() {
                const next = tries.shift();
                if (!next) { img.removeEventListener("error", onErr); return; }
                if (next === "/logo-mark.png") img.classList.add("ghost--placeholder");
                img.src = next;
            });
            if (img.complete && img.naturalWidth === 0) img.dispatchEvent(new Event("error"));
        });
    }

    // ------------------------------------------------------------ floating beans
    function sowBeans(el, count) {
        if (!el) return;
        const n = count || (window.innerWidth < 600 ? 7 : 12);
        let html = "";
        for (let i = 0; i < n; i++) {
            const size = 12 + Math.round(Math.random() * 18);
            html += `<span class="sky-bean" style="left:${(i / n) * 100 + Math.random() * 6}%; --s:${size}px; --d:${18 + Math.random() * 16}s; --delay:${-Math.random() * 30}s; --r:${Math.round(Math.random() * 360)}deg; --o:${(0.18 + Math.random() * 0.3).toFixed(2)}"></span>`;
        }
        el.innerHTML = html;
    }

    // ------------------------------------------------------------ rooms (feature panels)
    const rooms = (() => {
        const hooks = {};
        let current = null;
        let opener = null;
        const dashboard = () => $("dashboard");

        function on(name, h) { hooks[name] = Object.assign(hooks[name] || {}, h); }

        function open(name, fromEl, { push = true } = {}) {
            const room = $(`room-${name}`);
            if (!room) return;
            if (current && current !== name) hide(current);
            current = name;
            opener = fromEl || document.activeElement;
            room.hidden = false;
            room.classList.remove("is-leaving");
            room.classList.add("is-entering");
            requestAnimationFrame(() => requestAnimationFrame(() => room.classList.remove("is-entering")));
            dashboard().inert = true;
            document.body.classList.add("room-open");
            if (push && location.hash !== `#${name}`) history.pushState({ room: name }, "", `#${name}`);
            const title = room.querySelector(".room-title");
            if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
            if (hooks[name] && hooks[name].open) hooks[name].open();
        }

        function hide(name) {
            const room = $(`room-${name}`);
            if (!room || room.hidden) return;
            if (hooks[name] && hooks[name].close) hooks[name].close();
            room.classList.add("is-leaving");
            setTimeout(() => { if (current !== name) { room.hidden = true; room.classList.remove("is-leaving"); } }, reducedMotion.matches ? 0 : 220);
        }

        function close({ push = true } = {}) {
            if (!current) return;
            const name = current;
            current = null;
            hide(name);
            dashboard().inert = false;
            document.body.classList.remove("room-open");
            if (push && location.hash) history.pushState(null, "", location.pathname + location.search);
            // return focus to what opened the room, or to that room's card on the dashboard
            const target = opener && document.contains(opener) && opener.closest("#dashboard")
                ? opener
                : document.querySelector(`#dashboard [data-open="${name}"]`);
            if (target) target.focus({ preventScroll: true });
        }

        function syncToHash() {
            const name = location.hash.replace("#", "");
            if (name && $(`room-${name}`)) open(name, null, { push: false });
            else close({ push: false });
        }

        function init() {
            document.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => open(b.dataset.open, b)));
            document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => close()));
            document.addEventListener("click", (e) => {
                if (!current) return;
                if (e.target instanceof Element && e.target.closest("#dashboard [data-open]")) return;
                const room = $(`room-${current}`);
                if (room && !room.contains(e.target)) close();
            });
            document.addEventListener("keydown", (e) => {
                if (e.key !== "Escape" || !current) return;
                if (document.activeElement && document.activeElement.getAttribute("aria-expanded") === "true") return; // let comboboxes close first
                close();
            });
            window.addEventListener("popstate", syncToHash);
            syncToHash();
        }

        return { on, open, close, init, get current() { return current; } };
    })();

    // ------------------------------------------------------------ coffee-making scene
    const CAPTIONS = [
        [0.00, "Scooping the beans…"],
        [0.16, "Pouring the espresso…"],
        [0.44, "Swirling in the milk…"],
        [0.62, "Drawing a little latte art…"],
        [0.78, "Letting it steam…"]
    ];
    const LOOP_MS = 7000;

    const SCENE_SVG = `
<svg class="brew-svg" viewBox="0 0 240 220" aria-hidden="true" focusable="false">
  <defs>
    <clipPath id="CLIPID"><path d="M66 98 L174 98 L167 166 Q165 186 144 186 L96 186 Q75 186 73 166 Z"/></clipPath>
  </defs>
  <!-- scoop with grounds -->
  <g class="bs-scoop">
    <path d="M30 34 q16 -6 34 4 l-6 14 q-18 4 -30 -6z" fill="#C58A55" stroke="#3B241C" stroke-width="3" stroke-linejoin="round"/>
    <path d="M30 34 l-20 -12" stroke="#3B241C" stroke-width="5" stroke-linecap="round"/>
    <circle cx="44" cy="40" r="5" fill="#4A2A1C"/><circle cx="52" cy="42" r="4" fill="#4A2A1C"/>
  </g>
  <g class="bs-grounds">
    <circle class="g g1" cx="96" cy="50" r="3"/><circle class="g g2" cx="108" cy="46" r="2.6"/><circle class="g g3" cx="118" cy="52" r="3.2"/>
    <circle class="g g4" cx="126" cy="44" r="2.4"/><circle class="g g5" cx="114" cy="40" r="2.8"/><circle class="g g6" cx="102" cy="42" r="2.2"/>
  </g>
  <!-- coffee pot + stream -->
  <g class="bs-pot">
    <path d="M150 6 h44 l-4 40 q-2 10 -18 10 h-4 q-16 0 -18 -10z" fill="#6F4937" stroke="#3B241C" stroke-width="3" stroke-linejoin="round"/>
    <path d="M150 20 q-16 4 -26 20" fill="none" stroke="#3B241C" stroke-width="6" stroke-linecap="round"/>
    <path d="M194 14 q14 6 0 26" fill="none" stroke="#3B241C" stroke-width="4" stroke-linecap="round"/>
  </g>
  <rect class="bs-stream bs-stream--coffee" x="119" y="40" width="7" height="70" rx="3.5"/>
  <!-- milk jug + stream -->
  <g class="bs-jug">
    <path d="M168 18 h30 v34 q0 8 -8 8 h-14 q-8 0 -8 -8z" fill="#FFF8ED" stroke="#3B241C" stroke-width="3" stroke-linejoin="round"/>
    <path d="M168 24 l-30 12" stroke="#3B241C" stroke-width="5" stroke-linecap="round"/>
    <path d="M176 30 h14" stroke="#D8B99A" stroke-width="3" stroke-linecap="round"/>
  </g>
  <rect class="bs-stream bs-stream--milk" x="128" y="38" width="6" height="68" rx="3"/>
  <!-- saucer + cup -->
  <ellipse cx="120" cy="194" rx="78" ry="12" fill="#D8B99A" stroke="#3B241C" stroke-width="3"/>
  <path d="M174 112 h10 a18 18 0 0 1 0 36 h-14" fill="none" stroke="#3B241C" stroke-width="6" stroke-linecap="round"/>
  <path d="M66 98 L174 98 L167 166 Q165 186 144 186 L96 186 Q75 186 73 166 Z" fill="#FFF8ED"/>
  <g clip-path="url(#CLIPID)">
    <g class="bs-liquid">
      <rect class="bs-fill" x="60" y="186" width="120" height="100" fill="#6F4937"/>
      <rect class="bs-milk" x="60" y="186" width="120" height="100" fill="#D8B99A"/>
    </g>
  </g>
  <path d="M66 98 L174 98 L167 166 Q165 186 144 186 L96 186 Q75 186 73 166 Z" fill="none" stroke="#3B241C" stroke-width="3.5" stroke-linejoin="round"/>
  <ellipse cx="120" cy="98" rx="54" ry="9" fill="#FFF8ED" stroke="#3B241C" stroke-width="3"/>
  <!-- coffee surface, milk swirl and latte heart seen from above -->
  <g class="bs-surface">
    <ellipse cx="120" cy="100" rx="48" ry="6.5" fill="#8A5A3E"/>
    <path class="bs-swirl" d="M120 100 m-30 0 a30 4.5 0 1 0 60 0 a22 3.3 0 1 0 -44 0 a14 2 0 1 0 28 0" fill="none" stroke="#F4E4CF" stroke-width="2.4" stroke-linecap="round"/>
    <path class="bs-heart" d="M120 104 c-10 -3 -16 -7 -10 -9 c4 -1.4 8 0 10 2 c2 -2 6 -3.4 10 -2 c6 2 0 6 -10 9z" fill="none" stroke="#FFF8ED" stroke-width="2.4" stroke-linejoin="round"/>
  </g>
  <!-- steam -->
  <g class="bs-steam" fill="none" stroke="#6F4937" stroke-width="3" stroke-linecap="round" opacity=".55">
    <path class="s1" d="M104 86 q-8 -10 0 -20 t0 -20"/>
    <path class="s2" d="M120 84 q-8 -10 0 -20 t0 -22"/>
    <path class="s3" d="M136 86 q-8 -10 0 -20 t0 -20"/>
  </g>
</svg>`;

    let sceneCount = 0;

    /**
     * Builds the coffee-making scene in `container`.
     * start(): loops while the real request is running.
     * finish(): plays "order up!" and resolves when it's time to show the result (call only after a real response).
     * fail(message): stops, shows the friendly error.
     */
    function brewScene(container, { ghostSrc, ghostAlt = "", thoughts = [] } = {}) {
        const id = `brewclip${++sceneCount}`;
        container.innerHTML = `
            <div class="brew-scene">
                <div class="brew-stage">
                    ${ghostSrc ? `<img src="${escapeHtml(ghostSrc)}" alt="${escapeHtml(ghostAlt)}" class="brew-ghost">` : ""}
                    ${SCENE_SVG.replace(/CLIPID/g, id)}
                    <div class="brew-burst" aria-hidden="true">${"<i></i>".repeat(10)}</div>
                </div>
                <p class="brew-caption" aria-live="polite">Scooping the beans…</p>
                <p class="bubble bubble--thought brew-thought"></p>
            </div>`;
        const scene = container.querySelector(".brew-scene");
        const caption = container.querySelector(".brew-caption");
        const thought = container.querySelector(".brew-thought");
        let capTimer = null;
        let thoughtStop = () => {};
        let t0 = 0;

        function start() {
            scene.className = "brew-scene is-brewing";
            t0 = performance.now();
            let last = -1;
            capTimer = setInterval(() => {
                const p = ((performance.now() - t0) % LOOP_MS) / LOOP_MS;
                let idx = 0;
                CAPTIONS.forEach(([at], i) => { if (p >= at) idx = i; });
                if (idx !== last) { caption.textContent = CAPTIONS[idx][1]; last = idx; }
            }, 150);
            if (thoughts.length) {
                say(thought, thoughts[Math.floor(Math.random() * thoughts.length)]);
                thoughtStop = cycle(thought, thoughts.slice().sort(() => Math.random() - 0.5), 3800);
            } else {
                thought.hidden = true;
            }
        }

        function stopTimers() {
            clearInterval(capTimer);
            thoughtStop();
        }

        function finish() {
            stopTimers();
            scene.className = "brew-scene is-done";
            caption.textContent = "Order up! ☕";
            thought.hidden = true;
            return new Promise((resolve) => setTimeout(resolve, reducedMotion.matches ? 150 : 1300));
        }

        function fail(message) {
            stopTimers();
            scene.className = "brew-scene is-failed";
            caption.textContent = "Oops, the coffee machine sputtered.";
            thought.hidden = false;
            say(thought, message);
        }

        return { start, finish, fail, stop: stopTimers };
    }

    window.CB.events = window.CB.events || new EventTarget();
    window.CB.ui = { say, cycle, rooms, brewScene, sowBeans, wireGhostFallbacks };
})();
