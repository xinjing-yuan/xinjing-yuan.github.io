// xinjing.app: the menus in the header (<details class="menu">), and remembering the language a visitor
// picks in the language menu. The choice stays in the visitor's own browser; LingoGather's pages read the
// same key ("xinjing.language", LANGUAGE_KEY in website/build.py). Nothing is sent anywhere.
(function () {
  "use strict";

  var KEY = "xinjing.language";
  var menus = Array.prototype.slice.call(document.querySelectorAll("details.menu"));

  function items(menu) {
    return Array.prototype.slice.call(menu.querySelectorAll(".menu-panel a, .menu-panel button"));
  }

  function close(menu, focusSummary) {
    if (!menu.open) return;
    menu.open = false;
    if (focusSummary) menu.querySelector("summary").focus();
  }

  menus.forEach(function (menu) {
    // One menu at a time.
    menu.addEventListener("toggle", function () {
      if (!menu.open) return;
      menus.forEach(function (other) { if (other !== menu) close(other, false); });
    });

    menu.addEventListener("keydown", function (event) {
      var list = items(menu), index = list.indexOf(document.activeElement);
      if (event.key === "Escape" && menu.open) {
        event.preventDefault();
        close(menu, true);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (!list.length) return;
        event.preventDefault();
        if (!menu.open) menu.open = true;
        var step = event.key === "ArrowDown" ? 1 : -1;
        var next = index < 0 ? (step > 0 ? 0 : list.length - 1) : (index + step + list.length) % list.length;
        list[next].focus();
      } else if ((event.key === "Home" || event.key === "End") && index >= 0) {
        event.preventDefault();
        list[event.key === "Home" ? 0 : list.length - 1].focus();
      }
    });

    // Leaving the menu with Tab closes it.
    menu.addEventListener("focusout", function (event) {
      if (menu.open && event.relatedTarget && !menu.contains(event.relatedTarget)) close(menu, false);
    });

    // A link inside (a part of this page, or another language) closes it.
    menu.addEventListener("click", function (event) {
      var link = event.target.closest("a");
      if (!link || !menu.contains(link)) return;
      var language = link.getAttribute("data-language");
      if (language) {
        try { localStorage.setItem(KEY, language); } catch (error) {}
      }
      close(menu, false);
    });
  });

  // A click anywhere else closes an open menu.
  document.addEventListener("click", function (event) {
    menus.forEach(function (menu) {
      if (menu.open && !menu.contains(event.target)) close(menu, false);
    });
  });
})();
