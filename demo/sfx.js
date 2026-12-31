// The two sounds the owner picked (switching rooms, and the button click), played through Web Audio.
// A phone can swallow the very start of a sound while its speaker wakes, and the click is over in a
// blink, so the output is kept open, and on a touch screen the click is a little higher and louder.
const url = name => new URL(`sfx/${name}.mp3`, import.meta.url).href;
const Ctx = window.AudioContext || window.webkitAudioContext;
const ctx = Ctx ? new Ctx({ latencyHint: 'interactive' }) : null;
const buffers = {}, spare = {};
for (const name of ['switch', 'click']) {
  // The plain player stands in until the sound is decoded.
  spare[name] = new Audio(url(name)); spare[name].preload = 'auto';
  if (ctx) fetch(url(name)).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then(b => { buffers[name] = b; }).catch(() => {});
}
// A browser only lets sound start once the screen has been touched.
const wake = () => { if (ctx && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); };
for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(type, wake, true);
document.addEventListener('visibilitychange', () => { if (ctx && document.hidden) ctx.suspend().catch(() => {}); });
const touch = matchMedia('(pointer: coarse)');
function play(name, rate = 1, loud = 1) {
  try {
    if (!buffers[name]) { const a = spare[name]; a.currentTime = 0; a.play()?.catch(() => {}); return; }
    wake();
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffers[name]; source.playbackRate.value = rate; gain.gain.value = loud;
    source.connect(gain).connect(ctx.destination);
    source.start();
  } catch { /* sound is never worth an error */ }
}
export const sparkle = () => play('switch');
export const tok = () => touch.matches ? play('click', 1.7, 2.5) : play('click');
