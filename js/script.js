// The garden animation is an animated GIF. Browsers play it automatically
// and loop it continuously; no canvas freeze or video controls are needed.
(() => {
  const animation = document.getElementById("garden-video");
  if (!animation) return;
  animation.hidden = false;
  animation.addEventListener("error", () => {
    console.error("The Rosie and Twinkle garden animation could not be loaded.");
  });
})();
