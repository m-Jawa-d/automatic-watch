/** Page controls. Knows nothing about 3D: it shows state and calls the actions it is given. */
import { PART } from '../parts/index.js';

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const two = (v) => String(v).padStart(2, '0');
const clockText = (s) => { const d = ((Math.floor(s + 1e-6) % 86400) + 86400) % 86400; return `${two(Math.floor(d / 3600))}:${two(Math.floor(d / 60) % 60)}:${two(d % 60)}`; };
export const spanText = (sec) => {
  const m = Math.max(0, Math.round(sec / 60)), h = Math.floor(m / 60);
  return h ? (m % 60 ? `${h} h ${m % 60} min` : `${h} h`) : `${m} min`;
};
const setText = (n, t) => { if (n.textContent !== t) n.textContent = t; };

function gauge() {
  const A0 = -118, A1 = 118, R = 58;
  const at = (a, r) => [80 + r * Math.sin((a * Math.PI) / 180), 74 - r * Math.cos((a * Math.PI) / 180)].map((v) => v.toFixed(2)).join(' ');
  const angle = (k) => A0 + (A1 - A0) * k;
  let s = '';
  for (let h = 0; h <= 40; h += 2) {
    const a = angle(h / 40), big = h % 10 === 0;
    s += `<path d="M${at(a, big ? R - 9 : R - 5)} L${at(a, R)}" stroke="currentColor" stroke-width="${big ? 2 : 1}" opacity="${big ? 1 : 0.6}"/>`;
    if (big) s += `<text x="${at(a, R + 11).split(' ')[0]}" y="${at(a, R + 11).split(' ')[1]}">${h}</text>`;
  }
  const arc = (k0, k1, r) => `M${at(angle(k0), r)} A${r} ${r} 0 ${angle(k1) - angle(k0) > 180 ? 1 : 0} 1 ${at(angle(k1), r)}`;
  return el(`<div id="reserve" role="img"><svg viewBox="0 0 160 112" aria-hidden="true">
    <path d="${arc(0, 1, R)}" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="${arc(0, 0.2, R - 2.5)}" fill="none" stroke="#d5475f" stroke-width="4"/>${s}
    <g id="needle"><path d="M80 24 L83 74 L80 88 L77 74 Z" fill="#7f9df0"/></g><circle cx="80" cy="74" r="4.5" fill="#e6bd74"/></svg>
    <p class="value"></p><p class="name">Power reserve</p></div>`);
}

export class UI {
  constructor(actions) {
    this.act = actions;
    this.state = el('<div id="state"><p class="time"></p><p class="note" role="status"></p><button class="btn" hidden>Swing it with this phone</button></div>');
    this.reserve = gauge();
    this.modes = el(`<nav id="modes" aria-label="View">
      <button data-mode="watch" aria-pressed="true">Watch</button><button data-mode="parts" aria-pressed="false">Parts</button><button data-mode="assemble" aria-pressed="false">Assemble</button><button data-mode="inspect" aria-pressed="false">Inspect</button></nav>`);
    this.panel = el('<aside id="panel" hidden></aside>');
    document.body.append(this.state, this.reserve, this.panel, this.modes);
    this.modes.addEventListener('click', (e) => { const m = e.target.closest('button')?.dataset.mode; if (m) actions.mode(m); });
    this.time = this.state.querySelector('.time');
    this.note = this.state.querySelector('.note');
    this.motion = this.state.querySelector('button');
    this.motion.addEventListener('click', () => actions.motion());
    this.needle = this.reserve.querySelector('#needle');
    this.value = this.reserve.querySelector('.value');
    this.sections = {};
    this.#build();
  }

