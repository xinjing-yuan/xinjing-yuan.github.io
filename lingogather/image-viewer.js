(() => {
    const viewer = document.querySelector(".image-viewer");
    if (!viewer || typeof viewer.showModal !== "function") return;

    const stage = viewer.querySelector(".image-viewer-stage");
    const scaleButton = viewer.querySelector(".viewer-scale");
    const photo = new Image();
    stage.append(photo);
    let opener;
    let returnPosition;

    function setZoom(zoom) {
        stage.classList.toggle("is-zoomed", zoom);
        scaleButton.textContent = zoom ? scaleButton.dataset.fit : scaleButton.dataset.zoom;
        scaleButton.setAttribute("aria-pressed", String(zoom));
        // In right-to-left languages the scroll position is negative.
        const direction = getComputedStyle(stage).direction === "rtl" ? -1 : 1;
        stage.scrollLeft = zoom ? direction * (stage.scrollWidth - stage.clientWidth) / 2 : 0;
        stage.scrollTop = zoom ? (stage.scrollHeight - stage.clientHeight) / 2 : 0;
    }

    scaleButton.addEventListener("click", () => setZoom(!stage.classList.contains("is-zoomed")));
    viewer.addEventListener("click", (event) => {
        if (event.target === viewer) viewer.close();
    });
    viewer.addEventListener("close", () => {
        photo.removeAttribute("src");
        window.scrollTo({ ...returnPosition, behavior: "instant" });
        requestAnimationFrame(() => {
            if (!viewer.open && opener && !opener.closest("[inert]")) {
                opener.focus({ preventScroll: true });
            }
        });
    });

    for (const link of document.querySelectorAll(".image-demo")) {
        const image = link.querySelector("img");
        link.setAttribute("aria-haspopup", "dialog");
        link.addEventListener("click", (event) => {
            if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

            event.preventDefault();
            opener = link;
            returnPosition = { left: scrollX, top: scrollY };
            photo.src = link.href;
            photo.alt = image.alt;
            viewer.showModal();
            setZoom(false);
        });
    }
})();
