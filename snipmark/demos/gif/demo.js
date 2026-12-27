// SnipMark's home page: the GIF demo (D-1161). Three steps, each one of the points beside the stage (a
// button): the annotations and the watermark are drawn on SnipMark's selection, go away while G records (the
// red frame and the timer), and are on every frame when the GIF plays in its window; the yellow handles trim
// its start and end; the frame rate menu makes the file smaller. The page's HTML is the window at the end.
// The recording is one timeline (frameAt): played live while recording, and again in the window.
(function () {
  "use strict";

  // 3.4 or 3,4, as the page's language writes it, always in these digits.
  const numbers = document.documentElement.lang + "-u-nu-latn";

  const root = document.querySelector('[data-demo="gif"]');
  if (!root || !window.Demo) return;
  const stage = root.querySelector(".gif-stage");
  const scene = root.querySelector(".gif-scene");
  const pan = scene.querySelector(".gif-pan");
  const browser = scene.querySelector(".gif-browser");
  const result = scene.querySelector(".gif-result");
  const fps = result.querySelector(".gif-fps");
  const fpsValue = result.querySelector(".gif-fps-value");
  const size = result.querySelector(".gif-size");
  const sizeValue = result.querySelector(".gif-size-value");
  const strip = result.querySelector(".gif-strip");
  const trim = result.querySelector(".gif-trim");
  const startHandle = trim.querySelector(".gif-handle.start");
  const endHandle = trim.querySelector(".gif-handle.end");
  const length = result.querySelector(".gif-length");
  const frame = scene.querySelector(".gif-frame");
  const field = frame.querySelector(".gif-field");
  const typed = frame.querySelector(".gif-typed");
  const ring = frame.querySelector(".gif-ring");
  const framePointer = frame.querySelector(".gif-fpointer");
  const frameClick = framePointer.querySelector(".gif-fclick");
  const capture = scene.querySelector(".gif-capture");
  const rec = scene.querySelector(".gif-rec");
  const capsule = scene.querySelector(".gif-capsule");
  const time = capsule.querySelector(".gif-time");
  const stop = capsule.querySelector(".gif-stop");
  const menu = scene.querySelector(".gif-menu");
  const items = Array.from(menu.querySelectorAll("li"));
  const pointer = scene.querySelector(".gif-pointer");
  const click = pointer.querySelector(".gif-click");
  const keys = scene.querySelector(".gif-keys");
  const buttons = Array.from(root.querySelectorAll(".gif-points [data-point]"));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  const STILL = 2; // the window at the end: what the page's HTML shows
  const EMAIL = typed.textContent;
  const LENGTH = 4.2; // seconds recorded
  const SHOWN = 3.1; // the moment the window rests on: the click
  const TRIM = { a: 0.12, b: 0.93 };
  const SIZES = { whole: "412 KB", trimmed: "334 KB", slower: "247 KB" };
  const FRAME = { x: 176, y: 150 };
  const SPOTS = { start: { x: 400, y: 300 }, field: { x: 210, y: 166 }, button: { x: 118, y: 228 } };
  const CLICKS = [0.6, 3.0];
  const lengthFormat = length.getAttribute("data-format") || "%@";

  // MARK: Moving things

  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const linear = (t) => t;
  const mix = (a, b, t) => a + (b - a) * t;

  function instant(step) { return step.instant || reduce.matches; }

  function abortError() {
    const error = new Error("The step was left");
    error.name = "AbortError";
    return error;
  }

  function sleep(step, ms) { return instant(step) ? Promise.resolve() : step.wait(ms); }

  // Runs frame(t) from 0 to 1 over ms (at once when the step is instant).
  function animate(step, ms, run, ease) {
    if (instant(step) || !ms) {
      run(1);
      return Promise.resolve();
    }
    if (step.signal.aborted) return Promise.reject(abortError());
    ease = ease || easeInOut;
    return new Promise((resolve, reject) => {
      let start = null;
      let id = 0;
      const stopIt = () => { cancelAnimationFrame(id); reject(abortError()); };
      step.signal.addEventListener("abort", stopIt, { once: true });
      const tick = (now) => {
        if (start === null) start = now;
        const t = Math.min(1, (now - start) / ms);
        run(ease(t));
        if (t < 1) {
          id = requestAnimationFrame(tick);
        } else {
          step.signal.removeEventListener("abort", stopIt);
          resolve();
        }
      };
      id = requestAnimationFrame(tick);
    });
  }

  function show(element, on) { element.classList.toggle("is-shown", on); }

  function restartAnimation(element) {
    element.classList.remove("is-on");
    void element.offsetWidth;
    element.classList.add("is-on");
  }

  // Where an element is, in design pixels on the desktop (the pan's coordinates, whatever the phone shift).
  function where(element) {
    const box = pan.getBoundingClientRect();
    const scale = box.width / 880;
    const rect = element.getBoundingClientRect();
    return { x: (rect.left - box.left) / scale, y: (rect.top - box.top) / scale, w: rect.width / scale, h: rect.height / scale };
  }

  function middle(element) {
    const box = where(element);
    return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  }

  // MARK: The pointer on the desktop and the keys

  const cursor = { x: 640, y: 560 };

  function pointAt(x, y) {
    cursor.x = x;
    cursor.y = y;
    pointer.style.setProperty("--px", x.toFixed(2));
    pointer.style.setProperty("--py", y.toFixed(2));
  }

  function move(step, x, y, ms) {
    const from = { x: cursor.x, y: cursor.y };
    const distance = Math.hypot(x - from.x, y - from.y);
    if (ms == null) ms = Math.min(900, 300 + distance * 1.4);
    return animate(step, distance < 0.5 ? 0 : ms, (t) => pointAt(mix(from.x, x, t), mix(from.y, y, t)));
  }

  function clickHere(step) { if (!instant(step)) restartAnimation(click); }

  async function press(step, name) {
    keys.querySelector("kbd").textContent = name;
    if (instant(step)) return;
    show(keys, true);
    await sleep(step, 380);
  }

  // MARK: The recording: what the frame shows `t` seconds in

  let lastTyped = -1;

  // live: the screen while recording (the clicks aren't marked on it); otherwise the GIF's frames.
  function frameAt(t, live) {
    let spot = SPOTS.button;
    if (t < 0.6) spot = { x: mix(SPOTS.start.x, SPOTS.field.x, easeInOut(t / 0.6)), y: mix(SPOTS.start.y, SPOTS.field.y, easeInOut(t / 0.6)) };
    else if (t < 2.0) spot = SPOTS.field;
    else if (t < 2.9) spot = { x: mix(SPOTS.field.x, SPOTS.button.x, easeInOut((t - 2.0) / 0.9)), y: mix(SPOTS.field.y, SPOTS.button.y, easeInOut((t - 2.0) / 0.9)) };
    framePointer.style.setProperty("--fx", spot.x.toFixed(2));
    framePointer.style.setProperty("--fy", spot.y.toFixed(2));
    const count = Math.max(0, Math.min(EMAIL.length, Math.floor((t - 0.7) / 0.08) + 1));
    if (count !== lastTyped) {
      typed.textContent = EMAIL.slice(0, count);
      lastTyped = count;
    }
    field.classList.toggle("is-focused", t >= 0.6);
    frame.classList.toggle("is-sent", t >= 3.15);
    let rs = 1;
    let ro = 0;
    let at = SPOTS.button;
    if (!live) {
      for (const moment of CLICKS) {
        const k = (t - moment) / 0.35;
        if (k >= 0 && k <= 1) {
          rs = 0.4 + 0.6 * k;
          ro = 0.95 * (1 - k);
          at = moment < 1 ? SPOTS.field : SPOTS.button;
        }
      }
    }
    ring.style.setProperty("--rs", rs.toFixed(3));
    ring.style.setProperty("--ro", ro.toFixed(3));
    ring.style.setProperty("--rx", String(at.x));
    ring.style.setProperty("--ry", String(at.y));
    strip.style.setProperty("--p", (t / LENGTH).toFixed(4));
  }

  // Plays the GIF in the window from `from` to `to` seconds.
  function play(step, from, to) {
    return animate(step, (to - from) * 1000, (k) => frameAt(mix(from, to, k), false), linear);
  }

  // MARK: The window

  const kept = { a: 0, b: 1 };

  function setTrim(a, b) {
    kept.a = a;
    kept.b = b;
    trim.style.setProperty("--a", a.toFixed(4));
    trim.style.setProperty("--b", b.toFixed(4));
    length.textContent = lengthFormat.replace("%@", ((b - a) * LENGTH).toLocaleString(numbers, { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
  }

  // The GIF is made again after a change: the spinner, then the new size.
  async function remake(step, text) {
    if (!instant(step)) {
      size.classList.add("is-busy");
      await sleep(step, 800);
    }
    size.classList.remove("is-busy");
    sizeValue.textContent = text;
  }

  function chooseRate(index) {
    items.forEach((item, i) => item.classList.toggle("is-checked", i === index));
    fpsValue.textContent = items[index].textContent;
  }

  // MARK: The steps

  function reset() {
    show(browser, false);
    show(result, true);
    frame.classList.add("has-marks");
    show(capture, false);
    show(rec, false);
    show(capsule, false);
    show(menu, false);
    items.forEach((item) => item.classList.remove("is-hover"));
    show(framePointer, true);
    show(pointer, false);
    pointAt(640, 560);
    show(keys, false);
    size.classList.remove("is-busy");
    sizeValue.textContent = SIZES.whole;
    chooseRate(1);
    setTrim(0, 1);
    frameAt(SHOWN, false);
    time.textContent = "0:00";
  }

  async function recordIt(step) {
    if (!instant(step)) {
      show(result, false);
      show(browser, true);
      show(capture, true);
      frameAt(0, true);
      show(framePointer, false);
      await sleep(step, 700);
      await press(step, "G");
      frame.classList.remove("has-marks"); // drawn on every frame afterwards, not on the screen
      show(capture, false);
      show(rec, true);
      show(capsule, true);
      await sleep(step, 350);
      show(keys, false);
      show(framePointer, true);
      let clicked = 0;
      await animate(step, LENGTH * 1000, (k) => {
        const t = k * LENGTH;
        frameAt(t, true);
        time.textContent = "0:0" + Math.min(9, Math.floor(t));
        if (clicked < CLICKS.length && t >= CLICKS[clicked]) {
          restartAnimation(frameClick);
          clicked++;
        }
      }, linear);
      await sleep(step, 250);
      show(framePointer, false);
      pointAt(FRAME.x + SPOTS.button.x, FRAME.y + SPOTS.button.y);
      show(pointer, true);
      const button = middle(stop);
      await move(step, button.x, button.y);
      clickHere(step);
      await sleep(step, 250);
      show(rec, false);
      show(capsule, false);
      show(pointer, false);
      show(browser, false);
      frame.classList.add("has-marks");
      frameAt(0, false);
      show(framePointer, true);
      show(result, true);
      size.classList.add("is-busy");
      await sleep(step, 400);
      await play(step, 0, 1.2);
      size.classList.remove("is-busy");
      await play(step, 1.2, LENGTH);
      await sleep(step, 300);
    }
    frameAt(SHOWN, false);
  }

  async function trimIt(step) {
    if (!instant(step)) {
      show(pointer, true);
      const start = middle(startHandle);
      await move(step, start.x, start.y);
      await animate(step, 800, (k) => {
        const a = mix(0, TRIM.a, k);
        setTrim(a, 1);
        frameAt(a * LENGTH, false);
        pointAt(start.x + a * 656, start.y);
      });
      await sleep(step, 300);
      const end = middle(endHandle);
      await move(step, end.x, end.y);
      await animate(step, 700, (k) => {
        const b = mix(1, TRIM.b, k);
        setTrim(TRIM.a, b);
        frameAt(b * LENGTH, false);
        pointAt(end.x - (1 - b) * 656, end.y);
      });
    }
    setTrim(TRIM.a, TRIM.b);
    await remake(step, SIZES.trimmed);
    if (!instant(step)) {
      await move(step, 620, 560);
      await play(step, TRIM.a * LENGTH, TRIM.b * LENGTH);
    }
    frameAt(SHOWN, false);
    show(pointer, false);
  }

  async function slowerRate(step) {
    setTrim(TRIM.a, TRIM.b);
    sizeValue.textContent = SIZES.trimmed;
    if (!instant(step)) {
      show(pointer, true);
      const popup = where(fps);
      await move(step, popup.x + popup.w * 0.55, popup.y + popup.h * 0.55);
      clickHere(step);
      menu.style.setProperty("--mx", (popup.x - 6).toFixed(2));
      menu.style.setProperty("--my", (popup.y + popup.h + 4).toFixed(2));
      show(menu, true);
      await sleep(step, 450);
      const first = middle(items[0]);
      await move(step, first.x, first.y, 420);
      items[0].classList.add("is-hover");
      await sleep(step, 350);
      clickHere(step);
      show(menu, false);
    }
    chooseRate(0);
    await remake(step, SIZES.slower);
    if (!instant(step)) {
      await sleep(step, 400);
      await move(step, 640, 560);
      show(pointer, false);
      await play(step, TRIM.a * LENGTH, TRIM.b * LENGTH);
    }
    frameAt(SHOWN, false);
  }

  const scripts = [recordIt, trimIt, slowerRate];

  // MARK: The buttons

  function choose(index) {
    buttons.forEach((button, i) => {
      const on = i === index;
      button.classList.toggle("is-current", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const progress = buttons[index] && buttons[index].querySelector(".demo-progress");
    if (progress) {
      progress.style.display = "none";
      void progress.offsetWidth;
      progress.style.display = "";
    }
  }

  async function render(index, step) {
    choose(index);
    const atOnce = instant(step);
    if (atOnce) stage.classList.add("is-instant");
    reset();
    // Each step starts where the one before ends.
    if (index >= 1) setTrim(0, 1);
    if (index >= 2) {
      setTrim(TRIM.a, TRIM.b);
      sizeValue.textContent = SIZES.trimmed;
    }
    try {
      await scripts[index](step);
    } finally {
      if (atOnce) {
        void stage.offsetWidth;
        stage.classList.remove("is-instant");
      }
    }
  }

  const player = Demo.player(root, {
    steps: scripts.length,
    still: STILL,
    duration: (index) => [12500, 8200, 6200][index],
    render: render,
  });

  // On a phone the points are above the stage: a click there brings the stage into view first.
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
