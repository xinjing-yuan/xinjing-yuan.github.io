// SnipMark's home page: the long capture demo (D-1161). Four steps, each a button under the stage: select a
// notes window and press L; scroll it with pauses, a picture at each (the panel's preview grows as the long
// image does); the four screens joined into one image, where the top and bottom bars, the stuck bar and the
// floating button are left once and the sidebar is left out; the image in its window, where Add Sidebars puts
// the sidebar back (a visitor can click it too). The page's HTML is that last step; the window is made here
// from the joined image's parts.
(function () {
  "use strict";

  const root = document.querySelector('[data-demo="long-capture"]');
  if (!root || !window.Demo) return;
  const stage = root.querySelector(".long-stage");
  const scene = root.querySelector(".long-scene");
  const pan = scene.querySelector(".long-pan");
  const app = scene.querySelector(".long-app");
  const image = scene.querySelector(".long-image");
  const imageSide = image.querySelector(".long-side");
  const imageMain = image.querySelector(".long-main");
  const markers = Array.from(image.querySelectorAll(".long-marker")); // 1 (top), 2, 3, 1 (bottom)
  const result = scene.querySelector(".long-result");
  const sidebarsButton = result.querySelector(".long-sidebars");
  const sidebarsMarker = result.querySelector(".long-marker-sidebars");
  const sizeValue = result.querySelector(".long-size-value");
  const shotsLayer = scene.querySelector(".long-shots");
  const dim = scene.querySelector(".long-dim");
  const corners = scene.querySelector(".long-corners");
  const frameRing = scene.querySelector(".long-frame");
  const flash = scene.querySelector(".long-flash");
  const panel = scene.querySelector(".long-panel");
  const thumb = panel.querySelector(".long-thumb");
  const panelSize = panel.querySelector(".long-panel-size");
  const hint = panel.querySelector(".long-hint");
  const pointer = scene.querySelector(".long-pointer");
  const ring = pointer.querySelector(".long-click");
  const keys = scene.querySelector(".long-keys");
  const stepButtons = Array.from(root.querySelectorAll(".long-steps [data-step]"));
  const notes = Array.from(root.querySelectorAll(".long-notes > li"));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  const STILL = 3; // the image in its window: what the page's HTML shows
  const SIDE = 120; // the sidebar's width
  const MAIN = 350; // what scrolls: its width
  const VIEW = 442; // how much of the page the window shows
  const SCROLLS = [0, 152, 305, 458]; // where the page stands at each picture
  const POINTS = 720 / MAIN; // the image's size in points, as the panel and the window write it
  const WINDOW = { x: 110, y: 70 };
  const ROW = { x: 134, y: 252, k: 0.3, gap: 16 };
  const STACK = { lx: 352.5, ly: 86, k: 0.5 };
  // Fitted in the window's canvas (y 106 to 620, centred on x 440), without and with the sidebar.
  const FIT = { k: 490 / 952, ly: 118 };
  FIT.lx = 440 - (MAIN * FIT.k) / 2;
  FIT.lxSides = 440 - ((SIDE + MAIN) * FIT.k) / 2 + SIDE * FIT.k;

  // MARK: The window, made from the image's parts

  function screenParts(target, scroll) {
    target.appendChild(imageSide.cloneNode(true));
    const main = imageMain.cloneNode(true);
    main.style.setProperty("--view", String(VIEW));
    main.style.setProperty("--scroll", String(scroll));
    target.appendChild(main);
    return main;
  }

  const appMain = screenParts(app, 0);
  const thumbMain = imageMain.cloneNode(true);
  thumb.appendChild(thumbMain);

  // MARK: Moving things

  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  function instant(step) { return step.instant || reduce.matches; }

  function abortError() {
    const error = new Error("The step was left");
    error.name = "AbortError";
    return error;
  }

  function sleep(step, ms) { return instant(step) ? Promise.resolve() : step.wait(ms); }

  // Runs frame(t) from 0 to 1 over ms (at once when the step is instant).
  function animate(step, ms, frame, ease) {
    if (instant(step) || !ms) {
      frame(1);
      return Promise.resolve();
    }
    if (step.signal.aborted) return Promise.reject(abortError());
    ease = ease || easeInOut;
    return new Promise((resolve, reject) => {
      let start = null;
      let id = 0;
      const stop = () => { cancelAnimationFrame(id); reject(abortError()); };
      step.signal.addEventListener("abort", stop, { once: true });
      const tick = (time) => {
        if (start === null) start = time;
        const t = Math.min(1, (time - start) / ms);
        frame(ease(t));
        if (t < 1) {
          id = requestAnimationFrame(tick);
        } else {
          step.signal.removeEventListener("abort", stop);
          resolve();
        }
      };
      id = requestAnimationFrame(tick);
    });
  }

  function show(element, on) { element.classList.toggle("is-shown", on); }
  const mix = (a, b, t) => a + (b - a) * t;

  // Where an element is, in design pixels on the desktop (the pan's coordinates, whatever the phone shift).
  function where(element) {
    const box = pan.getBoundingClientRect();
    const scale = box.width / 880;
    const rect = element.getBoundingClientRect();
    return { x: (rect.left - box.left) / scale, y: (rect.top - box.top) / scale, w: rect.width / scale, h: rect.height / scale };
  }

  // MARK: The pointer and the keys

  const cursor = { x: 720, y: 600 };

  function placePointer() {
    pointer.style.setProperty("--px", cursor.x.toFixed(2));
    pointer.style.setProperty("--py", cursor.y.toFixed(2));
  }

  function pointAt(x, y) {
    cursor.x = x;
    cursor.y = y;
    placePointer();
  }

  function move(step, x, y, ms) {
    const from = { x: cursor.x, y: cursor.y };
    const distance = Math.hypot(x - from.x, y - from.y);
    if (ms == null) ms = Math.min(950, 300 + distance * 1.5);
    return animate(step, distance < 0.5 ? 0 : ms, (t) => pointAt(mix(from.x, x, t), mix(from.y, y, t)));
  }

  function restartAnimation(element) {
    element.classList.remove("is-on");
    void element.offsetWidth;
    element.classList.add("is-on");
  }

  function click(step) { if (!instant(step)) restartAnimation(ring); }

  async function press(step, name) {
    keys.querySelector("kbd").textContent = name;
    if (instant(step)) return;
    show(keys, true);
    await sleep(step, 380);
  }

  function letGo() { show(keys, false); }

  function pulse(index, step) {
    if (instant(step)) return;
    const note = notes[index];
    note.classList.add("is-lit");
    setTimeout(() => note.classList.remove("is-lit"), 1600);
  }

  // MARK: The page, the panel, the image

  function sizeText(width, view) {
    return Math.round(width * POINTS) + " × " + Math.round((52 + view) * POINTS);
  }

  function setScroll(scroll) { appMain.style.setProperty("--scroll", scroll.toFixed(2)); }

  // The panel after picture `index`: the image so far (the bars at its ends), fitted into the preview.
  function preview(index) {
    if (index < 0) {
      show(thumb, false);
      panelSize.textContent = "";
      return;
    }
    const view = SCROLLS[index] + VIEW;
    const k = Math.min(156 / MAIN, 220 / (52 + view));
    thumbMain.style.setProperty("--view", String(view));
    thumb.style.setProperty("--tk", k.toFixed(4));
    thumb.style.setProperty("--tx", ((156 - MAIN * k) / 2).toFixed(2));
    show(thumb, true);
    panelSize.innerHTML = sizeText(MAIN, view) + "<small>@2x</small>";
  }

  function shoot(step, index) {
    if (!instant(step)) restartAnimation(flash);
    preview(index);
  }

  function setHint(which) { hint.setAttribute("data-hint", which); }

  const placed = { lx: FIT.lx, ly: FIT.ly, k: FIT.k };

  function placeImage(lx, ly, k) {
    placed.lx = lx;
    placed.ly = ly;
    placed.k = k;
    image.style.setProperty("--lx", lx.toFixed(2));
    image.style.setProperty("--ly", ly.toFixed(2));
    image.style.setProperty("--k", k.toFixed(5));
  }

  function moveImage(step, to, ms) {
    const from = { lx: placed.lx, ly: placed.ly, k: placed.k };
    return animate(step, ms, (t) => placeImage(mix(from.lx, to.lx, t), mix(from.ly, to.ly, t), mix(from.k, to.k, t)));
  }

  let sidebars = false;

  function markSidebars(on) {
    sidebars = on;
    image.classList.toggle("has-sidebars", on);
    sidebarsButton.classList.toggle("is-on", on);
    sizeValue.textContent = sizeText(on ? SIDE + MAIN : MAIN, 900);
  }

  // Add Sidebars: the sidebar shows beside what scrolls and the image stays centred in the window.
  function setSidebars(step, on) {
    markSidebars(on);
    return moveImage(step, { lx: on ? FIT.lxSides : FIT.lx, ly: FIT.ly, k: FIT.k }, 380);
  }

  // MARK: The steps

  function reset() {
    show(app, true);
    setScroll(0);
    show(dim, false);
    dim.classList.remove("is-light");
    show(corners, false);
    show(frameRing, false);
    show(panel, false);
    preview(-1);
    setHint("scroll");
    shotsLayer.textContent = "";
    show(image, false);
    markSidebars(false);
    placeImage(STACK.lx, STACK.ly, STACK.k);
    markers.forEach((marker) => show(marker, false));
    show(sidebarsMarker, false);
    show(result, false);
    notes.forEach((note) => note.classList.remove("is-lit"));
    show(pointer, false);
    pointAt(720, 600);
    show(keys, false);
  }

  // The selection on the window, as the next steps start from it.
  function selected() {
    show(dim, true);
    dim.classList.add("is-light");
    show(frameRing, true);
    show(panel, true);
    show(pointer, true);
    pointAt(380, 300);
  }

  async function selectTheWindow(step) {
    show(pointer, true);
    await sleep(step, 300);
    await move(step, 380, 300);
    show(dim, true); // the window under the pointer lights up
    await sleep(step, 350);
    click(step);
    show(corners, true);
    await sleep(step, 500);
    await press(step, "L");
    show(corners, false);
    selected();
    await sleep(step, 700);
    letGo();
  }

  async function scrollWithPauses(step) {
    selected();
    await sleep(step, 400);
    shoot(step, 0);
    for (let i = 1; i < SCROLLS.length; i++) {
      await sleep(step, 450);
      const from = SCROLLS[i - 1];
      await animate(step, 650, (t) => setScroll(mix(from, SCROLLS[i], t)));
      setHint("shots");
      await sleep(step, 260); // it settles: a picture
      shoot(step, i);
    }
    await sleep(step, 700);
    await press(step, "⏎");
    await sleep(step, 500);
    letGo();
  }

  // The four screens deal out in a row from the window, then come together as one image: each one's own
  // copies of the bars, the stuck bar and the floating button fade, and so do the sidebars.
  async function join(step) {
    setScroll(SCROLLS[SCROLLS.length - 1]);
    if (!instant(step)) {
      const shots = SCROLLS.map((scroll) => {
        const shot = document.createElement("div");
        shot.className = "long-screen long-shot";
        screenParts(shot, scroll);
        shot.style.setProperty("--sx", String(WINDOW.x));
        shot.style.setProperty("--sy", String(WINDOW.y));
        shot.style.setProperty("--sk", "1");
        shotsLayer.appendChild(shot);
        return shot;
      });
      show(app, false);
      const place = (shot, x, y, k) => {
        shot.style.setProperty("--sx", x.toFixed(2));
        shot.style.setProperty("--sy", y.toFixed(2));
        shot.style.setProperty("--sk", k.toFixed(4));
      };
      const rowAt = (i) => ({ x: ROW.x + i * (470 * ROW.k + ROW.gap), y: ROW.y, k: ROW.k });
      const stackAt = (i) => ({ x: STACK.lx - SIDE * STACK.k, y: STACK.ly + SCROLLS[i] * STACK.k, k: STACK.k });
      await animate(step, 750, (t) => shots.forEach((shot, i) => {
        const to = rowAt(i);
        place(shot, mix(WINDOW.x, to.x, t), mix(WINDOW.y, to.y, t), mix(1, to.k, t));
      }));
      await sleep(step, 900);
      const last = shots.length - 1;
      shots.forEach((shot, i) => {
        shot.classList.add("is-joined");
        const fade = (selector) => shot.querySelector(selector).classList.add("is-faded");
        fade(".long-side");
        if (i > 0) { fade(".long-top"); fade(".long-sticky"); }
        if (i < last) { fade(".long-bottom"); fade(".long-float"); }
      });
      await animate(step, 950, (t) => shots.forEach((shot, i) => {
        const from = rowAt(i);
        const to = stackAt(i);
        place(shot, mix(from.x, to.x, t), mix(from.y, to.y, t), mix(from.k, to.k, t));
      }));
      await sleep(step, 250);
    }
    show(app, false);
    image.classList.add("is-now");
    show(image, true);
    void image.offsetWidth;
    image.classList.remove("is-now");
    shotsLayer.textContent = "";
    await sleep(step, 350);
    for (const [index, marker] of markers.entries()) {
      show(marker, true);
      if (index < 3) pulse(index, step);
      await sleep(step, 180);
    }
    await sleep(step, 1200);
  }

  async function inItsWindow(step, keepSidebars) {
    show(app, false);
    show(image, true);
    markers.forEach((marker) => show(marker, true));
    show(result, true);
    await moveImage(step, { lx: FIT.lx, ly: FIT.ly, k: FIT.k }, 650);
    show(sidebarsMarker, true);
    pulse(3, step);
    if (keepSidebars != null) {
      if (keepSidebars) await setSidebars(step, true);
      return;
    }
    await sleep(step, 300);
    if (instant(step)) return;
    pointAt(640, 500);
    show(pointer, true);
    const button = where(sidebarsButton);
    await move(step, button.x + button.w * 0.62, button.y + button.h * 0.6);
    click(step);
    await setSidebars(step, true);
    await sleep(step, 1500);
    click(step);
    await setSidebars(step, false);
    await sleep(step, 500);
    show(pointer, false);
  }

  const scripts = [selectTheWindow, scrollWithPauses, join, inItsWindow];

  // MARK: The buttons

  function choose(index) {
    stepButtons.forEach((button, i) => {
      const on = i === index;
      button.classList.toggle("is-current", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
    // Starts the current one's bar again (its fill is a pseudo-element: hiding the bar restarts it).
    const progress = stepButtons[index] && stepButtons[index].querySelector(".demo-progress");
    if (progress) {
      progress.style.display = "none";
      void progress.offsetWidth;
      progress.style.display = "";
    }
  }

  let toggling = false; // a visitor clicked Add Sidebars: show the window as it was, then switch

  async function render(index, step) {
    choose(index);
    scene.setAttribute("data-step", String(index));
    const switchSidebars = index === STILL && toggling;
    const had = sidebars;
    toggling = false;
    const atOnce = instant(step) || switchSidebars;
    if (atOnce) stage.classList.add("is-instant");
    reset();
    try {
      if (switchSidebars) await inItsWindow(Object.assign({}, step, { instant: true }), had);
      else await scripts[index](step);
    } finally {
      if (atOnce) {
        void stage.offsetWidth;
        stage.classList.remove("is-instant");
      }
    }
    if (switchSidebars) await setSidebars(step, !had);
  }

  const player = Demo.player(root, {
    steps: scripts.length,
    still: STILL,
    duration: (index) => [4400, 7000, 6000, 6000][index],
    render: render,
  });

  // On a phone the steps are under the stage: a click there brings the stage back into view first.
  function bringIntoView() {
    const box = stage.getBoundingClientRect();
    const seen = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
    if (seen < box.height * 0.6) stage.scrollIntoView({ block: "center", behavior: reduce.matches ? "auto" : "smooth" });
  }

  stepButtons.forEach((button, index) => {
    button.addEventListener("click", () => {
      bringIntoView();
      player.go(index, { user: true });
    });
  });

  sidebarsButton.addEventListener("click", () => {
    toggling = true;
    player.go(STILL, { user: true });
  });
})();
