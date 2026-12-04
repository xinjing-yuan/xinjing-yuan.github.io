// Recognizing text (D-1162): the list on the left opens one thing the result window does at a time, and
// the window on the right plays it. A scene is a few beats; each beat adds or takes away words in the
// screen's data-on (demo.css says what each word shows) and may move the pointer to a control.
(function () {
  "use strict";

  var root = document.querySelector('[data-demo="recognize"]');
  if (!root || !window.Demo) return;

  var DESIGN_WIDTH = 820;
  var screen = root.querySelector(".rec-screen");
  var pointer = root.querySelector(".rec-pointer");
  var click = root.querySelector(".rec-click");
  var typed = root.querySelector(".rec-typed-text");
  var textBox = root.querySelector(".rec-text");
  var textInner = root.querySelector(".rec-text-inner");
  var choices = Array.prototype.slice.call(root.querySelectorAll(".rec-seg .m-option"));
  var items = Array.prototype.slice.call(root.querySelectorAll(".rec-item"));
  var heads = items.map(function (item) { return item.querySelector(".rec-item-head"); });
  var typedText = typed.getAttribute("data-text") || "";

  // MARK: The words in data-on

  var on = [];

  function setWords(words) {
    on = words.slice();
    screen.setAttribute("data-on", on.join(" "));
  }

  // "+word -other": adds and takes away.
  function change(spec) {
    spec.split(" ").forEach(function (word) {
      var name = word.slice(1), at = on.indexOf(name);
      if (word.charAt(0) === "+" && at < 0) on.push(name);
      if (word.charAt(0) === "-" && at >= 0) on.splice(at, 1);
    });
    screen.setAttribute("data-on", on.join(" "));
  }

  // MARK: The pointer

  // Where a point of an element is, in the stage's design pixels.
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
    var xy = typeof target[0] === "number" ? target : spot(target[0], target[1], target[2]);
    if (on.indexOf("pointer") < 0) change("+pointer");
    pointer.style.transitionDuration = (ms || 600) + "ms, 200ms";
    pointer.style.setProperty("--px", xy[0].toFixed(1));
    pointer.style.setProperty("--py", xy[1].toFixed(1));
  }

  function press() {
    if (!click.animate) return;
    click.animate([{ opacity: 0.85, transform: "scale(0.3)" }, { opacity: 0, transform: "scale(1)" }], { duration: 420, easing: "ease-out" });
  }

  // MARK: What some beats do

  function typeText(step, instant) {
    var letters = Array.from(typedText);
    if (instant) {
      typed.textContent = typedText;
      return;
    }
    var chain = Promise.resolve();
    letters.forEach(function (letter, index) {
      chain = chain.then(function () { return step.wait(index ? 115 : 0); }).then(function () {
        typed.textContent = letters.slice(0, index + 1).join("");
      });
    });
    return chain;
  }

  // Continuous Recognition scrolls to the end when a picture's text is added.
  function scrollToEnd() {
    var u = screen.getBoundingClientRect().width / DESIGN_WIDTH || 1;
    var style = getComputedStyle(textBox);
    var room = textBox.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    var over = textInner.scrollHeight - room;
    textInner.style.setProperty("--scroll", over > 0 ? (over / u + 2).toFixed(1) : "0");
  }

  // MARK: The scenes

  // Each beat: [ms after the one before, what it does]. What it does is "+word -word", or
  // { pointer: [selector, fx, fy] or [x, y], ms, press, change, run(step, instant) }. A scene shown at
  // once (Reduce Motion) is its last beat, then `still` if it has one: the menu open, say.
  var ALL_TEXT = ["t1", "t2", "t3", "t4"];
  var SCENES = [
    { name: "text", duration: 7000, words: [], beats: [
      [250, "+t1 +z1"],
      [650, "+t2 +z2"],
      [650, "+t3 +z3"],
      [800, "+t4 +z4"],
      [900, { pointer: [".rec-copy"] }],
      [750, { press: true, change: "+copied" }],
      [1500, "-copied -pointer"]
    ] },
    { name: "edit", duration: 7600, words: ALL_TEXT, beats: [
      [450, { pointer: [".rec-opt-merge", 0.07, 0.5] }],
      [750, { press: true, change: "+merged" }],
      [800, { pointer: [".rec-block-1", 0, 0.5], ms: 650 }],
      [750, { press: true, change: "+typing +caret -pointer" }],
      [150, { run: typeText }],
      [700, { pointer: [".rec-copy"], ms: 700 }],
      [800, { press: true, change: "+copied -caret" }],
      [1500, "-copied -pointer"]
    ] },
    { name: "translate", duration: 7600, words: ALL_TEXT.concat("merged"), beats: [
      [450, { pointer: [".rec-chip-google"] }],
      [700, { press: true, change: "+google-chip" }],
      [550, { pointer: [".rec-translate-button"] }],
      [700, { press: true, change: "+cards" }],
      [900, "+done1"],
      [450, "+done2"],
      [600, "+done3"],
      [900, "-pointer"]
    ] },
    // The pin comes as the original, a spinner on its bar, then the translation; the bar's Original and
    // Translated switch the whole picture (D-1175).
    { name: "inplace", duration: 9000, words: ALL_TEXT.concat("merged"), beats: [
      [300, "+away"],
      [750, "+ip-sel"],
      [650, "+ip-key"],
      [700, "-ip-sel -ip-key +pin"],
      [1100, "+translated"],
      [900, { pointer: [".rec-seg-original"], ms: 650 }],
      [750, { press: true, change: "+show-original" }],
      [1500, { pointer: [".rec-seg-translated"], ms: 550 }],
      [700, { press: true, change: "-show-original" }],
      [1000, "-pointer"]
    ] },
    { name: "speak", duration: 6000, words: ALL_TEXT.concat("merged"), beats: [
      [450, { pointer: [".rec-speak"] }],
      [700, { press: true, change: "+speaking" }],
      [900, "-pointer"]
    ] },
    { name: "search", duration: 7800, words: ALL_TEXT.concat("merged"), still: "+search-menu", beats: [
      [450, { pointer: [".rec-title-text", 0, 0.55], ms: 650 }],
      [750, { change: "+selected", pointer: [".rec-title-text", 1, 0.55], ms: 700 }],
      [950, { pointer: [".rec-search-arrow"], ms: 650 }],
      [700, { press: true, change: "+search-menu" }],
      [1300, { pointer: [".rec-search-label"], change: "-search-menu", ms: 400 }],
      [550, { press: true, change: "+browsers" }],
      [1800, "-pointer"]
    ] },
    { name: "continuous", duration: 8200, words: ALL_TEXT.concat("merged"), beats: [
      [450, { pointer: [".rec-opt-continuous", 0.07, 0.5] }],
      [750, { press: true, change: "+continuous" }],
      [550, "-pointer"],
      [600, { change: "+page2", run: scrollToEnd }],
      [2300, { change: "+page3", run: scrollToEnd }]
    ] },
    { name: "engine", duration: 7400, words: ALL_TEXT.concat("merged"), still: "-google +engine-menu +hover-google", beats: [
      [450, { pointer: [".rec-engine"] }],
      [700, { press: true, change: "+engine-menu" }],
      [650, { pointer: [".rec-menu-google", 0.3, 0.5], ms: 650 }],
      [700, "+hover-google"],
      [450, { press: true, change: "-engine-menu -hover-google +google +reading" }],
      [1400, "-reading"],
      [1100, "-pointer"]
    ] }
  ];

  function act(action, step, instant) {
    if (typeof action === "string") action = { change: action };
    if (action.pointer && !instant) pointTo(action.pointer, action.ms);
    if (action.press && !instant) press();
    if (action.change) change(action.change);
    return action.run ? action.run(step, instant) : null;
  }

  // The scene's start: no transitions while everything is put back.
  function reset(scene) {
    screen.classList.add("is-instant");
    screen.setAttribute("data-scene", scene.name);
    setWords(scene.words);
    typed.textContent = "";
    textInner.style.removeProperty("--scroll");
    pointer.style.transitionDuration = "0ms";
    pointer.style.setProperty("--px", "560");
    pointer.style.setProperty("--py", "480");
    void screen.offsetWidth;
  }

  // MARK: The list

  // The list keeps the height it has with its longest sentence open, so the page doesn't move when another
  // item opens.
  var list = root.querySelector(".rec-list");

  function reserve() {
    var open = items.filter(function (item) { return item.classList.contains("is-current"); })[0];
    var tallest = 0;
    list.style.minHeight = "";
    items.forEach(function (item) {
      items.forEach(function (other) { other.classList.toggle("is-current", other === item); });
      tallest = Math.max(tallest, list.offsetHeight);
    });
    items.forEach(function (other) { other.classList.toggle("is-current", other === open); });
    list.style.minHeight = tallest + "px";
  }

  function showItem(index, animate) {
    var before = animate ? items.map(function (item) { return item.getBoundingClientRect().top; }) : null;
    items.forEach(function (item, i) {
      item.classList.toggle("is-current", i === index);
      heads[i].setAttribute("aria-expanded", i === index ? "true" : "false");
    });
    Demo.restart(items[index].querySelector(".rec-item-progress i"));
    if (!animate || !items[index].animate) return;
    items.forEach(function (item, i) {
      var moved = before[i] - item.getBoundingClientRect().top;
      if (Math.abs(moved) > 0.5) {
        item.animate([{ transform: "translateY(" + moved + "px)" }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" });
      }
    });
    items[index].querySelector(".rec-item-text").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: 140, easing: "ease-out", fill: "backwards" });
  }

  // MARK: Playing

  var shown = -1;

  function render(index, step) {
    var scene = SCENES[index];
    var instant = step.instant || Demo.reducedMotion;
    var leaving = SCENES[shown];
    shown = index;
    showItem(index, !instant && !items[index].classList.contains("is-current"));

    var start = Promise.resolve();
    // From Translate in Place the window comes back over the page before the next scene starts.
    if (!instant && leaving && leaving.name === "inplace" && scene.name !== "inplace" && on.indexOf("away") >= 0) {
      change("-away -pointer");
      start = step.wait(480);
    }
    return start.then(function () {
      reset(scene);
      if (instant) {
        scene.beats.forEach(function (beat) { act(beat[1], step, true); });
        change("-pointer" + (scene.still ? " " + scene.still : ""));
        return;
      }
      screen.classList.remove("is-instant");
      var chain = Promise.resolve();
      scene.beats.forEach(function (beat) {
        chain = chain.then(function () { return step.wait(beat[0]); }).then(function () { return act(beat[1], step, false); });
      });
      return chain;
    });
  }

  var player = Demo.player(root, {
    steps: SCENES.length,
    still: 0,
    duration: function (index) { return SCENES[index].duration; },
    render: render
  });

  reserve();
  var resizing = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizing);
    resizing = setTimeout(reserve, 150);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(reserve);

  heads.forEach(function (head, index) {
    head.addEventListener("click", function () { player.go(index, { user: true }); });
  });

  // Original and Translated on the pin's bar: the visitor takes over.
  choices.forEach(function (choice) {
    choice.addEventListener("click", function () {
      if (screen.getAttribute("data-scene") !== "inplace" || on.indexOf("translated") < 0) return;
      player.stop(); // also ends the scene's beats still to come
      change("-pointer " + (choice.classList.contains("rec-seg-original") ? "+" : "-") + "show-original");
    });
  });
})();
