// SnipMark's home page: the annotate demo (D-1159). Each of the ten tools, then Auto Redact, the watermark and
// Corners and Shadows, plays on the screen in turn: the toolbar shows the tool, the property bar under it is
// that tool's (PropertyBar.swift), the pointer draws. A click on a tool, beside the screen or on its toolbar,
// plays that one and stops the rest. Last comes the finished picture, which is also the page's HTML.
(function () {
  "use strict";

  const root = document.querySelector('[data-demo="annotate"]');
  if (!root || !window.Demo) return;
  const stage = root.querySelector(".annotate-stage");
  const scene = root.querySelector(".an-scene");
  const pan = scene.querySelector(".an-pan");
  const $ = (selector) => scene.querySelector(selector);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  const tools = Array.from(scene.querySelectorAll(".m-toolbar .m-tool")).slice(0, 10);
  const picks = Array.from(root.querySelectorAll(".annotate-tools [data-pick], .annotate-extras [data-extra]"));
  const props = $(".an-props");
  const sliders = [$(".an-slider-a"), $(".an-slider-b")];

  const shapes = { rect: $(".an-rect"), ellipse: $(".an-ellipse"), line: $(".an-line"), shaft: $(".an-shaft"), head: $(".an-head") };
  const drawn = { rect: $(".an-rect-drawn"), ellipse: $(".an-ellipse-drawn"), line: $(".an-line-drawn"), arrow: $(".an-arrow-drawn") };
  const handles = {};
  scene.querySelectorAll(".an-handles").forEach((group) => { handles[group.dataset.for] = group; });
  const marker = $(".an-marker");
  const mosaic = $(".an-mosaic-brush");
  const redactions = [$(".an-redact-email"), $(".an-redact-phone")];
  const badges = [$(".an-badge.one"), $(".an-badge.two")];
  const typing = $(".an-typing");
  const text = $(".an-text");
  const note = text.textContent;
  const loupe = $(".an-loupe");
  const highlight = $(".an-highlight");
  const watermark = $(".an-watermark");
  const captureShadow = $(".an-capture-shadow");
  const radiusValue = $(".an-radius-value");
  const knob = $(".an-track-knob");
  const shadowChip = $(".an-chip-shadow");
  const watermarkChip = $(".an-chip-watermark");
  const autoRedact = $(".an-auto-redact");
  const ring = $(".an-click");

  const TOOLS = ["rect", "ellipse", "line", "arrow", "brush", "text", "badge", "loupe", "mosaic", "highlight"];
  const FINALE = 13;

  // Each tool's property bar: the selected color, then the top and bottom sliders as [icon, value, where the
  // knob is (%)], from the tools' default styles (ToolStyles.swift, StyleSliders.swift).
  const opacity = ["opacity", "100%", 100];
  const BARS = {
    rect: { color: "red", a: ["width", "4", 33], b: opacity },
    ellipse: { color: "red", a: ["width", "4", 33], b: opacity },
    line: { color: "red", a: ["width", "4", 33], b: opacity },
    arrow: { color: "red", a: ["width", "4", 33], b: opacity },
    brush: { color: "yellow", a: ["width", "16", 38], b: ["opacity", "40%", 33] }, // the square tip
    text: { color: "red", a: ["text", "18", 10], b: opacity },
    badge: { color: "red", a: ["badge", "15", 11], b: opacity },
    loupe: { color: "white", a: ["area", "60", 33], b: opacity },
    mosaic: { a: ["width", "24", 29], b: ["strength", "50%", 44] },
    highlight: { b: ["darkness", "30%", 25] },
    watermark: { a: ["size", "6%", 30], b: ["opacity", "60%", 56] },
  };

  // MARK: Moving things

  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function instant(step) { return step.instant || reduce.matches; }

  function abortError() {
    const error = new Error("The step was left");
    error.name = "AbortError";
    return error;
  }

  function sleep(step, ms) { return instant(step) ? Promise.resolve() : step.wait(ms); }

  // Calls frame(t) on each animation frame for `ms`, t going 0 → 1 (eased); at once when drawn at once.
  function animate(step, ms, frame, ease) {
    ease = ease || easeInOut;
    if (instant(step) || !ms) {
      frame(1);
      return Promise.resolve();
    }
    if (step.signal.aborted) return Promise.reject(abortError());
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

  // The pointer, in the screen's design points.
  const pointer = { x: 700, y: 330 };

  function placePointer() {
    pan.style.setProperty("--px", pointer.x.toFixed(2));
    pan.style.setProperty("--py", pointer.y.toFixed(2));
  }

  function move(step, x, y, ms, during) {
    const fromX = pointer.x;
    const fromY = pointer.y;
    if (ms == null) ms = Math.min(950, 320 + Math.hypot(x - fromX, y - fromY) * 1.5);
    return animate(step, ms, (t) => {
      pointer.x = fromX + (x - fromX) * t;
      pointer.y = fromY + (y - fromY) * t;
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

  function set(name, value) { scene.setAttribute("data-" + name, value); }
  function show(element, on) { element.classList.toggle("is-shown", on !== false); }

  // Where a control of SnipMark's is, in design points: its middle.
  function where(element) {
    const box = element.getBoundingClientRect();
    const base = pan.getBoundingClientRect();
    const u = base.width / 880;
    return { x: (box.left + box.width / 2 - base.left) / u, y: (box.top + box.height / 2 - base.top) / u };
  }

  // A shape drawn from (x0, y0), sx × sy of its full size: its line keeps its width (a non-scaling stroke).
  function grow(shape, x0, y0, sx, sy) {
    const scale = Math.max(sx, 0.001).toFixed(4) + " " + Math.max(sy, 0.001).toFixed(4);
    shape.setAttribute("transform", "translate(" + x0 + " " + y0 + ") scale(" + scale + ") translate(" + -x0 + " " + -y0 + ")");
  }

  const ARROW = { x0: 562, y0: 316, x1: 524, y1: 208 };
  const arrowLength = Math.hypot(ARROW.x1 - ARROW.x0, ARROW.y1 - ARROW.y0);

  // The arrow so long from its tail: the shaft up to the head, the head at the end.
  function stretchArrow(length) {
    shapes.shaft.setAttribute("transform", "scale(" + Math.max(length - 12, 0.01).toFixed(2) + " 1)");
    shapes.head.setAttribute("transform", "translate(" + length.toFixed(2) + " 0)");
    shapes.head.style.opacity = length < 20 ? "0" : "";
  }

  // The highlight's hole, from where the drag started to the pointer (inside the selection at 84, 96).
  function hole(x0, y0, x1, y1) {
    pan.style.setProperty("--hx0", (Math.min(x0, x1) - 84).toFixed(2));
    pan.style.setProperty("--hy0", (Math.min(y0, y1) - 96).toFixed(2));
    pan.style.setProperty("--hx1", (Math.max(x0, x1) - 84).toFixed(2));
    pan.style.setProperty("--hy1", (Math.max(y0, y1) - 96).toFixed(2));
  }

  // The capture's corner radius (0–48 points): the frame bar's slider and the selection's corners.
  function setRadius(radius) {
    pan.style.setProperty("--radius", (radius / 48).toFixed(4));
    pan.style.setProperty("--round", Math.min(1, radius / 16).toFixed(4));
    radiusValue.textContent = String(Math.round(radius));
  }

  // MARK: The toolbar and the property bar

  function useTool(name) {
    const index = TOOLS.indexOf(name);
    tools.forEach((button, i) => button.classList.toggle("is-on", i === index));
    set("tool", name || "none");
  }

  function useBar(name) {
    set("props", name || "none");
    props.setAttribute("data-props", name || "none");
    if (!name) return;
    const bar = BARS[name];
    props.setAttribute("data-color", bar.color || "none");
    [bar.a, bar.b].forEach((spec, i) => {
      if (!spec) return;
      sliders[i].setAttribute("data-icon", spec[0]);
      sliders[i].querySelector(".m-value").textContent = spec[1];
      sliders[i].querySelector(".m-track").style.setProperty("--value", spec[2] + "%");
    });
  }

  // Everything back to the finished picture's shapes, hidden: each step shows what it draws.
  function reset() {
    Object.keys(drawn).forEach((key) => show(drawn[key], false));
    Object.keys(handles).forEach((key) => show(handles[key], false));
    [marker, mosaic, typing, loupe, highlight, watermark, captureShadow].concat(redactions, badges).forEach((element) => show(element, false));
    typing.classList.remove("is-editing");
    watermark.classList.remove("is-selected");
    [shadowChip, watermarkChip, autoRedact].forEach((element) => element.classList.remove("is-on"));
    set("bubble", "none");
    setRadius(0);
    text.textContent = note;
    grow(shapes.rect, 96, 164, 1, 1);
    grow(shapes.ellipse, 450, 223, 1, 1);
    grow(shapes.line, 154, 254, 1, 1);
    stretchArrow(arrowLength);
    marker.style.setProperty("--p", "1");
    mosaic.style.setProperty("--p", "1");
    loupe.style.setProperty("--lens", "1");
  }

  // MARK: The steps

  async function drawRectangle(step) {
    useTool("rect"); useBar("rect"); set("pointer", "cross");
    await move(step, 96, 164);
    await sleep(step, 160);
    grow(shapes.rect, 96, 164, 0, 0);
    show(drawn.rect);
    await move(step, 542, 218, 900, () => grow(shapes.rect, 96, 164, (pointer.x - 96) / 446, (pointer.y - 164) / 54));
    show(handles.rect);
  }

  async function drawEllipse(step) {
    useTool("ellipse"); useBar("ellipse"); set("pointer", "cross");
    await move(step, 450, 223);
    await sleep(step, 160);
    grow(shapes.ellipse, 450, 223, 0, 0);
    show(drawn.ellipse);
    await move(step, 538, 261, 750, () => grow(shapes.ellipse, 450, 223, (pointer.x - 450) / 88, (pointer.y - 223) / 38));
    show(handles.ellipse);
  }

  async function drawLine(step) {
    useTool("line"); useBar("line"); set("pointer", "cross");
    await move(step, 154, 254);
    await sleep(step, 160);
    grow(shapes.line, 154, 254, 0, 1);
    show(drawn.line);
    await move(step, 218, 254, 650, () => grow(shapes.line, 154, 254, (pointer.x - 154) / 64, 1));
    show(handles.line);
  }

  async function drawArrow(step) {
    useTool("arrow"); useBar("arrow"); set("pointer", "cross");
    await move(step, ARROW.x0, ARROW.y0);
    await sleep(step, 160);
    stretchArrow(0);
    show(drawn.arrow);
    await move(step, ARROW.x1, ARROW.y1, 800, () => stretchArrow(Math.hypot(pointer.x - ARROW.x0, pointer.y - ARROW.y0)));
    show(handles.arrow);
  }

  async function drawMarker(step) {
    useTool("brush"); useBar("brush"); set("pointer", "cross");
    await move(step, 150, 138);
    await sleep(step, 160);
    marker.style.setProperty("--p", "0");
    show(marker);
    await move(step, 238, 138, 750, () => marker.style.setProperty("--p", ((pointer.x - 150) / 88).toFixed(3)));
  }

  async function typeText(step) {
    useTool("text"); useBar("text"); set("pointer", "cross");
    await move(step, 506, 333);
    await sleep(step, 140);
    click(step);
    text.textContent = "";
    typing.classList.add("is-editing");
    show(typing);
    await sleep(step, 260);
    set("pointer", "off"); // the Mac hides the pointer while typing
    const letters = Array.from(note);
    for (let count = 1; count <= letters.length; count += 1) {
      await sleep(step, 170);
      text.textContent = letters.slice(0, count).join("");
    }
    await sleep(step, 800);
    typing.classList.remove("is-editing");
  }

  async function placeBadges(step) {
    useTool("badge"); useBar("badge"); set("pointer", "cross");
    await move(step, 104, 242);
    await sleep(step, 120);
    click(step);
    show(badges[0]);
    await sleep(step, 420);
    await move(step, 104, 294, 520);
    await sleep(step, 120);
    click(step);
    show(badges[1]);
  }

  async function dragLoupe(step) {
    useTool("loupe"); useBar("loupe"); set("pointer", "cross");
    await move(step, 494, 190);
    await sleep(step, 160);
    loupe.style.setProperty("--lens", "0.02");
    show(loupe);
    await move(step, 533, 229, 700, () => {
      loupe.style.setProperty("--lens", Math.max(0.02, Math.hypot(pointer.x - 494, pointer.y - 190) / 55.86).toFixed(3));
    });
    show(handles.loupe);
  }

  async function paintMosaic(step) {
    useTool("mosaic"); useBar("mosaic"); set("pointer", "cross");
    await move(step, 136, 373);
    await sleep(step, 160);
    mosaic.style.setProperty("--p", "0");
    show(mosaic);
    await move(step, 268, 373, 800, () => mosaic.style.setProperty("--p", ((pointer.x - 136) / 132).toFixed(3)));
  }

  async function dragHighlight(step) {
    useTool("highlight"); useBar("highlight"); set("pointer", "cross");
    await move(step, 98, 214);
    await sleep(step, 160);
    hole(98, 214, 98, 214);
    show(highlight);
    await move(step, 540, 270, 900, () => hole(98, 214, pointer.x, pointer.y));
  }

  async function redact(step) {
    useTool("mosaic"); useBar("mosaic"); set("pointer", "arrow");
    const button = where(autoRedact);
    await move(step, button.x, button.y);
    await sleep(step, 160);
    click(step);
    autoRedact.classList.add("is-on");
    // SnipMark's notice, beside the pointer: above the toolbar, its right end over the button.
    pan.style.setProperty("--bx", (button.x + 30).toFixed(2));
    pan.style.setProperty("--by", "426");
    set("bubble", "busy");
    await sleep(step, 900);
    show(redactions[0]);
    await sleep(step, 140);
    show(redactions[1]);
    set("bubble", "done");
    await sleep(step, 1600);
    set("bubble", "none");
  }

  async function addWatermark(step) {
    useTool(null); useBar(null); set("pointer", "arrow");
    const chip = where(watermarkChip);
    await move(step, chip.x, chip.y);
    await sleep(step, 160);
    click(step);
    watermarkChip.classList.add("is-on");
    show(watermark);
    await sleep(step, 800);
    const mark = where(watermark);
    await move(step, mark.x, mark.y, 700);
    await sleep(step, 160);
    click(step);
    watermark.classList.add("is-selected");
    useBar("watermark");
  }

  async function roundCorners(step) {
    useTool(null); useBar(null); set("pointer", "arrow");
    const start = where(knob);
    await move(step, start.x, start.y);
    await sleep(step, 160);
    await move(step, start.x + (46 * 16) / 48, start.y, 800, () => setRadius(((pointer.x - start.x) / 46) * 48));
    setRadius(16);
    await sleep(step, 350);
    const chip = where(shadowChip);
    await move(step, chip.x, chip.y, 600);
    await sleep(step, 160);
    click(step);
    shadowChip.classList.add("is-on");
    show(captureShadow);
  }

  async function finished(step) {
    useTool(null); useBar(null); set("pointer", "off");
    for (const piece of [drawn.rect, badges[0], badges[1], mosaic, drawn.arrow, typing]) {
      show(piece);
      await sleep(step, 160);
    }
  }

  const ways = [
    drawRectangle, drawEllipse, drawLine, drawArrow, drawMarker, typeText, placeBadges, dragLoupe, paintMosaic, dragHighlight,
    redact, addWatermark, roundCorners, finished,
  ];
  const durations = [4600, 4400, 4000, 4400, 4200, 5000, 4400, 4400, 4200, 4400, 5200, 5000, 5000, 5200];

  // MARK: The tools beside the screen

  function choose(index) {
    picks.forEach((button, i) => {
      const on = i === index;
      button.classList.toggle("is-current", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  async function render(index, step) {
    choose(index === FINALE ? -1 : index);
    set("step", String(index));
    const atOnce = instant(step);
    if (atOnce) stage.classList.add("is-instant");
    reset();
    try {
      await ways[index](step);
    } finally {
      if (atOnce) {
        void stage.offsetWidth;
        stage.classList.remove("is-instant");
      }
    }
  }

  placePointer();
  const player = Demo.player(root, {
    steps: ways.length,
    still: FINALE,
    duration: (index) => durations[index],
    render: render,
  });

  // On a phone the tools are under the screen: a click there brings the screen back into view first.
  function bringIntoView() {
    const box = stage.getBoundingClientRect();
    const seen = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
    if (seen < box.height * 0.6) stage.scrollIntoView({ block: "center", behavior: reduce.matches ? "auto" : "smooth" });
  }

  picks.forEach((button, index) => {
    button.addEventListener("click", () => {
      bringIntoView();
      player.go(index, { user: true });
    });
  });
  tools.forEach((button, index) => {
    button.addEventListener("click", () => player.go(index, { user: true }));
  });
})();
