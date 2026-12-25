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

/** Nobody has worn it yet: the spring is empty and the hands stand at 10:09:36. */
const NEW = { turns: 0, setLag: 0, shows: { train: 36576, hands: 36576 }, away: 0 };

export function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Number.isFinite(s.turns) && Number.isFinite(s.at)) {
      const shows = Number.isFinite(s.shows?.train) && Number.isFinite(s.shows?.hands) ? s.shows : null;
      return { ...s, shows, away: Math.max(0, (Date.now() - s.at) / 1000) };
    }
  } catch { /* storage is off or empty */ }
  return NEW;
}
export function saveState(movement) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...movement.keep(), at: Date.now() }));
  } catch { /* the watch still runs, it just will not remember */ }
}
