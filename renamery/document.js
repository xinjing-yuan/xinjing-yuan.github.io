// Renamery's support page and privacy policy, a copy of snipmark/document.js. The contents beside the text mark the part
// being read, a link to a question (support.html#en-device-control) opens it, and the folded contents of a
// narrow window close once a part is picked. The script in the page's head has already chosen the
// language. Without JavaScript the contents and the questions work the same, only nothing is marked.
(function () {
  "use strict";

  var root = document.documentElement;
  // A heading this close to the top, just under the header (html's scroll-padding-top is 96px), is the
  // part being read.
  var LINE = 112;

  function shownPart() {
    var language = root.getAttribute("data-language");
    return language ? document.getElementById(language) : null;
  }

  function target() {
    var id = location.hash.slice(1);
    if (!id) return null;
    try { id = decodeURIComponent(id); } catch (error) { return null; }
    return document.getElementById(id);
  }

  // A question named in the address opens, with every <details> around it.
  function openTarget() {
    for (var node = target(); node; node = node.parentElement) {
      if (node.tagName === "DETAILS" && !node.open) node.open = true;
    }
  }

  var waiting = false;

  function mark() {
    waiting = false;
    var part = shownPart();
    if (!part) return;
    var headings = part.querySelectorAll(".doc-body > h2[id], .doc-body > h3[id]");
    var current = null;
    for (var i = 0; i < headings.length; i++) {
      if (headings[i].getBoundingClientRect().top > LINE) break;
      current = headings[i];
    }
    // At the very end the last part is the one being read, however short.
    var page = document.scrollingElement || root;
    if (headings.length && page.scrollTop > 0 && page.scrollTop + window.innerHeight >= page.scrollHeight - 2) {
      current = headings[headings.length - 1];
    }
    var href = current ? "#" + current.id : null;
    var links = part.querySelectorAll(".contents a, .contents-fold a");
    for (var j = 0; j < links.length; j++) {
      if (links[j].getAttribute("href") === href) links[j].setAttribute("aria-current", "location");
      else links[j].removeAttribute("aria-current");
    }
  }

  function schedule() {
    if (waiting) return;
    waiting = true;
    window.requestAnimationFrame(mark);
  }

  // Picking a part in the folded contents closes them, before the page scrolls to it.
  document.addEventListener("click", function (event) {
    var link = event.target.closest ? event.target.closest(".contents-fold a") : null;
    var fold = link && link.closest("details");
    if (fold) fold.open = false;
  });

  openTarget();
  window.addEventListener("hashchange", function () {
    openTarget();
    schedule();
  });
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  window.addEventListener("load", schedule);
  schedule();
})();
