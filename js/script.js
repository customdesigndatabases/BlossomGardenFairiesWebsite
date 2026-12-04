(() => {
  const animation = document.getElementById("garden-video");
  const ending = document.getElementById("garden-ending");
  if (!animation || !ending) return;

  // The supplied animation has nine 220 ms frames. Frames 6 and 7 show
  // the butterfly; frame 8 is the unwanted title-card reveal. Freeze during
  // the butterfly moment so the title card is never shown.
  const butterflyFrameTime = 1430;

  const freezeOnButterfly = () => {
    if (!animation.complete || !animation.naturalWidth) return;
    const bounds = animation.getBoundingClientRect();
    const scale = window.devicePixelRatio || 1;
    ending.width = Math.max(1, Math.round(bounds.width * scale));
    ending.height = Math.max(1, Math.round(bounds.height * scale));
    const context = ending.getContext("2d");
    if (!context) return;
    context.drawImage(animation, 0, 0, ending.width, ending.height);
    ending.hidden = false;
    animation.hidden = true;
  };

  const begin = () => window.setTimeout(freezeOnButterfly, butterflyFrameTime);
  if (animation.complete && animation.naturalWidth) begin();
  else animation.addEventListener("load", begin, { once: true });
})();
