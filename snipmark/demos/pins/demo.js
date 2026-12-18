// SnipMark's home page: the pins demo (D-1160). A design is pinned above an editor; each of the eight
// buttons under the stage plays one thing a pin does: zoom with the wheel, rotate with R, crop with C (and
// put the picture back from the right-click menu), annotate with Space, open its text with ⌘O, select
// words on it, pin copied text and a color with ⌃⌘P, and pin a window live with ⇧P. Until a visitor
// clicks one the demo goes round them. The page's HTML is "Text and colors" at its end.
(function () {
  "use strict";

  const root = document.querySelector('[data-demo="pins"]');
  if (!root || !window.Demo) return;
  const stage = root.querySelector(".pins-stage");
  const scene = root.querySelector(".pins-scene");
  const pan = scene.querySelector(".pins-pan");
  const pin = scene.querySelector(".pins-spec");
  const label = pin.querySelector(".spec-label");
  const heading = pin.querySelector(".spec-heading");
  const crop = pin.querySelector(".pins-crop");
  const mark = pin.querySelector(".pins-mark");
  const markRect = pin.querySelector(".pins-mark-rect");
  const bar = scene.querySelector(".pins-bar");
  const barZoom = bar.querySelector(".pins-bar-zoom");
  const tools = scene.querySelector(".pins-tools");
  const corners = scene.querySelector(".pins-corners");
  const toolsDone = tools.querySelector(".pins-tools-done");
  const result = scene.querySelector(".pins-result");
  const lines = Array.from(result.querySelectorAll(".pins-result-text p"));
  const textCard = scene.querySelector(".pins-text");
  const colorCard = scene.querySelector(".pins-color");
  const upload = scene.querySelector(".pins-upload");
  const live = scene.querySelector(".pins-live");
  live.appendChild(upload.querySelector(".pins-live-body").cloneNode(true)); // the pin shows the window's body
  const liveValues = Array.from(scene.querySelectorAll(".pins-live-value"));
  const selection = scene.querySelector(".pins-select");
  const menu = scene.querySelector(".pins-menu");
  const menuSelect = menu.querySelector(".pins-menu-select");
  const menuRestore = menu.querySelector(".pins-menu-restore");
  const bubble = scene.querySelector(".pins-bubble");
  const pointer = scene.querySelector(".pins-pointer");
  const ring = pointer.querySelector(".pins-click");
  const keys = scene.querySelector(".pins-keys");
  const buttons = Array.from(root.querySelectorAll(".pins-abilities [data-ability]"));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  const STILL = 6; // "Text and colors": what the page's HTML shows
  const PIN = { x: 500, y: 128, w: 420, h: 336 };
  const MIDDLE = { x: PIN.x + PIN.w / 2, y: PIN.y + PIN.h / 2 };
  const CUT = 140; // how far cropping brings the bottom edge up
  const PART = { x: 344, y: 495, w: 292, h: 72 }; // the upload window's progress, selected and pinned live
  const ASIDE = 296; // how far right the live pin is dragged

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

  // Where an element is, in design pixels on the desktop (the pan's coordinates, whatever the phone shift).
  function where(element) {
    const box = pan.getBoundingClientRect();
    const scale = box.width / 980;
    const rect = element.getBoundingClientRect();
    return {
      x: (rect.left - box.left) / scale,
      y: (rect.top - box.top) / scale,
      w: rect.width / scale,
      h: rect.height / scale,
    };
  }

  // MARK: The pointer, the keys, the bubble

  const cursor = { x: 760, y: 300 };

  function placePointer() {
    pointer.style.setProperty("--px", cursor.x.toFixed(2));
    pointer.style.setProperty("--py", cursor.y.toFixed(2));
  }

  function move(step, x, y, ms, during) {
    const from = { x: cursor.x, y: cursor.y };
    const distance = Math.hypot(x - from.x, y - from.y);
    if (ms == null) ms = Math.min(950, 300 + distance * 1.5);
    return animate(step, distance < 0.5 ? 0 : ms, (t) => {
      cursor.x = from.x + (x - from.x) * t;
      cursor.y = from.y + (y - from.y) * t;
      placePointer();
      if (during) during(t);
    });
  }

  function click(step) {
    if (instant(step)) return;
    ring.classList.remove("is-on");
    void ring.offsetWidth;
    ring.classList.add("is-on");
  }

  async function press(step, names) {
    keys.textContent = "";
    for (const name of names) {
      const key = document.createElement("kbd");
      key.textContent = name;
      keys.appendChild(key);
    }
    if (instant(step)) return;
    show(keys, true);
    await sleep(step, 380);
  }

  function letGo() { show(keys, false); }

  function say(text) {
    bubble.textContent = text;
    bubble.style.setProperty("--qx", (cursor.x + 18).toFixed(2));
    bubble.style.setProperty("--qy", (cursor.y + 22).toFixed(2));
    show(bubble, true);
  }

  // MARK: The pin

  const look = { s: 1, rot: 0, dx: 0, dy: 0 };

  function placePin() {
    pin.style.setProperty("--s", look.s.toFixed(4));
    pin.style.setProperty("--rot", look.rot.toFixed(2));
    pin.style.setProperty("--dx", look.dx.toFixed(2));
    pin.style.setProperty("--dy", look.dy.toFixed(2));
  }

  // The window's frame as it stands, upright or a quarter turned.
  function frame() {
    const turned = Math.round(look.rot / 90) % 2 !== 0;
    const w = (turned ? PIN.h : PIN.w) * look.s;
    const h = (turned ? PIN.w : PIN.h) * look.s;
    return { x: MIDDLE.x + look.dx - w / 2, y: MIDDLE.y + look.dy - h / 2, w: w, h: h };
  }

  // The bar stands above the frame's top left corner.
  function placeBar() {
    const f = frame();
    bar.style.setProperty("--bx", (f.x - PIN.x).toFixed(2));
    bar.style.setProperty("--by", (f.y - PIN.y).toFixed(2));
  }

  function zoomText() { return Math.round(look.s * 100) + "%"; }

  // Zooms to `to`, keeping the point (x, y) of the desktop where it is, as the wheel does under the pointer.
  function zoom(step, to, x, y, ms) {
    const from = { s: look.s, dx: look.dx, dy: look.dy };
    return animate(step, ms, (t) => {
      const s = from.s + (to - from.s) * t;
      look.dx = x - MIDDLE.x - (x - MIDDLE.x - from.dx) * (s / from.s);
      look.dy = y - MIDDLE.y - (y - MIDDLE.y - from.dy) * (s / from.s);
      look.s = s;
      placePin();
      placeBar();
    }, easeOut);
  }

  // Draws the rectangle on the pin, in the picture's own pixels, from its first corner to the other.
  function drawRect(x, y, w, h) {
    markRect.setAttribute("transform", "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ") scale(" + Math.max(0.001, w).toFixed(2) + " " + Math.max(0.001, h).toFixed(2) + ")");
  }

  function hover(item) {
    menu.querySelectorAll("li").forEach((li) => li.classList.toggle("is-hover", li === item));
  }

  function openMenu(x, y, cropped) {
    menu.toggleAttribute("data-cropped", !!cropped);
    menu.style.setProperty("--mx", x.toFixed(2));
    menu.style.setProperty("--my", y.toFixed(2));
    hover(null);
    show(menu, true);
  }

  function middle(element) {
    const box = where(element);
    return { x: box.x + box.w / 2, y: box.y + box.h / 2, box: box };
  }

  // Back to the pin alone, upright and at 100 %, as each step starts.
  function reset() {
    look.s = 1;
    look.rot = 0;
    look.dx = 0;
    look.dy = 0;
    placePin();
    placeBar();
    pin.style.setProperty("--h", PIN.h);
    crop.style.setProperty("--cut", 0);
    label.style.setProperty("--sel", 0);
    heading.style.setProperty("--sel", 0);
    drawRect(0, 0, 0, 0);
    for (const element of [bar, tools, corners, mark, crop, result, textCard, colorCard, upload, live, selection, menu, bubble, keys]) show(element, false);
    lines.forEach((line) => line.classList.remove("is-in"));
    hover(null);
    barZoom.textContent = zoomText();
    setProgress(0.38);
    live.style.setProperty("--dx", 0);
    select(PART.x, PART.y, 0, 0);
    pointer.setAttribute("data-shape", "arrow");
  }

  // MARK: The eight abilities

  async function zoomWithTheWheel(step) {
    const at = { x: 770, y: 236 };
    await move(step, at.x, at.y);
    show(bar, true);
    await sleep(step, 350);
    for (const s of [1.1, 1.2, 1.3]) {
      await zoom(step, s, at.x, at.y, 170);
      barZoom.textContent = zoomText();
      say(zoomText());
      await sleep(step, 120);
    }
    await sleep(step, 900);
    for (const s of [1.2, 1.1, 1]) {
      await zoom(step, s, at.x, at.y, 170);
      barZoom.textContent = zoomText();
      say(zoomText());
      await sleep(step, 120);
    }
    await sleep(step, 500);
    show(bubble, false);
  }

  async function rotate(step) {
    await move(step, 640, 300);
    show(bar, true);
    click(step);
    await sleep(step, 300);
    await turn(step, ["R"], 90);
    await sleep(step, 700);
    await turn(step, ["⇧", "R"], 0);
  }

  async function turn(step, names, to) {
    await press(step, names);
    show(bar, false);
    const from = look.rot;
    await animate(step, 520, (t) => { look.rot = from + (to - from) * t; placePin(); });
    placeBar();
    letGo();
    await sleep(step, 200);
    show(bar, true);
  }

  async function cropIt(step) {
    await move(step, 700, 300);
    show(bar, true);
    await sleep(step, 250);
    await press(step, ["C"]);
    show(bar, false);
    show(crop, true);
    letGo();
    await sleep(step, 350);
    // Drag the bottom edge's handle up.
    await move(step, MIDDLE.x, PIN.y + PIN.h - 4);
    await sleep(step, 150);
    await move(step, MIDDLE.x, PIN.y + PIN.h - 4 - CUT, 900, (t) => crop.style.setProperty("--cut", (CUT * t).toFixed(2)));
    await sleep(step, 300);
    await press(step, ["⏎"]);
    pin.style.setProperty("--h", PIN.h - CUT);
    show(crop, false);
    letGo();
    await move(step, 790, 236);
    show(bar, true);
    await sleep(step, 700);
    // Put the whole picture back from the right-click menu: the original was kept.
    click(step);
    openMenu(cursor.x + 2, cursor.y + 2, true);
    await sleep(step, 300);
    const item = middle(menuRestore);
    await move(step, item.box.x + 34, item.y, 520);
    hover(menuRestore);
    await sleep(step, 250);
    click(step);
    show(menu, false);
    hover(null);
    pin.style.setProperty("--h", PIN.h);
  }

  async function annotate(step) {
    await move(step, 640, 330);
    show(bar, true);
    await sleep(step, 250);
    await press(step, ["Space"]);
    show(bar, false);
    show(corners, true);
    show(tools, true);
    letGo();
    await sleep(step, 400);
    // A rectangle round the button, in the picture's pixels.
    const x0 = 20, y0 = 246, x1 = 400, y1 = 310;
    await move(step, PIN.x + x0, PIN.y + y0);
    show(mark, true);
    await move(step, PIN.x + x1, PIN.y + y1, 900, (t) => drawRect(x0, y0, (x1 - x0) * t, (y1 - y0) * t));
    await sleep(step, 450);
    const done = middle(toolsDone);
    await move(step, done.x, done.y, 620);
    await sleep(step, 120);
    click(step);
    show(tools, false);
    show(corners, false);
    await move(step, 820, 240, 600);
    show(bar, true);
  }

  async function recognize(step) {
    await move(step, 780, 250);
    show(bar, true);
    await sleep(step, 300);
    await press(step, ["⌘", "O"]);
    show(result, true);
    letGo();
    await sleep(step, 350);
    for (const line of lines) {
      line.classList.add("is-in");
      await sleep(step, 230);
    }
  }

  async function selectText(step) {
    await move(step, 700, 196);
    show(bar, true);
    await sleep(step, 300);
    click(step);
    openMenu(cursor.x + 2, cursor.y + 2, false);
    await sleep(step, 300);
    const item = middle(menuSelect);
    await move(step, item.box.x + 30, item.y, 560);
    hover(menuSelect);
    await sleep(step, 260);
    click(step);
    show(menu, false);
    hover(null);
    await sleep(step, 200);
    // Drag over the two lines of words at the top.
    const top = where(label);
    const second = where(heading);
    pointer.setAttribute("data-shape", "ibeam");
    await move(step, top.x - 1, top.y + top.h / 2, 640);
    await sleep(step, 180);
    await move(step, top.x + top.w + 1, top.y + top.h / 2, 420, (t) => label.style.setProperty("--sel", t.toFixed(3)));
    await move(step, second.x + second.w + 1, second.y + second.h * 0.6, 520, (t) => heading.style.setProperty("--sel", t.toFixed(3)));
    await sleep(step, 350);
    await press(step, ["⌘", "C"]);
    await sleep(step, 500);
    letGo();
  }

  async function textAndColors(step) {
    await move(step, 640, 540);
    await sleep(step, 200);
    await press(step, ["⌃", "⌘", "P"]);
    show(textCard, true);
    letGo();
    await sleep(step, 900);
    await press(step, ["⌃", "⌘", "P"]);
    show(colorCard, true);
    letGo();
    await sleep(step, 600);
    await move(step, 760, 300, 700);
    show(bar, true);
  }

  // The upload in the window and in its pin, which are the same.
  function setProgress(value) {
    pan.style.setProperty("--progress", value.toFixed(4));
    liveValues.forEach((element) => { element.textContent = Math.round(value * 100) + "%"; });
  }

  // The capture screen's selection: all else dimmed; its corners once it has a size.
  function select(x, y, w, h) {
    for (const [name, value] of [["--x", x], ["--y", y], ["--w", w], ["--h", h]]) selection.style.setProperty(name, value.toFixed(2));
    selection.classList.toggle("has-size", w > 8 && h > 8);
  }

  // A window pinned live (D-1071): another app's upload is going on; the capture screen opens over it, its
  // progress is selected, ⇧P pins that part, and the pin dragged aside keeps moving with the window.
  async function liveWindow(step) {
    show(upload, true);
    const going = animate(step, 7600, (t) => setProgress(0.38 + 0.55 * t), (t) => t);
    going.catch(() => {}); // left early, the step's other waits say so
    await sleep(step, 500);
    await press(step, ["⌃", "⌘", "A"]);
    show(selection, true);
    pointer.setAttribute("data-shape", "cross");
    letGo();
    await move(step, PART.x, PART.y, 650);
    await sleep(step, 150);
    await move(step, PART.x + PART.w, PART.y + PART.h, 700, (t) => select(PART.x, PART.y, PART.w * t, PART.h * t));
    await sleep(step, 300);
    await press(step, ["⇧", "P"]);
    show(selection, false);
    show(live, true);
    pointer.setAttribute("data-shape", "arrow");
    letGo();
    await sleep(step, 450);
    const grab = { x: PART.x + PART.w * 0.55, y: PART.y + PART.h * 0.5 };
    await move(step, grab.x, grab.y, 420);
    await sleep(step, 120);
    await move(step, grab.x + ASIDE, grab.y, 800, (t) => live.style.setProperty("--dx", (ASIDE * t).toFixed(2)));
    await sleep(step, 200);
    await move(step, grab.x + ASIDE + 150, grab.y + 30, 500); // off the pin, right of it, still on the stage
    await going;
  }

  const abilities = [zoomWithTheWheel, rotate, cropIt, annotate, recognize, selectText, textAndColors, liveWindow];

  // MARK: The buttons

  function choose(index) {
    buttons.forEach((button, i) => {
      const on = i === index;
      button.classList.toggle("is-current", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
    // Starts the current one's bar again (its fill is a pseudo-element: hiding the bar restarts it).
    const progress = buttons[index] && buttons[index].querySelector(".demo-progress");
    if (progress) {
      progress.style.display = "none";
      void progress.offsetWidth;
      progress.style.display = "";
    }
  }

  async function render(index, step) {
    choose(index);
    scene.setAttribute("data-step", String(index));
    const atOnce = instant(step);
    if (atOnce) stage.classList.add("is-instant");
    reset();
    try {
      await abilities[index](step);
    } finally {
      if (atOnce) {
        void stage.offsetWidth;
        stage.classList.remove("is-instant");
      }
    }
  }

  const player = Demo.player(root, {
    steps: abilities.length,
    still: STILL,
    duration: (index) => [5200, 4800, 7600, 6000, 5000, 6400, 4800, 8400][index],
    render: render,
  });

  // On a phone the buttons are under the stage: a click there brings the stage back into view first.
  function bringIntoView() {
    const box = stage.getBoundingClientRect();
    const seen = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
    if (seen < box.height * 0.6) stage.scrollIntoView({ block: "center", behavior: reduce.matches ? "auto" : "smooth" });
  }

  buttons.forEach((button, index) => {
    button.addEventListener("click", () => {
      bringIntoView();
      player.go(index, { user: true });
    });
  });
})();
