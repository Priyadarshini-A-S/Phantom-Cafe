/* Coffee Barista: shared helpers (data, cup characters, safe Markdown). Exposed as window.CB. */
(() => {
    "use strict";

    // ---------- Data ----------
    const MOODS = [
        { key: "sleepy", label: "Sleepy", desc: "Eyes open, brain still loading." },
        { key: "stressed", label: "Stressed", desc: "Forty tabs open, all of them urgent." },
        { key: "happy", label: "Happy", desc: "Main-character energy today." },
        { key: "sad", label: "Sad", desc: "Need something warm and gentle." },
        { key: "excited", label: "Excited", desc: "Can't sit still, won't sit still." },
        { key: "anxious", label: "Anxious", desc: "Overthinking at full speed." },
        { key: "romantic", label: "Romantic", desc: "Heart eyes, soft music, maybe a sunset." },
        { key: "productive", label: "Motivated", desc: "To-do list, prepare to be crushed." },
        { key: "adventurous", label: "Adventurous", desc: "Feeling like trying something new." },
        { key: "nostalgic", label: "Nostalgic", desc: "Old songs, old photos, warm feelings." },
        { key: "bored", label: "Bored", desc: "Counted the ceiling tiles. Twice." },
        { key: "just existing", label: "Just existing", desc: "No thoughts, only vibes." }
    ];
    const EXTRA_LABELS = { music: "Music" };

    const TEMPS = [
        { value: "hot", label: "Hot", note: "Steamy hug in a mug", img: "/coffee-art3.jpg" },
        { value: "iced", label: "Iced", note: "Chill, literally", img: "/coffee-art1.jpg" },
        { value: "any", label: "Surprise me", note: "Barista's emergency dose", img: "/coffee-art4.jpg" }
    ];

    const BARISTA_LINES = {
        idle: "I'm Bean, your barista. I read moods, not minds. Mostly.",
        sleepy: "Shh. I'll brew quietly. Blink twice if you need extra espresso.",
        stressed: "Deep breath. Let me handle the coffee, you handle the rest.",
        happy: "Ooh, good vibes! Let's make something that sparkles.",
        sad: "Come sit by the window. I'll make something warm and kind.",
        excited: "Yes! Let's brew something with confetti energy!",
        anxious: "One sip at a time. We'll keep it calm and cosy.",
        romantic: "Say no more. Something sweet, maybe a little heart on top.",
        productive: "Fuel for the to-do list, coming right up.",
        bored: "Boredom? In my café? Let's fix that with something weird.",
        adventurous: "Ooh, a daredevil! I'll pull out the secret shelf for this one.",
        nostalgic: "Aww. Let me make something that tastes like the good old days.",
        "just existing": "Respect. Existing is a lot of work. Here's a calm cup."
    };

    const SPILL_COPY = {
        heavy: { title: "Rough day, huh?", sub: "Would you like to spill the beans? ☕" },
        light: { title: "Got a story behind that mood?", sub: "Spill the beans if you like. It's totally optional." }
    };

    const LOADING_LINES = [
        "Grinding some happiness…",
        "Consulting the coffee beans…",
        "Asking the barista universe…",
        "Brewing your personality…",
        "Frothing the good vibes…",
        "Negotiating with the espresso machine…"
    ];

    const WISDOM = [
        "Life happens, coffee helps.",
        "A cup a day keeps the grumpy away.",
        "Every big plan started as a small sip.",
        "Be the latte art you wish to see in the world.",
        "Deadlines are temporary. Good coffee is forever.",
        "Some days you are the bean, some days you are the grinder.",
        "Pour slowly. Good things take a minute.",
        "There is no problem that can't be thought about over a warm cup.",
        "You are doing better than your to-do list thinks.",
        "Stir gently. Feelings and coffee both settle."
    ];

    // Used for history cards (no nickname column in the table) and as a last-resort fallback.
    const NICKNAMES = {
        sleepy: ["The Snooze Button Champion", "The Yawning Philosopher", "The Pillow Negotiator", "The Half-Awake Hero"],
        stressed: ["The Deadline Dodger", "The Monday Survivor", "The Tab Hoarder", "The Exam Stress Buster"],
        happy: ["The Little Victory Celebrator", "The Sunshine Sipper", "The Chief Joy Officer", "The Good News Bearer"],
        sad: ["The Gentle Rain Watcher", "The Soft Blanket Soul", "The Quiet Comeback Kid", "The Warm Mug Hugger"],
        excited: ["The Confetti Cannon", "The Jumping Bean", "The Countdown Captain", "The Sparkler Sipper"],
        anxious: ["The Midnight Overthinker", "The What-If Wrangler", "The Brave Little Bean", "The Calm-Seeking Cloud"],
        romantic: ["The Hopeless Romantic", "The Heart-Eyes Barista", "The Love Letter Latte", "The Sunset Daydreamer"],
        productive: ["The To-Do List Slayer", "The Focus Wizard", "The Inbox Zero Hero", "The Spreadsheet Sorcerer"],
        adventurous: ["The Flavour Explorer", "The Unmapped Sipper", "The Bold Bean Voyager", "The Side Quest Hero"],
        nostalgic: ["The Old Photo Album", "The Cassette Tape Soul", "The Rainy Window Dreamer", "The Childhood Snack Hunter"],
        bored: ["The Professional Daydreamer", "The Ceiling Inspector", "The Curious Wanderer", "The Doodle Enthusiast"],
        "just existing": ["The Vibes-Only Visitor", "The Calm Little Cloud", "The Simply Here Sipper", "The Gentle Drifter"],
        music: ["The Headphone Hermit", "The Repeat Button Royalty", "The Air Guitar Barista", "The Playlist Curator"]
    };
    const MOOD_ALIASES = { energetic: "excited", focused: "productive", "need focus": "productive", tired: "sleepy" };

    const MOOD_TINTS = {
        sleepy: "#E6DFEF", stressed: "#F6D6D0", happy: "#FAE7A8", sad: "#D8E5EC", excited: "#F8D1AE",
        anxious: "#E4E9CF", romantic: "#F4C9CF", productive: "#D6E4BC", adventurous: "#F3D2B3", nostalgic: "#E8D5C4", bored: "#EADBC6", "just existing": "#F1E9DC", music: "#E3D7F0"
    };
    const tintOf = (m) => MOOD_TINTS[normMood(m)] || "#F1E9DC";

    const HISTORY_PREVIEW = 10;

    // ---------- Helpers ----------
    const $ = (id) => document.getElementById(id);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const escapeHtml = (s) => String(s ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    const normMood = (m) => {
        const k = String(m || "").trim().toLowerCase();
        return MOOD_ALIASES[k] || k;
    };

    const moodLabel = (m) => {
        const found = MOODS.find((x) => x.key === normMood(m));
        if (found) return found.label;
        if (EXTRA_LABELS[normMood(m)]) return EXTRA_LABELS[normMood(m)];
        const s = String(m || "Mysterious");
        return s.charAt(0).toUpperCase() + s.slice(1);
    };

    const tempInfo = (t) => {
        const k = String(t || "").trim().toLowerCase();
        if (k === "hot") return { label: "Hot", img: "/coffee-art3.jpg", alt: "/coffee-art5.jpg", cap: "Served steaming" };
        if (k === "iced" || k === "cold") return { label: "Iced", img: "/coffee-art2.jpg", alt: "/coffee-art1.jpg", cap: "Served on the rocks" };
        return { label: "Surprise me", img: "/coffee-art4.jpg", alt: "/coffee-art4.jpg", cap: "Barista's emergency dose" };
    };

    const pick = (list) => list[Math.floor(Math.random() * list.length)];

    const localNickname = (mood) => pick(NICKNAMES[normMood(mood)] || NICKNAMES["just existing"]);

    const historyNickname = (rec) => {
        if (rec && typeof rec.nickname === "string" && rec.nickname.trim()) return rec.nickname.trim();
        const list = NICKNAMES[normMood(rec.mood)] || NICKNAMES["just existing"];
        const seed = Number(rec.id) || 0;
        return list[(seed * 7 + 3) % list.length];
    };

    const formatDate = (value) => {
        if (!value) return "Some time ago";
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) return String(value);
        return d.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
    };

    // ---------- Cup character (inline SVG) ----------
    function cupFace(mood, opts = {}) {
        const m = normMood(mood);
        const ink = "#3A2317";
        const cupFill = opts.fill || "#FFF8EC";
        let eyes = "", mouth = "", extra = "", cheeks = "";
        const blush = `<ellipse cx="34" cy="78" rx="6" ry="3.5" fill="#E8B4AE"/><ellipse cx="76" cy="78" rx="6" ry="3.5" fill="#E8B4AE"/>`;
        const dotEyes = `<circle cx="42" cy="68" r="3.6" fill="${ink}"/><circle cx="68" cy="68" r="3.6" fill="${ink}"/>`;

        switch (m) {
            case "sleepy":
                eyes = `<path d="M36 68 q6 5 12 0 M62 68 q6 5 12 0" class="ln"/>`;
                mouth = `<ellipse cx="55" cy="84" rx="3.5" ry="4.5" fill="${ink}"/>`;
                extra = `<text x="86" y="30" class="zz">z</text><text x="97" y="19" class="zz small">z</text>`;
                cheeks = blush; break;
            case "stressed":
                eyes = `<path d="M37 63 l9 5 l-9 5 M73 63 l-9 5 l9 5" class="ln"/>`;
                mouth = `<path d="M44 86 q3.5 -4 7 0 t7 0 t7 0" class="ln"/>`;
                extra = `<path d="M88 46 q5 8 0 11 q-5 -3 0 -11z" fill="#9CC9E8" stroke="${ink}" stroke-width="2"/>`; break;
            case "happy":
                eyes = `<path d="M36 70 q6 -7 12 0 M62 70 q6 -7 12 0" class="ln"/>`;
                mouth = `<path d="M43 80 q12 12 24 0z" fill="#C25E5E" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>`;
                cheeks = blush; break;
            case "sad":
                eyes = dotEyes + `<path d="M35 60 l10 -3 M75 60 l-10 -3" class="ln thin"/>`;
                mouth = `<path d="M46 88 q9 -8 18 0" class="ln"/>`;
                extra = `<path d="M68 74 q3 6 0 8 q-3 -2 0 -8z" fill="#9CC9E8" stroke="${ink}" stroke-width="1.6"/>`; break;
            case "excited":
                eyes = star(42, 68, 6, ink) + star(68, 68, 6, ink);
                mouth = `<path d="M44 79 h22 q0 13 -11 13 q-11 0 -11 -13z" fill="#C25E5E" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`;
                extra = `<text x="90" y="34" class="spark">✦</text><text x="10" y="40" class="spark">✧</text>`;
                cheeks = blush; break;
            case "anxious":
                eyes = `<circle cx="42" cy="67" r="6" fill="#fff" stroke="${ink}" stroke-width="2.5"/><circle cx="68" cy="67" r="6" fill="#fff" stroke="${ink}" stroke-width="2.5"/><circle cx="43" cy="68" r="2" fill="${ink}"/><circle cx="67" cy="68" r="2" fill="${ink}"/>`;
                mouth = `<path d="M45 86 q2.5 -3 5 0 t5 0 t5 0 t5 0" class="ln thin"/>`;
                extra = `<path d="M86 50 l6 -4 M88 58 l7 0 M18 50 l-6 -4" class="ln thin"/>`; break;
            case "romantic":
                eyes = heart(42, 68, 7) + heart(68, 68, 7);
                mouth = `<path d="M47 82 q8 7 16 0" class="ln"/>`;
                extra = heart(92, 32, 8, true);
                cheeks = blush; break;
            case "productive":
                eyes = `<rect x="33" y="61" width="17" height="13" rx="4" class="ln thin" fill="#fff"/><rect x="60" y="61" width="17" height="13" rx="4" class="ln thin" fill="#fff"/><path d="M50 66 h10" class="ln thin"/><circle cx="42" cy="68" r="2.6" fill="${ink}"/><circle cx="68" cy="68" r="2.6" fill="${ink}"/>`;
                mouth = `<path d="M47 84 q8 4 15 -2" class="ln"/>`;
                extra = `<g transform="rotate(35 92 34)"><rect x="88" y="16" width="8" height="30" rx="1.5" fill="#E9964E" stroke="${ink}" stroke-width="2"/><path d="M88 46 l4 8 l4 -8z" fill="#FFF8EC" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/></g>`; break;
            case "bored":
                eyes = `<circle cx="42" cy="70" r="3.4" fill="${ink}"/><circle cx="68" cy="70" r="3.4" fill="${ink}"/><path d="M35 66 h14 M61 66 h14" class="ln"/>`;
                mouth = `<path d="M47 85 h16" class="ln"/>`; break;
            case "just existing":
                eyes = dotEyes;
                mouth = `<path d="M50 83 q5 3 10 0" class="ln thin"/>`;
                extra = `<path d="M80 30 a7 7 0 0 1 13 -3 a6 6 0 0 1 9 6 a5 5 0 0 1 -2 9 h-19 a6 6 0 0 1 -1 -12z" fill="#fff" stroke="${ink}" stroke-width="2"/>`;
                cheeks = blush; break;
            case "adventurous":
                eyes = `<circle cx="42" cy="68" r="3.6" fill="${ink}"/><path d="M62 70 q6 -7 12 0" class="ln"/>`;
                mouth = `<path d="M45 80 q10 9 20 -1" class="ln"/>`;
                extra = `<path d="M86 22 l10 -6 l2 18z" fill="#C58A55" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/><path d="M86 22 v30" class="ln thin"/>`;
                cheeks = blush; break;
            case "nostalgic":
                eyes = `<path d="M36 69 q6 -5 12 0 M62 69 q6 -5 12 0" class="ln thin"/>`;
                mouth = `<path d="M48 82 q7 5 14 0" class="ln thin"/>`;
                extra = `<rect x="84" y="18" width="22" height="18" rx="2" fill="#FFF8ED" stroke="${ink}" stroke-width="2" transform="rotate(10 95 27)"/><circle cx="95" cy="27" r="4" fill="#D8B99A" transform="rotate(10 95 27)"/>`;
                cheeks = blush; break;
            case "music":
                eyes = `<path d="M36 69 q6 -6 12 0 M62 69 q6 -6 12 0" class="ln"/>`;
                mouth = `<path d="M47 81 q8 8 16 0" class="ln"/>`;
                extra = `<path d="M22 58 q0 -38 33 -38 q33 0 33 38" fill="none" stroke="${ink}" stroke-width="4"/><rect x="14" y="54" width="12" height="20" rx="5" fill="#E9964E" stroke="${ink}" stroke-width="3"/><rect x="84" y="54" width="12" height="20" rx="5" fill="#E9964E" stroke="${ink}" stroke-width="3"/><text x="98" y="30" class="zz">♪</text>`;
                cheeks = blush; break;
            default:
                eyes = dotEyes;
                mouth = `<path d="M45 81 q10 9 20 0" class="ln"/>`;
                cheeks = blush;
        }

        const hat = opts.hat
            ? `<path d="M30 38 q-4 -20 14 -22 q11 -12 22 0 q18 2 14 22z" fill="#fff" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><path d="M33 33 h44" class="ln thin"/>`
            : "";
        const title = opts.title ? `<title>${escapeHtml(opts.title)}</title>` : "";
        const role = opts.title ? `role="img"` : `aria-hidden="true" focusable="false"`;

        return `<svg viewBox="0 0 120 120" class="cup-svg mood-${m.replace(/\s+/g, "-")}" ${role} xmlns="http://www.w3.org/2000/svg">${title}
            <path d="M88 52 h7 a12 12 0 0 1 0 24 h-7" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round"/>
            <path d="M20 42 h70 v34 a30 30 0 0 1 -30 30 h-10 a30 30 0 0 1 -30 -30z" fill="${cupFill}" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/>
            <ellipse cx="55" cy="44" rx="33" ry="6" fill="#7A4A2A" stroke="${ink}" stroke-width="3"/>
            <path d="M24 92 q8 10 22 12" class="ln thin" opacity=".25"/>
            ${hat}${cheeks}${eyes}${mouth}${extra}
        </svg>`;
    }

    function star(cx, cy, r, ink) {
        const pts = [];
        for (let i = 0; i < 10; i++) {
            const a = (Math.PI / 5) * i - Math.PI / 2;
            const rr = i % 2 === 0 ? r : r * 0.45;
            pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
        }
        return `<polygon points="${pts.join(" ")}" fill="#E9964E" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>`;
    }

    function heart(cx, cy, s, floaty) {
        const d = `M${cx} ${cy + s * 0.7} C${cx - s * 1.4} ${cy - s * 0.2} ${cx - s * 0.6} ${cy - s * 1.2} ${cx} ${cy - s * 0.35} C${cx + s * 0.6} ${cy - s * 1.2} ${cx + s * 1.4} ${cy - s * 0.2} ${cx} ${cy + s * 0.7}z`;
        return `<path d="${d}" fill="#D9536A" stroke="#3A2317" stroke-width="1.8" ${floaty ? 'class="float-heart"' : ""}/>`;
    }

    // ---------- Tiny, safe Markdown renderer ----------
    function inline(md) {
        return escapeHtml(md)
            .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
            .replace(/__(.+?)__/g, "<strong>$1</strong>")
            .replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,!?:;]|$)/g, "$1<em>$2</em>")
            .replace(/`([^`]+)`/g, "<code>$1</code>");
    }

    function renderMarkdown(lines) {
        const out = [];
        let list = null;
        let para = [];
        const flushPara = () => { if (para.length) { out.push(`<p>${para.map(inline).join("<br>")}</p>`); para = []; } };
        const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };

        for (const raw of lines) {
            const line = raw.replace(/\s+$/, "");
            if (!line.trim()) { flushPara(); closeList(); continue; }
            if (/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(line)) { flushPara(); closeList(); continue; }
            const h = line.match(/^\s*#{1,6}\s+(.+?)\s*#*$/);
            if (h) { flushPara(); closeList(); out.push(`<h5>${inline(h[1])}</h5>`); continue; }
            const ul = line.match(/^\s*[-*•+]\s+(.*)$/);
            const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
            if (ul || ol) {
                flushPara();
                const type = ul ? "ul" : "ol";
                if (list !== type) { closeList(); out.push(`<${type}>`); list = type; }
                out.push(`<li>${inline((ul || ol)[1])}</li>`);
                continue;
            }
            closeList();
            para.push(line.trim());
        }
        flushPara(); closeList();
        return out.join("");
    }

    const stripMd = (s) => String(s || "")
        .replace(/[#*_`>]/g, "")
        .replace(/^\s*\d+[.)]\s*/, "")
        .replace(/^\s*(creative\s+)?(coffee\s+)?name\s*[:\-–]\s*/i, "")
        .replace(/^["'“”]+|["'“”]+$/g, "")
        .trim();

    function classify(title) {
        const t = title.toLowerCase();
        if (/^(the\s+)?(creative\s+)?(coffee\s+)?name\b/.test(t)) return "name";
        if (/ingredient|you'?ll need|what goes in/.test(t)) return "ingredients";
        if (/prep|instruction|how to|make it|method|steps|recipe/.test(t)) return "how";
        if (/why|match|mood|vibe|perfect for|reason/.test(t)) return "why";
        return null;
    }

    /** Splits the free-form Gemini text into recipe sections; tolerant of old history rows. */
    function parseRecipe(text) {
        const lines = String(text || "").replace(/\r/g, "").split("\n");
        const s = { name: "", intro: [], ingredients: [], why: [], how: [] };
        let cur = "intro";
        let awaitingName = false;

        for (const line of lines) {
            const m =
                line.match(/^\s*#{1,6}\s+(.+?)\s*#*\s*$/) ||
                line.match(/^\s*\d+[.)]\s*\*\*(.+?)\*\*\s*:?\s*(.*)$/) ||
                line.match(/^\s*\*\*(.+?)\*\*\s*:?\s*(.*)$/);

            if (m) {
                const title = m[1].replace(/[:*]+\s*$/, "").trim();
                const rest = (m[2] || "").replace(/^[:\-–]\s*/, "").trim();
                const kind = classify(stripMd(title) || title);
                if (kind === "name") {
                    if (rest) s.name = s.name || stripMd(rest);
                    else awaitingName = true;
                    cur = "intro";
                    continue;
                }
                if (kind) {
                    cur = kind;
                    if (rest) s[cur].push(rest);
                    continue;
                }
                if (!s.name && /^\s*#/.test(line)) { s.name = stripMd(title); continue; }
            }
            if (awaitingName && line.trim()) { s.name = stripMd(line); awaitingName = false; continue; }
            s[cur].push(line);
        }

        if (!s.name) {
            const bold = String(text || "").match(/\*\*(.+?)\*\*/);
            const firstLine = s.intro.find((l) => l.trim());
            const firstBit = (firstLine || "").split(/(?<=[!.?])\s/)[0];
            s.name = stripMd(bold ? bold[1] : firstBit);
            if (!bold && firstLine) {
                const restOfLine = firstLine.slice(firstLine.indexOf(firstBit) + firstBit.length).trim();
                s.intro.splice(s.intro.indexOf(firstLine), 1, ...(restOfLine ? [restOfLine] : []));
            }
        }
        if (s.name.length > 70) s.name = s.name.slice(0, 67).trim() + "…";
        if (!s.name) s.name = "A cup with no name";
        s.structured = s.ingredients.some((l) => l.trim()) || s.how.some((l) => l.trim());
        return s;
    }

    function recipeHtml(text, whyTitle = "Why this matches your mood") {
        const r = parseRecipe(text);
        if (!r.structured) {
            return { name: r.name, html: `<section class="r-sec r-notes">${renderMarkdown(r.intro.concat(r.why))}</section>` };
        }
        const part = (key, title, cls) => r[key].some((l) => l.trim())
            ? `<section class="r-sec ${cls}"><h4>${title}</h4>${renderMarkdown(r[key])}</section>` : "";
        const intro = r.intro.some((l) => l.trim())
            ? `<section class="r-sec r-intro">${renderMarkdown(r.intro)}</section>` : "";
        return {
            name: r.name,
            html: intro +
                part("ingredients", "Ingredients", "r-ingredients") +
                part("why", whyTitle, "r-why") +
                part("how", "How to make it", "r-how")
        };
    }

    function snippetOf(text) {
        const r = parseRecipe(text);
        const pickLines = (arr) => arr.map((l) => l.replace(/^\s*([-*•+]|\d+[.)])\s+/, "").trim()).filter(Boolean);
        const why = pickLines(r.why);
        const src = (why.length ? why : pickLines(r.intro.length ? r.intro : r.ingredients)).join(" ");
        const plain = stripMd(src.replace(/\s+/g, " "));
        return plain.length > 110 ? plain.slice(0, 107).trim() + "…" : plain;
    }


    // Relative time for gossip ("5m ago")
    const QUOTES = [
        "Espresso yourself. Life is too short for bad coffee.",
        "Behind every successful person is a substantial amount of coffee.",
        "Today's forecast: 99% chance of coffee.",
        "Coffee first. Existential crisis later.",
        "A cup of coffee is basically a hug you can drink.",
        "Your mood called. It wants coffee.",
        "A little caffeine, a little chaos.",
        "Freshly brewed feelings, served daily.",
        "Some days need coffee. Some need a little more coffee.",
        "Life happens. Coffee helps.",
        "You are doing better than your to-do list thinks.",
        "Pour slowly. Good things take a minute."
    ];
    const FACTS = [
        "Fun fact: coffee beans are actually the seeds of a cherry-like fruit.",
        "Somewhere, someone is having their first coffee of the day. Make it count.",
        "A little coffee, a little courage.",
        "The secret ingredient? Probably more coffee.",
        "Fun fact: India's coffee story is said to start in the 1600s, when Baba Budan planted seven beans in the hills of Chikmagalur.",
        "Fun fact: espresso has less caffeine per cup than a big mug of filter coffee. It's just more concentrated.",
        "Fun fact: the word 'latte' simply means 'milk' in Italian.",
        "Fun fact: coffee cherries turn bright red when they're ripe.",
        "Fun fact: cold brew is steeped for hours, which makes it taste smoother and less bitter.",
        "Ghost fact: we can't drink coffee. We just really like holding it."
    ];

    const timeAgo = (value) => {
        const t = Date.parse(value);
        if (Number.isNaN(t)) return "";
        const s = Math.max(0, (Date.now() - t) / 1000);
        if (s < 45) return "just now";
        if (s < 3600) return `${Math.round(s / 60)}m ago`;
        if (s < 86400) return `${Math.round(s / 3600)}h ago`;
        if (s < 86400 * 7) return `${Math.round(s / 86400)}d ago`;
        return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
    };

    const storage = {
        get(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
        set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } }
    };

    window.CB = {
        MOODS, TEMPS, BARISTA_LINES, SPILL_COPY, LOADING_LINES, WISDOM, NICKNAMES, HISTORY_PREVIEW,
        $, reducedMotion, escapeHtml, normMood, moodLabel, tempInfo, pick, localNickname, historyNickname,
        formatDate, tintOf, cupFace, QUOTES, FACTS, renderMarkdown, parseRecipe, recipeHtml, snippetOf, stripMd, timeAgo, storage
    };
})();
