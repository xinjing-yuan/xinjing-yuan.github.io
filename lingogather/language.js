// The support and privacy pages hold every language. This shows one at a time: the one in the
// address (support.html#zh-hans), or the browser's. It runs before the page is drawn.
(() => {
    const root = document.documentElement;
    const tags = { "en": "en", "zh-hans": "zh-Hans", "zh-hant": "zh-Hant" };

    function preferred() {
        for (const tag of navigator.languages) {
            const { language, script } = new Intl.Locale(tag).maximize();
            if (language === "en") return "en";
            if (language === "zh") return script === "Hant" ? "zh-hant" : "zh-hans";
        }
        return "en";
    }

    function show() {
        // A section's anchor starts with its language, like #zh-hans-icloud.
        const anchor = location.hash.slice(1);
        const previous = root.dataset.language;
        const language = Object.keys(tags).find((id) => anchor.startsWith(id)) ?? previous ?? preferred();
        root.dataset.language = language;
        root.lang = tags[language];
        const heading = document.querySelector(`#${language} h1`);
        if (heading) document.title = heading.textContent;
        return language !== previous;
    }

    show();
    document.addEventListener("DOMContentLoaded", show);
    document.addEventListener("click", (event) => {
        const menu = event.target.closest(".languages");
        for (const open of document.querySelectorAll(".languages[open]")) {
            if (open !== menu || event.target.closest(".languages a")) open.open = false;
        }
    });
    window.addEventListener("hashchange", () => {
        // The browser couldn't scroll to a language that was still hidden.
        if (show()) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
    });
})();
