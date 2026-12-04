// The demos on SnipMark's home page share this player. A demo is a series of steps it shows one after
// another on its own, like a short film. How it behaves, the same for every demo:
//
//   - It plays only while it's on the screen (and the tab is in front), and starts from where it was.
//   - With "Reduce motion" on it doesn't play: it shows the step named `still` (the last one unless the
//     demo says otherwise). The page's HTML already is that step, so without JavaScript nothing changes.
//   - Once a visitor clicks something in the demo (`go(i, { user: true })`) it stops playing on its own.
//   - The pause/play button ([data-demo-toggle] inside the demo) stops it and starts it again.
//
// A demo's own script (snipmark/demos/<section>/demo.js) makes the player and draws the steps. The root
// is the section (it has data-demo="<name>"); the player watches its .stage to know when it's on screen.
//
//   var root = document.querySelector('[data-demo="annotate"]');
//   var player = Demo.player(root, {
//     steps: 5,                         // how many
//     duration: 3200,                   // ms per step, or function (index) { return ms; }
//     still: 4,                         // shown when it doesn't play (default: the last step)
//     render: function (index, step) {  // show step `index`
//       // step.user: a visitor asked for it; step.instant: draw it at once, no animation
//       // step.wait(ms) resolves after ms, and stops the rest when the step is left (step.signal aborts)
//       return step.wait(400).then(function () { /* … the next bit of the step … */ });
//     }
//   });
//   button.addEventListener("click", function () { player.go(2, { user: true }); });
//
// While it's running the demo element has data-demo-ready (CSS shows .demo-live-only things then),
// data-demo-state="playing|paused|stopped", data-demo-step="<index>", and --demo-duration (the current
// step's length, for progress bars: see assets/demo.css). It also sends a "demo:step" event.
(function () {
  "use strict";

  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  function abortError() {
    var error = new Error("The step was left");
    error.name = "AbortError";
    return error;
  }

  function wait(ms, signal) {
    return new Promise(function (resolve, reject) {
      if (signal && signal.aborted) return reject(abortError());
      var timer = setTimeout(resolve, ms);
      if (signal) {
        signal.addEventListener("abort", function () {
          clearTimeout(timer);
          reject(abortError());
        }, { once: true });
      }
    });
  }

  function restart(element) {
    // Starts the element's CSS animations again from the beginning.
    if (!element) return;
    element.style.animation = "none";
    void element.offsetWidth;
    element.style.animation = "";
  }

  function player(root, options) {
    var steps = options.steps;
    var still = options.still == null ? steps - 1 : options.still;
    var loop = options.loop !== false;
    var toggle = options.toggle || root.querySelector("[data-demo-toggle]");
    var index = -1, timer = null, controller = null;
    var visible = false, autoplay = !reduce.matches;

    function duration(i) {
      return typeof options.duration === "function" ? options.duration(i) : options.duration || 4000;
    }

    function state() {
      if (!autoplay) return "stopped";
      return visible && !document.hidden ? "playing" : "paused";
    }

    function update() {
      var now = state();
      root.setAttribute("data-demo-state", now);
      if (toggle) {
        var label = toggle.getAttribute(now === "stopped" ? "data-label-play" : "data-label-pause");
        if (label) {
          toggle.setAttribute("aria-label", label);
          toggle.title = label;
        }
      }
    }

    function show(i, how) {
      clearTimeout(timer);
      if (controller) controller.abort();
      controller = new AbortController();
      index = i;
      var signal = controller.signal;
      root.setAttribute("data-demo-step", String(i));
      root.style.setProperty("--demo-duration", duration(i) + "ms");
      var step = {
        user: !!how.user,
        instant: !!how.instant,
        signal: signal,
        wait: function (ms) { return wait(ms, signal); },
        alive: function () { return !signal.aborted; }
      };
      var result;
      try {
        result = options.render(i, step);
      } catch (error) {
        console.error(error);
      }
      if (result && typeof result.then === "function") {
        result.then(null, function (error) { if (error && error.name !== "AbortError") console.error(error); });
      }
      root.dispatchEvent(new CustomEvent("demo:step", { detail: { index: i, user: step.user } }));
      schedule();
    }

    function schedule() {
      clearTimeout(timer);
      if (state() !== "playing") return;
      var last = index >= steps - 1;
      if (last && !loop) return;
      timer = setTimeout(function () { show(last ? 0 : index + 1, {}); }, duration(index));
    }

    function pause() {
      clearTimeout(timer);
      if (controller) controller.abort();
      controller = null;
      update();
    }

    function resume() {
      update();
      if (state() === "playing") show(index < 0 ? options.start || 0 : index, {});
    }

    var api = {
      go: function (i, how) {
        how = how || {};
        if (how.user) autoplay = false;
        update();
        show((i + steps) % steps, how);
      },
      next: function (how) { api.go(index + 1, how); },
      previous: function (how) { api.go(index - 1, how); },
      play: function () { autoplay = true; resume(); },
      stop: function () { autoplay = false; pause(); },
      get index() { return index; },
      get playing() { return state() === "playing"; }
    };

    if (toggle) {
      toggle.addEventListener("click", function () {
        if (autoplay) api.stop(); else api.play();
      });
    }

    function changed() {
      if (!autoplay) { update(); return; }
      if (visible && !document.hidden) resume(); else pause();
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[entries.length - 1].isIntersecting;
        changed();
      }, { threshold: options.threshold || 0.35 }).observe(options.watch || root.querySelector(".stage") || root);
    } else {
      visible = true;
    }
    document.addEventListener("visibilitychange", changed);

    function onReduceChange() {
      if (reduce.matches) {
        autoplay = false;
        pause();
        show(still, { instant: true });
      }
    }
    if (reduce.addEventListener) reduce.addEventListener("change", onReduceChange);

    root.setAttribute("data-demo-ready", "");
    if (autoplay) {
      show(options.start || 0, { instant: true });
      clearTimeout(timer);
    } else {
      show(still, { instant: true });
    }
    update();
    if (visible) changed();
    return api;
  }

  window.Demo = { player: player, wait: wait, restart: restart, get reducedMotion() { return reduce.matches; } };
})();
