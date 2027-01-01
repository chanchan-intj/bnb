import { INVITE } from './lines.js';
import { TALK } from './talk.js';
import { store } from './store.js';
import { runsOn, nextRun, isDaily, clock, dateLabel, when, dayKey, addDays, weekday, kst, WD } from './schedule.js';
import { createRoom, burger, menu } from './room.js';
import { sparkle, tok } from './sfx.js';
// Kept apart from the real app's memory on the same device.
const memo = { getItem: k => window.localStorage.getItem('demo:' + k), setItem: (k, v) => window.localStorage.setItem('demo:' + k, v) };

const CAST = {
  alei: { name: '알레이', suit: '♠' },
  aran: { name: '아란', suit: '♥' },
  aris: { name: '아리스', suit: '♣' },
  alex: { name: '알렉스', suit: '♦' },
};
const IDS = Object.keys(CAST);
const TABS = [['home', '홈'], ['calendar', '달력'], ['cards', '카드뉴스'], ['meeting', '회의록'], ['asks', '답할 것'], ['projects', '프로젝트']];
const ICON = {
  home: '<path d="M4 11.2 12 4.5l8 6.7V19a1 1 0 0 1-1 1h-4.6v-5.2H9.6V20H5a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10.2h16M8.4 3.6v3.6M15.600 3.6v3.6"/>',
  cards: '<rect x="8" y="4" width="12" height="16" rx="2.500"/><path d="M4.500 7v10"/>',
  meeting: '<path d="M5.500 5h13A1.500 1.500 0 0 1 20 6.500v8a1.500 1.500 0 0 1-1.500 1.500H11l-4 3.600V16H5.500A1.500 1.500 0 0 1 4 14.500v-8A1.500 1.500 0 0 1 5.500 5z"/>',
  asks: '<circle cx="12" cy="12" r="8"/><path d="M9.800 9.900a2.300 2.300 0 1 1 3.300 2.100c-.7.400-1.100.8-1.100 1.500M12 16.100v.1"/>',
  projects: '<path d="M4 8a2 2 0 0 1 2-2h3.500l2 2.300H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>',
  heart: '<path d="M12 19.500S4.500 15 4.500 9.700A3.900 3.900 0 0 1 12 8a3.900 3.900 0 0 1 7.500 1.700C19.500 15 12 19.500 12 19.500z"/>',
  play: '<path d="M8 5.5v13l11-6.5z"/>', pause: '<path d="M8.500 5.500v13M15.500 5.500v13"/>',
  prev: '<path d="M18 6v12l-9-6zM6 6v12"/>', next: '<path d="M6 6v12l9-6zM18 6v12"/>',
  note: '<path d="M9 17.500V6l10-2v11.500"/><circle cx="6.500" cy="17.500" r="2.500"/><circle cx="16.500" cy="15.500" r="2.500"/>',
  moon: '<path d="M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>',
  left: '<path d="m14.500 6-6 6 6 6"/>', right: '<path d="m9.500 6 6 6-6 6"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const link = u => /^https:\/\/(claude\.ai|app\.notion\.com)\//.test(u || '') ? esc(u) : '#';
const $ = (s, r = document) => r.querySelector(s);
const root = $('#app');

let D = null;
const S = { who: savedWho(), editing: null, idea: false, past: false, said: null, project: '전체', cardFilter: '전체', month: null, day: null, ask: null, only: new Set(IDS), meeting: null, forms: saved(), musicOpen: false };
function savedWho() { try { const w = memo.getItem('who'); return IDS.includes(w) ? w : 'alei'; } catch { return 'alei'; } }
function saved() { try { return JSON.parse(memo.getItem('forms')) || {}; } catch { return {}; } }
// Light or dark, remembered on this device.
let dark = false;
try { dark = memo.getItem('theme') === 'dark'; } catch { /* stays light */ }
function theme() { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; const cs = document.querySelector('meta[name=color-scheme]'); if (cs) cs.content = dark ? 'dark' : 'light'; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim(); }
theme();
const cardId = () => location.hash.startsWith('#card/') ? decodeURIComponent(location.hash.slice(6)) : null;
const tab = () => cardId() ? 'card' : TABS.some(t => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'home';

/* ---------- derived data ---------- */
const isOn = t => t.wanted_enabled ?? t.enabled;
// Switched-off tasks are not listed. One just switched off stays until the change is applied, so it can be undone.
const shown = t => t.enabled || isOn(t);
const turningOff = () => D.tasks.filter(t => shown(t) && !isOn(t));
const pending = t => t.wanted_enabled !== null && t.wanted_enabled !== t.enabled;
const openAsks = () => D.questions.filter(q => !q.answer).sort((a, b) => a.no - b.no);
const cardsNew = () => [...D.cards].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
const unread = () => cardsNew().filter(c => !c.read_at);
const failed = () => D.tasks.filter(t => t.last_status === 'failed');
const lastMeeting = () => [...D.meetings].sort((a, b) => b.no - a.no)[0];
// The gender picked on this device wins; until then each character follows the meeting record.
const SEX = { f: '여', m: '남' };
const form = (who, m = lastMeeting()) => S.forms[who] ?? m?.forms?.[who] ?? 'f';
const sexPick = (who, f) => `<div class="sex" role="group" aria-label="${CAST[who].name} 성별">${Object.entries(SEX).map(([k, v]) => `<button aria-pressed="${k === f}" data-sex="${k}" data-of="${who}">${v}</button>`).join('')}</div>`;
const byNext = () => D.tasks.map(t => ({ t, next: isOn(t) ? nextRun(t) : null })).filter(x => x.next).sort((a, b) => a.next - b.next);
const nice = n => ['영', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][n] ?? n;

/* ---------- what each character says on the first screen ---------- */
function speech(who) {
  const asks = openAsks().length, cards = unread(), next = byNext()[0], m = lastMeeting();
  if (who === 'alei') return asks
    ? { line: `마스터, 답을 기다리는 게 ${nice(asks)} 개다. 급한 건 없으니 하나씩 고르면 된다.`, go: ['하나씩 볼게', 'asks'], stay: ['지금은 바빠', '알겠다. 답은 여기 모아 두겠다. 잠시 차라도 들고 있어.'] }
    : { line: '마스터, 답을 기다리는 건 없다. 오늘은 여기까지 하면 된다.', go: ['프로젝트 볼게', 'projects'], stay: ['고마워', '할 일을 했을 뿐이다.'] };
  if (who === 'aran') return cards.length
    ? { line: `아직 펼치지 않은 카드뉴스가 ${nice(cards.length)} 개 있어요. 마음이 가는 것 하나만 먼저 보는 게 좋지 않을까요?`, go: ['카드뉴스 볼게', 'cards'], stay: ['오늘은 쉴래', '그것도 좋아요. 카드뉴스는 여기서 기다릴 거예요.'] }
    : { line: '카드뉴스를 모두 보셨네요. 마음에 든 건 찜해 두면 언제든 다시 펼칠 수 있어요.', go: ['찜한 것 볼게', 'fav'], stay: ['좋아', '오늘도 고생 많았어요, 마스터.'] };
  if (who === 'aris') return next
    ? { line: `켜진 예약 작업은 ${D.tasks.filter(isOn).length}개, 실패는 ${failed().length}개입니다. 다음은 ${when(next.next)}, ${next.t.name}입니다.`, go: ['달력 볼게', 'calendar'], stay: ['확인했어', '...네. 기록해 두겠습니다.'] }
    : { line: '켜져 있는 예약 작업이 없습니다...', go: ['달력 볼게', 'calendar'], stay: ['확인했어', '...네. 기록해 두겠습니다.'] };
  if (!m) return { line: '첫 회의가 아직이야~! 조금만 기다려 줘!', go: ['회의록 볼게', 'meeting'], stay: ['기대할게', '좋네! 아이디어 잔뜩 들고 갈게~'] };
  const [, mo, d] = m.next_date.split('-').map(Number);
  return { line: `다음 회의는 ${mo}월 ${d}일이잖아~! 그 전에 지난 회의 한번 볼래? 나 꽤 멋있게 나왔거든!`, go: ['회의록 볼게', 'meeting'], stay: ['다음에 볼게', '콜~ 나중에 꼭 봐야 해!'] };
}

/* ---------- small pieces ---------- */
// Small faces are drawn ahead of time at a few sizes. Shrinking the big drawing in the browser makes its fine lines jagged.
const faceSize = [56, 84, 112].find(n => n >= 56 * devicePixelRatio) ?? 168;
const face = (who, f = form(who)) => `<img class="face" alt="" data-pic="img/face_${who}_${f}_${faceSize}_v2.webp">`;
const toggle = t => t.controllable
  ? `<button class="switch" role="switch" aria-checked="${isOn(t)}" aria-label="${esc(t.name)} 켜기" data-toggle="${esc(t.id)}"><i></i></button>`
  : '';
const cover = (c, big) => `<article class="cover${c.read_at ? '' : ' new'}">
  <a href="#card/${encodeURIComponent(c.id)}" data-open="${esc(c.id)}" aria-label="${esc(c.title)}${c.read_at ? '' : ', 안 읽음'}"><img alt="" data-pic="${esc(c.cover)}"></a>
  <button class="heart" aria-pressed="${!!c.favorite}" aria-label="찜하기" data-fav="${esc(c.id)}">${icon('heart')}</button>
  ${big ? `<h3>${esc(c.title)}</h3><p>${esc(c.project)} · <time>${dateLabel(c.date).replace(/ .요일/, '')}</time></p>` : ''}</article>`;
// The projects that have card news, in name order, so EANNA stands before EANNA Lapis (asked 2026-12-31).
const cardProjects = () => [...new Set(D.cards.map(c => c.project))].sort((a, b) => a.localeCompare(b, 'ko'));
const chips = (list, on, key) => `<div class="chips" role="group">${list.map(x => `<button aria-pressed="${x === on}" data-${key}="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
const empty = t => `<p class="empty">${t}</p>`;

/* ---------- screens ---------- */
// The first chapter is called 오프닝 on screen, also for records saved as 열기.
const chapter = t => t === '열기' ? '오프닝' : t;
function taskRow({ t, next }, i) {
  return `<li class="${i === 0 ? 'next' : ''}"><time>${next ? when(next) : '끌 예정'}</time><b>${esc(t.name)}</b>${pending(t) ? '<em>반영 기다리는 중</em>' : ''}${toggle(t)}</li>`;
}
function home() {
  const off = turningOff().map(t => ({ t }));
  const rows = [...byNext().slice(0, off.length ? 3 : 4), ...off.slice(0, 1)];
  const names = ['전체', ...cardProjects()];
  const list = cardsNew().filter(c => S.project === '전체' || c.project === S.project).slice(0, 4);
  const sp = speech(S.who), f = form(S.who);
  const list_id = musicList();
  return `<div class="home${list_id ? ' has-music' : ''}${list_id && S.musicOpen ? ' open' : ''}">
  <div class="portrait"><div data-pic="img/${S.who}_${f}_cut8.webp" role="img" aria-label="${CAST[S.who].name}"></div></div>
  <section class="left">
    <header class="head"><h1>${dateLabel(dayKey(new Date()))}</h1><a class="more" href="#calendar">예약 작업 목록</a></header>
    <ul class="tasks">${rows.map(taskRow).join('')}</ul>
    <div class="bar"><h2>최근 카드뉴스</h2>${chips(names, S.project, 'project')}</div>
    <div class="covers">${list.map(c => cover(c)).join('') || empty('아직 카드뉴스가 없어요.')}</div>
    ${list_id ? `<div class="music">${deck()}</div>` : ''}
  </section>
  <div class="cast" role="group" aria-label="말할 사람">${IDS.map(w => `<button aria-pressed="${w === S.who}" aria-label="${CAST[w].name}, ${SEX[form(w)]}" data-who="${w}">${face(w)}</button>`).join('')}</div>
  ${sexPick(S.who, f)}
  <section class="talk" aria-live="polite"><b>${CAST[S.who].name}</b><p>${esc(S.said ?? sp.line)}</p>
    <div>${S.said ? '<button data-again>다시 물어볼게</button>' : `<button data-go="${sp.go[1]}">${sp.go[0]}</button><button data-stay>${sp.stay[0]}</button>`}</div></section>
  <a class="tolog" href="#projects">프로젝트 ${D.projects.length}개 보기</a>
  </div>`;
}

/* ---------- the home: a room per character, a greeting, and ideas to write down ---------- */
// What each character says after an idea is written down.
const SAVED = { alei: '받았다. 오늘의 아이디어로 적어 두지.', aran: '잘 받았어요. 오늘의 아이디어로 적어 둘게요.', aris: '기록했습니다. 오늘의 아이디어에 남깁니다.', alex: '접수 완료~! 잊기 전에 바로 적어 둘게!' };
const todayKey = () => dayKey(new Date());
// One of n, never the one used the last time for the same thing.
function pickOne(key, n) {
  let last = -1;
  try { last = Number(memo.getItem(key) ?? -1); } catch { /* any one will do */ }
  let i = Math.floor(Math.random() * n);
  if (i === last) i = (i + 1) % n;
  try { memo.setItem(key, i); } catch { /* any one will do */ }
  return i;
}
// The talk opens with a greeting and two answers of its own. Each character draws for themself: the
// weekday's greeting 2 times in 5, one of the special scenes (8-15) otherwise (the owner, 2026-12-31).
const WEEKDAY_ODDS = 1 / 2.5;
const hellos = {};
function hello(who) {
  const day = todayKey();
  if (hellos[who]?.day === day) return hellos[who];
  const n = Math.random() < WEEKDAY_ODDS ? (new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7 : 7 + pickOne('scene', 8);
  const scene = TALK[who][n];
  return hellos[who] = { day, scene, line: scene.hi[pickOne(`hi-${who}-${n}`, scene.hi.length)], said: null, wrote: null };
}
function react(i) {
  const h = hello(S.who), p = h.scene.pick[i];
  h.said = p.say[pickOne(`say-${S.who}-${p.label}`, p.say.length)];
  paint(true);
}
function talkModel(who) {
  const h = hello(who);
  if (S.idea || S.editing) return { kind: 'idea', q: INVITE[who], editing: !!S.editing };
  if (h.wrote) return { kind: 'done', q: SAVED[who], answer: h.wrote };
  if (!h.said) return { kind: 'hello', q: h.line, buttons: h.scene.pick.map(p => p.label) };
  return { kind: 'reply', q: h.said };
}
const dayLabel = day => `${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일`;
// What was picked for a day, back when the home asked a question. Text without a pick was an idea.
const picked = q => q.choice ?? (q.answer ? 'idea' : null);
// Ideas, newest first, then what was answered while there was a daily question.
function pastAnswers(who) {
  const ideas = (D.ideas ?? []).map(i => ({ day: i.day, at: i.created_at ?? '', choice: 'idea', text: i.text, q: '',
    edit: i.day === todayKey() && typeof i.id === 'number' ? i.id : null }));
  const old = (D.daily_questions ?? []).filter(picked).map(q => {
    const c = picked(q);
    return { day: q.id, at: '', choice: c, text: c === 'idea' ? q.answer : c === 'yes' ? '응.' : '아니.',
      // The opening "오늘의 질문…" sentence was the same every day, so it is left off.
      q: c === 'idea' ? '' : q[who].replace(/^오늘의 질문[^.!~?]*[.!~?]+\s*/, ''), edit: null };
  });
  return [...ideas, ...old].sort((a, b) => b.day.localeCompare(a.day) || b.at.localeCompare(a.at)).map(x => ({ ...x, date: dayLabel(x.day) }));
}
const shortTime = t => {
  const k = dayKey(t), d = kst(t), hm = `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  return k === todayKey() ? hm : k === addDays(todayKey(), 1) ? '내일 ' + hm : `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
};
function roomModel() {
  const who = S.who, off = turningOff().map(t => ({ t }));
  const rows = [...byNext().slice(0, off.length ? 3 : 4), ...off.slice(0, 1)];
  const [, mo, d, wd] = dateLabel(todayKey()).match(/(\d+)월 (\d+)일 (.+)/);
  const projects = cardProjects();
  return {
    who, name: CAST[who].name, mode: dark ? 'dark' : 'light', sex: form(who), rate: null,
    nav: TABS.map(([id, label]) => ({ id, label, n: id === 'asks' ? openAsks().length : id === 'cards' ? unread().length : 0 })),
    date: { day: `${mo}월 ${d}일`, weekday: wd },
    tasks: rows.map(({ t, next }, i) => ({ id: t.id, name: t.name, time: next ? shortTime(next) : '끌 예정', next: i === 0 && !!next,
      note: pending(t) ? '반영 기다리는 중' : '', on: isOn(t), controllable: t.controllable })),
    filters: [['전체', '전체'], ...projects.map(p => [p, p.replace(/ 학습$/, '')])], filter: S.project,
    cards: cardsNew().map(c => ({ id: c.id, title: c.title, project: c.project, cover: c.cover, unread: !c.read_at, fav: !!c.favorite, date: c.date.slice(5).replace('-', '.') })),
    music: musicList() ? { title: ids.length ? songs[ids[at]]?.[0] ?? `${at + 1}번 곡` : '노래', sub: ids.length ? `${ids.length}곡 중 ${at + 1}번째` : '누르면 재생목록이 열려요', playing, open: S.musicOpen } : null,
    cast: IDS.map(w => ({ who: w, name: CAST[w].name, pic: `img/face_${w}_${form(w)}_${faceSize}_v2.webp` })),
    talk: talkModel(who),
    past: S.past ? pastAnswers(who) : null,
    fail: failed().length ? `예약 작업 실패: ${failed().map(x => x.name).join(', ')}` : '',
  };
}
// Saves a new idea, or the one being rewritten, and puts the box back if saving fails.
async function answer(text) {
  const h = hello(S.who), id = S.editing, idea = S.idea, before = h.wrote;
  const list = D.ideas ??= [];
  const row = id ? list.find(x => x.id === id) : { id: `new-${Date.now()}`, day: todayKey(), text, created_at: new Date().toISOString() };
  if (!row) return;
  const old = row.text;
  if (id) row.text = text; else list.push(row);
  S.idea = false; S.editing = null; h.wrote = text;
  paint(true);
  try {
    if (id) await store.save('ideas', id, { text, edited_at: new Date().toISOString() });
    else Object.assign(row, await store.add('ideas', { day: row.day, text }));
  } catch {
    if (id) row.text = old; else list.splice(list.indexOf(row), 1);
    S.idea = idea; S.editing = id; h.wrote = before;
    paint(true); room?.fill(text); toast('저장하지 못했어요. 인터넷 연결을 확인해 주세요.');
  }
}
let room = null;
const inRoom = () => !!room?.host.isConnected;
const part = s => inRoom() ? room.sr.querySelector(s) : $(s);

function calendar() {
  const today = dayKey(new Date());
  S.month ??= today.slice(0, 7); S.day ??= today;
  const first = S.month + '-01', start = addDays(first, -weekday(first));
  const last = addDays(addDays(first, 31).slice(0, 7) + '-01', -1);
  const cells = Math.ceil((weekday(first) + Number(last.slice(8))) / 7) * 7;
  const special = D.tasks.filter(t => isOn(t) && !isDaily(t)), daily = D.tasks.filter(t => isOn(t) && isDaily(t));
  const grid = Array.from({ length: cells }, (_, i) => {
    const key = addDays(start, i), out = key.slice(0, 7) !== S.month;
    const ev = special.flatMap(t => runsOn(t, key).map(at => ({ t, at }))).sort((a, b) => a.at - b.at);
    const bad = failed().some(t => t.last_run_at && dayKey(t.last_run_at) === key);
    return `<button class="${out ? 'out' : ''}${key === today ? ' today' : ''}${key < today ? ' past' : ''}" aria-pressed="${key === S.day}" aria-label="${dateLabel(key)}, 따로 잡힌 작업 ${ev.length}개" data-day="${key}"><b>${Number(key.slice(8))}</b>${ev.map(e => `<span>${esc(e.t.name)}</span>`).join('')}${bad ? '<span class="bad">실패</span>' : ''}</button>`;
  }).join('');
  const on = D.tasks.flatMap(t => isOn(t) ? runsOn(t, S.day).map(at => ({ t, at })) : []).sort((a, b) => a.at - b.at);
  const off = turningOff();
  const seen = new Set();
  const row = ({ t, at }) => { const firstTime = !seen.has(t.id); seen.add(t.id); return `<li><time>${clock(at)}</time><b>${esc(t.name)}</b>${pending(t) ? '<em>반영 기다리는 중</em>' : ''}${firstTime ? toggle(t) : ''}</li>`; };
  return `<div class="two cal"><section>
    <header class="head"><h1>${Number(S.month.slice(0, 4))}년 ${Number(S.month.slice(5))}월</h1><div><button class="round" aria-label="지난달" data-month="-1">${icon('left')}</button><button class="round" aria-label="다음 달" data-month="1">${icon('right')}</button></div></header>
    <div class="wd" aria-hidden="true">${WD.map(d => `<span>${d}</span>`).join('')}</div><div class="grid">${grid}</div>
    <p class="note">날마다 도는 작업 ${daily.length}개는 칸에 적지 않았어요. 날짜를 누르면 모두 보여요.</p></section>
  <aside><h2>${dateLabel(S.day)}</h2><ul class="tasks">${on.map(row).join('') || empty('이날은 도는 작업이 없어요.')}</ul>
    ${off.length ? `<h2>끄기로 한 작업</h2><ul class="tasks">${off.map(t => `<li class="offrow"><b>${esc(t.name)}</b>${pending(t) ? '<em>반영 기다리는 중</em>' : ''}${toggle(t)}</li>`).join('')}</ul>` : ''}</aside></div>`;
}

function cards() {
  const names = ['전체', '안 읽음', '찜', ...cardProjects()];
  const f = S.cardFilter, list = cardsNew().filter(c => f === '전체' || (f === '안 읽음' ? !c.read_at : f === '찜' ? c.favorite : c.project === f));
  return `<div class="page"><header class="head"><h1>카드뉴스</h1></header>${chips(names, f, 'filter')}
  <div class="wall">${list.map(c => cover(c, true)).join('') || empty(f === '찜' ? '찜한 카드뉴스가 여기 모여요. 표지의 하트를 누르면 돼요.' : f === '안 읽음' ? '모두 읽었어요.' : '아직 카드뉴스가 없어요.')}</div></div>`;
}

function meeting() {
  const m = D.meetings.find(x => x.id === S.meeting) ?? lastMeeting();
  if (!m) return `<div class="page"><h1>금주의 B&B 회의록</h1>${empty('아직 회의록이 없어요.')}</div>`;
  const starts = new Map(m.chapters.map(([t, n]) => [n, chapter(t)]));
  let prev = null;
  const lines = m.lines.map(l => {
    const ch = starts.get(l.n), show = S.only.has(l.who), same = prev === l.who && !ch;
    if (show) prev = l.who;
    return (ch ? `<h2 id="ch-${l.n}">${esc(ch)}</h2>` : '') + (show ? `<div class="line ${l.who}${same ? ' same' : ''}">${same ? '<span class="face"></span>' : face(l.who, form(l.who, m))}<div>${same ? '' : `<b>${CAST[l.who].name}</b>`}<p>${esc(l.text)}</p></div></div>` : '');
  }).join('');
  const [, mo, d] = (m.next_date ?? '--').split('-').map(Number);
  return `<div class="room"><nav aria-label="회의 순서"><h1>금주의 <br>B&B 회의록</h1><p>${m.no}회차 · <time>${dateLabel(m.date)}</time></p>
    ${m.chapters.map(([t, n]) => `<button data-jump="ch-${n}">${esc(chapter(t))}</button>`).join('')}
    ${D.meetings.length > 1 ? `<label>지난 회의<select data-meeting>${D.meetings.map(x => `<option value="${esc(x.id)}"${x === m ? ' selected' : ''}>${x.no}회차</option>`).join('')}</select></label>` : ''}</nav>
  <section class="chat" tabindex="0" aria-label="대화">${lines}</section>
  <aside><h2>누구 말만 볼까요?</h2><div class="cast wide">${IDS.map(w => `<button aria-pressed="${S.only.has(w)}" data-only="${w}">${face(w, form(w, m))}<span>${CAST[w].name}</span></button>`).join('')}</div>
    <div class="sexes">${IDS.map(w => sexPick(w, form(w, m))).join('')}</div>
    <div class="picks"><h2>마스터가 고른 것</h2><dl>${m.picks.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl></div>
    ${m.next_date ? `<p class="nextm">다음 회의는 ${mo}월 ${d}일,<br>보고는 ${CAST[m.next_reporter].name} 차례예요.</p>` : ''}
    <a class="more" href="${link(m.url)}" target="_blank" rel="noopener">노션에서 보기</a></aside></div>`;
}

function asks() {
  const open = openAsks(), done = D.questions.filter(q => q.answer);
  const q = open.find(x => x.id === S.ask) ?? open[0];
  const item = x => `<button aria-pressed="${x === q}" data-ask="${esc(x.id)}"><span>${esc(x.project)}</span>${esc(x.title)}</button>`;
  return `<div class="two asks"><section>${q ? `<p class="from">${esc(q.project)} · ${esc(q.source)}</p><h1>${esc(q.title)}</h1><p class="lead">${esc(q.ask)}</p>
      <dl><dt>왜 물어보나요</dt><dd>${esc(q.why)}</dd><dt>하기로 하면</dt><dd>${esc(q.effect)}</dd></dl>
      <label class="memo">덧붙일 말<textarea id="memo" rows="2" maxlength="500" placeholder="없으면 비워 두세요"></textarea></label>
      <div class="answer">${q.options.map((o, i) => `<button class="${i ? '' : 'main'}" data-answer="${i}">${esc(o)}</button>`).join('')}</div>
      <a class="more" href="${link(q.source_url)}" target="_blank" rel="noopener">노션에서 전체 보기</a>`
    : `<h1>답할 것이 없어요</h1><p class="lead">새 질문이 생기면 여기에 모여요.</p>`}</section>
  <aside>${open.length ? `<h2>기다리는 질문 ${open.length}개</h2><div class="stack">${open.map(item).join('')}</div>` : ''}
    ${done.length ? `<h2>답한 것</h2><ul class="done">${done.map(x => `<li><b>${esc(x.title)}</b><span>${esc(x.answer)}${x.applied_at ? ' · 전달했어요' : ''}</span>${x.applied_at ? '' : `<button data-undo="${esc(x.id)}">다시 고르기</button>`}</li>`).join('')}</ul>` : ''}</aside></div>`;
}

function projects() {
  return `<div class="page"><header class="head"><h1>프로젝트</h1></header><div class="plist">${[...D.projects].sort((a, b) => a.sort - b.sort).map(p => {
    const n = openAsks().filter(q => q.project === p.name).length, ts = D.tasks.filter(t => t.project === p.name && shown(t));
    return `<article class="${p.state === '쉬는 중' ? 'rest' : ''}"><h2>${esc(p.name)}</h2><p>${esc(p.summary)}</p>
      <div>${n ? `<button data-askof="${esc(p.name)}">답할 것 ${n}개</button>` : ''}${D.cards.some(c => c.project === p.name) ? `<button data-cardsof="${esc(p.name)}">카드뉴스</button>` : ''}<a href="${link(p.url)}" target="_blank" rel="noopener">노션 열기</a></div>
      ${ts.length ? `<ul class="tasks">${ts.map(t => `<li><b>${esc(t.name)}</b>${pending(t) ? '<em>반영 기다리는 중</em>' : ''}${toggle(t)}</li>`).join('')}</ul>` : ''}</article>`;
  }).join('')}</div></div>`;
}

function login() {
  root.innerHTML = `<main class="login"><form><h1>B&amp;B</h1><label>이메일<input name="email" type="email" autocomplete="username" required></label>
    <label>비밀번호<input name="password" type="password" autocomplete="current-password" minlength="10" required></label>
    <p class="err" role="alert"></p><button class="main">들어가기</button><button type="button" data-signup>처음이라 비밀번호를 만들게요</button></form></main>`;
  const f = $('form'), say = t => { $('.err').textContent = t; };
  const values = () => [f.email.value.trim(), f.password.value];
  f.onsubmit = async e => { e.preventDefault(); say(''); try { await store.signIn(...values()); await boot(); } catch { say('이메일이나 비밀번호가 맞지 않아요.'); } };
  $('[data-signup]').onclick = async () => { if (!f.reportValidity()) return; try { say(await store.signUp(...values()) === 'exists' ? '이미 만든 계정이에요. 처음 정한 비밀번호로 들어가기를 눌러 주세요.' : '메일함으로 확인 메일을 보냈어요. 메일의 링크를 누른 다음 들어가 주세요.'); } catch { say('만들지 못했어요. 이미 만든 계정이면 바로 들어가 주세요.'); } };
}

/* ---------- drawing ---------- */
// A card news deck, opened inside the app. The frame has no access to this page, its login or its data.
const heart = c => `<button class="cv-fav" data-fav="${esc(c.id)}" aria-pressed="${!!c.favorite}" aria-label="찜">${icon('heart')}</button>`;
function card() {
  const c = D.cards.find(x => x.id === cardId());
  if (!c) return `<div class="page">${empty('이 카드뉴스를 찾지 못했어요.')}<a class="more" href="#cards">카드뉴스 모두 보기</a></div>`;
  return `<div class="viewer"><header><button class="cv-back" data-back aria-label="닫기">${icon('left')}</button><div><div class="cv-title"><h1>${esc(c.title)}</h1><time datetime="${c.date.slice(0, 10)}">${dateLabel(c.date.slice(0, 10))}</time></div><p>${esc(c.project)} · <a class="cv-orig" href="${link(c.url)}" target="_blank" rel="noopener">원본 열기</a></p></div>${heart(c)}</header>
    <div class="stage" data-card="${esc(c.id)}"><p class="cv-wait">펼치는 중이에요</p></div></div>`;
}
// Decks made of fixed-size cards are framed at exactly one card, so the neighbouring ones are out of sight;
// the others already fill the whole page with one slide.
const DECKS = {
  track: { w: 360, h: 714, css: 'html,body{background:transparent!important}.track{zoom:1!important;gap:48px!important;padding:8px 0 0!important}'
    + '.top{width:max-content;margin:0 auto;padding:4px 10px!important;border-radius:30px;background:rgba(255,252,245,.95);box-shadow:0 2px 8px rgba(0,0,0,.22)}.top,.top span{color:#22293F}' },
  slide: { w: 360, h: 734, css: 'html,body{background:transparent!important}main{padding:0!important}.slide{padding:0!important}'
    + 'nav{margin-top:2px;padding:4px 10px;border-radius:30px;background:rgba(255,252,245,.95);box-shadow:0 2px 8px rgba(0,0,0,.22);color:#22293F}' },
  full: { w: 400, h: 760, css: '' },
  // Magazine decks (2027-01): a 360x692 card on a grey page. Framed at exactly one card, so no grey edge shows.
  mag: { w: 360, h: 692, css: 'html,body{background:transparent!important}' },
};
// Where a finger can turn the page, the deck's own arrow bar is put away (the owner, 2026-12-31). With a mouse it stays:
// these decks have nothing else to click.
const BARE = { track: { h: 656, css: 'body>.top{display:none!important}.track{padding:8px 0!important}' }, slide: { h: 690, css: 'nav{display:none!important}' } };
const deckKind = page => /<[^>]+class="track"/.test(page) ? 'track' : /<div class="slide"/.test(page) ? 'slide' : /main\{[^}]*width:360px;height:692px/.test(page) ? 'mag' : 'full';
// For any sideways strip, whatever the deck: a page that only peeks in from the side is not shown.
const ONE = '<scr' + 'ipt>addEventListener("load",()=>{for(const el of document.body.querySelectorAll("*")){if(el.children.length<2||el.scrollWidth<=el.clientWidth+40||!/auto|scroll/.test(getComputedStyle(el).overflowX))continue;'
  // Page turns glide over about two thirds of a second.
  + 'let raf=0;const glide=left=>{if(matchMedia("(prefers-reduced-motion:reduce)").matches){el.scrollLeft=left;return}cancelAnimationFrame(raf);const from=el.scrollLeft,d=left-from,t0=performance.now();el.style.scrollSnapType="none";el.style.scrollBehavior="auto";'
  + 'const step=t=>{const p=Math.min(1,Math.max(0,(t-t0)/560));el.scrollLeft=from+d*(p<.5?4*p*p*p:1-Math.pow(2-2*p,3)/2);if(p<1)raf=requestAnimationFrame(step);else el.style.scrollSnapType=""};raf=requestAnimationFrame(step)};'
  + 'el.scrollTo=o=>glide(o.left);[...el.children].forEach(c=>c.scrollIntoView=()=>{const a=c.getBoundingClientRect(),b=el.getBoundingClientRect();glide(el.scrollLeft+a.left+a.width/2-b.left-el.clientWidth/2)});'
  + 'const io=new IntersectionObserver(es=>es.forEach(e=>e.target.style.visibility=e.intersectionRatio>.06?"":"hidden"),{root:el,threshold:[0,.06,.12]});[...el.children].forEach(c=>io.observe(c));break}})</scr' + 'ipt>';
function fit() {
  const stage = $('.stage'), f = stage?.querySelector('iframe'); if (!f) return;
  const k = Math.min(stage.clientWidth / f.width, stage.clientHeight / f.height, 1.5);
  f.style.transform = `translate(-50%,-50%) scale(${k})`;
}
async function openDeck() {
  const stage = $('.stage'); if (!stage) return;
  const c = D.cards.find(x => x.id === stage.dataset.card);
  new ResizeObserver(fit).observe(stage);
  let page;
  try { page = await store.card(c.id); }
  catch { if (stage.isConnected) stage.innerHTML = `<div class="cv-wait"><p>이 카드뉴스는 아직 앱에 옮겨지지 않았어요.</p><a class="more" href="${link(c.url)}" target="_blank" rel="noopener">아티팩트에서 보기</a></div>`; return; }
  if (!stage.isConnected) return;
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
  const kind = deckKind(page), bare = matchMedia('(pointer:coarse)').matches ? BARE[kind] : null;
  const deck = bare ? { ...DECKS[kind], h: bare.h, css: DECKS[kind].css + bare.css } : DECKS[kind];
  f.title = c.title; f.width = deck.w; f.height = deck.h; f.dataset.kind = kind;
  // The sideways strip takes keyboard focus for the arrow keys; its default ring shows as a white box.
  f.srcdoc = page.replace(/<html\b/i, `<html data-theme="${dark ? 'dark' : 'light'}"`) + `<style>#deck:focus,.deck:focus{outline:none}:root{color-scheme:light}${deck.css}</style>` + ONE;
  f.addEventListener('load', () => f.focus({ preventScroll: true }));
  stage.replaceChildren(f); fit();
}
const VIEWS = { home, calendar, cards, meeting, asks, projects, card };
// The same folding player on every screen: a tray under the card news on home, a dock elsewhere.
const barText = () => S.musicOpen ? '접기' : box ? '멈춤 · 펼치기' : '펼치기';
const deck = () => `<button class="mbar" data-music aria-expanded="${S.musicOpen}">${icon('note')}<span>노래</span><b>${barText()}</b></button><div class="slot"></div><div class="np" aria-label="재생목록"></div>`;
const phone = matchMedia('(max-width:760px)');
const still = matchMedia('(prefers-reduced-motion: reduce)');
// Changing screens, rooms or day and night melts into the next picture (app.css sets the pace).
const soft = draw => !document.startViewTransition || still.matches || document.hidden ? draw() : void document.startViewTransition(draw);
phone.addEventListener('change', () => { if (D) paint(true); });
function paint(keep) {
  // The other screens wear the room of the character picked on the home screen (tabs.css).
  document.documentElement.dataset.who = S.who;
  theme(); // the phone's status bar takes the ground of the screen being drawn
  if (tab() === 'home') {
    room ??= createRoom({ picture: p => store.picture(p), onClick: click, onAnswer: answer, onLayout: place });
    if (!inRoom()) { root.classList.remove('docked'); root.innerHTML = '<main class="v-room" tabindex="-1"></main>'; $('main').append(room.host); }
    room.update(roomModel()); music(); return;
  }
  const t = tab(), bad = failed(), scroll = keep ? [$('.chat')?.scrollTop, $('main')?.scrollTop, $('.chips')?.scrollLeft, $('.left')?.scrollTop] : null;
  const nav = TABS.map(([id, label]) => { const n = id === 'asks' ? openAsks().length : id === 'cards' ? unread().length : 0;
    return `<a href="#${id}" class="t-${id}"${id === t ? ' aria-current="page"' : ''}>${icon(id)}<span>${label}</span>${n ? `<i aria-label="${n}개">${n}</i>` : ''}</a>`; }).join('');
  const bar = `<nav class="tabs" aria-label="화면">${nav}<button class="mode" data-mode aria-label="${dark ? '라이트' : '다크'} 모드로 바꾸기" title="${dark ? '라이트' : '다크'} 모드로 바꾸기">${icon(dark ? 'sun' : 'moon')}</button>${burger(openAsks().length || unread().length)}</nav>`;
  // An open deck is left as it is: drawing it again would send it back to the first card.
  if (t === 'card' && $('.stage')?.dataset.card === cardId()) {
    const c = D.cards.find(x => x.id === cardId());
    $('.tabs').outerHTML = bar; const h = $('.cv-fav'); if (c && h) h.outerHTML = heart(c);
    return;
  }
  const dock = t !== 'home' && musicList() ? `<section class="dock${S.musicOpen ? ' open' : ''}" aria-label="노래">${deck()}</section>` : '';
  root.classList.toggle('docked', !!dock);
  root.innerHTML = `${bar}${bad.length ? `<p class="fail">예약 작업 실패: ${bad.map(x => esc(x.name)).join(', ')}</p>` : ''}${dock}<main class="v-${t}">${VIEWS[t]()}</main>`;
  if (dock && phone.matches) { $('main').append($('.dock')); $('main').classList.add('has-dock'); }
  if (scroll) { const set = (s, p, v) => { const e = $(s); if (e && v != null) e[p] = v; }; set('.chat', 'scrollTop', scroll[0]); set('main', 'scrollTop', scroll[1]); set('.chips', 'scrollLeft', scroll[2]); set('.left', 'scrollTop', scroll[3]); }
  pictures();
  music();
  openDeck();
}

/* ---------- music ---------- */
// The playlist is private data: it comes from the settings table, never from the public files.
function musicList() { const id = D?.settings?.find(s => s.key === 'music')?.value?.list; return /^[\w-]{10,64}$/.test(id ?? '') ? id : null; }
// The player lives outside #app, because drawing the screen again would reload it and stop the song.
let box = null, yt = null, playing = false, ids = [], at = 0, listTop = 0;
// Song names come from YouTube's public embed information and are remembered on this device.
const songs = (() => { try { return JSON.parse(memo.getItem('songs')) || {}; } catch { return {}; } })();
async function names() {
  const todo = ids.filter(i => !songs[i]);
  const one = async () => { for (let i; (i = todo.shift());) {
    try { const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + i)}`); if (!r.ok) continue; const j = await r.json(); songs[i] = [j.title, j.author_name.replace(/ - Topic$/, '')]; panel(); } catch { /* keeps its number */ }
  } };
  await Promise.all([one(), one(), one(), one()]);
  try { memo.setItem('songs', JSON.stringify(songs)); } catch { /* fetched again next time */ }
}
// Reads what the player is doing and shows it.
function sync() {
  const list = yt?.getPlaylist?.() ?? [];
  if (list.length && list.join() !== ids.join()) { ids = list; names(); }
  at = Math.max(0, yt?.getPlaylistIndex?.() ?? 0);
  panel();
}
let drawn = -1;
function panel() {
  if (inRoom()) room.update(roomModel());
  const el = part('.np'); if (!el) return;
  const old = el.querySelector('ol'); if (old) listTop = old.scrollTop;
  const title = i => songs[ids[i]]?.[0] ?? `${i + 1}번 곡`, by = i => songs[ids[i]]?.[1] ?? '';
  const ctl = (k, i, label) => `<button data-ctl="${k}" aria-label="${label}"${ids.length ? '' : ' disabled'}>${icon(i)}</button>`;
  el.innerHTML = `<div class="now"><b>${ids.length ? esc(title(at)) : '재생목록을 불러오는 중이에요'}</b><span>${esc(by(at))}</span></div>
    <div class="ctl">${ctl('prev', 'prev', '이전 곡')}${ctl('play', playing ? 'pause' : 'play', playing ? '멈추기' : '재생')}${ctl('next', 'next', '다음 곡')}<small>${ids.length ? `${at + 1} / ${ids.length}` : ''}</small>${inRoom() ? `<button class="fold" data-music aria-label="재생목록 접기">${icon('left')}접기</button>` : ''}</div>
    <ol>${ids.map((_, i) => `<li><button data-song="${i}"${i === at ? ' aria-current="true"' : ''}><i>${i + 1}</i><span>${esc(title(i))}</span></button></li>`).join('')}</ol>`;
  const ol = el.querySelector('ol');
  ol.scrollTop = listTop;
  if (drawn !== at && ids.length) { const cur = ol.children[at]; if (cur) ol.scrollTop = cur.offsetTop - ol.offsetTop - cur.offsetHeight; drawn = at; }
}
function music() {
  const id = musicList();
  if (id && !box && S.musicOpen && part('.slot')) makePlayer(id);
  const watch = new ResizeObserver(place);
  root.querySelectorAll('.left, .talk, .music, .dock').forEach(e => watch.observe(e));
  panel();
  place();
}
function makePlayer(id) {
  box = document.createElement('div'); box.id = 'player';
  box.innerHTML = `<iframe id="yt" title="내 재생목록" allow="autoplay; encrypted-media" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" src="https://www.youtube.com/embed/videoseries?list=${id}&enablejsapi=1&playsinline=1&origin=${encodeURIComponent(location.origin)}"></iframe>`;
  document.body.append(box);
  const ready = () => { yt = new YT.Player('yt', { events: { onReady: () => { sync(); if (wantPlay) { wantPlay = false; yt.playVideo?.(); } }, onStateChange: e => { const now = e.data === 1 || e.data === 3; if (now !== playing) { playing = now; place(); } sync(); } } }); };
  window.onYouTubeIframeAPIReady = ready;
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s);
}
// The player is only ever on an open tray or dock. YouTube does not allow playing out of sight, so folding it
// pauses the song. Changing screens with it open keeps the song going.
let resume = false, wantPlay = false;
function place() {
  if (!box) return;
  const slot = part('.slot'), st = box.style;
  if (!slot || !S.musicOpen) {
    if (playing) { resume = !slot; yt?.pauseVideo?.(); playing = false; panel(); }
    if (!slot || !slot.offsetHeight) { box.hidden = true; return; }
  } else if (resume) { resume = false; yt?.playVideo?.(); }
  box.hidden = false;
  const r = slot.getBoundingClientRect(), frames = [$('main'), $('.left'), $('.music'), $('.dock')].filter(e => e && e.contains(slot) && getComputedStyle(e).overflowY !== 'visible').map(e => e.getBoundingClientRect());
  const tabs = inRoom() ? room.sr.querySelector('nav') : $('.tabs'), floor = tabs && getComputedStyle(tabs).position === 'fixed' ? tabs.getBoundingClientRect().top : innerHeight;
  const cut = [Math.max(0, ...frames.map(f => f.top - r.top)), 0, Math.max(0, r.bottom - floor, ...frames.map(f => r.bottom - f.bottom)), 0];
  st.left = r.left + 'px'; st.top = r.top + 'px'; st.width = r.width + 'px'; st.height = r.height + 'px';
  st.clipPath = `inset(${cut.map(v => Math.min(v, r.height) + 'px').join(' ')} round 16px)`;
}
// Opening and folding the tray. The talk box gives up its left half while the tray is open.
let folding = false;
async function fold() {
  // In the room the tray slides in from the left and pushes the question box aside (room.js).
  if (inRoom()) { S.musicOpen = !S.musicOpen; wantPlay = false; paint(true); return; }
  const home = $('.home'), tray = $('.music'), talk = $('.talk'), btn = $('.mbar'), dock = $('.dock');
  if (folding || !(dock || (home && tray))) return;
  folding = true;
  const open = !S.musicOpen, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const time = still ? 0 : 560, ease = 'cubic-bezier(.45,.05,.2,1)';
  let live = true; const follow = () => { place(); if (live) requestAnimationFrame(follow); }; follow();
  const slide = from => { const now = talk.getBoundingClientRect(), dx = from.left - now.left;
    return Math.abs(dx) > 1 ? talk.animate([{ marginLeft: dx + 'px' }, { marginLeft: '0px' }], { duration: time, easing: ease }).finished : null; };
  const grow = (a, b) => tray.animate([{ height: a + 'px' }, { height: b + 'px' }], { duration: time, easing: ease, fill: 'forwards' });
  S.musicOpen = open; btn.setAttribute('aria-expanded', open); btn.querySelector('b').textContent = barText();
  try {
    if (dock) {
      const side = matchMedia('(min-width:1240px)').matches, prop = side ? 'width' : 'height', size = () => dock.getBoundingClientRect()[prop];
      const page = dock.parentElement.tagName === 'MAIN' ? dock.parentElement : null;
      // On the phone the opened player is at the end of the page: go there, and come back on folding.
      if (page && open) S.foldBack = { hash: location.hash, top: page.scrollTop };
      const from = size(); dock.classList.toggle('open', open); music();
      await dock.animate([{ [prop]: from + 'px' }, { [prop]: size() + 'px' }], { duration: time, easing: ease }).finished;
      if (page) {
        const top = open ? page.scrollHeight : S.foldBack?.hash === location.hash ? S.foldBack.top : null;
        if (top != null) page.scrollTo({ top, behavior: still || Math.abs(top - page.scrollTop) > page.clientHeight ? 'instant' : 'smooth' });
      }
    } else if (open) {
      const from = talk.getBoundingClientRect(), low = tray.offsetHeight;
      home.classList.add('open'); music();
      const g = grow(low, tray.offsetHeight);
      await Promise.all([g.finished, slide(from)]); g.cancel();
    } else {
      place();
      const g = grow(tray.offsetHeight, 44); await g.finished;
      const from = talk.getBoundingClientRect();
      home.classList.remove('open'); g.cancel(); await slide(from);
    }
    if (open && !dock) tray.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  } finally { live = false; folding = false; place(); }
}
addEventListener('scroll', place, { capture: true, passive: true });
addEventListener('resize', place);
document.fonts?.ready.then(place);
function pictures() {
  root.querySelectorAll('[data-pic]').forEach(async el => {
    const src = await store.picture(el.dataset.pic).catch(() => null);
    if (!src) return;
    if (el.tagName === 'IMG') { el.src = src; return; }
    el.style.backgroundImage = `url("${src}")`;
  });
}
let hush;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(hush); hush = setTimeout(() => e.classList.remove('on'), 3200); }
async function change(table, row, patch, done) {
  const before = Object.fromEntries(Object.keys(patch).map(k => [k, row[k]]));
  Object.assign(row, patch); paint(true);
  try { await store.save(table, row.id, patch); if (done) toast(done); }
  catch { Object.assign(row, before); paint(true); toast('저장하지 못했어요. 인터넷 연결을 확인해 주세요.'); }
}
const go = t => { if (tab() === t) paint(); else location.hash = t; };

// To a chapter of the meeting log. On a phone the log is many screens long, and a smooth scroll that far took
// seconds and could be left part way. There the page goes at once, and only the chapter's first lines move in.
function jump(id) {
  const h = document.getElementById(id); if (!h) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  h.scrollIntoView({ behavior: still || phone.matches ? 'instant' : 'smooth', block: 'start' });
  if (still || !phone.matches) return;
  for (let e = h, i = 0; e && i < 3; e = e.nextElementSibling, i++) e.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 260, easing: 'ease-out' });
}
function click(e) {
  // A touch anywhere else folds the phone menu away again.
  const tabs = $('.tabs');
  if (tabs?.classList.contains('open') && !e.target.closest('.tabs')) { menu(tabs, false); place(); }
  // A touch outside the list of past answers closes it.
  // A click in the room arrives twice: from inside it, then again from its outer box, which says nothing about where it landed.
  if (S.past && D && e.target !== room?.host && !e.target.closest('.past, [data-past]')) { S.past = false; paint(true); }
  const b = e.target.closest('button,a'); if (!b || !D) return;
  const d = b.dataset, find = (t, id) => D[t].find(x => x.id === id);
  // Every button and link clicks softly. Changing rooms has a sound of its own, so never both.
  if (!d.who || d.who === S.who) tok();
  if ('menu' in d) { const nav = b.closest('nav'); menu(nav, !nav.classList.contains('open')); place(); }
  else if ('mode' in d) { dark = !dark; try { memo.setItem('theme', dark ? 'dark' : 'light'); } catch { /* until closed */ } soft(() => { theme(); paint(true); }); }
  else if ('music' in d) { fold(); }
  else if (d.ctl) { if (d.ctl === 'prev') yt?.previousVideo?.(); else if (d.ctl === 'next') yt?.nextVideo?.(); else if (playing) yt?.pauseVideo?.(); else yt?.playVideo?.(); }
  else if ('play' in d) {
    if (!S.musicOpen) { S.musicOpen = true; wantPlay = !yt; paint(true); yt?.playVideo?.(); }
    else if (playing) yt?.pauseVideo?.(); else yt?.playVideo?.();
  }
  else if (d.hi) react(Number(d.hi));
  else if (d.redo) { const i = D.ideas?.find(x => x.id === Number(d.redo)); if (i) { S.past = false; S.idea = false; S.editing = i.id; paint(true); room.fill(i.text); } }
  else if (d.pick === 'idea') { S.idea = true; paint(true); room.fill(''); }
  // Back to the greeting and its two answers.
  else if ('repick' in d) { const h = hello(S.who); h.said = h.wrote = null; paint(true); }
  else if ('cancel' in d) { S.idea = false; S.editing = null; paint(true); }
  else if ('past' in d) { S.past = !S.past; paint(true); }
  else if (d.song) { yt?.playVideoAt?.(Number(d.song)); }
  else if (d.of) { S.forms[d.of] = d.sex; try { memo.setItem('forms', JSON.stringify(S.forms)); } catch { /* kept until the app closes */ } soft(() => paint(true)); }
  else if (d.toggle) { const t = find('tasks', d.toggle), on = !isOn(t); change('tasks', t, { wanted_enabled: on === t.enabled ? null : on }, on === t.enabled ? '원래대로 두었어요.' : `${on ? '켜기로' : '끄기로'} 적어 두었어요. Claude가 확인하면 반영돼요.`); }
  else if (d.fav) { const c = find('cards', d.fav); change('cards', c, { favorite: !c.favorite }); }
  else if (d.open) {
    e.preventDefault(); const c = find('cards', d.open);
    S.back = { tab: tab(), top: $('main').scrollTop, left: $('.left')?.scrollTop ?? 0 };
    location.hash = 'card/' + encodeURIComponent(c.id);
    if (!c.read_at) change('cards', c, { read_at: new Date().toISOString() });
  }
  // Straight to the screen it was opened from, by address: the music player can add steps of its own to the browser's
  // history, and going 'back' would then only undo one of those.
  else if ('back' in d) { location.replace('#' + (S.back?.tab ?? 'cards')); }
  else if (d.who) { if (d.who !== S.who) sparkle(); S.who = d.who; S.said = null; S.editing = null; try { memo.setItem('who', d.who); } catch { /* until closed */ } soft(() => paint(true)); }
  else if ('stay' in d) { S.said = speech(S.who).stay[1]; paint(true); }
  else if ('again' in d) { S.said = null; paint(true); }
  else if (d.go) { if (d.go === 'fav') { S.cardFilter = '찜'; go('cards'); } else go(d.go); }
  else if (d.project) { S.project = d.project; soft(() => paint(true)); }
  else if (d.filter) { S.cardFilter = d.filter; soft(() => paint(true)); }
  else if (d.month) { const [y, m] = S.month.split('-').map(Number); S.month = new Date(Date.UTC(y, m - 1 + Number(d.month), 1)).toISOString().slice(0, 7); S.day = S.month === dayKey(new Date()).slice(0, 7) ? dayKey(new Date()) : S.month + '-01'; soft(() => paint(true)); }
  else if (d.day) { S.day = d.day; soft(() => paint(true)); }
  else if (d.jump) { jump(d.jump); }
  else if (d.only) { const all = S.only.size === 4; if (all) S.only = new Set([d.only]); else { S.only.has(d.only) ? S.only.delete(d.only) : S.only.add(d.only); if (!S.only.size) S.only = new Set(IDS); } paint(true); }
  else if (d.ask) { S.ask = d.ask; soft(() => paint(true)); }
  else if (d.answer) { const q = openAsks().find(x => x.id === S.ask) ?? openAsks()[0]; change('questions', q, { answer: q.options[d.answer], note: $('#memo').value.trim() || null, answered_at: new Date().toISOString() }, '답을 저장했어요. Claude가 확인하면 반영돼요.'); }
  else if (d.undo) { S.ask = d.undo; change('questions', find('questions', d.undo), { answer: null, note: null, answered_at: null }); }
  else if (d.askof) { S.ask = openAsks().find(q => q.project === d.askof)?.id; go('asks'); }
  else if (d.cardsof) { S.cardFilter = d.cardsof; go('cards'); }
}
root.addEventListener('click', click);
root.addEventListener('change', e => { if ('meeting' in e.target.dataset) { S.meeting = e.target.value; paint(); } });
// Escape closes the list of past answers, wherever the focus is.
addEventListener('keydown', e => { if (e.key === 'Escape' && S.past) { S.past = false; paint(true); } });
addEventListener('hashchange', () => {
  S.past = false;
  if (!D) return;
  soft(() => {
    paint(); $('main').focus?.();
    // Back from a deck: return to the same place on the screen it was opened from.
    if (S.back && tab() === S.back.tab) { $('main').scrollTop = S.back.top; const l = $('.left'); if (l) l.scrollTop = S.back.left; S.back = null; place(); }
  });
});

const typing = () => document.activeElement?.id === 'memo' || !!$('#memo')?.value || inRoom() && room.busy();
async function refresh() { if (!D || document.hidden || typing()) return; try { D = await store.load(); paint(true); } catch { /* keep what is on screen */ } }
async function boot() {
  if (!await store.signedIn()) return login();
  try { D = await store.load(); } catch { root.innerHTML = '<main class="login"><p>자료를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.</p></main>'; return; }
  paint();
  let wait; store.onChange(() => { clearTimeout(wait); wait = setTimeout(refresh, 400); });
}
document.addEventListener('visibilitychange', refresh);
setInterval(refresh, 5 * 60e3);
boot().then(() => toast('체험판이에요. 여기서 적은 것은 저장되지 않아요.'));
