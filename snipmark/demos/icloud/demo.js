// iCloud (D-1165, not shown yet): the four switches of Settings › iCloud. Playing, the pointer turns on the
// Pin Library, then the clipboard, then turns the Gallery off; little cards of what is on go back and forth
// between the two Macs while it plays. A visitor's click on a switch turns it and stops the playing.
(function () {
  "use strict";

  var root = document.querySelector('[data-demo="icloud"]');
  if (!root || !window.Demo) return;

  var visual = root.querySelector(".icloud-visual");
  var pointer = root.querySelector(".icloud-pointer");
  var click = root.querySelector(".icloud-click");
  var switches = Array.prototype.slice.call(root.querySelectorAll(".icloud-switch"));
  var packets = Array.prototype.slice.call(root.querySelectorAll(".icloud-packet"));
  var KINDS = ["settings", "gallery", "pins", "clipboard"];

  function turn(kind, on) {
    switches.forEach(function (button) {
      if (button.getAttribute("data-kind") === kind) button.setAttribute("aria-checked", on ? "true" : "false");
    });
    packets.forEach(function (packet) {
      if (packet.getAttribute("data-kind") === kind) packet.classList.toggle("is-off", !on);
    });
  }

  function isOn(kind) {
    return switches.some(function (button) {
      return button.getAttribute("data-kind") === kind && button.getAttribute("aria-checked") === "true";
    });
  }

  function pointTo(kind, ms) {
    var toggle = root.querySelector('.icloud-switch[data-kind="' + kind + '"] .icloud-toggle');
    var box = visual.getBoundingClientRect();
    var rect = toggle.getBoundingClientRect();
    visual.classList.add("is-pointing");
    pointer.style.transitionDuration = (ms || 650) + "ms, 200ms";
    pointer.style.setProperty("--px", (rect.left + rect.width * 0.4 - box.left).toFixed(1));
    pointer.style.setProperty("--py", (rect.top + rect.height * 0.6 - box.top).toFixed(1));
  }

  function press() {
    if (!click.animate) return;
    click.animate([{ opacity: 0.85, transform: "scale(0.3)" }, { opacity: 0, transform: "scale(1)" }], { duration: 420, easing: "ease-out" });
  }

  // Each step: what is on when it starts, and [ms after the one before, what it does].
  var STEPS = [
    { start: ["settings", "gallery"], duration: 4200, beats: [] },
    { start: ["settings", "gallery"], duration: 4800, beats: [
      [500, { point: "pins" }],
      [800, { press: true, turn: ["pins", true] }],
      [1300, { away: true }]
    ] },
    { start: ["settings", "gallery", "pins"], duration: 5400, beats: [
      [400, { point: "clipboard" }],
      [800, { press: true, turn: ["clipboard", true] }],
      [1300, { away: true }]
    ] },
    { start: KINDS, duration: 4800, beats: [
      [500, { point: "gallery" }],
      [850, { press: true, turn: ["gallery", false] }],
      [1300, { away: true }]
    ] }
  ];

  function render(index, step) {
    var scene = STEPS[index];
    var instant = step.instant || Demo.reducedMotion;
    visual.classList.add("is-instant");
    KINDS.forEach(function (kind) { turn(kind, scene.start.indexOf(kind) >= 0); });
    if (instant) {
      scene.beats.forEach(function (beat) { if (beat[1].turn) turn(beat[1].turn[0], beat[1].turn[1]); });
      visual.classList.remove("is-pointing");
      return;
    }
    void visual.offsetWidth;
    visual.classList.remove("is-instant");
    var chain = Promise.resolve();
    scene.beats.forEach(function (beat) {
      chain = chain.then(function () { return step.wait(beat[0]); }).then(function () {
        var action = beat[1];
        if (action.point) pointTo(action.point);
        if (action.press) press();
        if (action.turn) turn(action.turn[0], action.turn[1]);
        if (action.away) visual.classList.remove("is-pointing");
      });
    });
    return chain;
  }

  var player = Demo.player(root, {
    steps: STEPS.length,
    still: 2,
    duration: function (index) { return STEPS[index].duration; },
    render: render
  });

  switches.forEach(function (button) {
    button.addEventListener("click", function () {
      player.stop();
      visual.classList.remove("is-instant", "is-pointing");
      var kind = button.getAttribute("data-kind");
      turn(kind, !isOn(kind));
    });
  });
})();
