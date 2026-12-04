// Gallery (D-1163): the sidebar's rows are buttons, and each one shows its view. Playing, the pointer
// goes down the rows one by one; in some of them it does the thing the row is for: types a search for
// the words in the pictures, chooses a tag, copies recognized text, pins an image again. A visitor's
// click on a row shows it and stops the playing.
(function () {
  "use strict";

  var root = document.querySelector('[data-demo="gallery"]');
  if (!root || !window.Demo) return;

  var DESIGN_WIDTH = 1080;
  var screen = root.querySelector(".gal-screen");
  var pointer = root.querySelector(".gal-pointer");
  var click = root.querySelector(".gal-click");
  var query = root.querySelector(".gal-query");
  var queryText = query.getAttribute("data-text") || "";
  var rows = Array.prototype.slice.call(root.querySelectorAll("[data-gal-row]"));
  var views = Array.prototype.slice.call(root.querySelectorAll(".gal-titles [data-for], .gal-views [data-for], .gal-feet [data-for]"));
  var captions = Array.prototype.slice.call(root.querySelectorAll(".gal-caption [data-for]"));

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

  // MARK: The pointer

  function spot(selector, fx, fy) {
    var element = root.querySelector(selector);
    var box = screen.getBoundingClientRect();
    var rect = element.getBoundingClientRect();
    var u = box.width / DESIGN_WIDTH || 1;
    return [
      (rect.left + rect.width * (fx == null ? 0.5 : fx) - box.left) / u,
      (rect.top + rect.height * (fy == null ? 0.5 : fy) - box.top) / u
    ];
  }

  function pointTo(target, ms) {
    var xy = spot(target[0], target[1], target[2]);
    if (on.indexOf("pointer") < 0) change("+pointer");
    pointer.style.transitionDuration = (ms || 600) + "ms, 200ms";
    pointer.style.setProperty("--px", xy[0].toFixed(1));
    pointer.style.setProperty("--py", xy[1].toFixed(1));
  }

  function press() {
    if (!click.animate) return;
    click.animate([{ opacity: 0.85, transform: "scale(0.3)" }, { opacity: 0, transform: "scale(1)" }], { duration: 420, easing: "ease-out" });
  }

  // MARK: Rows and views

  function rowButton(row) {
    return '[data-gal-row="' + row + '"]';
  }

  function show(view) {
    views.forEach(function (element) { element.classList.toggle("is-on", element.getAttribute("data-for") === view); });
  }

  // Choosing a row: its button pressed, its caption, its view; the search and whatever the last row
  // was doing go away.
  function choose(row, view) {
    rows.forEach(function (button) {
      var chosen = button.getAttribute("data-gal-row") === row;
      button.classList.toggle("is-on", chosen);
      button.setAttribute("aria-pressed", chosen ? "true" : "false");
    });
    captions.forEach(function (caption) {
      caption.classList.toggle("is-on", caption.getAttribute("data-for").split(" ").indexOf(row) >= 0);
    });
    show(view);
    query.textContent = queryText;
    change("-query -caret -copied -float " + (row === "gif" ? "+gif-on" : "-gif-on") + (row === "pins" ? " +pins" : " -pins"));
  }

  function typeQuery(step, instant) {
    var letters = Array.from(queryText);
    change("+query");
    if (instant) {
      query.textContent = queryText;
      return;
    }
    query.textContent = "";
    var chain = Promise.resolve();
    letters.forEach(function (letter, index) {
      chain = chain.then(function () { return step.wait(index ? 130 : 0); }).then(function () {
        query.textContent = letters.slice(0, index + 1).join("");
      });
    });
    return chain;
  }

  // MARK: The steps

  // One for each row it plays: [ms after the one before, what it does]. What it does is "+word -word",
  // or { pointer: [selector, fx, fy], ms, idle, press, change, view, type }. An idle pointer only looks
  // around: after a visitor's click there's no pointer for that.
  var CELL = ' .gal-cell .gal-box';
  var STEPS = [
    { row: "all", view: "all", duration: 7800, beats: [
      [900, { pointer: [".gal-search", 0.32, 0.5], ms: 650 }],
      [750, { press: true, change: "+caret" }],
      [400, { type: true }],
      [500, { view: "search", change: "-caret" }],
      [900, { pointer: ['.gal-view[data-for="search"] .gal-cell.is-on .gal-box', 0.62, 0.6], ms: 700, idle: true }],
      [1500, "-pointer"]
    ] },
    { row: "app-browser", view: "app-browser", duration: 5200, beats: [
      [1100, { pointer: ['.gal-view[data-for="app-browser"]' + CELL, 0.6, 0.6], ms: 800, idle: true }],
      [1500, "-pointer"]
    ] },
    { row: "fav", view: "fav", duration: 7000, beats: [
      [1200, { pointer: ['.gal-view[data-for="fav"] .gal-tag:nth-child(2)', 0.5, 0.55], ms: 700 }],
      [750, { press: true, view: "fav-work" }],
      [1700, "-pointer"]
    ] },
    { row: "long", view: "long", duration: 5200, beats: [
      [1100, { pointer: ['.gal-view[data-for="long"]' + CELL, 0.55, 0.62], ms: 800, idle: true }],
      [1500, "-pointer"]
    ] },
    { row: "gif", view: "gif", duration: 6400, beats: [
      [1100, { pointer: ['.gal-view[data-for="gif"] .gal-cell.is-on .gal-box', 0.3, 0.9], ms: 800, idle: true }],
      [1500, "-pointer"]
    ] },
    { row: "wm", view: "wm", duration: 5200, beats: [
      [1100, { pointer: ['.gal-view[data-for="wm"] .gal-cell:nth-child(2) .gal-box', 0.6, 0.62], ms: 800, idle: true }],
      [1500, "-pointer"]
    ] },
    { row: "text", view: "text", duration: 6400, beats: [
      [1100, { pointer: [".gal-line.is-first .gal-copy", 0.5, 0.5], ms: 750 }],
      [750, { press: true, change: "+copied" }],
      [1600, "-pointer"]
    ] },
    { row: "pins", view: "pins", duration: 7400, beats: [
      [1100, { pointer: [".gal-target .gal-box", 0.5, 0.56], ms: 750 }],
      [750, { press: true }],
      [160, { press: true, change: "+float" }],
      [1700, "-pointer"]
    ] }
  ];

  function act(action, step, instant) {
    if (typeof action === "string") {
      change(action);
      return;
    }
    if (action.view) show(action.view);
    if (action.change) change(action.change);
    if (instant) {
      if (action.type) typeQuery(step, true);
      return;
    }
    if (action.pointer) pointTo(action.pointer, action.ms);
    if (action.press) press();
    if (action.type) return typeQuery(step, false);
  }

  function render(index, step) {
    var scene = STEPS[index];
    var instant = step.instant || Demo.reducedMotion;
    screen.classList.add("is-instant");
    if (instant) {
      choose(scene.row, scene.view);
      scene.beats.forEach(function (beat) { act(beat[1], step, true); });
      change("-pointer");
      return;
    }
    void screen.offsetWidth;
    screen.classList.remove("is-instant");
    var chain = Promise.resolve();
    if (step.user) {
      change("-pointer");
      choose(scene.row, scene.view);
    } else {
      chain = chain.then(function () {
        pointTo([rowButton(scene.row), 0.3, 0.5], 700);
        return step.wait(800);
      }).then(function () {
        press();
        choose(scene.row, scene.view);
      });
    }
    scene.beats.forEach(function (beat) {
      if (step.user && beat[1].idle) return;
      chain = chain.then(function () { return step.wait(beat[0]); }).then(function () { return act(beat[1], step, false); });
    });
    return chain;
  }

  setWords(["query"]);
  var player = Demo.player(root, {
    steps: STEPS.length,
    still: 0,
    duration: function (index) { return STEPS[index].duration; },
    render: render
  });

  // A row the steps play goes to its step; the other apps' rows just show their view.
  rows.forEach(function (button) {
    button.addEventListener("click", function () {
      var row = button.getAttribute("data-gal-row");
      var index = STEPS.map(function (scene) { return scene.row; }).indexOf(row);
      if (index >= 0) {
        player.go(index, { user: true });
        return;
      }
      player.stop();
      screen.classList.remove("is-instant");
      change("-pointer");
      choose(row, row);
    });
  });
})();
