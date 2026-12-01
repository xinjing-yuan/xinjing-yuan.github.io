// Frames with several pictures move on by themselves, and silent clips play over their still picture.
// Both stop out of view, when the visitor pauses them, and when motion is reduced. Pointing at a frame or
// choosing a picture also keeps it there. Without JavaScript, the pictures can be scrolled sideways.
(() => {
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const frames = Array.from(document.querySelectorAll(".slides"), setUp);

    function setUp(root) {
        const track = root.querySelector(".slides-track");
        const slides = Array.from(track.children);
        const dots = Array.from(root.querySelectorAll(".slides-dot"));
        const toggle = root.querySelector(".slides-toggle");
        const items = Array.from(root.parentElement.querySelectorAll("[data-slides]"), (item) => ({
            item, link: item.querySelector("a"), slides: item.dataset.slides.split(" ").map(Number),
        }));
        const frame = { root, slides, visible: false, update };
        let current = -1;
        let target = -1;
        let paused = false;
        let pointed = false;

        function mark(index) {
            if (index === current) return;
            current = index;
            dots.forEach((dot, i) => i === index ? dot.setAttribute("aria-current", "true") : dot.removeAttribute("aria-current"));
            for (const entry of items) entry.item.classList.toggle("is-shown", entry.slides.includes(index));
            update();
        }

        function go(index, behavior = reducedMotion.matches ? "instant" : "smooth") {
            if (index === current) return;
            target = index;
            track.scrollTo({ left: index * track.clientWidth, behavior });
        }

        function pause(value) {
            paused = value;
            update();
        }

        // After the last picture, the first one fades in instead of the whole row rushing back.
        async function advance() {
            if (current < slides.length - 1) return go(current + 1);
            await track.animate({ opacity: 0 }, { duration: 260, fill: "forwards" }).finished;
            go(0, "instant");
            track.getAnimations().forEach((animation) => animation.cancel());
            track.animate({ opacity: [0, 1] }, { duration: 320 });
        }

        function update() {
            const playing = frame.visible && !paused && !reducedMotion.matches && !root.closest("[inert]");
            root.classList.toggle("is-advancing", playing && !pointed && !root.querySelector(":focus-visible"));
            root.classList.toggle("is-paused", paused);
            // Ready before it slides into view.
            if (playing) slides[current + 1]?.querySelector("img")?.decode().catch(() => {});
            toggle.setAttribute("aria-label", paused ? toggle.dataset.play : toggle.dataset.pause);
            slides.forEach((slide, index) => {
                const clip = slide.querySelector(".clip");
                if (!clip) return;
                if (playing && index === current) clip.play().catch(() => {});
                else clip.pause();
            });
        }

        track.addEventListener("scroll", () => {
            const index = Math.round(track.scrollLeft / track.clientWidth);
            if (target >= 0 && index !== target) return;  // still on the way
            if (target < 0 && index !== current) paused = true;  // swiped by hand
            target = -1;
            mark(index);
        }, { passive: true });
        track.addEventListener("pointerdown", () => { target = -1; }, { passive: true });
        track.addEventListener("wheel", (event) => {
            if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) target = -1;
        }, { passive: true });
        // The current dot's progress bar is the timer, so pausing keeps the time that's left.
        root.addEventListener("animationend", (event) => {
            if (!event.target.classList.contains("slides-dot")) return;
            const dialog = document.querySelector("dialog[open]");
            if (dialog) dialog.addEventListener("close", advance, { once: true });
            else advance();
        });
        dots.forEach((dot, index) => dot.addEventListener("click", () => { pause(true); go(index); }));
        toggle.addEventListener("click", () => pause(!paused));
        for (const { link, slides: [first] } of items) {
            link.addEventListener("click", (event) => {
                event.preventDefault();
                pause(true);
                go(first);
            });
        }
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
        root.querySelector(".slides-nav").hidden = false;
        mark(0);
        return frame;
    }

    const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            const frame = frames.find(({ root }) => root === entry.target);
            frame.visible = entry.isIntersecting;
            // The other pictures are off to the side, so lazy loading would leave them until they're shown.
            if (frame.visible) for (const image of frame.root.querySelectorAll("img")) image.loading = "eager";
            frame.update();
        }
    }, { threshold: .5 });
    for (const { root } of frames) observer.observe(root);
    const updateAll = () => { for (const frame of frames) frame.update(); };
    document.addEventListener("featurechange", updateAll);
    reducedMotion.addEventListener("change", updateAll);
})();
