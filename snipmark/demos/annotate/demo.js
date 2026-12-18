// SnipMark's home page: the annotate demo (D-1159; round 3, D-1197 ~ D-1204). Each of the ten tools, then
// Auto Redact, the watermark, Corners and Shadows, Alignment Guides and Duplicate Annotation, plays on the
// screen in turn: the toolbar shows the tool, the property bar under it is that tool's (PropertyBar.swift), the
// pointer draws and then uses the bar as in the App. A click on a tool, beside the screen or on its toolbar,
// plays that one and stops the rest. Last comes the finished picture, which is also the page's HTML.
(function () {
  "use strict";

  const root = document.querySelector('[data-demo="annotate"]');
  if (!root || !window.Demo) return;
  const stage = root.querySelector(".annotate-stage");
  const scene = root.querySelector(".an-scene");
  const pan = scene.querySelector(".an-pan");
  const $ = (selector) => scene.querySelector(selector);
  const $$ = (selector) => Array.from(scene.querySelectorAll(selector));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  const tools = $$(".m-toolbar .m-tool").slice(0, 10);
  const picks = Array.from(root.querySelectorAll(".annotate-tools [data-pick], .annotate-extras [data-extra]"));
  const props = $(".an-props");
  const sliders = [$(".an-slider-a"), $(".an-slider-b")];

  const shapes = {
    rect: $(".an-rect"), ellipse: $(".an-ellipse"), line: $(".an-line"), shaft: $(".an-shaft"), head: $(".an-head"),
    moved: $(".an-align-rect"),
  };
  const drawn = {
    rect: $(".an-rect-drawn"), ellipse: $(".an-ellipse-drawn"), line: $(".an-line-drawn"), arrow: $(".an-arrow-drawn"),
    still: $(".an-align-a"), moved: $(".an-align-b"),
  };
  const handles = {};
  $$(".an-handles").forEach((group) => { handles[group.dataset.for] = group; });
  const guide = $(".an-guide");
  const leader = $(".an-leader");
  const marker = $(".an-marker");
  const mosaic = $(".an-mosaic-brush");
  const redactions = [$(".an-redact-email"), $(".an-redact-phone")];
  const badges = $$(".an-badge"); // 1, 2, 3 and 4
  const badgeNote = $(".an-note");
  const noteText = $(".an-note-text");
  const noteWords = noteText.textContent;
  const typing = $(".an-typing");
  const text = $(".an-text");
  const words = text.textContent;
  const loupe = $(".an-loupe");
  const highlight = $(".an-highlight");
  const captureShadow = $(".an-capture-shadow");
  const radiusValue = $(".an-radius-value");
  const knob = $(".an-track-knob");
  const shadowChip = $(".an-chip-shadow");
  const watermarkChip = $(".an-chip-watermark");
  const autoRedact = $(".an-auto-redact");
  const fillButton = $(".an-fill");
  const dashOptions = $$(".an-option-rows [data-dash]");
  const backgrounds = $$(".an-bg [data-bg]");
  const fontButton = $(".an-font");
  const fontName = $(".an-font-name");
  const systemFont = fontName.textContent;
  const fontList = $(".an-fonts");
  const fontRows = $$(".an-font-row");
  const chosenFont = $(".an-font-row[data-chosen]");
  const watermark = $(".an-wm");
  const watermarkOne = $(".an-wm-one");
  const watermarkTiles = $(".an-wm-tiles");
  const watermarkText = $(".an-wm-text");
  const watermarkLogo = $(".an-wm-logo");
  const presets = $$(".an-preset[data-preset]");
  const places = $$(".an-nine [data-place]");
  const tiledButton = $(".an-tiled");
  const spacingSlider = $(".an-spacing");
  const keyCaps = $(".an-keys");
  const ring = $(".an-click");

  const TOOLS = ["rect", "ellipse", "line", "arrow", "brush", "text", "badge", "loupe", "mosaic", "highlight"];
  const FINALE = 15;

  // Sliders and their ranges (StyleSliders.swift; the highlight's darkness D-100; the watermark's size, a
  // fraction of the selection's shorter side, Watermark.sizeRange).
  const percent = (value) => Math.round(value) + "%";
  const OPACITY = { min: 10, max: 100, text: percent };
  const DARKNESS = { min: 20, max: 60, text: percent };
  const SIZE = { min: 2, max: 20, text: percent };
  const knobAt = (spec, value) => ((value - spec.min) / (spec.max - spec.min)) * 100;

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
    highlight: { b: ["darkness", "30%", knobAt(DARKNESS, 30)] },
    watermark: { a: ["size", "6%", knobAt(SIZE, 6)], b: ["opacity", "60%", knobAt(OPACITY, 60)] },
  };

  // MARK: Moving things

  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const linear = (t) => t;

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
  function place(element, x, y) {
    element.style.setProperty("--x", x.toFixed(2));
    element.style.setProperty("--y", y.toFixed(2));
  }

  // An element's box in the screen's design points, and its middle.
  function box(element) {
    const rect = element.getBoundingClientRect();
    const base = pan.getBoundingClientRect();
    const u = base.width / 880;
    return { x0: (rect.left - base.left) / u, y0: (rect.top - base.top) / u, x1: (rect.right - base.left) / u, y1: (rect.bottom - base.top) / u };
  }

  function where(element) {
    const b = box(element);
    return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
  }

  // What of the screen shows, in design points: all of it, or on a phone the selection's part.
  function seen() {
    const view = stage.getBoundingClientRect();
    const base = pan.getBoundingClientRect();
    const u = base.width / 880;
    return { x0: (view.left - base.left) / u, x1: (view.right - base.left) / u };
  }

  // The pointer to a control of SnipMark's, and a click on it.
  async function press(step, element, ms) {
    const point = where(element);
    await move(step, point.x, point.y, ms);
    await sleep(step, 90);
    click(step);
  }

  // The keys held, beside the pointer: "shift", "cmd-d", "opt", or none.
  function keys(name) {
    if (name) keyCaps.dataset.keys = name;
    show(keyCaps, !!name);
  }

  // A shape drawn from (x0, y0), sx × sy of its full size: its line keeps its width (a non-scaling stroke).
  function grow(shape, x0, y0, sx, sy) {
    const scale = Math.max(sx, 0.001).toFixed(4) + " " + Math.max(sy, 0.001).toFixed(4);
    shape.setAttribute("transform", "translate(" + x0 + " " + y0 + ") scale(" + scale + ") translate(" + -x0 + " " + -y0 + ")");
  }

  function setEllipse(x0, y0, x1, y1) {
    shapes.ellipse.setAttribute("cx", ((x0 + x1) / 2).toFixed(2));
    shapes.ellipse.setAttribute("cy", ((y0 + y1) / 2).toFixed(2));
    shapes.ellipse.setAttribute("rx", Math.max(Math.abs(x1 - x0) / 2, 0.01).toFixed(2));
    shapes.ellipse.setAttribute("ry", Math.max(Math.abs(y1 - y0) / 2, 0.01).toFixed(2));
  }

  const ARROW = { x0: 562, y0: 316, x1: 524, y1: 208 };
  const arrowLength = Math.hypot(ARROW.x1 - ARROW.x0, ARROW.y1 - ARROW.y0);

  // The arrow so long from its tail: the shaft up to the head's notch, the head at the end (ArrowLayout: a
  // 4-point line's head is 3w + 8 long, as wide, notched 30 % of the way in).
  function stretchArrow(length) {
    shapes.shaft.setAttribute("transform", "scale(" + Math.max(length - 14, 0.01).toFixed(2) + " 1)");
    shapes.head.setAttribute("transform", "translate(" + length.toFixed(2) + " 0)");
    shapes.head.style.opacity = length < 20 ? "0" : "";
  }

  // A line's dashes and dots (StrokeGeometry.openDashes): a whole number of them from end to end, stretched
  // to fit; a dash 2 line widths and a gap 3 before the round caps, dots 2 line widths apart.
  const LINE = { length: 104, width: 4 };
  const dashes = (on, off) => "calc(" + on.toFixed(2) + " * var(--u)) calc(" + off.toFixed(2) + " * var(--u))";

  function setDash(kind) {
    dashOptions.forEach((option) => option.classList.toggle("is-on", option.dataset.dash === kind));
    const w = LINE.width;
    const length = LINE.length;
    let pattern = "";
    if (kind === "dashed") {
      const count = Math.max(Math.round((length + 3 * w) / (5 * w)), 2);
      const stretch = length / (count * 2 * w + (count - 1) * 3 * w);
      pattern = dashes(2 * w * stretch, 3 * w * stretch);
    } else if (kind === "dotted") {
      pattern = dashes(0, length / Math.max(Math.round(length / (2 * w)), 2));
    }
    shapes.line.style.strokeDasharray = pattern;
  }

  // The highlight's hole, from where the drag started to the pointer (inside the selection at 84, 96).
  function hole(x0, y0, x1, y1) {
    pan.style.setProperty("--hx0", (Math.min(x0, x1) - 84).toFixed(2));
    pan.style.setProperty("--hy0", (Math.min(y0, y1) - 96).toFixed(2));
    pan.style.setProperty("--hx1", (Math.max(x0, x1) - 84).toFixed(2));
    pan.style.setProperty("--hy1", (Math.max(y0, y1) - 96).toFixed(2));
  }

  function setDarkness(value) { pan.style.setProperty("--dark", (value / 100).toFixed(3)); }

  // The capture's corner radius (0–48 points): the frame bar's slider, the selection with its dim and frame,
  // and the 「」 marks, which follow the curve 2.5 points outside it and reach 10 points past it
  // (SelectionChromeView.showMarks, at this page's size of the marks).
  function setRadius(radius) {
    pan.style.setProperty("--radius", (radius / 48).toFixed(4));
    pan.style.setProperty("--r", radius.toFixed(2));
    pan.style.setProperty("--mark-len", Math.max(10, radius + 10).toFixed(2));
    pan.style.setProperty("--mark-r", (radius > 0.05 ? radius + 4 : 0).toFixed(2));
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

  // A slider of the property bar at `value`: its knob, its fill and its number.
  function setSlider(slider, spec, value) {
    slider.querySelector(".m-track").style.setProperty("--value", knobAt(spec, value).toFixed(2) + "%");
    slider.querySelector(".m-value").textContent = spec.text(value);
  }

  // Drags a slider's knob from `from` to `to`; `apply` gets each value on the way.
  async function slide(step, slider, spec, from, to, ms, apply, approach) {
    const track = box(slider.querySelector(".m-track"));
    const at = (value) => track.x0 + ((track.x1 - track.x0) * knobAt(spec, value)) / 100;
    const y = (track.y0 + track.y1) / 2;
    await move(step, at(from), y, approach || Math.min(560, 280 + Math.hypot(at(from) - pointer.x, y - pointer.y)));
    await sleep(step, 90);
    await move(step, at(to), y, ms, (t) => {
      const value = from + (to - from) * t;
      setSlider(slider, spec, value);
      if (apply) apply(value);
    });
  }

  function setBackgroundOption(kind) {
    backgrounds.forEach((option) => option.classList.toggle("is-on", option.dataset.bg === kind));
  }

  function setFace(face) {
    if (face) text.dataset.face = face;
    else delete text.dataset.face;
  }

  // The font list over the property bar (OverlayLayout.fontListFrame): its left edge at the font button's,
  // above the bar (no room under it), kept inside what shows of the screen.
  function openFonts() {
    const button = box(fontButton);
    const bar = box(props);
    const view = seen();
    fontRows.forEach((row) => row.classList.remove("is-hot"));
    fontList.style.setProperty("--fx", Math.max(Math.min(button.x0, view.x1 - 4 - 240), view.x0 + 4).toFixed(2));
    const list = box(fontList);
    fontList.style.setProperty("--fy", (bar.y0 - 6 - (list.y1 - list.y0)).toFixed(2));
    show(fontList);
  }

  // The row under the pointer lights up.
  function hoverFonts() {
    fontRows.forEach((row) => {
      const b = box(row);
      row.classList.toggle("is-hot", pointer.x >= b.x0 && pointer.x <= b.x1 && pointer.y >= b.y0 && pointer.y <= b.y1);
    });
  }

  // MARK: A badge's note and its line

  // The site's badge is 26 points across: a size of 16 (its diameter is 1.6 sizes, BadgeLayout).
  const BADGE = { radius: 13, size: 16 };

  // The line from a badge to its note dragged away (BadgeLayout.leader): from the disc's edge to the point of
  // the note nearest the badge's center, once they are more than a size apart, a quarter size short of plain
  // letters.
  function drawLeader(cx, cy, note) {
    const tx = Math.min(Math.max(cx, note.x0), note.x1);
    const ty = Math.min(Math.max(cy, note.y0), note.y1);
    const distance = Math.hypot(tx - cx, ty - cy);
    const on = distance - BADGE.radius > BADGE.size;
    show(leader, on);
    if (!on) return;
    const dx = (tx - cx) / distance;
    const dy = (ty - cy) / distance;
    const room = 0.25 * BADGE.size;
    leader.setAttribute("x1", (cx + dx * BADGE.radius).toFixed(2));
    leader.setAttribute("y1", (cy + dy * BADGE.radius).toFixed(2));
    leader.setAttribute("x2", (tx - dx * room).toFixed(2));
    leader.setAttribute("y2", (ty - dy * room).toFixed(2));
  }

  function pick(badge) {
    badges.forEach((other) => other.classList.toggle("is-picked", other === badge));
  }

  // MARK: The watermark (Watermark.swift, WatermarkLayout): sizes are fractions of the selection's shorter side

  const CANVAS = { w: 560, h: 360 };
  const MARGIN = 0.03 * 360;
  const SPACING = 0.15 * 360;
  const SNAP = 12;
  const GRID = { tl: [-1, -1], t: [0, -1], tr: [1, -1], l: [-1, 0], c: [0, 0], r: [1, 0], bl: [-1, 1], b: [0, 1], br: [1, 1] };
  // The four presets of Settings › Watermark: 1 the text in the corner, 2 a logo tiled; 3 and 4 empty.
  const PRESETS = {
    1: { content: "text", size: 0.06, opacity: 0.6, place: "br", tiled: false },
    2: { content: "logo", size: 0.08, opacity: 0.4, place: "br", tiled: true },
  };
  const mark = {};

  function usePreset(number) {
    Object.assign(mark, PRESETS[number], { center: null });
    presets.forEach((preset) => preset.classList.toggle("is-on", preset.dataset.preset === String(number)));
    setSlider(sliders[0], SIZE, mark.size * 100);
    setSlider(sliders[1], OPACITY, mark.opacity * 100);
  }

  // The middle of a w × h box in one of the nine places, the margin from the edges.
  function gridCenter(name, w, h) {
    const side = (s, length, content) => (s < 0 ? MARGIN + content / 2 : s > 0 ? length - MARGIN - content / 2 : length / 2);
    return { x: side(GRID[name][0], CANVAS.w, w), y: side(GRID[name][1], CANVAS.h, h) };
  }

  function watermarkSize() {
    const b = box(watermarkOne);
    return { w: b.x1 - b.x0, h: b.y1 - b.y0 };
  }

  // The watermark as `mark` says: one copy in its place, or tiles.
  function drawWatermark() {
    watermark.dataset.content = mark.content;
    watermark.style.setProperty("--wm-item", (mark.size * CANVAS.h).toFixed(2));
    watermark.style.setProperty("--wm-opacity", mark.opacity.toFixed(3));
    watermark.classList.toggle("is-tiled", mark.tiled);
    const size = watermarkSize();
    if (mark.tiled) {
      layTiles(size.w, size.h);
    } else {
      const center = mark.center || gridCenter(mark.place, size.w, size.h);
      watermarkOne.style.setProperty("--cx", center.x.toFixed(2));
      watermarkOne.style.setProperty("--cy", center.y.toFixed(2));
      watermarkTiles.textContent = "";
    }
    places.forEach((cell) => cell.classList.toggle("is-on", !mark.tiled && cell.dataset.place === mark.place));
    tiledButton.classList.toggle("is-on", mark.tiled);
    spacingSlider.classList.toggle("is-on", mark.tiled);
  }

  // Tiles as WatermarkLayout.centers lays them: a lattice turned 30° with the copies (rising to the right), a
  // copy and the spacing apart, every other row shifted by half, from the middle; only the ones that show.
  function layTiles(w, h) {
    const angle = -Math.PI / 6;
    const along = [Math.cos(angle), Math.sin(angle)];
    const across = [-Math.sin(angle), Math.cos(angle)];
    const pitch = [w + SPACING, h + SPACING];
    const reach = [(Math.abs(along[0]) * w + Math.abs(across[0]) * h) / 2, (Math.abs(along[1]) * w + Math.abs(across[1]) * h) / 2];
    const radius = Math.hypot(CANVAS.w, CANVAS.h) / 2 + Math.max(pitch[0], pitch[1]);
    const columns = Math.ceil(radius / pitch[0]) + 1;
    const rows = Math.ceil(radius / pitch[1]) + 1;
    const source = mark.content === "logo" ? watermarkLogo : watermarkText;
    const tiles = document.createDocumentFragment();
    for (let row = -rows; row <= rows; row += 1) {
      const shift = row % 2 === 0 ? 0 : pitch[0] / 2;
      for (let column = -columns; column <= columns; column += 1) {
        const u = column * pitch[0] + shift;
        const v = row * pitch[1];
        const x = CANVAS.w / 2 + along[0] * u + across[0] * v;
        const y = CANVAS.h / 2 + along[1] * u + across[1] * v;
        if (x < -reach[0] || x > CANVAS.w + reach[0] || y < -reach[1] || y > CANVAS.h + reach[1]) continue;
        const tile = document.createElement("span");
        tile.className = "an-wm-tile";
        tile.style.setProperty("--cx", x.toFixed(2));
        tile.style.setProperty("--cy", y.toFixed(2));
        tile.appendChild(source.cloneNode(true));
        tiles.appendChild(tile);
      }
    }
    watermarkTiles.replaceChildren(tiles);
  }

  // Dragged: its middle follows the pointer, kept on the selection, and snaps to one of the nine places
  // within 12 points (WatermarkPlacement, D-672); the grid shows the nearest place either way.
  function dragWatermark(x, y, size) {
    const free = {
      x: Math.min(Math.max(x, size.w / 2), CANVAS.w - size.w / 2),
      y: Math.min(Math.max(y, size.h / 2), CANVAS.h - size.h / 2),
    };
    let nearest = "c";
    let best = Infinity;
    Object.keys(GRID).forEach((name) => {
      const center = gridCenter(name, size.w, size.h);
      const distance = Math.hypot(center.x - free.x, center.y - free.y);
      if (distance < best) {
        best = distance;
        nearest = name;
      }
    });
    mark.place = nearest;
    mark.center = best <= SNAP ? null : free;
    drawWatermark();
  }

  // MARK: Back to the start

  const FINALE_BADGES = [[104, 242], [104, 294], [114, 304], [164, 342]];

  // Everything back to the finished picture's shapes, hidden: each step shows what it draws.
  function reset() {
    Object.keys(drawn).forEach((key) => show(drawn[key], false));
    Object.keys(handles).forEach((key) => show(handles[key], false));
    [marker, mosaic, typing, loupe, highlight, watermark, captureShadow, badgeNote, guide, leader, fontList, keyCaps]
      .concat(redactions, badges)
      .forEach((element) => show(element, false));
    typing.classList.remove("is-editing");
    badgeNote.classList.remove("is-editing");
    pick(null);
    badges.forEach((badge, i) => place(badge, FINALE_BADGES[i][0], FINALE_BADGES[i][1]));
    watermark.classList.remove("is-selected");
    [shadowChip, watermarkChip, autoRedact].forEach((element) => element.classList.remove("is-on"));
    set("bubble", "none");
    setRadius(0);
    setDarkness(30);
    // The rectangle unfilled, the line solid, the text as the finished picture has it: the system font, outlined.
    drawn.rect.classList.remove("is-filled");
    fillButton.classList.remove("is-on");
    shapes.rect.style.opacity = "";
    setDash("solid");
    text.textContent = words;
    text.dataset.bg = "outline";
    setFace(null);
    setBackgroundOption("plain");
    fontName.textContent = systemFont;
    noteText.textContent = noteWords;
    grow(shapes.rect, 96, 164, 1, 1);
    setEllipse(462, 210, 526, 274);
    grow(shapes.line, 154, 254, 1, 1);
    stretchArrow(arrowLength);
    shapes.moved.removeAttribute("transform");
    handles.align.style.removeProperty("--dx");
    handles.align.style.removeProperty("--dy");
    marker.style.setProperty("--p", "1");
    mosaic.style.setProperty("--p", "1");
    loupe.style.setProperty("--lens", "1");
    usePreset(1);
    drawWatermark();
  }

  // MARK: The steps

  // A rectangle; then Filled Rectangle makes it a block of red, and at 40 % the row shows through.
  async function drawRectangle(step) {
    useTool("rect"); useBar("rect"); set("pointer", "cross");
    await move(step, 96, 164);
    await sleep(step, 160);
    grow(shapes.rect, 96, 164, 0, 0);
    show(drawn.rect);
    await move(step, 542, 218, 900, () => grow(shapes.rect, 96, 164, (pointer.x - 96) / 446, (pointer.y - 164) / 54));
    show(handles.rect);
    await sleep(step, 350);
    set("pointer", "arrow");
    await press(step, fillButton);
    fillButton.classList.add("is-on");
    drawn.rect.classList.add("is-filled");
    await sleep(step, 650);
    await slide(step, sliders[1], OPACITY, 100, 40, 800, (value) => { shapes.rect.style.opacity = (value / 100).toFixed(3); });
  }

  // An ellipse; ⇧ halfway makes it a circle as wide as the drag's longer side (ShapeConstraint.square).
  async function drawEllipse(step) {
    useTool("ellipse"); useBar("ellipse"); set("pointer", "cross");
    const x0 = 462;
    const y0 = 210;
    await move(step, x0, y0);
    await sleep(step, 160);
    setEllipse(x0, y0, x0, y0);
    show(drawn.ellipse);
    let shift = false;
    await move(step, 526, 252, 1500, (t) => {
      if (!shift && t >= 0.45) {
        shift = true;
        keys("shift");
      }
      let w = pointer.x - x0;
      let h = pointer.y - y0;
      if (shift) w = h = Math.max(Math.abs(w), Math.abs(h));
      setEllipse(x0, y0, x0 + w, y0 + h);
    });
    show(handles.ellipse);
    await sleep(step, 500);
    keys(null);
  }

  // A line; then Dashed and Dotted.
  async function drawLine(step) {
    useTool("line"); useBar("line"); set("pointer", "cross");
    await move(step, 154, 254);
    await sleep(step, 160);
    grow(shapes.line, 154, 254, 0, 1);
    show(drawn.line);
    await move(step, 258, 254, 700, () => grow(shapes.line, 154, 254, (pointer.x - 154) / LINE.length, 1));
    show(handles.line);
    await sleep(step, 400);
    set("pointer", "arrow");
    for (const kind of ["dashed", "dotted"]) {
      await press(step, dashOptions.find((option) => option.dataset.dash === kind));
      setDash(kind);
      await sleep(step, 750);
    }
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

  // Text typed in the default style; then the font list, a filled background and an outline (D-1044).
  async function typeText(step) {
    useTool("text"); useBar("text"); set("pointer", "cross");
    text.dataset.bg = "plain";
    await move(step, 506, 333);
    await sleep(step, 140);
    click(step);
    text.textContent = "";
    typing.classList.add("is-editing");
    show(typing);
    await sleep(step, 240);
    set("pointer", "off"); // the Mac hides the pointer while typing
    const letters = Array.from(words);
    const pause = letters.length > 6 ? 110 : 170;
    for (let count = 1; count <= letters.length; count += 1) {
      await sleep(step, pause);
      text.textContent = letters.slice(0, count).join("");
    }
    await sleep(step, 420);
    set("pointer", "arrow");
    await press(step, fontButton);
    openFonts();
    await sleep(step, 320);
    const row = where(chosenFont);
    await move(step, row.x - 30, row.y, 560, hoverFonts);
    hoverFonts();
    await sleep(step, 160);
    click(step);
    setFace(chosenFont.dataset.face);
    fontName.textContent = chosenFont.textContent;
    show(fontList, false);
    await sleep(step, 650);
    await press(step, backgrounds[1], 520);
    text.dataset.bg = "filled";
    setBackgroundOption("filled");
    await sleep(step, 750);
    await press(step, backgrounds[2], 380);
    text.dataset.bg = "outline";
    setBackgroundOption("outline");
    await sleep(step, 260);
    await move(step, pointer.x + 30, pointer.y + 24, 380); // off the button, so it shows
    await sleep(step, 260);
    typing.classList.remove("is-editing");
  }

  // Two badges; a double click on 1 writes its note, to its right (BadgeLayout.newNoteOffset); then the note
  // is taken once round the badge. The line joins them once they're a size apart and ends at the nearest point
  // of the upright note: straight while the badge faces one of its sides, to a corner in between.
  async function placeBadges(step) {
    useTool("badge"); useBar("badge"); set("pointer", "cross");
    const cx = 330;
    const cy = 190;
    place(badges[0], cx, cy);
    place(badges[1], cx, 294);
    await move(step, cx, cy);
    await sleep(step, 110);
    click(step);
    show(badges[0]);
    await sleep(step, 360);
    await move(step, cx, 294, 480);
    await sleep(step, 110);
    click(step);
    show(badges[1]);
    await sleep(step, 380);
    set("pointer", "arrow");
    await move(step, cx, cy, 460);
    await sleep(step, 90);
    click(step);
    await sleep(step, 130);
    click(step);
    pick(badges[0]);
    const left = cx + 1.6 * BADGE.size;
    place(badgeNote, left, cy);
    noteText.textContent = "";
    badgeNote.classList.add("is-editing");
    show(badgeNote);
    await sleep(step, 240);
    set("pointer", "off");
    const letters = Array.from(noteWords);
    for (let count = 1; count <= letters.length; count += 1) {
      await sleep(step, 150);
      noteText.textContent = letters.slice(0, count).join("");
    }
    await sleep(step, 380);
    badgeNote.classList.remove("is-editing");
    const size = box(noteText);
    const w = size.x1 - size.x0;
    const h = size.y1 - size.y0;
    const follow = () => {
      const x = pointer.x - w / 2; // held by its middle
      place(badgeNote, x, pointer.y);
      drawLeader(cx, cy, { x0: x, x1: x + w, y0: pointer.y - h / 2, y1: pointer.y + h / 2 });
    };
    set("pointer", "arrow");
    await move(step, left + w / 2, cy, 420);
    await sleep(step, 120);
    const radius = 72;
    await move(step, cx + radius, cy, 650, follow);
    await animate(step, 2800, (t) => {
      // Clockwise (the screen's y points down), slower where the note passes straight right of, below,
      // left of and above the badge, the stretches where the line stays straight.
      const quarters = t * 4;
      const angle = (Math.PI / 2) * (quarters - (0.7 * Math.sin(2 * Math.PI * quarters)) / (2 * Math.PI));
      pointer.x = cx + radius * Math.cos(angle);
      pointer.y = cy + radius * Math.sin(angle);
      placePointer();
      follow();
    }, linear);
    await sleep(step, 300);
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

  // A highlight; then its darkness from 30 % up to 60 % and down to 20 % (D-100).
  async function dragHighlight(step) {
    useTool("highlight"); useBar("highlight"); set("pointer", "cross");
    await move(step, 98, 214);
    await sleep(step, 160);
    hole(98, 214, 98, 214);
    show(highlight);
    await move(step, 540, 270, 900, () => hole(98, 214, pointer.x, pointer.y));
    await sleep(step, 300);
    set("pointer", "arrow");
    await slide(step, sliders[1], DARKNESS, 30, 60, 700, setDarkness);
    await sleep(step, 250);
    await slide(step, sliders[1], DARKNESS, 60, 20, 800, setDarkness);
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

  // The watermark (D-672 ~ D-675), about 0.7 s a move: on from the frame bar, selected, the grid's top left,
  // dragged to snap in the middle, bigger and fainter, tiled, then preset 2, the icon. Seven moves of 0.6–0.8
  // seconds, about 6 seconds in all.
  async function addWatermark(step) {
    useTool(null); useBar(null); set("pointer", "arrow");
    await press(step, watermarkChip, 420); // the frame bar's Watermark: © SnipMark at the bottom right
    watermarkChip.classList.add("is-on");
    show(watermark);
    await sleep(step, 220);
    await press(step, watermarkOne, 400); // clicked, it's selected and the bar becomes the watermark's
    watermark.classList.add("is-selected");
    useBar("watermark");
    await sleep(step, 200);
    await press(step, places[0], 380); // the nine grid's top left
    mark.place = "tl";
    drawWatermark();
    await sleep(step, 200);
    const size = watermarkSize();
    const from = gridCenter("tl", size.w, size.h);
    await move(step, 84 + from.x, 96 + from.y, 320); // dragged to near the middle, it jumps there
    await sleep(step, 70);
    await move(step, 84 + CANVAS.w / 2 - 8, 96 + CANVAS.h / 2 - 7, 560, () => dragWatermark(pointer.x - 84, pointer.y - 96, size));
    await sleep(step, 140);
    await slide(step, sliders[0], SIZE, 6, 9, 380, (value) => { mark.size = value / 100; drawWatermark(); }, 340); // bigger
    await slide(step, sliders[1], OPACITY, 60, 30, 380, (value) => { mark.opacity = value / 100; drawWatermark(); }, 260); // fainter
    await sleep(step, 120);
    await press(step, tiledButton, 380); // Tile
    mark.tiled = true;
    drawWatermark();
    await sleep(step, 220);
    await press(step, presets[1], 380); // preset 2, the icon: tiled too
    usePreset(2);
    drawWatermark();
  }

  async function roundCorners(step) {
    useTool(null); useBar(null); set("pointer", "arrow");
    const start = where(knob);
    await move(step, start.x, start.y);
    await sleep(step, 160);
    await move(step, start.x + (46 * 24) / 48, start.y, 900, () => setRadius(((pointer.x - start.x) / 46) * 48));
    setRadius(24);
    await sleep(step, 400);
    const chip = where(shadowChip);
    await move(step, chip.x, chip.y, 600);
    await sleep(step, 160);
    click(step);
    shadowChip.classList.add("is-on");
    show(captureShadow);
  }

  // Alignment guides (D-1042): a box dragged towards the one above jumps the last 4 points to line up with
  // its left edge, and a line shows it; let go, the line goes. B's left edge is 92 (its line's outside), A's 118.
  function shiftBox(dx, dy) {
    shapes.moved.setAttribute("transform", "translate(" + dx.toFixed(2) + " " + dy.toFixed(2) + ")");
    handles.align.style.setProperty("--dx", dx.toFixed(2));
    handles.align.style.setProperty("--dy", dy.toFixed(2));
  }

  async function alignBoxes(step) {
    useTool(null); useBar(null); set("pointer", "arrow");
    show(drawn.still);
    show(drawn.moved);
    await sleep(step, 350);
    const from = { x: 152, y: 207 };
    await move(step, from.x, from.y);
    await sleep(step, 140);
    useBar("rect");
    show(handles.align);
    await move(step, from.x + 23, from.y + 20, 1100, () => {
      const dx = pointer.x - from.x;
      const dy = pointer.y - from.y;
      const snapped = Math.abs(92 + dx - 118) <= 4;
      shiftBox(snapped ? 118 - 92 : dx, dy);
      guide.setAttribute("y2", (239 + dy).toFixed(2));
      show(guide, snapped);
    });
    await sleep(step, 700);
    show(guide, false);
  }

  // Duplicate Annotation (D-1041, D-1048): ⌘D puts the next number 10 points right and down; ⌥ dragged, a
  // copy with the next number comes out of the badge and the badge stays.
  async function duplicateBadges(step) {
    useTool(null); useBar(null); set("pointer", "arrow");
    show(badges[0]);
    show(badges[1]);
    await sleep(step, 250);
    await press(step, badges[1]);
    pick(badges[1]);
    useBar("badge");
    await sleep(step, 420);
    keys("cmd-d");
    await sleep(step, 260);
    show(badges[2]);
    pick(badges[2]);
    await sleep(step, 650);
    keys(null);
    await sleep(step, 250);
    await move(step, FINALE_BADGES[2][0], FINALE_BADGES[2][1], 380);
    keys("opt");
    await sleep(step, 280);
    place(badges[3], FINALE_BADGES[2][0], FINALE_BADGES[2][1]);
    show(badges[3]);
    pick(badges[3]);
    await move(step, FINALE_BADGES[3][0], FINALE_BADGES[3][1], 800, () => place(badges[3], pointer.x, pointer.y));
    await sleep(step, 250);
    keys(null);
    await sleep(step, 120);
    await move(step, pointer.x + 30, pointer.y + 26, 320); // off the 4, so it shows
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
    redact, addWatermark, roundCorners, alignBoxes, duplicateBadges, finished,
  ];
  const durations = [6400, 4400, 5600, 4400, 4200, 9400, 9200, 4400, 4200, 6000, 5200, 7200, 5000, 4400, 5400, 5200];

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
    const frame = stage.getBoundingClientRect();
    const showing = Math.min(frame.bottom, window.innerHeight) - Math.max(frame.top, 0);
    if (showing < frame.height * 0.6) stage.scrollIntoView({ block: "center", behavior: reduce.matches ? "auto" : "smooth" });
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
