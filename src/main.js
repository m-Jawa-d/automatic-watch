import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import './ui/style.css';
import { Sketch } from './ui/sketch.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sketch = new Sketch(document.getElementById('load'), { reduced });
// Let the page paint once before the heavy work starts.
requestAnimationFrame(() => setTimeout(async () => {
  try {
    await Promise.all(['500 20px', '600 20px'].map((f) => document.fonts.load(`${f} "Barlow Semi Condensed"`)));
    const { start } = await import('./app/app.js');
    await start(sketch);
  } catch (e) {
    console.error(e);
    sketch.fail('This browser could not start the 3D view. Please try a current browser with WebGL 2.');
  }
}));
