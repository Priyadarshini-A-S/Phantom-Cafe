/* Coffee Barista: the café dashboard (cards, ghosts talking, random quotes). Loaded last. */
(() => {
    "use strict";
    const { $, QUOTES } = window.CB;
    const { cycle, rooms, sowBeans, wireGhostFallbacks } = window.CB.ui;

    const CARD_LINES = {
        mood: [
            "Hey hey! Tell me how you're feeling. I've got just the brew for you.",
            "Stressed? Sleepy? Secretly thrilled? I've got a cup for that.",
            "Your mood called. It wants coffee."
        ],
        song: [
            "Okay DJ! What's that one song you can't stop playing? Let me brew to its beat.",
            "Tell me the beat. I'll bring the brew.",
            "Headphones on, kettle on."
        ],
        gossip: [
            "Psst… the hottest conversations happen over coffee. What happens in this café stays in this café.",
            "We promise we won't tell. Probably.",
            "Pull up a chair. What's the tea?"
        ],
        diary: [
            "Remember that coffee you loved last Tuesday? I've got receipts.",
            "Every cup tells a story. I keep them all.",
            "Your coffee diary misses you."
        ]
    };
    const SONG_CAPTIONS = [
        "One song. One cup. One perfect vibe.",
        "Your music taste, but make it coffee.",
        "Tell me the beat. I'll bring the brew."
    ];

    // ---------- random quote generator ----------
    let quoteIndex = Math.floor(Math.random() * QUOTES.length);
    function nextQuote() {
        quoteIndex = (quoteIndex + 1 + Math.floor(Math.random() * (QUOTES.length - 1))) % QUOTES.length;
        const q = $("quoteText");
        q.classList.remove("swap");
        void q.offsetWidth;
        q.textContent = QUOTES[quoteIndex];
        q.classList.add("swap");
    }

    function init() {
        wireGhostFallbacks();
        rooms.init();
        sowBeans($("cafeBeans"), window.innerWidth < 600 ? 6 : 10);

        $("quoteText").textContent = QUOTES[quoteIndex];
        $("quoteNext").addEventListener("click", nextQuote);
        setInterval(() => { if (!rooms.current && !document.hidden) nextQuote(); }, 20000);

        // Each card's ghost talks on its own rhythm (staggered so they don't all change at once).
        document.querySelectorAll(".bubble--card").forEach((el, i) => {
            const lines = CARD_LINES[el.dataset.lines];
            if (lines) cycle(el, lines, 9000, i * 2200);
        });
        cycle($("songCaption"), SONG_CAPTIONS, 5000, 1000);

        // A little hello when you hover a card: its ghost waves (bobs higher).
        document.querySelectorAll(".card").forEach((card) => {
            card.addEventListener("mouseenter", () => card.classList.add("is-awake"));
            card.addEventListener("mouseleave", () => card.classList.remove("is-awake"));
        });

        document.body.classList.add("is-ready");
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();
