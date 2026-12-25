/** Page controls. Knows nothing about 3D: it shows state and calls the actions it is given. */
import { PART } from '../parts/index.js';
import { facts, neighbours } from '../parts/facts.js';

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const two = (v) => String(v).padStart(2, '0');
export const clockText = (s) => { const d = ((Math.floor(s + 1e-6) % 86400) + 86400) % 86400; return `${two(Math.floor(d / 3600))}:${two(Math.floor(d / 60) % 60)}:${two(d % 60)}`; };
export const spanText = (sec) => {
  const m = Math.max(0, Math.round(sec / 60)), h = Math.floor(m / 60);
  return h ? (m % 60 ? `${h} h ${m % 60} min` : `${h} h`) : `${m} min`;
};
const setText = (n, t) => { if (n.textContent !== t) n.textContent = t; };
const button = (text, action, arg, kind = 'btn') => `<button class="${kind}" data-do="${action}"${arg === undefined ? '' : ` data-arg="${arg}"`}>${text}</button>`;
/** A row of buttons of which one is on. */
const choice = (label, action, options) => `<div class="line"><p class="legend">${label}</p><div class="choice" role="group" aria-label="${label}">${options.map(([arg, text]) => `<button data-do="${action}" data-arg="${arg}" aria-pressed="false">${text}</button>`).join('')}</div></div>`;
const slider = (label, step) => `<label class="field"><span>${label} <output></output></span><input type="range" min="0" max="1" step="${step}" value="0"><i class="ticks"></i></label>`;
const close = (action, label) => `<button class="close" data-do="${action}" aria-label="${label}">×</button>`;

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
    <g id="needle"><path d="M80 24 L83 74 L80 88 L77 74 Z" fill="#7f9df0"/></g><circle cx="80" cy="74" r="4.5" fill="#ece7da"/></svg>
    <p class="value"></p><p class="name">Power reserve</p></div>`);
}

export class UI {
  constructor(actions) {
    this.act = actions;
    this.state = el('<div id="state"><p class="time"></p><p class="note"></p><button class="btn" hidden>Swing it with this phone</button></div>');
    this.reserve = gauge();
    this.modes = el(`<nav id="modes" aria-label="Mode">
      <button data-mode="watch" aria-pressed="true">Watch</button><button data-mode="parts" aria-pressed="false">Parts</button><button data-mode="assemble" aria-pressed="false">Assemble</button><button data-mode="inspect" aria-pressed="false">Inspect</button></nav>`);
    this.panel = el('<aside id="panel" hidden></aside>');
    this.note = el(`<aside id="note" aria-label="Selected part" tabindex="-1" hidden>
      <div class="head"><div><p class="group"></p><h2></h2></div>${close('closePart', 'Close')}</div><p class="info"></p><dl class="cells"></dl><dl class="links"></dl></aside>`);
    this.tip = el(`<div id="tip" role="status" hidden><p></p>${close('closeTips', 'Hide the hints')}</div>`);
    document.body.append(this.state, this.reserve, this.panel, this.note, this.tip, this.modes);
    this.modes.addEventListener('click', (e) => { const m = e.target.closest('button')?.dataset.mode; if (m) actions.mode(m); });
    this.time = this.state.querySelector('.time');
    this.says = this.state.querySelector('.note');
    this.motion = this.state.querySelector('button');
    this.motion.addEventListener('click', () => actions.motion());
    this.needle = this.reserve.querySelector('#needle');
    this.value = this.reserve.querySelector('.value');
    this.sections = {};
    this.#listen(this.note);
    this.#listen(this.tip);
    this.#build();
  }

  #listen(box) {
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) this.act[b.dataset.do]?.(b.dataset.arg); });
  }
  #add(name, html, wire) {
    const s = el(`<section hidden>${html}</section>`);
    this.sections[name] = s;
    this.panel.append(s);
    wire?.(s);
    this.#listen(s);
  }
  #build() {
    this.#add('crownIn', `<div class="head"><h2>Crown pushed in</h2>${close('closeCrown', 'Close')}</div>
      <p>Turn it to wind the mainspring. One turn adds about 3 hours. Swinging the watch winds it too, slowly.</p>
      <div class="row">${button('Wind 2 turns', 'wind', 2, 'btn main')}${button('Wind fully', 'wind', 14)}</div>
      <div class="row">${button('Pull out to set the time', 'pull')}</div>`);
    this.#add('crownOut', `<div class="head"><h2>Crown pulled out</h2>${close('push', 'Push the crown in')}</div>
      <p>Turning it now moves the hands. The small seconds hand keeps running.</p>
      <div class="row">${[[-3600, '−1 h'], [-60, '−1 min'], [60, '+1 min'], [3600, '+1 h']].map(([s, t]) => button(t, 'set', s)).join('')}</div>
      <div class="row">${button('Match this device', 'match')}${button('Push in', 'push', undefined, 'btn main')}</div>`);
    this.#add('assemble', `<p class="group"></p><h2></h2><p class="info"></p>
      ${slider('Progress', 0.0005)}
      ${choice('Speed', 'pace', [[1, '1×'], [2, '2×'], [4, '4×']])}
      <div class="row">${button('Pause', 'playPause')}${button('Next stage', 'skip')}</div>`,
      (s) => { s.querySelector('input').addEventListener('input', (e) => this.act.scrub(+e.target.value)); });
    this.#add('inspect', `${slider('Pull apart', 0.001)}
      ${choice('Look at', 'look', [['front', 'Dial'], ['back', 'Back'], ['beat', 'Escapement']])}
      ${choice('Speed', 'rate', [[1, 'Real time'], [0.1, '1/10'], [0.02, '1/50']])}
      <div class="row apart">${button('Swing the rotor', 'swing')}${button('Unwind and stop', 'letDown', undefined, 'btn halt')}</div>`,
      (s) => { s.querySelector('input').addEventListener('input', (e) => this.act.explode(+e.target.value)); });
  }

  mode(name) {
    this.now = document.body.dataset.screen = name;
    for (const b of this.modes.children) b.setAttribute('aria-pressed', String(b.dataset.mode === name));
    this.askMotion();
  }
  /** Show exactly these panel sections, in the order they were built. */
  show(...names) {
    const key = names.join();
    if (key === this.shown) return;
    this.shown = key;
    for (const [k, s] of Object.entries(this.sections)) s.hidden = !names.includes(k);
    this.panel.hidden = !names.length;
    document.body.classList.toggle('open', !!names.length);
    this.askMotion();
    this.act.panelChanged?.();
  }

  /** The label of a part, or null to put it away. @param about { size, mass } of the part */
  part(id, about) {
    const n = this.note, focused = n.contains(document.activeElement);
    n.hidden = !id;
    document.body.classList.toggle('noted', !!id);
    if (!id) return;
    const p = PART[id];
    setText(n.querySelector('.group'), p.group);
    setText(n.querySelector('h2'), p.name);
    setText(n.querySelector('.info'), p.info);
    // Two facts to a row; one that has no partner takes the whole row.
    const rows = facts(id, about), own = rows.length - 3;
    n.querySelector('.cells').innerHTML = rows.map(([k, v], i) => `<div${i === own || (own % 2 && i === own - 1) ? ' class="wide"' : ''}><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    n.querySelector('.links').innerHTML = neighbours(id).map(({ verb, parts }) => `<div><dt>${verb}</dt><dd>${parts.map((q) => `<button data-do="part" data-arg="${q.id}">${q.name}</button>`).join('')}</dd></div>`).join('');
    n.scrollTop = 0;
    if (focused) n.focus({ preventScroll: true });
  }
  /** One short hint at a time, or null. */
  hint(text) {
    if (text) setText(this.tip.firstElementChild, text);
    this.tip.hidden = !text;
  }
  /** iPhones only share their motion after a tap. The button makes way for an open panel. */
  askMotion(on = this.asking) {
    this.asking = on;
    this.motion.hidden = !on || !this.panel.hidden || this.now === 'parts';
  }
  choose(section, action, value) {
    for (const b of this.sections[section].querySelectorAll(`[data-do="${action}"]`)) b.setAttribute('aria-pressed', String(b.dataset.arg === String(value)));
  }
  slider(section, v, text) {
    const s = this.sections[section], i = s.querySelector('input');
    i.value = v;
    setText(s.querySelector('output'), text);
  }
  /** Marks on the progress line where the stages begin. @param at shares of the whole */
  stages(at) {
    this.sections.assemble.querySelector('.ticks').innerHTML = at.map((v) => `<b style="--at:${v.toFixed(4)}"></b>`).join('');
  }
  step({ stage, number, of, name, info, playing }) {
    const s = this.sections.assemble;
    setText(s.querySelector('.group'), `${number} of ${of}: ${stage}`);
    setText(s.querySelector('h2'), name);
    setText(s.querySelector('.info'), info);
    setText(s.querySelector('[data-do="playPause"]'), playing ? 'Pause' : 'Play');
    setText(s.querySelector('[data-do="skip"]'), number < of ? 'Next stage' : 'To the end');
  }
  /** The last button of Inspect stops the watch, or brings it back. */
  stopped(on) {
    if (on === this.halted) return;
    this.halted = on;
    const b = this.sections.inspect.querySelector('.halt, .wake');
    b.className = on ? 'btn wake' : 'btn halt';
    b.dataset.do = on ? 'windUp' : 'letDown';
    setText(b, on ? 'Wind it up' : 'Unwind and stop');
  }
  /** Top left box and gauge. Without a title and a note the box is away. */
  readout({ title, note, turns, reserve, hours, whole }) {
    this.state.hidden = !title && !note;
    this.reserve.classList.toggle('off', !whole);
    setText(this.time, title ?? '');
    setText(this.says, note ?? '');
    this.needle.setAttribute('transform', `rotate(${(-118 + 236 * reserve).toFixed(2)} 80 74)`);
    const left = spanText(reserve * hours * 3600);
    setText(this.value, turns > 0 ? left : 'Empty');
    if (this.lastLabel !== left) this.reserve.setAttribute('aria-label', `Power reserve: ${(this.lastLabel = left)} of ${hours} hours`);
  }
}
