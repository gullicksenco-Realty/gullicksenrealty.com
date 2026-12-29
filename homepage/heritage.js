const flag = document.querySelector('.heritage-flag');
const toggle = document.querySelector('.motion-toggle');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let motionEnabled = !reducedMotion.matches && !navigator.connection?.saveData;
let inView = false;

function updateButton() {
  const playing = !flag.paused;
  const label = playing ? 'Pause flag animation' : 'Play flag animation';
  toggle.setAttribute('aria-label', label);
  toggle.title = label;
  toggle.classList.toggle('is-playing', playing);
}

async function updatePlayback() {
  if (!motionEnabled || !inView || document.hidden) {
    flag.pause();
    return;
  }
  try {
    await flag.play();
  } catch (error) {
    // An off-screen pause can interrupt a pending play request.
    if (error.name !== 'AbortError') updateButton();
  }
}

flag.addEventListener('play', updateButton);
flag.addEventListener('pause', updateButton);
flag.addEventListener('error', () => {
  flag.hidden = true;
  toggle.hidden = true;
});
toggle.addEventListener('click', () => {
  motionEnabled = flag.paused;
  updatePlayback();
});
reducedMotion.addEventListener('change', () => {
  motionEnabled = !reducedMotion.matches && !navigator.connection?.saveData;
  updatePlayback();
});
document.addEventListener('visibilitychange', updatePlayback);
const visibility = new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  updatePlayback();
});
visibility.observe(flag);
updateButton();
toggle.hidden = false;
