// Each chapter's items sit side by side in a row that scrolls sideways: swipe it with a trackpad or finger,
// or use the arrows and dots. While it's in view it moves on by itself; once the visitor moves it, it stays
// where they put it until they press play. Pointing at it also holds it. Silent clips play over their still
// picture. Nothing moves by itself when motion is reduced. Without JavaScript, the row can still be scrolled.
(() => {
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const carousels = Array.from(document.querySelectorAll(".carousel"), setUp);

    function setUp(root) {
        const track = root.querySelector(".carousel-track");
        const slides = Array.from(track.children);
        const dots = Array.from(root.querySelectorAll(".carousel-dot"));
        const [previous, next] = root.querySelectorAll(".carousel-arrow");
        const toggle = root.querySelector(".carousel-toggle");
        const firstSlide = dots.map((_, item) => slides.findIndex((slide) => Number(slide.dataset.item) === item));
        const carousel = { root, visible: false, update };
        let current = -1;
        let target = -1;
        let manual = false;
        let pointed = false;

        function mark(index) {
            if (index === current) return;
            current = index;
            slides.forEach((slide, i) => { slide.inert = i !== index; });
            // Taking the mark off and putting it back restarts the dot's timer, also between two pictures of one item.
            dots.forEach((dot) => dot.removeAttribute("aria-current"));
            void root.offsetWidth;
            dots[Number(slides[index].dataset.item)].setAttribute("aria-current", "true");
            previous.disabled = index === 0;
            next.disabled = index === slides.length - 1;
            update();
        }

        function go(index, behavior = reducedMotion.matches ? "instant" : "smooth") {
            if (index === current || index < 0 || index >= slides.length) return;
            target = index;
            track.scrollTo({ left: index * track.clientWidth, behavior });
        }

        function stop() {
            manual = true;
            update();
        }

        // After the last item, the first one fades in instead of the whole row rushing back.
        async function advance() {
            if (current < slides.length - 1) return go(current + 1);
            await track.animate({ opacity: 0 }, { duration: 260, fill: "forwards" }).finished;
            go(0, "instant");
            track.getAnimations().forEach((animation) => animation.cancel());
            track.animate({ opacity: [0, 1] }, { duration: 320 });
        }

        function update() {
            const playing = carousel.visible && !manual && !reducedMotion.matches;
            root.classList.toggle("is-advancing", playing && !pointed && !root.querySelector(":focus-visible"));
            root.classList.toggle("is-paused", manual);
            toggle.setAttribute("aria-label", manual ? toggle.dataset.play : toggle.dataset.pause);
            // Ready before it slides into view.
            if (carousel.visible) slides[current + 1]?.querySelector("img")?.decode().catch(() => {});
            slides.forEach((slide, index) => {
                const clip = slide.querySelector(".clip");
                if (!clip) return;
                if (carousel.visible && index === current && !reducedMotion.matches) clip.play().catch(() => {});
                else clip.pause();
            });
        }

        track.addEventListener("scroll", () => {
            const index = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
            if (target >= 0 && index !== target) return;  // still on the way
            if (target < 0 && index !== current) manual = true;  // swiped by hand
            target = -1;
            mark(index);
        }, { passive: true });
        track.addEventListener("pointerdown", () => { target = -1; }, { passive: true });
        track.addEventListener("wheel", (event) => {
            if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) target = -1;
        }, { passive: true });
        // The current dot's bar is the timer, so holding the row keeps the time that's left.
        root.addEventListener("animationend", (event) => {
            if (!event.target.classList.contains("carousel-dot")) return;
            const dialog = document.querySelector("dialog[open]");
            if (dialog) dialog.addEventListener("close", advance, { once: true });
            else advance();
        });
        previous.addEventListener("click", () => { stop(); go(current - 1); });
        next.addEventListener("click", () => { stop(); go(current + 1); });
        dots.forEach((dot, item) => dot.addEventListener("click", () => { stop(); go(firstSlide[item]); }));
        toggle.addEventListener("click", () => {
            manual = !manual;
            update();
        });
        for (const type of ["pointerenter", "pointerleave"]) {
            root.addEventListener(type, (event) => {
                pointed = type === "pointerenter" && event.pointerType === "mouse";
                update();
            });
        }
        root.addEventListener("focusin", update);
        root.addEventListener("focusout", () => requestAnimationFrame(update));
        for (const clip of root.querySelectorAll(".clip")) {
            clip.addEventListener("playing", () => clip.classList.add("is-playing"), { once: true });
        }
        // A link to an item (from the header's menu or another page) has already scrolled the row to it.
        root.querySelector(".carousel-controls").hidden = false;
        root.classList.add("is-ready");
        mark(Math.round(track.scrollLeft / track.clientWidth));
        return carousel;
    }

    const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            const carousel = carousels.find(({ root }) => root === entry.target);
            carousel.visible = entry.isIntersecting;
            // The other pictures are off to the side, so lazy loading would leave them until they're shown.
            if (carousel.visible) for (const image of carousel.root.querySelectorAll("img")) image.loading = "eager";
            carousel.update();
        }
    }, { threshold: .5 });
    for (const { root } of carousels) observer.observe(root);
    reducedMotion.addEventListener("change", () => { for (const carousel of carousels) carousel.update(); });

    // A link to an item shows its whole row, arrows included. The browser only lines up the item's top, and Safari
    // can do that before the styles arrive, so this runs again once the page has loaded.
    function showLinkedItem() {
        const slide = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
        const root = slide?.closest(".carousel");
        if (!root) return;
        const track = root.querySelector(".carousel-track");
        const index = Array.prototype.indexOf.call(track.children, slide);
        if (Math.round(track.scrollLeft / track.clientWidth) !== index) {
            track.scrollTo({ left: index * track.clientWidth, behavior: "instant" });
        }
        const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        const box = root.getBoundingClientRect();
        const space = Math.max(0, (innerHeight - header - box.height) / 2);
        window.scrollTo({ top: scrollY + box.top - header - space, behavior: "instant" });
    }
    addEventListener("hashchange", showLinkedItem);
    if (document.readyState === "complete") showLinkedItem();
    else addEventListener("load", showLinkedItem, { once: true });

    // Sections fade in the first time they scroll into view.
    if (!reducedMotion.matches) {
        const reveal = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                entry.target.classList.add("is-revealed");
                reveal.unobserve(entry.target);
            }
        }, { rootMargin: "0px 0px -8% 0px" });
        for (const element of document.querySelectorAll(".loop-steps, .privacy-panel, .closing")) {
            element.classList.add("will-reveal");
            reveal.observe(element);
        }
    }
})();
