// Preview and Undo on Renamery's home page: the cards choose the picture above them. Each picture shows once by
// itself when the section first comes into view, so nobody has to guess that the cards can be clicked; then the
// first one stays. A click, the keyboard, the pointer over the section or reduced motion stops that for good.
// On a narrow window (home.css) every card has its own picture below it, and there is nothing to choose.
(function () {
  "use strict";

  var root = document.querySelector(".showcase");
  if (!root) return;
  var items = Array.prototype.slice.call(root.children);
  var buttons = items.map(function (item) { return item.querySelector("button"); });
  var wide = window.matchMedia("(min-width: 861px)");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  var timer = null, played = false;

  function show(i) {
    items.forEach(function (item, n) {
      item.classList.toggle("is-current", n === i);
      buttons[n].setAttribute("aria-pressed", String(n === i));
    });
  }

  function stop() {
    played = true;
    clearTimeout(timer);
  }

  function play(i) {
    timer = setTimeout(function () {
      show(i % items.length);
      if (i < items.length) play(i + 1);
    }, 4000);
  }

  function update() {
    buttons.forEach(function (button) { button.disabled = !wide.matches; });
    if (!wide.matches) clearTimeout(timer);
  }

  buttons.forEach(function (button, i) {
    button.addEventListener("click", function () { stop(); show(i); });
  });
  root.addEventListener("pointerenter", stop);
  root.addEventListener("focusin", stop);
  root.classList.add("is-live");
  wide.addEventListener("change", update);
  update();

  var observer = new IntersectionObserver(function (entries) {
    if (!entries[entries.length - 1].isIntersecting) return;
    observer.disconnect();
    // Ready before they are shown.
    items.forEach(function (item) { item.querySelector("img").loading = "eager"; });
    if (!played && wide.matches && !still.matches) play(1);
  }, { threshold: 0.5 });
  observer.observe(root);
})();
