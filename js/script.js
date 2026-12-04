(() => {
  const video = document.getElementById("garden-video");
  const ending = document.getElementById("garden-ending");
  if (!video || !ending) return;
  // The existing nine-frame garden animation is 220 ms per frame.
  // Stop on the butterfly moment before the final title-card frame.
  const stopAt = 1320;
  const freeze = () => {
    if (!video.complete || !video.naturalWidth) return;
    const box = video.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    ending.width = Math.max(1, Math.round(box.width * dpr));
    ending.height = Math.max(1, Math.round(box.height * dpr));
    const ctx = ending.getContext("2d");
    ctx.drawImage(video, 0, 0, ending.width, ending.height);
    ending.hidden = false;
    video.hidden = true;
  };
  const start = () => window.setTimeout(freeze, stopAt);
  if (video.complete && video.naturalWidth) start();
  else video.addEventListener("load", start, {once:true});
})();