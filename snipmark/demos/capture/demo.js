// SnipMark's home page: the capture demo (D-1158). The four ways to select, played on a made-up desktop
// with a menu bar and a Dock, its windows side by side (D-1173, D-1174): drag an area (the magnifier and
// the size follow the pointer), click a window (its corners stay transparent), ⇧-click a second window
// (only those two, whole, on the white background), and ⌘A for the whole screen, menu bar and Dock too.
// The buttons beside the desktop choose one. The page's HTML is the first one at its end.
(function () {
  "use strict";

  const root = document.querySelector('[data-demo="capture"]');
  if (!root || !window.Demo) return;
  const stage = root.querySelector(".capture-stage");
  const scene = root.querySelector(".cap-scene");
  const size = scene.querySelector(".cap-size");
  const hex = scene.querySelector(".cap-hex");
  const ring = scene.querySelector(".cap-click");
  const buttons = Array.from(root.querySelectorAll(".capture-modes [data-mode]"));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  const endHex = hex.textContent;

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

  // The scene's numbers, in design pixels: the selection, the pointer, how far the corner marks stand
  // out of the selection (inside it for the whole screen), and how far the size has moved inside.
  const now = { x0: 100, y0: 134, x1: 480, y1: 404, px: 480, py: 404, co: 4, inside: 0 };

  // The magnifier is below and to the right of the pointer, and above it where it would cover the Dock.
  // (The app turns it to the other side at the screen's edges, OverlayLayout.magnifierFrame; here the Dock
  // is the edge, so it stays in view.) The page's HTML has it above: the drag ends just over the Dock.
  const magnifier = scene.querySelector(".cap-magnifier");
  const dock = scene.querySelector(".cap-dock");
  let room = null; // the magnifier's height on the screen, and the lowest line it may reach: design pixels

  function magnifierGoesUp() {
    if (!room) {
      const u = scene.getBoundingClientRect().width / 880;
      if (!u) return false;
      const ui = parseFloat(getComputedStyle(scene).getPropertyValue("--ui")) || 1;
      room = { height: (magnifier.offsetHeight / u) * ui, lowest: dock.offsetTop / u - 6 };
    }
    return now.py + 12 + room.height > room.lowest;
  }

  function apply() {
    const style = scene.style;
    for (const key of ["x0", "y0", "x1", "y1", "px", "py", "co"]) style.setProperty("--" + key, now[key].toFixed(2));
    style.setProperty("--fx", (now.x0 + now.inside * 12).toFixed(2));
    style.setProperty("--fy", (now.y0 - 32 + now.inside * 44).toFixed(2));
    style.setProperty("--inside", now.inside.toFixed(2)); // inside, the size also stays below the menu bar (CSS)
    size.textContent = Math.round(now.x1 - now.x0) + " × " + Math.round(now.y1 - now.y0);
    scene.toggleAttribute("data-magnifier-up", magnifierGoesUp());
  }
  window.addEventListener("resize", () => {
    room = null;
    apply();
  });

  // Moves the numbers in `to` there over `ms`; `during(t)` runs on each frame too.
  function tween(step, to, ms, ease, during) {
    const from = {};
    for (const key in to) from[key] = now[key];
    const set = (t) => {
      for (const key in to) now[key] = from[key] + (to[key] - from[key]) * t;
      apply();
      if (during) during(t);
    };
    if (instant(step) || !ms) {
      set(1);
      return Promise.resolve();
    }
    if (step.signal.aborted) return Promise.reject(abortError());
    ease = ease || easeInOut;
    return new Promise((resolve, reject) => {
      let start = null;
      let frame = 0;
      const stop = () => { cancelAnimationFrame(frame); reject(abortError()); };
      step.signal.addEventListener("abort", stop, { once: true });
      const tick = (time) => {
        if (start === null) start = time;
        const t = Math.min(1, (time - start) / ms);
        set(ease(t));
        if (t < 1) {
          frame = requestAnimationFrame(tick);
        } else {
          step.signal.removeEventListener("abort", stop);
          resolve();
        }
      };
      frame = requestAnimationFrame(tick);
    });
  }

  // What shows: data-* on the scene, read by demo.css.
  function show(values) {
    for (const key in values) scene.setAttribute("data-" + key, values[key]);
  }

  function click(step) {
    if (instant(step)) return;
    ring.classList.remove("is-on");
    void ring.offsetWidth;
    ring.classList.add("is-on");
  }

  // MARK: The four ways

  const report = { x0: 72, y0: 80, x1: 522, y1: 484 };
  const together = { x0: 32, y0: 40, x1: 848, y1: 524 }; // the report and the palette, 40 points round
  const screen = { x0: 0, y0: 0, x1: 880, y1: 620 };
  const point = (x, y) => ({ x0: x, y0: y, x1: x, y1: y }); // nothing selected: the whole screen dims
  const at = (x, y) => ({ px: x, py: y });

  const quiet = { selection: "none", magnifier: "off", frame: "off", patches: "off", zoom: "off", keys: "none", composite: "off", plus: "off", pixels: "plain" };

  async function dragArea(step) {
    show(Object.assign({}, quiet, { magnifier: "on", pixels: "white" }));
    hex.textContent = dark.matches ? "#1F2027" : "#FFFFFF"; // the report window's background (--m-window)
    await Promise.all([
      tween(step, Object.assign(point(100, 134), { co: 4, inside: 0 }), 500),
      tween(step, at(100, 134), 1100),
    ]);
    await sleep(step, 220);
    show({ selection: "on", frame: "on" });
    await tween(step, { x1: 480, y1: 404, px: 480, py: 404 }, 1500, easeInOut, (t) => {
      if (t > 0.86 && scene.getAttribute("data-pixels") !== "plain") {
        show({ pixels: "plain" });
        hex.textContent = endHex;
      }
    });
    show({ pixels: "plain" });
    hex.textContent = endHex;
  }

  async function clickWindow(step) {
    show(quiet);
    await Promise.all([
      tween(step, Object.assign(point(300, 290), { co: 4, inside: 0 }), 450),
      tween(step, at(330, 340), 1100),
      (async () => {
        await sleep(step, 640); // the pointer comes over the window: SnipMark highlights it
        show({ selection: "hover" });
        await tween(step, report, 300, easeOut);
      })(),
    ]);
    await sleep(step, 320);
    click(step);
    show({ selection: "on", frame: "on", patches: "on" });
    await sleep(step, 650);
    show({ zoom: "on" });
  }

  async function severalWindows(step) {
    show(quiet);
    await Promise.all([
      tween(step, Object.assign(point(300, 290), { co: 4, inside: 0 }), 400),
      tween(step, at(320, 350), 800),
      (async () => {
        await sleep(step, 440);
        show({ selection: "hover" });
        await tween(step, report, 280, easeOut);
      })(),
    ]);
    await sleep(step, 180);
    click(step);
    show({ selection: "on", frame: "on" });
    await sleep(step, 500);
    show({ keys: "shift", plus: "on" });
    await sleep(step, 350);
    await tween(step, at(690, 340), 1000);
    await sleep(step, 200);
    click(step);
    await tween(step, Object.assign({ inside: 1 }, together), 460, easeOut); // too near the top: the size goes inside
    show({ composite: "on" });
    await sleep(step, 700);
    show({ keys: "none", plus: "off" });
  }

  async function wholeScreen(step) {
    show(quiet);
    await Promise.all([
      tween(step, Object.assign(point(440, 310), { co: 4, inside: 0 }), 450),
      tween(step, at(600, 430), 700),
    ]);
    await sleep(step, 150);
    show({ keys: "all" });
    await sleep(step, 500);
    show({ selection: "on", frame: "on" });
    await tween(step, Object.assign({ co: -4, inside: 1 }, screen), 560, easeOut);
    await sleep(step, 700);
    show({ keys: "none" });
  }

  const ways = [dragArea, clickWindow, severalWindows, wholeScreen];

  // MARK: The switch

  function choose(index) {
    buttons.forEach((button, i) => {
      const on = i === index;
      button.classList.toggle("is-current", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
    // Starts the current one's bar again.
    const bar = buttons[index] && buttons[index].querySelector(".demo-progress");
    if (bar) {
      bar.style.display = "none";
      void bar.offsetWidth;
      bar.style.display = "";
    }
  }

  async function render(index, step) {
    choose(index);
    scene.setAttribute("data-mode", String(index));
    const atOnce = instant(step);
    if (atOnce) stage.classList.add("is-instant");
    try {
      await ways[index](step);
    } finally {
      if (atOnce) {
        void stage.offsetWidth;
        stage.classList.remove("is-instant");
      }
    }
  }

  const player = Demo.player(root, {
    steps: ways.length,
    still: 0,
    duration: (index) => [4000, 4400, 5400, 3300][index], // each way's animation, then about 0.7–1.5 s to look (D-1196)
    render: render,
  });

  // On a phone the switch is under the desktop: a click there brings the desktop back into view first.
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
