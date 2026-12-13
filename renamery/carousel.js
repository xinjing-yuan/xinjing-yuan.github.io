// The jobs at the top of Renamery's home page: pictures side by side in a row that scrolls sideways. In the
// same way as LingoGather's slides.js, the current tab's progress bar is the timer, and the row stays put
// while it's pointed at, focused or out of view, once the visitor has used it, and when motion is reduced.
// Without this script the row can still be swiped, and the tabs are links to the pictures.
(function () {
  "use strict";

  var root = document.querySelector(".jobs");
  if (!root) return;
  var track = root.querySelector(".jobs-track");
  var slides = Array.prototype.slice.call(track.children);
  var tabs = Array.prototype.slice.call(root.querySelectorAll(".jobs-tabs a"));
  var toggle = root.querySelector(".jobs-toggle");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  var current = -1, target = -1, paused = false, pointed = false, visible = false;

  function index() {
    return Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
  }

  function mark(i) {
    if (i === current) return;
    current = i;
    tabs.forEach(function (tab, n) {
      if (n === i) tab.setAttribute("aria-current", "true"); else tab.removeAttribute("aria-current");
    });
    load(i + 1);
    update();
  }

  // Ready before it slides into view.
  function load(i) {
    var image = visible && slides[i] && slides[i].querySelector("img");
    if (image) image.loading = "eager";
  }

  function go(i, instant) {
    if (i === current) return;
    target = i;
    load(i);
    track.scrollTo({ left: i * track.clientWidth, behavior: instant || still.matches ? "instant" : "smooth" });
  }

  // From the last picture to the first (or back) the new one fades in, instead of the row rushing past.
  function jump(i) {
    if (still.matches || !track.animate) return go(i, true);
    track.animate({ opacity: [1, 0] }, { duration: 220, fill: "forwards" }).finished.then(function () {
      go(i, true);
      track.getAnimations().forEach(function (animation) { animation.cancel(); });
      track.animate({ opacity: [0, 1] }, { duration: 300 });
    });
  }

  function step(by) {
    var from = target < 0 ? current : target, i = from + by;
    if (i < 0 || i >= slides.length) jump((i + slides.length) % slides.length); else go(i);
  }

  function pause(value) {
    paused = value;
    update();
  }

  function update() {
    var playing = visible && !paused && !still.matches;
    root.classList.toggle("is-advancing", playing && !pointed && !root.querySelector(":focus-visible"));
    root.classList.toggle("is-paused", paused);
    toggle.setAttribute("aria-label", paused ? toggle.dataset.play : toggle.dataset.pause);
  }

  track.addEventListener("scroll", function () {
    var i = index();
    if (target >= 0 && i !== target) return;  // still on the way
    if (target < 0 && i !== current) paused = true;  // swiped by hand
    target = -1;
    mark(i);
  }, { passive: true });
  track.addEventListener("pointerdown", function () { target = -1; }, { passive: true });
  track.addEventListener("wheel", function (event) {
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) target = -1;
  }, { passive: true });

  // The same picture stays in view when the window changes width.
  var width = track.clientWidth;
  window.addEventListener("resize", function () {
    if (track.clientWidth === width) return;
    width = track.clientWidth;
    target = current;
    track.scrollTo({ left: current * width, behavior: "instant" });
  });

  root.addEventListener("animationend", function (event) {
    if (tabs.indexOf(event.target) >= 0) step(1);
  });
  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function (event) {
      event.preventDefault();
      pause(true);
      go(i);
    });
  });
  Array.prototype.forEach.call(root.querySelectorAll(".jobs-arrow"), function (arrow) {
    arrow.addEventListener("click", function () {
      pause(true);
      step(Number(arrow.dataset.step));
    });
    arrow.hidden = false;
  });
  toggle.addEventListener("click", function () { pause(!paused); });
  toggle.hidden = false;

  root.addEventListener("keydown", function (event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    var by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    pause(true);
    step(by);
    if (tabs.indexOf(document.activeElement) >= 0) tabs[target < 0 ? current : target].focus({ preventScroll: true });
  });

  root.addEventListener("pointerenter", function (event) { pointed = event.pointerType === "mouse"; update(); });
  root.addEventListener("pointerleave", function () { pointed = false; update(); });
  root.addEventListener("focusin", update);
  root.addEventListener("focusout", function () { requestAnimationFrame(update); });
  if (still.addEventListener) still.addEventListener("change", update);

  mark(index());
  new IntersectionObserver(function (entries) {
    visible = entries[entries.length - 1].isIntersecting;
    load(current + 1);
    update();
  }, { threshold: 0.4 }).observe(track);
})();
