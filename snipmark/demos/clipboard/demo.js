// Clipboard (D-1164): the panel slides up from the bottom of the screen, and its kinds are buttons that
// filter the cards. Playing, it shows ⌃⌘V opening the panel; the kinds and a group filtering the cards; a
// card's buttons (favorite, pin to the screen) and its right-click menu; Keep Open, with three cards pasted
// one after another; and ⌃⌘ held while V goes down the cards, letting go to paste. A visitor's click on a
// kind filters the cards and stops the playing.
(function () {
  "use strict";

  var root = document.querySelector('[data-demo="clipboard"]');
  if (!root || !window.Demo) return;

  var DESIGN_WIDTH = 1080;
  var screen = root.querySelector(".cb-screen");
  var pointer = root.querySelector(".cb-pointer");
  var click = root.querySelector(".cb-click");
  var ring = root.querySelector(".cb-ring");
  var menu = root.querySelector(".cb-menu");
  var tabs = list("[data-cb-tab]");
  var cards = list(".cb-card");
  var items = list(".cb-item");
  var caps = list(".cb-cap");
  var captions = list(".cb-caption [data-scene]");

  function list(selector) {
    return Array.prototype.slice.call(root.querySelectorAll(selector));
  }

  // MARK: The words in data-on

  var on = [];

  function setWords(words) {
    on = words.slice();
    screen.setAttribute("data-on", on.join(" "));
  }

  function change(spec) {
    spec.split(" ").forEach(function (word) {
      if (!word) return;
      var name = word.slice(1), at = on.indexOf(name);
      if (word.charAt(0) === "+" && at < 0) on.push(name);
      if (word.charAt(0) === "-" && at >= 0) on.splice(at, 1);
    });
    screen.setAttribute("data-on", on.join(" "));
  }

  // MARK: The pointer and the keys

  function unit() {
    return screen.getBoundingClientRect().width / DESIGN_WIDTH || 1;
  }

  function spot(target) {
    var element = root.querySelector(target[0]);
    var box = screen.getBoundingClientRect();
    var rect = element.getBoundingClientRect();
    var u = unit();
    return [
      (rect.left + rect.width * (target[1] == null ? 0.5 : target[1]) - box.left) / u,
      (rect.top + rect.height * (target[2] == null ? 0.5 : target[2]) - box.top) / u
    ];
  }

  var at = [640, 470];

  function pointTo(target, ms) {
    at = spot(target);
    if (on.indexOf("pointer") < 0) change("+pointer");
    pointer.style.transitionDuration = (ms || 600) + "ms, 200ms";
    pointer.style.setProperty("--px", at[0].toFixed(1));
    pointer.style.setProperty("--py", at[1].toFixed(1));
  }

  function press() {
    if (!click.animate) return;
    click.animate([{ opacity: 0.85, transform: "scale(0.3)" }, { opacity: 0, transform: "scale(1)" }], { duration: 420, easing: "ease-out" });
  }

  function tap(keys) {
    var depth = (2.5 * unit()).toFixed(2) + "px";
    keys.forEach(function (key) {
      if (!key.animate) return;
      key.animate([{ transform: "none" }, { transform: "translateY(" + depth + ")" }, { transform: "none" }], { duration: 240, easing: "ease-out" });
    });
  }

  // MARK: Cards, kinds, the menu

  function belongs(card, kind) {
    if (kind === "all") return true;
    if (card.getAttribute("data-kinds").split(" ").indexOf(kind) >= 0) return true;
    return kind === "fav" && card.hasAttribute("data-fav-later") && on.indexOf("fav") >= 0;
  }

  // The cards of that kind move to the front of the row; the others fade where they are.
  function filter(kind) {
    tabs.forEach(function (tab) {
      var chosen = tab.getAttribute("data-cb-tab") === kind;
      tab.classList.toggle("is-on", chosen);
      tab.setAttribute("aria-pressed", chosen ? "true" : "false");
    });
    var slot = 0;
    cards.forEach(function (card) {
      var shown = belongs(card, kind);
      card.classList.toggle("is-out", !shown);
      if (shown) card.style.setProperty("--slot", String(slot++));
    });
    select(0);
  }

  function select(slot) {
    ring.style.setProperty("--slot", String(slot));
  }

  function hover(n) {
    cards.forEach(function (card) { card.classList.toggle("is-hover", card.getAttribute("data-n") === String(n)); });
  }

  function hot(name) {
    items.forEach(function (item) { item.classList.toggle("is-hot", item.getAttribute("data-item") === name); });
  }

  function caption(index) {
    captions.forEach(function (line) { line.classList.toggle("is-on", line.getAttribute("data-scene") === String(index)); });
  }

  // MARK: The steps

  function card(n, fx, fy) { return ['.cb-card[data-n="' + n + '"] .cb-body', fx, fy]; }
  function button(n, which) { return ['.cb-card[data-n="' + n + '"] .cb-buttons i:nth-child(' + which + ")", 0.5, 0.55]; }
  function tab(kind) { return ['[data-cb-tab="' + kind + '"]', 0.45, 0.6]; }
  function item(name) { return ['.cb-item[data-item="' + name + '"]', 0.35, 0.55]; }
  var KEEP = [".cb-keep", 0.5, 0.6];
  var PASTE = 2, PIN = 3, STAR = 4;

  // The still, Keep Open with three cards pasted, is also what the page shows without JavaScript.
  var STILL = ["panel", "ring", "keep", "fav", "float", "p1", "p2", "p3", "at4"];

  // Each step: the words it starts with, the card under the pointer, and [ms after the one before, what
  // it does]. What it does is "+word -word" or { pointer, ms, press, hover, kind, change, hot, menu, keys,
  // select }.
  var STEPS = [
    { start: ["at1"], duration: 5000, beats: [
      [500, { change: "+keys", keys: "all" }],
      [380, "+panel +ring"],
      [1500, "-keys"]
    ] },
    { start: ["panel", "ring", "at1"], duration: 9400, beats: [
      [500, { pointer: tab("text"), ms: 700 }],
      [800, { press: true, kind: "text" }],
      [1300, { pointer: tab("images"), ms: 600 }],
      [700, { press: true, kind: "images" }],
      [1300, { pointer: tab("work"), ms: 600 }],
      [700, { press: true, kind: "work" }],
      [1500, { pointer: tab("all"), ms: 700 }],
      [800, { press: true, kind: "all" }],
      [700, "-pointer"]
    ] },
    { start: ["panel", "ring", "at1"], duration: 10600, beats: [
      [500, { pointer: card(2, 0.5, 0.42), ms: 750 }],
      [800, { hover: 2 }],
      [450, { pointer: button(2, STAR), ms: 450 }],
      [650, { press: true, change: "+fav" }],
      [800, { pointer: button(2, PIN), ms: 350 }],
      [550, { press: true, change: "+float" }],
      [1300, { pointer: card(2, 0.55, 0.3), ms: 450 }],
      [600, { press: true, hover: 0, menu: true, change: "+menu" }],
      [650, { pointer: item("annotate"), ms: 400 }],
      [420, { hot: "annotate" }],
      [600, { pointer: item("recognize"), ms: 260 }],
      [260, { hot: "recognize" }],
      [1300, { change: "-menu", hot: "" }],
      [400, "-pointer"]
    ] },
    { start: ["panel", "ring", "fav", "float", "at1"], duration: 11200, beats: [
      [500, { pointer: KEEP, ms: 750 }],
      [800, { press: true, change: "+keep" }],
      [900, { pointer: card(1, 0.5, 0.5), ms: 650 }],
      [650, { hover: 1 }],
      [350, { pointer: button(1, PASTE), ms: 350 }],
      [500, { press: true, change: "+p1 -at1 +at2" }],
      [800, { pointer: card(3, 0.5, 0.5), ms: 500 }],
      [550, { hover: 3 }],
      [300, { pointer: button(3, PASTE), ms: 300 }],
      [450, { press: true, change: "+p2 -at2 +at3" }],
      [800, { pointer: card(2, 0.5, 0.5), ms: 500 }],
      [550, { hover: 2 }],
      [300, { pointer: button(2, PASTE), ms: 300 }],
      [450, { press: true, change: "+p3 -at3 +at4" }],
      [1300, "-pointer"]
    ] },
    { start: STILL, hover: 2, duration: 9800, beats: [
      [500, { pointer: KEEP, ms: 700, hover: 0 }],
      [750, { press: true, change: "-keep" }],
      [700, { pointer: [".cb-row-4", 0.25, 0.5], ms: 700 }],
      [750, { press: true, change: "-panel" }],
      [600, "-pointer"],
      [400, { change: "+keys +held", keys: "mods" }],
      [350, { keys: "v", change: "+panel", select: 0 }],
      [700, { keys: "v", select: 1 }],
      [550, { keys: "v", select: 2 }],
      [550, { keys: "v", select: 3 }],
      [900, "-held -panel +p4 -at4 +at5"],
      [900, "-keys"]
    ] }
  ];

  function act(action, instant) {
    if (typeof action === "string") {
      change(action);
      return;
    }
    if (action.hover != null) hover(action.hover);
    if (action.kind) filter(action.kind);
    if (action.select != null) select(action.select);
    if (action.hot != null) hot(action.hot);
    if (instant) {
      if (action.change) change(action.change);
      return;
    }
    if (action.pointer) pointTo(action.pointer, action.ms);
    if (action.menu) {
      menu.style.setProperty("--x", (at[0] + 2).toFixed(1));
      menu.style.setProperty("--y", (at[1] + 2).toFixed(1));
    }
    if (action.change) change(action.change);
    if (action.press) press();
    if (action.keys === "all") tap(caps);
    if (action.keys === "mods") tap(caps.slice(0, 2));
    if (action.keys === "v") tap(caps.slice(2));
  }

  function render(index, step) {
    var scene = STEPS[index];
    var instant = step.instant || Demo.reducedMotion;
    caption(index);
    screen.classList.add("is-instant");
    setWords(scene.start);
    hover(scene.hover || 0);
    hot("");
    filter("all");
    if (instant) {
      scene.beats.forEach(function (beat) { act(beat[1], true); });
      change("-pointer");
      return;
    }
    void screen.offsetWidth;
    screen.classList.remove("is-instant");
    var chain = Promise.resolve();
    scene.beats.forEach(function (beat) {
      chain = chain.then(function () { return step.wait(beat[0]); }).then(function () { act(beat[1], false); });
    });
    return chain;
  }

  setWords(STILL);
  var player = Demo.player(root, {
    steps: STEPS.length,
    still: 3,
    duration: function (index) { return STEPS[index].duration; },
    render: render
  });

  // A visitor's kind: the panel is open, the cards filtered, the playing stopped.
  function choose(kind) {
    player.stop();
    screen.classList.remove("is-instant");
    change("+panel +ring -keys -held -menu -pointer");
    hover(0);
    hot("");
    caption(1);
    filter(kind);
  }

  tabs.forEach(function (button) {
    button.addEventListener("click", function () { choose(button.getAttribute("data-cb-tab")); });
    button.addEventListener("focus", function () {
      if (on.indexOf("panel") < 0) {
        player.stop();
        screen.classList.remove("is-instant");
        change("+panel +ring -keys -held -menu -pointer");
      }
    });
  });
})();
