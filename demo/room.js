// The PC home: one themed room per character, day and night. It lives in its own shadow tree so that
// the room styles and the app styles cannot reach each other. app.js decides what is shown.
import { scene } from './fx.js';
import { ROOMS } from './rooms-data.js';
import { tok } from './sfx.js';

const file = p => new URL(p, import.meta.url).href;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
// On a phone the room is one scrolling column, with the character large at the top (room.css).
const phone = matchMedia('(max-width:760px)');

const ICON = {
  sun: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/></svg>',
  moon: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>',
  find: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  heart: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.4-7 10-7 10Z"/></svg>',
  play: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
  pause: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
};
// The one ornament each room has, beside the question.
const MARK = {
  alei: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 1.5h2V3h1.5v2H13v1.6c2.8.3 5 1.9 5 4.3 0 1.9-1.7 3.4-2.6 4.6l.9 3.5H7.7l.9-3.5C7.7 14.3 6 12.8 6 10.9c0-2.4 2.2-4 5-4.3V5H9.5V3H11zM6 19h12l1 3H5z"/></svg>',
  aran: '<svg viewBox="0 0 24 24" fill="currentColor">' + [0, 1, 2, 3, 4].map(k => `<path transform="rotate(${k * 72} 12 12)" d="M12 11.2C9.2 9.8 7.6 7.4 8.3 5.1c.5-1.7 2.4-2.3 3.7-1.1 1.3-1.2 3.2-.6 3.7 1.1.7 2.3-.9 4.7-3.7 6.1Z" opacity=".82"/>`).join('') + '<circle cx="12" cy="12" r="1.9" fill="#D9B46A"/></svg>',
  aris: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4C12 4 7 9 6 17l-2 4M6 17c6 0 10-2 11-6h-4M20 4c0 3-1 5.5-3 7"/></svg>',
  alex: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 3.5 20 2v14.2a3.3 3.3 0 1 1-2-3V6.2L11 7.2v11.5a3.3 3.3 0 1 1-2-3z"/></svg>',
};
// The phone keeps its menu folded behind this button.
export const burger = dot => `<button type="button" class="burger" data-menu aria-label="메뉴 펼치기" aria-expanded="false"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path class="shut" d="M4 7h16M4 12h16M4 17h16"/><path class="open" d="M6 6l12 12M18 6 6 18"/></svg>${dot ? '<i class="pip"></i>' : ''}</button>`;
export function menu(nav, open) {
  const b = nav?.querySelector('[data-menu]'); if (!b) return;
  nav.classList.toggle('open', open);
  b.setAttribute('aria-expanded', open); b.setAttribute('aria-label', open ? '메뉴 접기' : '메뉴 펼치기');
}
const norm = s => s.replace(/\s+/g, '').toLowerCase();

// Wraps the matching letters of a title in <mark>, ignoring spaces.
function marked(title, q) {
  const at = q ? norm(title).indexOf(q) : -1;
  if (at < 0) return [title];
  const pos = [...title].map((c, i) => [c, i]).filter(([c]) => !/\s/.test(c)).map(([, i]) => i);
  const a = pos[at], b = pos[at + q.length - 1] + 1;
  const m = document.createElement('mark'); m.textContent = title.slice(a, b);
  return [title.slice(0, a), m, title.slice(b)];
}

