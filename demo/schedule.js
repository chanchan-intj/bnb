// All schedules are kept in Korean time, which has no daylight saving.
const KST = 9 * 3600e3, DAY = 864e5;
export const kst = t => new Date(+new Date(t) + KST);          // read with getUTC*
export const dayKey = t => kst(t).toISOString().slice(0, 10);
export const fromKst = (key, h = 0, m = 0) => new Date(Date.parse(key + 'T00:00:00Z') - KST + h * 3600e3 + m * 6e4);
export const addDays = (key, n) => new Date(Date.parse(key + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
export const weekday = key => new Date(key + 'T00:00:00Z').getUTCDay();

function field(spec, min, max) {
  const out = new Set();
  for (const part of spec.split(',')) {
    const [range, step] = part.split('/');
    let [a, b] = range === '*' ? [min, max] : range.split('-').map(Number);
    if (b === undefined) b = step ? max : a;
    for (let i = a; i <= b; i += Number(step || 1)) out.add(i);
  }
  return out;
}
function dayMatches(key, dom, mon, dow) {
  const [, m, d] = key.split('-').map(Number);
  if (!field(mon, 1, 12).has(m)) return false;
  const domOk = field(dom, 1, 31).has(d), w = weekday(key), ws = field(dow, 0, 7);
  const dowOk = ws.has(w) || (w === 0 && ws.has(7));
  return dom !== '*' && dow !== '*' ? domOk || dowOk : domOk && dowOk;
}
export function runsOn(task, key) {
  if (task.run_at) return dayKey(task.run_at) === key ? [new Date(task.run_at)] : [];
  if (!task.cron || (task.since && key < task.since)) return [];
  const [mi, h, dom, mon, dow] = task.cron.split(' ');
  if (!dayMatches(key, dom, mon, dow)) return [];
  return [...field(h, 0, 23)].flatMap(hh => [...field(mi, 0, 59)].map(mm => fromKst(key, hh, mm))).sort((a, b) => a - b);
}
export function nextRun(task, now = new Date()) {
  if (task.run_at) return new Date(task.run_at) > now ? new Date(task.run_at) : null;
  for (let i = 0, key = dayKey(now); i < 40; i++) {
    const hit = runsOn(task, addDays(key, i)).find(t => t > now);
    if (hit) return hit;
  }
  return null;
}
export const isDaily = t => !!t.cron && t.cron.split(' ').slice(2).every(x => x === '*');
export function clock(t) {
  const d = kst(t), h = d.getUTCHours(), m = d.getUTCMinutes();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(m).padStart(2, '0')}`;
}
export const WD = ['일', '월', '화', '수', '목', '금', '토'];
export function dateLabel(key) { const [, m, d] = key.split('-').map(Number); return `${m}월 ${d}일 ${WD[weekday(key)]}요일`; }
export function when(t, now = new Date()) {
  const k = dayKey(t), n = dayKey(now);
  if (k === n) return clock(t);
  if (k === addDays(n, 1)) return '내일 ' + clock(t);
  const [, m, d] = k.split('-').map(Number);
  return `${m}월 ${d}일 ${clock(t)}`;
}
