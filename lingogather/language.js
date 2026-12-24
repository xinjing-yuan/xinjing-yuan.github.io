// The support and privacy pages hold every language. This shows one at a time: the one in the address
// (support.html#zh-hans), else the one the visitor last chose in a language menu on xinjing.app (kept in their
// own browser only, shared with SnipMark's pages), else the browser's. It runs before the page is drawn.
// The rules are the same as on the rest of xinjing.app (SnipMark's document-language.js); menus.js keeps the choice.
(() => {
    const key = "xinjing.language";
    const root = document.documentElement;
    const tags = { "en": "en", "zh-hans": "zh-Hans", "zh-hant": "zh-Hant", "es": "es", "ar": "ar", "fr": "fr", "de": "de", "it": "it", "ja": "ja", "ko": "ko", "th": "th", "pt": "pt", "ru": "ru", "id": "id", "vi": "vi", "tr": "tr", "pl": "pl", "nl": "nl", "hi": "hi", "uk": "uk", "cs": "cs", "sv": "sv", "da": "da", "ro": "ro", "el": "el", "hu": "hu", "fi": "fi", "nb": "nb", "ms": "ms", "sk": "sk", "hr": "hr", "sr-latn": "sr-Latn" };
    const rightToLeft = ["ar"];
    const known = (id) => Object.prototype.hasOwnProperty.call(tags, id);

    function preferred() {
        for (const language of navigator.languages?.length ? navigator.languages : [navigator.language ?? ""]) {
            const tag = String(language).toLowerCase();
            if (tag === "en" || tag.startsWith("en-")) return "en";
            if (tag === "zh" || tag.startsWith("zh-")) return /^zh-(tw|hk|mo|hant)\b/.test(tag) ? "zh-hant" : "zh-hans";
            if (tag === "es" || tag.startsWith("es-")) return "es";
            if (tag === "ar" || tag.startsWith("ar-")) return "ar";
            if (tag === "fr" || tag.startsWith("fr-")) return "fr";
            if (tag === "de" || tag.startsWith("de-")) return "de";
            if (tag === "it" || tag.startsWith("it-")) return "it";
            if (tag === "ja" || tag.startsWith("ja-")) return "ja";
            if (tag === "ko" || tag.startsWith("ko-")) return "ko";
            if (tag === "th" || tag.startsWith("th-")) return "th";
            if (tag === "pt" || tag.startsWith("pt-")) return "pt";
            if (tag === "ru" || tag.startsWith("ru-")) return "ru";
            if (tag === "id" || tag.startsWith("id-") || tag === "in" || tag.startsWith("in-")) return "id";  // in is the old code
            if (tag === "vi" || tag.startsWith("vi-")) return "vi";
            if (tag === "tr" || tag.startsWith("tr-")) return "tr";
            if (tag === "pl" || tag.startsWith("pl-")) return "pl";
            if (tag === "nl" || tag.startsWith("nl-")) return "nl";
            if (tag === "hi" || tag.startsWith("hi-")) return "hi";
            if (tag === "uk" || tag.startsWith("uk-")) return "uk";
            if (tag === "cs" || tag.startsWith("cs-")) return "cs";
            if (tag === "sv" || tag.startsWith("sv-")) return "sv";
            if (tag === "da" || tag.startsWith("da-")) return "da";
            if (tag === "ro" || tag.startsWith("ro-")) return "ro";
            if (tag === "el" || tag.startsWith("el-")) return "el";
            if (tag === "hu" || tag.startsWith("hu-")) return "hu";
            if (tag === "fi" || tag.startsWith("fi-")) return "fi";
            if (/^(nb|nn|no)(-|$)/.test(tag)) return "nb";  // no and nn: Norwegian without or with the other spelling
            if (tag === "ms" || tag.startsWith("ms-")) return "ms";
            if (tag === "sk" || tag.startsWith("sk-")) return "sk";
            if (tag === "hr" || tag.startsWith("hr-") || tag === "bs" || tag.startsWith("bs-")) return "hr";
            if (tag === "sr" || tag.startsWith("sr-") || tag === "sh" || tag.startsWith("sh-")) return "sr-latn";
        }
        return "en";
    }

    function chosen() {
        try {
            const language = localStorage.getItem(key);
            return known(language) ? language : null;
        } catch {
            return null;
        }
    }

    // A page written in only some languages lists them (<html data-languages="en zh-hans">). The others see
    // English, and Traditional Chinese readers the Simplified Chinese one.
    function written(language) {
        const languages = root.dataset.languages?.split(" ") ?? [language];
        if (languages.includes(language)) return language;
        return language === "zh-hant" && languages.includes("zh-hans") ? "zh-hans" : "en";
    }

    function show() {
        // A section's anchor starts with its language, like #zh-hans-icloud.
        const anchor = location.hash.slice(1).toLowerCase();
        const previous = root.dataset.language;
        const language = written(Object.keys(tags).find((id) => anchor === id || anchor.startsWith(`${id}-`))
            ?? chosen() ?? previous ?? preferred());
        root.dataset.language = language;
        root.lang = tags[language];
        root.dir = rightToLeft.includes(language) ? "rtl" : "ltr";
        const heading = document.querySelector(`#${language} h1`);
        if (heading) document.title = heading.textContent.replaceAll("\u00ad", "");  // where a long word may break
        return language !== previous;
    }

    show();
    document.addEventListener("DOMContentLoaded", show);
    window.addEventListener("hashchange", () => {
        // The browser couldn't scroll to a language that was still hidden.
        if (show()) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
    });
})();