function parts(m) {
  const nav = m.nav.map(n => `<a class="item t-${n.id}${n.id === 'home' ? ' on' : ''}" href="#${n.id}"${n.id === 'home' ? ' aria-current="page"' : ''}><span>${n.label}</span>${n.n ? `<sup>${n.n}</sup>` : ''}</a>`).join('')
    + `<button type="button" class="mode" data-mode aria-label="${m.mode === 'dark' ? '낮' : '밤'}으로 바꾸기" title="${m.mode === 'dark' ? '낮' : '밤'}으로 바꾸기">${ICON[m.mode === 'dark' ? 'sun' : 'moon']}</button>`
    + burger(m.nav.some(n => n.n));

  const rows = m.tasks.map((t, i) => `<li class="${t.next ? 'next' : ''}"><i class="no">${String(i + 1).padStart(2, '0')}</i><time>${t.time}</time><b title="${esc(t.name)}">${esc(t.name)}</b>${t.note ? `<em>${t.note}</em>` : ''}${t.controllable
    ? `<button type="button" class="sw" data-toggle="${esc(t.id)}" aria-pressed="${t.on}" aria-label="${esc(t.name)} 켜기"></button>` : ''}</li>`).join('');
  const tasks = `<header><h1>${m.date.day} <small>${m.date.weekday}</small></h1></header><ul>${rows || '<li class="empty">켜져 있는 예약 작업이 없어요.</li>'}</ul>`;

  const inFilter = m.cards.filter(c => m.filter === '전체' || c.project === m.filter);
  const cover = c => `<figure class="cover"><a href="#card/${encodeURIComponent(c.id)}" data-open="${esc(c.id)}" aria-label="${esc(c.title)}${c.unread ? ', 안 읽음' : ''}"><img alt="" data-pic="${esc(c.cover)}"><figcaption>${esc(c.project)}</figcaption></a>`
    + `${c.unread ? '<i class="dot"></i>' : ''}<button type="button" class="fav" data-fav="${esc(c.id)}" aria-pressed="${c.fav}" aria-label="${esc(c.title)} 찜하기">${ICON.heart}</button></figure>`;
  const hit = c => `<li data-title="${esc(c.title)}"><a href="#card/${encodeURIComponent(c.id)}" data-open="${esc(c.id)}"><img alt="" data-pic="${esc(c.cover)}"><span><b>${esc(c.title)}</b><small>${esc(c.project)} · ${c.date}</small></span></a></li>`;
  const cards = `<div class="bar"><h2>카드뉴스</h2><div class="tabs">${m.filters.map(([v, label]) => `<button type="button" class="${v === m.filter ? 'on' : ''}" data-project="${esc(v)}">${esc(label)}</button>`).join('')}</div>
    <label class="find">${ICON.find}<input aria-label="카드뉴스 제목 검색" placeholder="제목 검색" autocomplete="off"><button type="button" class="clear" aria-label="검색 지우기" hidden>×</button></label></div>
    <div class="covers">${inFilter.slice(0, 3).map(cover).join('') || '<p class="empty">아직 카드뉴스가 없어요.</p>'}</div>
    <div class="result" hidden><ul>${inFilter.map(hit).join('')}</ul><p hidden>맞는 제목이 없어요</p></div>`;

  const u = m.music;
  const music = !u ? '' : `<span class="disc"></span><button type="button" class="song" data-music aria-expanded="${u.open}" title="${u.open ? '재생목록 접기' : '재생목록 펼치기'}"><b>${esc(u.title)}</b><small>${esc(u.sub)}</small></button>`
    + `<span class="eq">${[0, 1, 2, 3, 4].map(k => `<i style="animation-delay:-${(k * .23).toFixed(2)}s"></i>`).join('')}</span><button type="button" class="play" data-play aria-pressed="${u.playing}" aria-label="${u.playing ? '멈추기' : '재생'}">${ICON[u.playing ? 'pause' : 'play']}</button>`;

  const cast = m.cast.map(c => `<button type="button" class="face${c.who === m.who ? ' on' : ''}" data-who="${c.who}" aria-label="${c.name} 방" aria-pressed="${c.who === m.who}"><img alt="" data-pic="${c.pic}"></button>`).join('')
    + `<div class="sex" role="group" aria-label="${m.name} 성별">${[['f', '여'], ['m', '남']].map(([g, t]) => `<button type="button" class="${g === m.sex ? 'on' : ''}" data-of="${m.who}" data-sex="${g}" aria-pressed="${g === m.sex}">${t}</button>`).join('')}</div>`;

  const t = m.talk;
  const lower = t.kind === 'hello' ? `<div class="choose" role="group" aria-label="인사에 답하기">${t.buttons.map((b, i) => `<button type="button" class="go" data-hi="${i}">${esc(b)}</button>`).join('')}</div>`
    : t.kind === 'idea' ? `<form class="ask"><input class="answer" maxlength="1000" aria-label="아이디어 적기" placeholder="여기에 아이디어를 적어 주세요" autocomplete="off"><button class="go">남기기</button><button type="button" class="later" data-cancel>${t.editing ? '그대로 두기' : '돌아가기'}</button></form>`
    : `<div class="done${t.kind === 'reply' ? ' after' : ''}">${t.kind === 'done' ? `<q>${esc(t.answer)}</q>` : ''}<button type="button" class="edit" data-repick>다시 고르기</button><button type="button" class="edit" data-pick="idea">아이디어 적기</button></div>`;
  const talk = `<div class="speaker"><span class="mark">${MARK[m.who]}</span><strong>${m.name}</strong><button type="button" class="hist" data-past aria-expanded="${!!m.past}">지난 답 보기</button></div><div class="words"><p class="q" aria-live="polite">${esc(t.q)}</p>${lower}</div>`;

  const past = !m.past ? '' : `<header><h2>지난 답</h2><button type="button" class="x" data-past aria-label="지난 답 닫기">×</button></header>`
    + (m.past.length ? `<ul>${m.past.map(p => `<li><time>${p.date}</time><div><b class="${p.choice}">${esc(p.text)}</b>${p.q ? `<small>${esc(p.q)}</small>` : ''}${p.edit ? `<button type="button" class="edit" data-redo="${p.edit}">고쳐 쓰기</button>` : ''}</div></li>`).join('')}</ul>` : '<p>아직 적은 아이디어가 없어요.</p>');

  // Only the share of the budget, never an amount, on the first screen.
  const purse = '';

  return { nav, tasks, cards, music, cast, talk, past, purse, fail: esc(m.fail) };
}

