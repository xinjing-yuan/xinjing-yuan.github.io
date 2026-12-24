// The Tips and Tricks page: a clip plays while it is in view, unless the visitor paused it or asked for less motion.
(() => {
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver((entries) => {
        for (const { target: clip, isIntersecting } of entries) {
            if (!isIntersecting) {
                clip.dataset.leaving = "";
                clip.pause();
            } else if (!reducedMotion.matches && !("paused" in clip.dataset)) {
                clip.play().catch(() => {});
            }
        }
    }, { threshold: .5 });
    for (const clip of document.querySelectorAll(".tip video")) {
        clip.addEventListener("pause", () => {
            if ("leaving" in clip.dataset) delete clip.dataset.leaving;
            else clip.dataset.paused = "";
        });
        clip.addEventListener("play", () => {
            delete clip.dataset.paused;
            delete clip.dataset.leaving;
        });
        observer.observe(clip);
    }
})();
