import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import './ui/style.css';

const progress = document.getElementById('progress');
const fail = (e) => {
  console.error(e);
  progress.textContent = 'This browser could not start the 3D view. Please try a current browser with WebGL 2.';
};
// Let the page paint once before the heavy work starts.
requestAnimationFrame(() => setTimeout(async () => {
  try {
    await Promise.all(['500 20px', '600 20px'].map((f) => document.fonts.load(`${f} "Barlow Semi Condensed"`)));
    const { start } = await import('./app/app.js');
    await start((i, n) => { progress.textContent = `Cutting the parts… ${i} of ${n}`; });
    document.getElementById('load').classList.add('done');
  } catch (e) {
    fail(e);
  }
}));