export function createRoom({ picture, onClick, onAnswer, onLayout }) {
  const host = document.createElement('div');
  host.className = 'room-host';
  const sr = host.attachShadow({ mode: 'open' });
  sr.innerHTML = `<link rel="stylesheet" href="${file('room.css')}"><div class="view"><div class="stage"><div class="rm">
    <div class="scenes"></div>
    <nav class="p" data-part="nav" aria-label="화면"></nav>
    <section class="tasks p" data-part="tasks" aria-label="예약 작업 목록"></section>
    <section class="cards p" data-part="cards"></section>
    <div class="music p" data-part="music"></div>
    <div class="pop p" hidden><div class="slot"></div><div class="np" aria-label="재생목록"></div></div>
    <div class="cast p" data-part="cast" role="group" aria-label="방 고르기"></div>
    <section class="talk p" data-part="talk"></section>
    <section class="past p" data-part="past" aria-label="지난 답" hidden></section>
    <div class="purse p" data-part="purse" hidden></div>
    <p class="fail p" data-part="fail" role="status"></p>
  </div></div></div>`;
  const $ = s => sr.querySelector(s);
  const view = $('.view'), stage = $('.stage'), rm = $('.rm'), scenes = $('.scenes');
  const link = sr.querySelector('link');
  link.onload = link.onerror = () => { view.classList.add('ready'); fit(); };

  const fit = () => {
    const W = host.clientWidth, H = host.clientHeight; if (!W || !H) return;
    view.classList.toggle('phone', phone.matches);
    if (phone.matches) {
      const hero = Math.round(Math.min(W * 1.14, 480, screen.height * .55)), k = Math.max(W / 1360, hero / 850);
      Object.assign(stage.style, { width: '100%', height: '100%', transform: 'none' });
      for (const [name, v] of [['--s', 1], ['--hero', hero + 'px'], ['--k', k], ['--fx', (W - 1360 * k) / 2 + 'px'], ['--fy', (hero - 850 * k) / 2 + 'px']]) stage.style.setProperty(name, v);
      rm.style.removeProperty('--cfit');
      onLayout?.();
      return;
    }
    const s = Math.min(W / 1360, H / 850), w = W / s, h = H / s, k = Math.max(w / 1360, h / 850);
    Object.assign(stage.style, { width: w + 'px', height: h + 'px', transform: `scale(${s})` });
    for (const [name, v] of [['--s', s], ['--k', k], ['--fx', (w - 1360 * k) / 2 + 'px'], ['--fy', (h - 850 * k) / 2 + 'px']]) stage.style.setProperty(name, v);
    onLayout?.();
    clearance();
  };
  // How much the covers must shrink to stay clear of the open song tray.
  const clearance = () => {
    const box = sr.querySelector('.covers'), pop = sr.querySelector('.pop'); if (!box || !pop || phone.matches) return;
    const s = parseFloat(stage.style.getPropertyValue('--s')) || 1;
    const top = box.offsetParent ? box.offsetParent.offsetTop + box.offsetTop : 0;
    const free = rm.clientHeight - 8 - Math.max(214, 214 / s) - 12 - top;
    rm.style.setProperty('--cfit', Math.min(1, Math.max(.6, free / box.offsetHeight)).toFixed(3));
  };
  new ResizeObserver(fit).observe(host);
  // The player sits above the page, so it has to follow the phone's scrolling.
  stage.addEventListener('scroll', () => onLayout?.(), { passive: true });

  // ----- the scene behind the menus: background, moving effects, portrait -----
  let now = null, looping = false;
  const show = (who, mode, sex) => {
    const key = `${who}-${mode}`;
    if (now?.dataset.key !== key) {
      const old = now, cfg = ROOMS[key], [x, y, z] = cfg.world;
      const el = document.createElement('div');
      el.className = 'scene'; el.dataset.key = key;
      el.innerHTML = `<div class="frame"><div class="world" style="transform:translate(${x}px,${y}px) scale(${z})"><img class="bg" alt="" src="${file(`rooms/bg_${key}.webp`)}"><canvas class="mul" width="1376" height="768"></canvas><canvas class="scrn" width="1376" height="768"></canvas></div><canvas class="back" width="1360" height="850"></canvas></div>
        <div class="who"><div class="in"><img class="portrait" alt="" hidden></div></div>`;
      scenes.append(el);
      view.style.setProperty('--bg', `url("${file(`rooms/bg_${key}.webp`)}")`);
      el.draw = scene(el, cfg.fx);
      now = el;
      // Fade in once the background is there, so a half-loaded room never flashes.
      let shown = false;
      const reveal = () => { if (shown) return; shown = true; el.classList.add('show'); setTimeout(() => { for (const c of [...scenes.children]) if (c !== now) c.remove(); }, 1000); };
      el.querySelector('.bg').decode().then(reveal, reveal); setTimeout(reveal, 1500);
      old?.classList.add('leaving');
      if (still) el.draw(20);
    }
    const img = now.querySelector('.portrait'), path = `img/room_${key}_${sex}_${sex === 'm' && /^(alei|aran)-/.test(key) ? 'v3' : 'v2'}.webp`;   // new name whenever a cut-out changes: the bucket is never overwritten
    if (img.dataset.pic !== path) {
      img.dataset.pic = path;
      picture(path).then(src => { if (img.dataset.pic === path) { img.src = src; img.hidden = false; } }).catch(() => { delete img.dataset.pic; });
    }
    run();
  };
  const draw = ms => {
    if (!host.isConnected) { looping = false; return; }
    for (const el of scenes.children) el.draw?.(ms / 1000 + 20);
    requestAnimationFrame(draw);
  };
  const run = () => { if (!still && !looping) { looping = true; requestAnimationFrame(draw); } };

  // ----- card news search: filters what is already there, so typing is never interrupted -----
  let query = '';
  const search = () => {
    const box = $('.cards'), q = norm(query), input = box.querySelector('input'); if (!input) return;
    if (input.value !== query) input.value = query;
    box.classList.toggle('searching', !!q);
    box.querySelector('.clear').hidden = !q;
    box.querySelector('.covers').hidden = !!q;
    box.querySelector('.result').hidden = !q;
    let n = 0;
    for (const li of box.querySelectorAll('.result li')) {
      li.hidden = !norm(li.dataset.title).includes(q);
      n += !li.hidden;
      li.querySelector('b').replaceChildren(...marked(li.dataset.title, q));
    }
    box.querySelector('.result p').hidden = n > 0;
  };

  // ----- menus: only the parts that changed are drawn again -----
  const drawn = {};
  // New words fade in. On a phone the box keeps one height for a greeting or a reply (room.css), and
  // grows or settles back smoothly around the idea box.
  let said = '', room = '';
  const settle = (box, from) => {
    const words = box.querySelector('.words'); if (!words) return;
    const now = words.querySelector('.q').textContent, changed = said && now !== said;
    said = now;
    if (!changed || still) return;
    words.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: 'ease-out' });
    const to = box.offsetHeight;
    if (phone.matches && from && Math.abs(to - from) > 1) box.animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: 300, easing: 'ease' });
  };
  const patch = (name, html) => {
    if (drawn[name] === html) return;
    drawn[name] = html;
    const el = $(`[data-part=${name}]`);
    const at = sr.activeElement, focus = at && el.contains(at) && at.tagName === 'INPUT' ? [at.className, at.selectionStart] : null;
    const typed = name === 'talk' ? el.querySelector('.answer')?.value : null;
    const from = name === 'talk' ? el.offsetHeight : 0;
    el.innerHTML = html;
    el.hidden = !html;
    el.querySelectorAll('[data-pic]').forEach(img => picture(img.dataset.pic).then(src => { img.src = src; }).catch(() => {}));
    if (typed) { const i = el.querySelector('.answer'); if (i) i.value = typed; }
    if (name === 'cards') search();
    if (name === 'talk') settle(el, from);
    if (focus) { const i = el.querySelector(focus[0] ? '.' + focus[0] : 'input'); i?.focus(); i?.setSelectionRange(focus[1], focus[1]); }
  };

  // On the phone the menu and the room picker stay folded until they are touched.
  const folds = e => {
    if (!phone.matches) return false;
    const cast = $('.cast'), nav = $('nav');
    if (e.target.closest('[data-menu]')) { tok(); menu(nav, !nav.classList.contains('open')); cast.classList.remove('open'); onLayout?.(); return true; }
    if (nav.classList.contains('open')) { menu(nav, false); onLayout?.(); }
    if (!e.target.closest('.cast')) cast.classList.remove('open');
    else if (!cast.classList.contains('open')) { tok(); cast.classList.add('open'); return true; }
    else if (e.target.closest('button')) cast.classList.remove('open');
    return false;
  };

  sr.addEventListener('click', e => {
    if (folds(e)) return;
    if (e.target.closest('.clear')) { e.preventDefault(); tok(); query = ''; search(); return; }
    onClick(e);
  });
  sr.addEventListener('input', e => { if (e.target.closest('.find')) { query = e.target.value; search(); } });
  sr.addEventListener('keydown', e => { if (e.key === 'Escape' && e.target.closest('.find')) { query = ''; search(); } });
  sr.addEventListener('submit', e => {
    e.preventDefault();
    const input = $('.answer'), text = input.value.trim();
    if (!text) return input.focus();
    input.value = ''; input.blur();
    onAnswer(text);
  });

  // ----- the player tray: slides in from the left and pushes the question box aside -----
  let open = false, shut = 0;
  const follow = () => { const end = performance.now() + 700; const step = () => { onLayout?.(); if (performance.now() < end) requestAnimationFrame(step); }; step(); };
  const tray = on => {
    if (on === open) return;
    open = on; clearTimeout(shut);
    const pop = $('.pop');
    if (on) {
      pop.hidden = false; void pop.offsetWidth; rm.classList.add('tray');
      if (phone.matches) pop.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
    }
    else { rm.classList.remove('tray'); shut = setTimeout(() => { pop.hidden = true; onLayout?.(); }, still ? 0 : 630); }
    follow();
  };

  return {
    host, sr,
    update(m) {
      rm.className = `rm r-${m.who} ${m.mode}${open ? ' tray' : ''}`;
      if (room !== m.who) { room = m.who; said = ''; }
      const html = parts(m);
      for (const name in html) patch(name, html[name]);
      $('.music').classList.toggle('playing', !!m.music?.playing);
      clearance();
      tray(!!m.music?.open);
      show(m.who, m.mode, m.sex);
    },
    // Puts a saved answer back into the box, for 고쳐 쓰기.
    fill(text) { const i = $('.answer'); if (i) { i.value = text; i.focus(); } },
    busy: () => sr.activeElement?.tagName === 'INPUT' || !!$('.answer')?.value,
  };
}
