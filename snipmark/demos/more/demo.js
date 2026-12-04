// More (D-1165, D-1177 ~ D-1184): every card shows what it does, each one loop of CSS animations. They run
// only while this player says the section plays (data-demo-state="playing"): on screen, not paused,
// Reduce Motion off. Nothing here takes focus but the pause button, and nothing runs per frame.
(function () {
  "use strict";

  var root = document.querySelector('[data-demo="more"]');
  if (!root || !window.Demo) return;

  Demo.player(root, {
    steps: 1,
    duration: 8000,
    threshold: 0.08,
    watch: root.querySelector(".bento"),
    render: function () {
      // With Reduce Motion on (at load, or turned on while it plays) every card stands at its last frame,
      // the one it shows without JavaScript: the start of its loop.
      if (!Demo.reducedMotion || !root.getAnimations) return;
      root.getAnimations({ subtree: true }).forEach(function (animation) {
        animation.currentTime = 0;
      });
    }
  });
})();
