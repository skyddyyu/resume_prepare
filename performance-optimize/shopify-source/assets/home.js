(() => {
  const root = document.querySelector("#main");
  const slider = root.querySelector("[data-slider]");
  if (slider) {
    const slides = Array.from(slider.querySelectorAll("[data-slide]"));
    const counter = slider.querySelector("[data-slide-counter]");
    const play = slider.querySelector("[data-slide-pause]");
    let current = 0;
    let timer;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const format = number => String(number).padStart(2, "0");

    function switchSlide(step) {
      current = (current + step + slides.length) % slides.length;
      for (const [index, slide] of slides.entries()) {
        const active = index === current;
        slide.classList.toggle("is-active", active);
        slide.inert = !active;
        slide.setAttribute("aria-hidden", String(!active));
      }
      counter.textContent = format(current + 1) + " / " + format(slides.length);
    }

    function setPlayback(active) {
      clearInterval(timer);
      timer = active ? setInterval(() => {
        if (!slider.contains(document.activeElement) && !slider.matches(":hover")) switchSlide(1);
      }, Number(slider.dataset.autoplay)) : undefined;
      play.textContent = active ? "Ⅱ" : "▷";
      play.setAttribute("aria-label", active ? play.dataset.pauseLabel : play.dataset.playLabel);
    }

    if (slides.length > 1) {
      slider.querySelector("[data-slide-prev]").addEventListener("click", () => switchSlide(-1));
      slider.querySelector("[data-slide-next]").addEventListener("click", () => switchSlide(1));
      play.addEventListener("click", () => setPlayback(!timer));
      motion.addEventListener("change", event => setPlayback(!event.matches));
      setPlayback(!motion.matches);
    } else {
      slider.querySelector(".hero-controls").hidden = true;
    }
  }

  const countdown = document.querySelector("[data-countdown]");
  if (countdown) {
    const started = Date.now();
    const finish = started + (24 + 6) * 3600000 + 24 * 60000;
    setInterval(() => {
      const remaining = Math.max(0, Math.floor((finish - Date.now()) / 1000));
      const fields = [Math.floor(remaining / 86400), Math.floor(remaining / 3600) % 24, Math.floor(remaining / 60) % 60, remaining % 60];
      countdown.textContent = fields.map((value, index) => String(value).padStart(2, "0") + "dhms"[index]).join(" : ");
    }, 1000);
  }

  for (const button of root.querySelectorAll("[data-scroll]")) {
    button.addEventListener("click", () => {
      const rail = document.getElementById(button.dataset.rail);
      rail?.scrollBy({ left: rail.clientWidth * (button.dataset.scroll === "next" ? .85 : -.85), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
  }

  const guide = root.querySelector("template[data-room-size-template]");
  if (guide) {
    guide.closest(".room-section").addEventListener("click", event => {
      const button = event.target.closest(".story-hotspot");
      if (!button) return;
      const room = document.getElementById(button.dataset.dialogOpen);
      room?.querySelector("[data-room-size-slot]")?.replaceWith(guide.content.cloneNode(true));
    });
  }
})();
