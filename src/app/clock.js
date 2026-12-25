/** The device clock: the only time source. Also remembers the mainspring between visits. */
const KEY = 'automatic-watch';

/** Local time in seconds since midnight of the day the page was opened. */
export function createClock() {
  const d = new Date();
  const base = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 1000;
  return () => {
    const ms = Date.now();
    return ms / 1000 - new Date(ms).getTimezoneOffset() * 60 - base;
  };
}

export function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Number.isFinite(s.turns) && Number.isFinite(s.at)) return s;
  } catch { /* storage is off or empty */ }
  return null;
}
export function saveState(movement) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ turns: movement.turns, setLag: movement.setLag, at: Date.now() }));
  } catch { /* the watch still runs, it just will not remember */ }
}
