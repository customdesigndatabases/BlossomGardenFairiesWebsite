// Twinkle's approved garden animation is a one-play GIF.
// It starts automatically and holds on its final butterfly-only frame.
(() => {
  const animation = document.getElementById("garden-video");
  if (!animation) return;
  animation.hidden = false;
  animation.addEventListener("error", () => {
    console.error("The Twinkle and butterfly garden animation could not be loaded.");
  });
})();