  #add(name, html, wire) {
    const s = el(`<section hidden>${html}</section>`);
    this.sections[name] = s;
    this.panel.append(s);
    wire?.(s);
    s.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) this.act[b.dataset.do]?.(b.dataset.arg); });
  }
  #build() {
    this.#add('part', `<div class="head"><div><p class="group"></p><h2></h2></div><button class="close" data-do="closePart" aria-label="Close">×</button></div><p class="info"></p>`);
    this.#add('crownIn', `<div class="head"><h2>Crown pushed in</h2><button class="close" data-do="closeCrown" aria-label="Close">×</button></div>
      <p>Turn it to wind the mainspring. One turn adds about 3 hours. Swinging the watch winds it too, slowly.</p>
      <div class="row"><button class="btn main" data-do="wind" data-arg="2">Wind 2 turns</button><button class="btn" data-do="wind" data-arg="14">Wind fully</button></div>
      <div class="row"><button class="btn" data-do="pull">Pull out to set the time</button></div>`);
    this.#add('crownOut', `<div class="head"><h2>Crown pulled out</h2><button class="close" data-do="push" aria-label="Push the crown in">×</button></div>
      <p>Turning it now moves the hands. The small seconds hand keeps running.</p>
      <div class="row"><button class="btn" data-do="set" data-arg="-3600">−1 h</button><button class="btn" data-do="set" data-arg="-60">−1 min</button><button class="btn" data-do="set" data-arg="60">+1 min</button><button class="btn" data-do="set" data-arg="3600">+1 h</button></div>
      <div class="row"><button class="btn" data-do="match">Match this device</button><button class="btn main" data-do="push">Push in</button></div>`);
    this.#add('assemble', `<p class="group"></p><h2></h2><p class="info"></p>
      <label class="field"><span>Progress <output></output></span><input type="range" min="0" max="1" step="0.0005" value="0"></label>
      <div class="row"><button class="btn main" data-do="playPause">Pause</button><button class="btn" data-do="skip">Finish now</button></div>
      <div class="choice" role="group" aria-label="Speed"><button data-do="pace" data-arg="1" aria-pressed="true">1×</button><button data-do="pace" data-arg="2" aria-pressed="false">2×</button><button data-do="pace" data-arg="4" aria-pressed="false">4×</button></div>`,
      (s) => { s.querySelector('input').addEventListener('input', (e) => this.act.scrub(+e.target.value)); });
    this.#add('inspect', `<label class="field" style="margin-top:0"><span>Pull apart <output></output></span><input type="range" min="0" max="1" step="0.001" value="0"></label>
      <div class="line"><p class="legend">Speed</p>
      <div class="choice" role="group" aria-label="Speed"><button data-do="rate" data-arg="1" aria-pressed="true">Real time</button><button data-do="rate" data-arg="0.1" aria-pressed="false">1/10</button><button data-do="rate" data-arg="0.02" aria-pressed="false">1/50</button></div></div>
      <div class="line"><p class="legend">Look at</p>
      <div class="row" style="margin-top:4px"><button class="btn" data-do="look" data-arg="front">Dial</button><button class="btn" data-do="look" data-arg="back">Back</button><button class="btn" data-do="look" data-arg="beat">Escapement</button></div></div>
      <div class="row"><button class="btn" data-do="swing">Swing the rotor</button><button class="btn" data-do="letDown">Unwind the spring</button></div>`,
      (s) => { s.querySelector('input').addEventListener('input', (e) => this.act.explode(+e.target.value)); });
    this.#add('hint', '<p class="quiet"></p>');
  }

  mode(name) {
    for (const b of this.modes.children) b.setAttribute('aria-pressed', String(b.dataset.mode === name));
  }
  /** Show exactly these panel sections, in the order they were built. */
  show(...names) {
    const key = names.join();
    if (key === this.shown) return;
    this.shown = key;
    for (const [k, s] of Object.entries(this.sections)) s.hidden = !names.includes(k);
    this.panel.hidden = !names.length;
    this.askMotion();
    this.act.panelChanged?.();
  }
  part(id) {
    const p = PART[id], s = this.sections.part;
    setText(s.querySelector('.group'), p.group);
    setText(s.querySelector('h2'), p.name);
    setText(s.querySelector('.info'), p.info);
  }
  /** iPhones only share their motion after a tap. The button makes way for an open panel. */
  askMotion(on = this.asking) {
    this.asking = on;
    this.motion.hidden = !on || !this.panel.hidden;
  }
  hint(text) {
    setText(this.sections.hint.firstElementChild, text);
  }
  choose(section, action, value) {
    for (const b of this.sections[section].querySelectorAll(`[data-do="${action}"]`)) b.setAttribute('aria-pressed', String(b.dataset.arg === String(value)));
  }
  slider(section, v, text) {
    const s = this.sections[section], i = s.querySelector('input');
    if (document.activeElement !== i || !this.dragging) i.value = v;
    i.style.setProperty('--fill', `${v * 100}%`);
    setText(s.querySelector('output'), text);
  }
  step(stage, def, playing) {
    const s = this.sections.assemble;
    setText(s.querySelector('.group'), stage);
    setText(s.querySelector('h2'), def ? def.name : 'Turning the movement over');
    setText(s.querySelector('.info'), def ? def.info : 'The holder keeps the movement safe while the other side is worked on.');
    setText(s.querySelector('[data-do="playPause"]'), playing ? 'Pause' : 'Play');
  }
  /** Clock line and gauge. */
  readout({ handTime, note, turns, reserve, hours, whole }) {
    this.time.hidden = !whole;
    this.reserve.classList.toggle('off', !whole);
    if (whole) setText(this.time, clockText(handTime));
    setText(this.note, note);
    this.needle.setAttribute('transform', `rotate(${(-118 + 236 * reserve).toFixed(2)} 80 74)`);
    const left = spanText(reserve * hours * 3600);
    setText(this.value, turns > 0 ? left : 'Empty');
    if (this.lastLabel !== left) this.reserve.setAttribute('aria-label', `Power reserve: ${(this.lastLabel = left)} of ${hours} hours`);
  }
}
