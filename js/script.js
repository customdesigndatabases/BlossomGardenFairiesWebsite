(() => {
  const animation = document.getElementById("rosie-animation");
  const ending = document.getElementById("rosie-ending");

  if (!animation || !ending) return;

  // The approved source animation is 9 frames long. Frame 7 is the
  // butterfly moment; frames 8–9 move away from it and reveal the book.
  // Freeze on frame 7 so the animation plays once and ends on the butterfly.
  const finishOnButterflyAt = 1450;

  function freezeOnButterfly() {
    if (!animation.complete || !animation.naturalWidth) return;

    const rect = animation.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width * window.devicePixelRatio));
    const height = Math.max(1, Math.round(rect.height * window.devicePixelRatio));

    ending.width = width;
    ending.height = height;

    const context = ending.getContext("2d");
    const scale = Math.max(width / animation.naturalWidth, height / animation.naturalHeight);
    const sourceWidth = width / scale;
    const sourceHeight = height / scale;
    const sourceX = (animation.naturalWidth - sourceWidth) / 2;
    const sourceY = (animation.naturalHeight - sourceHeight) / 2;

    context.drawImage(
      animation,
      sourceX, sourceY, sourceWidth, sourceHeight,
      0, 0, width, height
    );

    ending.hidden = false;
    animation.hidden = true;
  }

  function startOnce() {
    window.setTimeout(freezeOnButterfly, finishOnButterflyAt);
  }

  if (animation.complete && animation.naturalWidth) {
    startOnce();
  } else {
    animation.addEventListener("load", startOnce, { once: true });
  }
})();