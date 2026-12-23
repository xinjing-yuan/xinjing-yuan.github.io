// The header's menus (<details>): features, more apps and language. They work like the menus on the rest of
// xinjing.app (SnipMark's assets/site.js): one is open at a time; Escape closes it; the arrow keys, Home and End
// move through its links; tabbing out of it, a click elsewhere or a link inside closes it.
// A link with data-language remembers that language for every page on xinjing.app, in the visitor's own
// browser only ("xinjing.language", which language.js and the homepage's redirect read). Nothing is sent anywhere.
(() => {
    const key = "xinjing.language";
    const menus = Array.from(document.querySelectorAll(".site-header details"));
    const linksIn = (menu) => Array.from(menu.querySelectorAll("summary ~ * a"));

    // Focusing alone does not scroll a long menu when the link is already partly in view.
    function focusLink(link) {
        link.focus();
        link.scrollIntoView({ block: "nearest" });
    }

    function close(menu, focusSummary) {
        if (!menu.open) return;
        menu.open = false;
        if (focusSummary) menu.querySelector("summary").focus();
    }

    for (const menu of menus) {
        menu.addEventListener("toggle", () => {
            if (!menu.open) return;
            for (const other of menus) if (other !== menu) close(other, false);
        });

        menu.addEventListener("keydown", (event) => {
            const links = linksIn(menu);
            const index = links.indexOf(document.activeElement);
            if (event.key === "Escape" && menu.open) {
                event.preventDefault();
                close(menu, true);
            } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                if (!links.length) return;
                event.preventDefault();
                menu.open = true;
                const step = event.key === "ArrowDown" ? 1 : -1;
                const next = index < 0 ? (step > 0 ? 0 : links.length - 1) : (index + step + links.length) % links.length;
                focusLink(links[next]);
            } else if ((event.key === "Home" || event.key === "End") && index >= 0) {
                event.preventDefault();
                focusLink(links[event.key === "Home" ? 0 : links.length - 1]);
            }
        });

        menu.addEventListener("focusout", (event) => {
            if (menu.open && event.relatedTarget && !menu.contains(event.relatedTarget)) close(menu, false);
        });

        menu.addEventListener("click", (event) => {
            const link = event.target.closest("a");
            if (!link || !menu.contains(link)) return;
            if (link.dataset.language) {
                try { localStorage.setItem(key, link.dataset.language); } catch {}
            }
            close(menu, false);
        });
    }

    document.addEventListener("click", (event) => {
        for (const menu of menus) if (menu.open && !menu.contains(event.target)) close(menu, false);
    });
})();
