/* ============================================================
   铁记 · 健身训练记录
   纯前端单页应用，无任何依赖；数据保存在本机 localStorage。
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- 工具 ---------------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const pad = n => String(n).padStart(2, '0');
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  const LB = 2.2046226218;

  function dstr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayStr() { return dstr(new Date()); }
  function parseDate(s) { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(s, n) { const d = parseDate(s); d.setDate(d.getDate() + n); return dstr(d); }
  const WEEK = '日一二三四五六';
  function weekdayCN(s) { return '周' + WEEK[parseDate(s).getDay()]; }
  function fmtMD(s) { const d = parseDate(s); return (d.getMonth() + 1) + '月' + d.getDate() + '日'; }
  function fmtMDShort(s) { const d = parseDate(s); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function relDate(s) {
    const t = parseDate(todayStr()).getTime();
    const d = parseDate(s).getTime();
    const diff = Math.round((t - d) / 86400000);
    if (diff === 0) return '今天';
    if (diff === 1) return '昨天';
    if (diff === 2) return '前天';
    if (diff > 2 && diff < 30) return diff + '天前';
    return fmtMD(s);
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function trimNum(n) {
    if (!isFinite(n)) return '0';
    const r = Math.round(n * 10) / 10;
    return Number.isInteger(r) ? String(r) : r.toFixed(1);
  }
  function compact(n) {
    if (n >= 100000) return trimNum(n / 10000) + '万';
    if (n >= 10000) return (Math.round(n / 1000) / 10) + '万';
    return trimNum(n);
  }
  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  /* ---------------- 默认动作库 ---------------- */
  const GROUPS = ['胸', '背', '腿', '肩', '手臂', '核心', '有氧'];
  const DEF_EX = [
    ['bench', '杠铃卧推', '胸'], ['incline', '上斜卧推', '胸'], ['dbpress', '哑铃卧推', '胸'],
    ['fly', '蝴蝶机夹胸', '胸'], ['dip', '双杠臂屈伸', '胸'], ['pushup', '俯卧撑', '胸'],
    ['deadlift', '硬拉', '背'], ['pullup', '引体向上', '背'], ['pulldown', '高位下拉', '背'],
    ['row', '杠铃划船', '背'], ['seatedrow', '坐姿划船', '背'], ['facepull', '面拉', '背'],
    ['squat', '深蹲', '腿'], ['legpress', '腿举', '腿'], ['rdl', '罗马尼亚硬拉', '腿'],
    ['legcurl', '腿弯举', '腿'], ['legext', '腿屈伸', '腿'], ['calf', '站姿提踵', '腿'],
    ['bss', '保加利亚分腿蹲', '腿'],
    ['ohp', '站姿杠铃推举', '肩'], ['dbohp', '哑铃推举', '肩'], ['latraise', '侧平举', '肩'],
    ['frontraise', '前平举', '肩'], ['rearfly', '反向飞鸟', '肩'],
    ['curl', '杠铃弯举', '手臂'], ['dbcurl', '哑铃弯举', '手臂'], ['pushdown', '绳索下压', '手臂'],
    ['cgbp', '窄距卧推', '手臂'], ['hammer', '锤式弯举', '手臂'],
    ['crunch', '卷腹', '核心'], ['legraise', '悬垂举腿', '核心'], ['plank', '平板支撑', '核心'],
    ['run', '跑步', '有氧'], ['bike', '动感单车', '有氧'], ['elliptical', '椭圆机', '有氧']
  ];

  function seedDB() {
    return {
      v: 1,
      settings: { unit: 'kg', hidden: [] },
      exercises: DEF_EX.map((x, i) => ({ id: x[0], name: x[1], group: x[2], custom: false, sort: i })),
      sessions: []
    };
  }

  /* ---------------- 数据存取 ---------------- */
  const KEY = 'tieji.v1';
  let db;
  try {
    const raw = localStorage.getItem(KEY);
    db = raw ? JSON.parse(raw) : null;
  } catch (e) { db = null; }
  if (!db || !Array.isArray(db.sessions) || !Array.isArray(db.exercises)) db = seedDB();
  db.settings = Object.assign({ unit: 'kg', hidden: [] }, db.settings || {});
  if (!Array.isArray(db.settings.hidden)) db.settings.hidden = [];

  let saveWarned = false;
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch (e) {
      if (!saveWarned) { saveWarned = true; toast('本机存储空间不可用，数据可能无法保存'); }
    }
  }

  const unit = () => db.settings.unit === 'lb' ? 'lb' : 'kg';
  const dispW = kg => unit() === 'lb' ? kg * LB : kg;
  const toKg = v => unit() === 'lb' ? v / LB : v;
  const fmtW = kg => trimNum(dispW(kg));
  const fmtSet = (w, r) => (w > 0 ? fmtW(w) + unit() + ' × ' + r : '自重 × ' + r);
  const fmtSetLong = (w, r) => (w > 0 ? fmtW(w) + ' ' + unit() + ' × ' + r + ' 次' : '自重 × ' + r + ' 次');

  const exById = id => db.exercises.find(e => e.id === id) || null;
  const sessionFor = date => db.sessions.find(s => s.date === date) || null;
  const hiddenIds = () => new Set(db.settings.hidden);

  function ensureSession(date) {
    let s = sessionFor(date);
    if (!s) { s = { id: uid(), date: date, exercises: [] }; db.sessions.push(s); }
    return s;
  }
  function bestOf(sets) {
    let b = null;
    sets.forEach(s => { if (!b || s.w > b.w || (s.w === b.w && s.r > b.r)) b = s; });
    return b;
  }
  function sessionTotals(s) {
    let sets = 0, vol = 0;
    s.exercises.forEach(e => e.sets.forEach(st => { sets++; vol += (st.w || 0) * st.r; }));
    return { ex: s.exercises.length, sets: sets, vol: vol };
  }
  function sessionVolume(s) {
    let v = 0;
    s.exercises.forEach(e => e.sets.forEach(st => { v += (st.w || 0) * st.r; }));
    return v;
  }
  function lastSessionBefore(date) {
    const list = db.sessions.filter(s => s.date < date && s.exercises.some(e => e.sets.length));
    list.sort((a, b) => b.date.localeCompare(a.date));
    return list[0] || null;
  }
  function lastSetInfo(exId, beforeDate) {
    const list = db.sessions.filter(s => s.date < beforeDate).sort((a, b) => b.date.localeCompare(a.date));
    for (const s of list) {
      const e = s.exercises.find(x => x.exId === exId);
      if (e && e.sets.length) {
        return { date: s.date, best: bestOf(e.sets), last: e.sets[e.sets.length - 1] };
      }
    }
    return null;
  }

  /* 某个动作逐日数据 */
  function exStats(exId) {
    const days = [];
    db.sessions.forEach(s => {
      const e = s.exercises.find(x => x.exId === exId);
      if (!e || !e.sets.length) return;
      let bw = 0, br = 0, be = 0, vol = 0, maxR = 0;
      e.sets.forEach(st => {
        const w = st.w || 0;
        vol += w * st.r;
        if (w > bw || (w === bw && st.r > br)) { bw = w; br = st.r; }
        if (w > 0) be = Math.max(be, w * (1 + st.r / 30));
        if (st.r > maxR) maxR = st.r;
      });
      days.push({ date: s.date, bestW: bw, bestR: br, e1rm: be, vol: vol, sets: e.sets.length, maxR: maxR });
    });
    days.sort((a, b) => a.date.localeCompare(b.date));
    return days;
  }
  function allSetRecords(exId) {
    const out = [];
    db.sessions.forEach(s => {
      const e = s.exercises.find(x => x.exId === exId);
      if (!e) return;
      e.sets.forEach(st => out.push({ date: s.date, w: st.w || 0, r: st.r }));
    });
    return out;
  }
  function trainedExercises() {
    const map = new Map();
    db.sessions.forEach(s => {
      s.exercises.forEach(e => {
        if (!e.sets.length) return;
        const cur = map.get(e.exId) || { last: '', count: 0, best: 0 };
        if (s.date > cur.last) cur.last = s.date;
        cur.count++;
        e.sets.forEach(st => { if ((st.w || 0) > cur.best) cur.best = st.w || 0; });
        map.set(e.exId, cur);
      });
    });
    return map;
  }
  function weekStartStr() {
    const d = new Date();
    const dow = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - dow);
    return dstr(d);
  }

  /* ---------------- 全局界面状态 ---------------- */
  const ui = {
    tab: 'log',
    date: todayStr(),
    calMonth: todayStr().slice(0, 7),
    detail: { exId: null, metric: 'weight', range: 'all' }
  };

  /* ---------------- 外壳 ---------------- */
  function render() {
    renderTopbar();
    const v = $('#view');
    let html = '';
    if (ui.tab === 'log') html = viewLog();
    else if (ui.tab === 'history') html = viewHistory();
    else if (ui.tab === 'progress') html = viewProgress();
    else html = viewMe();
    v.innerHTML = html;
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === ui.tab));
    window.scrollTo(0, 0);
  }

  function renderTopbar() {
    const titles = {
      log: ['训练', '记录每一组的重量与次数'],
      history: ['历史', '按日期回看每一次训练'],
      progress: ['进步', '看见自己一点点变强'],
      me: ['我的', '设置与数据管理']
    };
    const t = titles[ui.tab];
    let dateNav = '';
    if (ui.tab === 'log') {
      const isToday = ui.date === todayStr();
      dateNav = `
      <div class="date-nav">
        <button class="nav-btn" data-act="day-prev" aria-label="前一天">‹</button>
        <label class="date-field">
          <span class="d-text">${fmtMD(ui.date)}</span>
          <span class="d-week">${weekdayCN(ui.date)}</span>
          ${isToday ? '' : '<span class="d-today" data-act="day-today">今天</span>'}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3.5v3M16 3.5v3M3.5 10h17"/></svg>
          <input type="date" id="dateInput" value="${ui.date}" aria-label="选择日期">
        </label>
        <button class="nav-btn" data-act="day-next" aria-label="后一天">›</button>
      </div>`;
    }
    $('#topbar').innerHTML = `
      <div class="tb-title">
        <div>
          <h1>${t[0]}</h1>
          <div class="sub">${t[1]}</div>
        </div>
      </div>${dateNav}`;
  }

  /* ---------------- 训练页 ---------------- */
  function viewLog() {
    const s = sessionFor(ui.date);
    const has = s && s.exercises.length > 0;
    let h = '';
    if (has) {
      const tot = sessionTotals(s);
      h += `<div class="overview">
        <div class="ov-item"><div class="k">动作</div><div class="v num">${tot.ex}<small>个</small></div></div>
        <div class="ov-item"><div class="k">组数</div><div class="v num">${tot.sets}<small>组</small></div></div>
        <div class="ov-item"><div class="k">总容量</div><div class="v num">${compact(dispW(tot.vol))}<small>${unit()}</small></div></div>
      </div>`;
    }
    h += `<div class="section-title"><span>${ui.date === todayStr() ? '今日动作' : '当日动作'}</span>
      <span>${has ? s.exercises.length + ' 个动作' : ''}</span></div>`;

    if (!has) {
      const prev = lastSessionBefore(ui.date);
      h += `<div class="empty">
        <span class="emoji">🏋️</span>
        <h3>${ui.date === todayStr() ? '今天还没有训练记录' : '这一天还没有记录'}</h3>
        <p>记录每个动作的重量和组数，<br>你的进步曲线从第一组开始。</p>
        <button class="btn btn-primary" data-act="add-exercise">＋ 添加动作</button>
        ${prev ? `<button class="btn btn-ghost btn-block" style="margin-top:10px" data-act="copy-last" data-date="${prev.date}">沿用上次训练（${fmtMD(prev.date)}）</button>` : ''}
      </div>
      <div class="note-card" style="margin-top:12px">
        <b>怎么用：</b>添加动作 → 填重量和次数 → 点“添加一组”。下一组会自动带上上一组的重量，改个次数就行。点某一组可以随时修改。
      </div>`;
    } else {
      s.exercises.forEach(e => { h += exCard(e, ui.date); });
    }
    h += `<button class="fab" data-act="add-exercise">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>添加动作
    </button>`;
    return h;
  }

  function exCard(e, date) {
    const ex = exById(e.exId) || { name: '未知动作', group: '其他' };
    const last = lastSetInfo(e.exId, date);
    let meta = ex.group;
    if (last) meta += ' · 上次 ' + fmtSet(last.best.w, last.best.r) + ' · ' + relDate(last.date);
    let rows = '';
    e.sets.forEach((st, i) => {
      const vol = (st.w || 0) * st.r;
      rows += `<button class="set-row" data-act="edit-set" data-ex="${e.exId}" data-idx="${i}">
        <span class="set-idx">${i + 1}</span>
        <span class="set-val">${st.w > 0
          ? `<b class="num">${fmtW(st.w)}</b><span class="x">${unit()} ×</span><b class="r num">${st.r}</b><span class="x">次</span>`
          : `<b class="num" style="font-size:14px">自重</b><span class="x">×</span><b class="r num">${st.r}</b><span class="x">次</span>`}
        </span>
        <span class="set-vol">${vol > 0 ? compact(dispW(vol)) + ' ' + unit() : ''}</span>
        <span class="edit">›</span>
      </button>`;
    });
    if (!e.sets.length) rows = '<div class="set-vol" style="padding:6px 4px">还没有组数，点下面添加</div>';
    return `<section class="card ex-card anim">
      <div class="ex-head">
        <div class="ex-avatar">${esc(ex.group.slice(0, 1))}</div>
        <div style="min-width:0">
          <div class="ex-name">${esc(ex.name)}</div>
          <div class="ex-meta">${esc(meta)}</div>
        </div>
        <button class="ex-menu" data-act="del-ex" data-ex="${e.exId}" aria-label="移除动作">✕</button>
      </div>
      ${rows}
      <button class="add-set-row" data-act="add-set" data-ex="${e.exId}">＋ 添加一组</button>
    </section>`;
  }

  /* ---------------- 历史页 ---------------- */
  function viewHistory() {
    return calHTML() + dayPanelHTML() + recentHTML();
  }

  function calHTML() {
    const [y, m] = ui.calMonth.split('-').map(Number);
    const firstDow = (new Date(y, m - 1, 1).getDay() + 6) % 7; // 周一=0
    const daysInMonth = new Date(y, m, 0).getDate();
    const prevDays = new Date(y, m - 1, 0).getDate();
    const total = Math.ceil((firstDow + daysInMonth) / 7) * 7;
    const dateSet = new Set(db.sessions.filter(s => s.exercises.some(e => e.sets.length)).map(s => s.date));
    const today = todayStr();
    let cells = '';
    for (let i = 0; i < total; i++) {
      const dayNum = i - firstDow + 1;
      let ds, inMonth = true;
      if (dayNum < 1) { ds = dstr(new Date(y, m - 2, prevDays + dayNum)); inMonth = false; }
      else if (dayNum > daysInMonth) { ds = dstr(new Date(y, m, dayNum - daysInMonth)); inMonth = false; }
      else ds = dstr(new Date(y, m - 1, dayNum));
      const cls = ['cal-day'];
      if (!inMonth) cls.push('out');
      if (ds === today) cls.push('today');
      if (ds === ui.date) cls.push('sel');
      if (dateSet.has(ds)) cls.push('has');
      cells += `<button class="${cls.join(' ')}" data-act="cal-day" data-date="${ds}"><span class="n">${parseDate(ds).getDate()}</span>${dateSet.has(ds) ? '<span class="dot"></span>' : ''}</button>`;
    }
    return `<section class="card cal">
      <div class="cal-head">
        <div class="m">${y}年${m}月</div>
        <div class="navs">
          <button class="cal-nav" data-act="cal-prev" aria-label="上个月">‹</button>
          <button class="cal-nav" data-act="cal-next" aria-label="下个月">›</button>
        </div>
      </div>
      <div class="cal-week"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div>
      <div class="cal-grid">${cells}</div>
    </section>`;
  }

  function dayPanelHTML() {
    const s = sessionFor(ui.date);
    const has = s && s.exercises.length;
    let inner = '';
    if (has) {
      let rows = '';
      s.exercises.forEach(e => {
        const ex = exById(e.exId) || { name: '未知动作', group: '' };
        const b = bestOf(e.sets);
        rows += `<div class="list-item" style="padding:10px 2px">
          <div class="ex-avatar" style="width:32px;height:32px;flex:0 0 32px;border-radius:9px;font-size:12px">${esc((ex.group || '?').slice(0, 1))}</div>
          <div class="t"><div class="a">${esc(ex.name)}</div><div class="b">${e.sets.length} 组${b ? ' · 最佳 ' + fmtSet(b.w, b.r) : ''}</div></div>
          <div class="hist-vol">${compact(dispW(e.sets.reduce((a, x) => a + (x.w || 0) * x.r, 0)))}<small> ${unit()}</small></div>
        </div>`;
      });
      inner = `<div class="dd-head"><span class="t">${fmtMD(ui.date)} ${weekdayCN(ui.date)}</span><span class="v">总容量 ${compact(dispW(sessionTotals(s).vol))} ${unit()}</span></div>${rows}
        <button class="btn btn-ghost btn-block btn-sm" style="margin-top:8px" data-act="goto-log">查看 / 编辑</button>`;
    } else {
      inner = `<div class="dd-head"><span class="t">${fmtMD(ui.date)} ${weekdayCN(ui.date)}</span></div>
        <div style="color:var(--muted);font-size:13px;padding:6px 0 12px">这一天没有训练记录</div>
        <button class="btn btn-primary btn-block" data-act="goto-log">去记录这一天</button>`;
    }
    return `<div class="section-title" style="margin-top:14px"><span>当日明细</span></div><section class="card day-detail">${inner}</section>`;
  }

  function recentHTML() {
    const list = db.sessions.filter(s => s.exercises.some(e => e.sets.length)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
    if (!list.length) return '';
    let rows = '';
    list.forEach(s => {
      const names = s.exercises.map(e => (exById(e.exId) || {}).name).filter(Boolean);
      const label = names.slice(0, 3).join('、') + (names.length > 3 ? ' 等' + names.length + '个' : '');
      const tot = sessionTotals(s);
      const d = parseDate(s.date);
      rows += `<button class="hist-item" data-act="cal-day" data-date="${s.date}">
        <div class="hist-date"><div class="d">${d.getDate()}</div><div class="m">${d.getMonth() + 1}月</div></div>
        <div class="hist-main"><div class="names">${esc(label)}</div><div class="meta">${relDate(s.date)} · ${tot.sets} 组</div></div>
        <div class="hist-vol">${compact(dispW(tot.vol))}<small> ${unit()}</small></div>
      </button>`;
    });
    return `<div class="section-title" style="margin-top:14px"><span>最近训练</span></div><section class="card">${rows}</section>`;
  }

  /* ---------------- 进步页 ---------------- */
  function viewProgress() {
    const wk = weekStartStr();
    const wkSessions = db.sessions.filter(s => s.date >= wk && s.exercises.some(e => e.sets.length));
    const wkVol = wkSessions.reduce((a, s) => a + sessionVolume(s), 0);
    const trained = trainedExercises();
    const totalSessions = db.sessions.filter(s => s.exercises.some(e => e.sets.length)).length;
    const totalVol = db.sessions.reduce((a, s) => a + sessionVolume(s), 0);

    let h = `<div class="stat-grid">
      <div class="stat-box"><div class="k">本周训练</div><div class="v num">${wkSessions.length}<small>次</small></div></div>
      <div class="stat-box"><div class="k">本周容量</div><div class="v num">${compact(dispW(wkVol))}<small>${unit()}</small></div></div>
      <div class="stat-box"><div class="k">累计训练</div><div class="v num">${totalSessions}<small>次</small></div></div>
      <div class="stat-box"><div class="k">累计容量</div><div class="v num">${compact(dispW(totalVol))}<small>${unit()}</small></div></div>
    </div>`;

    const rows = [];
    trained.forEach((info, exId) => {
      const ex = exById(exId);
      if (!ex) return;
      const days = exStats(exId);
      if (!days.length) return;
      const bodyweight = !days.some(d => d.bestW > 0);
      const metric = bodyweight ? (d => d.bestR) : (d => d.bestW);
      const vals = days.map(metric);
      const last = vals[vals.length - 1];
      const prev = vals.length > 1 ? vals[vals.length - 2] : null;
      const delta = prev == null ? null : last - prev;
      let dcls = 'flat', dtxt = '首次记录';
      if (delta != null) {
        if (delta > 0) { dcls = 'up'; dtxt = '↑ ' + trimNum(Math.abs(bodyweight ? delta : dispW(delta))); }
        else if (delta < 0) { dcls = 'down'; dtxt = '↓ ' + trimNum(Math.abs(bodyweight ? delta : dispW(delta))); }
        else { dcls = 'flat'; dtxt = '持平'; }
      }
      rows.push({
        ex, days, bodyweight, last, dcls, dtxt,
        spark: vals.length > 1 ? sparkline(vals) : '',
        rel: relDate(info.last),
        unitTxt: bodyweight ? '次' : unit()
      });
    });
    rows.sort((a, b) => b.days[b.days.length - 1].date.localeCompare(a.days[a.days.length - 1].date));

    if (!rows.length) {
      h += `<div class="empty" style="margin-top:14px">
        <span class="emoji">📈</span>
        <h3>还没有可以分析的记录</h3>
        <p>记录同一动作几次之后，<br>这里会画出你的重量变化曲线。</p>
        <button class="btn btn-primary" data-act="goto-log">去记录训练</button>
      </div>`;
      return h;
    }

    h += `<div class="section-title"><span>动作趋势</span><span>${rows.length} 个动作</span></div>
      <section class="card">`;
    rows.forEach(r => {
      h += `<button class="prog-row" data-act="open-ex" data-id="${r.ex.id}">
        <div class="prog-main">
          <div class="n">${esc(r.ex.name)}</div>
          <div class="m">${r.rel} · 共 ${r.days.length} 次 · 最佳 ${r.bodyweight ? Math.max(...r.days.map(d => d.bestR)) + ' 次' : fmtW(Math.max(...r.days.map(d => d.bestW))) + unit()}</div>
        </div>
        ${r.spark}
        <div class="prog-val">
          <div class="v num">${r.bodyweight ? r.last : fmtW(r.last)}<small>${r.unitTxt}</small></div>
          <span class="delta ${r.dcls}">${r.dtxt}</span>
        </div>
      </button>`;
    });
    h += `</section><p style="color:var(--muted-2);font-size:11.5px;text-align:center;margin-top:14px">点击任意动作查看详细曲线</p>`;
    return h;
  }

  function sparkline(vals) {
    const W = 70, H = 26;
    const min = Math.min(...vals), max = Math.max(...vals);
    const span = max - min || 1;
    const pts = vals.map((v, i) => {
      const x = vals.length === 1 ? W / 2 : 4 + i * (W - 8) / (vals.length - 1);
      const y = H - 4 - (v - min) / span * (H - 8);
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    const color = vals[vals.length - 1] >= vals[0] ? 'var(--good)' : 'var(--bad)';
    const lastPt = pts[pts.length - 1].split(',');
    return `<svg class="prog-spark" viewBox="0 0 ${W} ${H}"><polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/><circle cx="${lastPt[0]}" cy="${lastPt[1]}" r="2.2" fill="${color}"/></svg>`;
  }

  /* ---------------- 我的 ---------------- */
  function viewMe() {
    const trained = trainedExercises();
    const totalSessions = db.sessions.filter(s => s.exercises.some(e => e.sets.length)).length;
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    const ic = {
      scale: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v3M12 18v3M5 12H2M22 12h-3"/><circle cx="12" cy="12" r="7.5"/><path d="M12 8.5V12l2.5 1.5"/></svg>',
      lib: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5h16M4 12h16M4 17.5h10"/></svg>',
      down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v12M7 11l5 5 5-5M4.5 20.5h15"/></svg>',
      up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5v-12M7 13l5-5 5 5M4.5 3.5h15"/></svg>',
      trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5h16M9 6.5V4h6v2.5M6.5 6.5l1 14h9l1-14"/></svg>'
    };
    return `
    <div class="card profile">
      <div class="avatar">铁</div>
      <div>
        <div class="name">健身记录者</div>
        <div class="sub">已训练 ${totalSessions} 次 · ${trained.size} 个动作有记录</div>
      </div>
    </div>

    <div class="section-title"><span>训练设置</span></div>
    <div class="card list">
      <div class="list-item">
        <div class="ic">${ic.scale}</div>
        <div class="t"><div class="a">重量单位</div><div class="b">切换后历史数据自动换算</div></div>
        <div class="seg">
          <button class="${unit() === 'kg' ? 'on' : ''}" data-act="set-unit" data-u="kg">kg</button>
          <button class="${unit() === 'lb' ? 'on' : ''}" data-act="set-unit" data-u="lb">lb</button>
        </div>
      </div>
      <button class="list-item" data-act="open-exlib">
        <div class="ic">${ic.lib}</div>
        <div class="t"><div class="a">动作库管理</div><div class="b">${db.exercises.length} 个动作 · 隐藏或新增</div></div>
        <span class="chev">›</span>
      </button>
    </div>

    <div class="section-title"><span>数据</span></div>
    <div class="card list">
      <button class="list-item" data-act="export">
        <div class="ic">${ic.down}</div>
        <div class="t"><div class="a">导出备份</div><div class="b">保存为 JSON 文件，换手机不丢</div></div>
        <span class="chev">›</span>
      </button>
      <button class="list-item" data-act="import">
        <div class="ic">${ic.up}</div>
        <div class="t"><div class="a">导入备份</div><div class="b">从 JSON 文件恢复记录</div></div>
        <span class="chev">›</span>
      </button>
      <button class="list-item danger" data-act="clear">
        <div class="ic" style="color:#ff8f8f">${ic.trash}</div>
        <div class="t"><div class="a">清空所有数据</div><div class="b">不可恢复，建议先导出备份</div></div>
        <span class="chev">›</span>
      </button>
    </div>

    <div class="note-card" style="margin-top:16px">
      <b>装到手机：</b>${standalone
        ? '你已经在用“独立 App”模式打开，数据保存在本机。'
        : '用手机浏览器打开本页 → 菜单里选「添加到主屏幕 / 添加到桌面」，之后就像 App 一样全屏使用。<br>iPhone 用 Safari 分享按钮 → 添加到主屏幕。'}
    </div>
    <p style="text-align:center;color:var(--muted-2);font-size:11.5px;margin-top:18px">铁记 v1.0 · 数据只存在你的手机上</p>`;
  }

  /* ---------------- 图表 ---------------- */
  function drawLineChart(wrap, pts, opt) {
    opt = opt || {};
    if (!wrap) return;
    wrap.innerHTML = '';
    if (!pts.length) {
      wrap.innerHTML = '<div style="padding:30px 0;text-align:center;color:var(--muted-2);font-size:13px">这个时间范围还没有数据</div>';
      return;
    }
    const W = Math.max(240, Math.round(wrap.clientWidth || 300));
    const H = opt.h || 190;
    const L = 42, R = 14, T = 16, B = 28;
    const iw = W - L - R, ih = H - T - B;
    const vals = pts.map(p => p.v);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (hi === lo) { const d = Math.abs(hi) * 0.08 || 1; lo = Math.max(0, lo - d); hi = hi + d; }
    else { const p = (hi - lo) * 0.16; lo = Math.max(0, lo - p); hi = hi + p; }
    const t0 = parseDate(pts[0].date).getTime();
    const t1 = parseDate(pts[pts.length - 1].date).getTime();
    const span = Math.max(1, t1 - t0);
    const X = i => pts.length === 1 ? L + iw / 2 : L + (parseDate(pts[i].date).getTime() - t0) / span * iw;
    const Y = v => T + ih * (1 - (v - lo) / (hi - lo));
    const fmt = opt.fmt || (v => String(Math.round(v)));
    const gid = 'g' + Math.random().toString(36).slice(2, 7);
    const ticks = [hi, (hi + lo) / 2, lo];
    let grid = '', labels = '';
    ticks.forEach(v => {
      const y = Y(v);
      grid += `<line x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}" stroke="#232b35" stroke-width="1" stroke-dasharray="2 4"/>`;
      labels += `<text x="${L - 9}" y="${(y + 3.5).toFixed(1)}" fill="#6b7484" font-size="10" text-anchor="end">${fmt(v)}</text>`;
    });
    const line = pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(p.v).toFixed(1)).join(' ');
    const area = line + ` L${X(pts.length - 1).toFixed(1)},${(T + ih).toFixed(1)} L${X(0).toFixed(1)},${(T + ih).toFixed(1)} Z`;
    let dots = '';
    pts.forEach((p, i) => {
      const x = X(i), y = Y(p.v);
      const isLast = i === pts.length - 1;
      dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${isLast ? 5 : 3.4}" fill="${isLast ? '#ff6a3d' : '#11151b'}" stroke="#ff6a3d" stroke-width="${isLast ? 0 : 2}"/>`;
      dots += `<circle class="dot-hit" data-i="${i}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="transparent" style="cursor:pointer"/>`;
    });
    const xLabels = `<text x="${L}" y="${H - 8}" fill="#6b7484" font-size="10">${fmtMDShort(pts[0].date)}</text>
      <text x="${W - R}" y="${H - 8}" fill="#6b7484" font-size="10" text-anchor="end">${fmtMDShort(pts[pts.length - 1].date)}</text>`;
    wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="height:${H}px">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ff6a3d" stop-opacity=".28"/>
        <stop offset="1" stop-color="#ff6a3d" stop-opacity="0"/>
      </linearGradient></defs>
      ${grid}${labels}
      <path d="${area}" fill="url(#${gid})"/>
      <path d="${line}" fill="none" stroke="#ff6a3d" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      ${dots}${xLabels}
    </svg><div class="chart-tip"></div>`;
    const tip = wrap.querySelector('.chart-tip');
    wrap.querySelectorAll('.dot-hit').forEach(el => {
      el.addEventListener('click', () => {
        const i = +el.dataset.i;
        const p = pts[i];
        tip.innerHTML = fmtMD(p.date) + ' · <b>' + fmt(p.v) + '</b> ' + (opt.unit || '');
        tip.style.left = (X(i) / W * 100) + '%';
        tip.style.top = (Y(p.v) / H * 100 - 2.5) + '%';
        tip.classList.add('show');
      });
    });
  }

  /* ---------------- 底部弹层 ---------------- */
  let sheetTimer = 0;
  function openSheet(opts) {
    const root = $('#sheet-root');
    clearTimeout(sheetTimer);
    root.innerHTML = `
      <div class="backdrop" data-close></div>
      <section class="sheet" role="dialog" aria-modal="true">
        <div class="sheet-grip"></div>
        <button class="sheet-close" data-close aria-label="关闭">✕</button>
        <header class="sheet-head"><h2>${opts.title}</h2>${opts.sub ? '<p>' + opts.sub + '</p>' : ''}</header>
        <div class="sheet-body">${opts.body}</div>
      </section>`;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => root.classList.add('show'));
    root.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', closeSheet));
    if (opts.onMount) opts.onMount(root);
  }
  function closeSheet() {
    const root = $('#sheet-root');
    if (!root.classList.contains('show')) return;
    root.classList.remove('show');
    document.body.style.overflow = '';
    clearTimeout(sheetTimer);
    sheetTimer = setTimeout(() => { if (!root.classList.contains('show')) root.innerHTML = ''; }, 300);
  }

  /* ---------------- 选动作 ---------------- */
  function openPicker() {
    const st = { q: '', group: '全部' };
    const body = `
      <div class="search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-3.6-3.6"/></svg>
        <input id="pickSearch" placeholder="搜索动作，如 卧推、深蹲" autocomplete="off">
      </div>
      <div class="chips" id="pickGroups" style="margin-bottom:6px"></div>
      <div id="pickList"></div>
      <button class="list-item" data-act="new-ex" style="border-radius:12px;background:rgba(255,255,255,.03);margin-top:8px">
        <div class="ic">＋</div>
        <div class="t"><div class="a">新建自定义动作</div><div class="b">动作库里没有的，自己加一个</div></div>
      </button>`;
    openSheet({
      title: '添加动作', sub: '选择今天要练的动作', body: body,
      onMount: root => {
        const list = root.querySelector('#pickList');
        const groups = root.querySelector('#pickGroups');
        const search = root.querySelector('#pickSearch');
        const renderList = () => {
          const hidden = hiddenIds();
          const items = db.exercises
            .filter(e => !hidden.has(e.id))
            .filter(e => st.group === '全部' || e.group === st.group)
            .filter(e => !st.q || e.name.includes(st.q) || e.group.includes(st.q));
          if (!items.length) {
            list.innerHTML = '<div style="padding:24px 0;text-align:center;color:var(--muted-2);font-size:13px">没有找到动作，试试新建一个</div>';
            return;
          }
          let html = '';
          let lastGroup = '';
          items.forEach(e => {
            if (e.group !== lastGroup) { html += `<div class="group-title">${esc(e.group)}</div>`; lastGroup = e.group; }
            const info = lastSetInfo(e.id, ui.date);
            html += `<button class="ex-pick" data-act="pick-ex" data-id="${e.id}">
              <span class="g">${esc(e.group.slice(0, 1))}</span>
              <span style="flex:1;min-width:0">
                <span class="n" style="display:block">${esc(e.name)}</span>
                <span class="h" style="display:block">${info ? '上次 ' + fmtSet(info.best.w, info.best.r) + ' · ' + relDate(info.date) : '还没有记录'}</span>
              </span>
              <span class="add">＋</span>
            </button>`;
          });
          list.innerHTML = html;
        };
        const renderGroups = () => {
          groups.innerHTML = ['全部'].concat(GROUPS).map(g =>
            `<button class="chip ${st.group === g ? 'active' : ''}" data-g="${g}">${g}</button>`).join('');
          groups.querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', () => { st.group = b.dataset.g; renderGroups(); renderList(); }));
        };
        search.addEventListener('input', () => { st.q = search.value.trim(); renderList(); });
        renderGroups();
        renderList();
      }
    });
  }

  function openCustomEx(addToDate) {
    let group = '胸';
    const body = `
      <div class="se-block">
        <div class="se-label">动作名称</div>
        <div class="search" style="margin-bottom:0">
          <input id="cxName" placeholder="例如：器械推胸、农夫行走" autocomplete="off" maxlength="20">
        </div>
      </div>
      <div class="se-block">
        <div class="se-label">训练部位</div>
        <div class="chips" id="cxGroups"></div>
      </div>
      <button class="btn btn-primary btn-block" id="cxCreate">创建动作</button>`;
    openSheet({
      title: '新建动作', sub: '会加入你的动作库', body: body,
      onMount: root => {
        const gs = root.querySelector('#cxGroups');
        const renderGs = () => {
          gs.innerHTML = GROUPS.map(g => `<button class="chip ${group === g ? 'active' : ''}" data-g="${g}">${g}</button>`).join('');
          gs.querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', () => { group = b.dataset.g; renderGs(); }));
        };
        renderGs();
        const input = root.querySelector('#cxName');
        setTimeout(() => input.focus(), 250);
        root.querySelector('#cxCreate').addEventListener('click', () => {
          const name = input.value.trim();
          if (!name) { toast('给动作起个名字'); input.focus(); return; }
          if (db.exercises.some(e => e.name === name)) { toast('已经有同名动作了'); return; }
          const ex = { id: uid(), name: name, group: group, custom: true, sort: 999 };
          db.exercises.push(ex);
          save();
          closeSheet();
          toast('已创建「' + name + '」');
          if (addToDate) setTimeout(() => openSetEditor(addToDate, ex.id), 260);
        });
      }
    });
  }

  /* ---------------- 编辑一组 ---------------- */
  function openSetEditor(date, exId, idx) {
    const s = sessionFor(date);
    const ex = exById(exId) || { name: '动作', group: '' };
    const entry = s ? s.exercises.find(e => e.exId === exId) : null;
    const editing = entry && idx != null && entry.sets[idx] ? entry.sets[idx] : null;
    let last = null;
    if (entry && entry.sets.length) last = entry.sets[entry.sets.length - 1];
    const hist = lastSetInfo(exId, date);
    const base = editing || last || (hist && hist.last) || { w: unit() === 'lb' ? 45 : 20, r: 10 };
    let wVal = base.w > 0 ? trimNum(dispW(base.w)) : '0';
    let rVal = String(base.r || 10);
    const stepW = unit() === 'kg' ? 2.5 : 5;
    const quick = [0, 20, 40, 60, 80, 100].map(kg => Math.round(dispW(kg)));
    const body = `
      <div class="se-block">
        <div class="se-label">重量</div>
        <div class="stepper">
          <button class="step-btn" id="wMinus" type="button">−</button>
          <div class="step-val"><input id="seWeight" inputmode="decimal" value="${wVal}" autocomplete="off"><span class="u">${unit()}</span></div>
          <button class="step-btn" id="wPlus" type="button">＋</button>
        </div>
        <div class="quick-weights">${quick.map(q => `<button class="qw" data-q="${q}">${q === 0 ? '自重' : q}</button>`).join('')}</div>
      </div>
      <div class="se-block">
        <div class="se-label">次数</div>
        <div class="stepper">
          <button class="step-btn" id="rMinus" type="button">−</button>
          <div class="step-val"><input id="seReps" inputmode="numeric" value="${rVal}" autocomplete="off"><span class="u">次</span></div>
          <button class="step-btn" id="rPlus" type="button">＋</button>
        </div>
      </div>
      ${hist ? `<p style="color:var(--muted-2);font-size:12px;margin:0 4px 12px">上次 ${fmtMD(hist.date)}：${fmtSetLong(hist.best.w, hist.best.r)}</p>` : ''}
      <div class="sheet-actions">
        ${editing ? '<button class="btn btn-danger" id="seDel">删除这组</button>' : ''}
        <button class="btn btn-primary" id="seSave">${editing ? '保存修改' : '保存这一组'}</button>
      </div>`;
    openSheet({
      title: ex.name + (editing ? ' · 第 ' + (idx + 1) + ' 组' : ' · 新一组'),
      sub: fmtMD(date) + ' ' + weekdayCN(date),
      body: body,
      onMount: root => {
        const wIn = root.querySelector('#seWeight');
        const rIn = root.querySelector('#seReps');
        const setW = v => {
          v = Math.max(0, Math.min(999, v));
          wIn.value = trimNum(Math.round(v * 10) / 10);
        };
        root.querySelector('#wMinus').addEventListener('click', () => setW((parseFloat(wIn.value) || 0) - stepW));
        root.querySelector('#wPlus').addEventListener('click', () => setW((parseFloat(wIn.value) || 0) + stepW));
        root.querySelector('#rMinus').addEventListener('click', () => { rIn.value = Math.max(1, (parseInt(rIn.value) || 1) - 1); });
        root.querySelector('#rPlus').addEventListener('click', () => { rIn.value = Math.min(99, (parseInt(rIn.value) || 0) + 1); });
        root.querySelectorAll('.qw').forEach(b => b.addEventListener('click', () => setW(parseFloat(b.dataset.q))));
        wIn.addEventListener('focus', () => wIn.select());
        rIn.addEventListener('focus', () => rIn.select());
        root.querySelector('#seSave').addEventListener('click', () => {
          const w = toKg(parseFloat(wIn.value) || 0);
          const r = Math.round(parseFloat(rIn.value) || 0);
          if (r < 1) { toast('次数至少为 1'); rIn.focus(); return; }
          const session = ensureSession(date);
          let ent = session.exercises.find(e => e.exId === exId);
          if (!ent) { ent = { exId: exId, sets: [] }; session.exercises.push(ent); }
          const set = { w: Math.round(w * 100) / 100, r: r };
          if (editing) ent.sets[idx] = set; else ent.sets.push(set);
          save(); closeSheet(); render(); toast(editing ? '已修改' : '已记录第 ' + ent.sets.length + ' 组');
        });
        root.querySelector('#seDel')?.addEventListener('click', () => {
          if (!editing) return;
          if (!confirm('删除第 ' + (idx + 1) + ' 组？')) return;
          entry.sets.splice(idx, 1);
          if (!entry.sets.length) {
            const se = sessionFor(date);
            se.exercises = se.exercises.filter(x => x.exId !== exId);
            if (!se.exercises.length) db.sessions = db.sessions.filter(x => x.id !== se.id);
          }
          save(); closeSheet(); render(); toast('已删除');
        });
      }
    });
  }

  /* ---------------- 动作详情 ---------------- */
  const METRICS = {
    weight: { label: '重量', get: d => d.bestW, fmt: v => fmtW(v), unit: () => unit() },
    reps: { label: '次数', get: d => d.bestR, fmt: v => String(Math.round(v)), unit: () => '次' },
    e1rm: { label: '估算1RM', get: d => d.e1rm, fmt: v => fmtW(v), unit: () => unit() },
    vol: { label: '总容量', get: d => d.vol, fmt: v => compact(dispW(v)), unit: () => unit() }
  };
  function defaultMetric(exId) {
    const days = exStats(exId);
    return days.some(d => d.bestW > 0) ? 'weight' : 'reps';
  }

  function openExDetail(exId) {
    const ex = exById(exId);
    if (!ex) return;
    ui.detail = { exId: exId, metric: defaultMetric(exId), range: 'all' };
    const days = exStats(exId);
    openSheet({
      title: ex.name,
      sub: ex.group + ' · ' + days.length + ' 次训练',
      body: '<div id="detailBody"></div>',
      onMount: () => renderDetailBody()
    });
  }

  function renderDetailBody() {
    const box = $('#detailBody');
    if (!box) return;
    const d = ui.detail;
    const ex = exById(d.exId);
    const days = exStats(d.exId);
    const bodyweight = !days.some(x => x.bestW > 0);
    let metricKey = d.metric;
    if (bodyweight && (metricKey === 'weight' || metricKey === 'e1rm')) metricKey = 'reps';
    const metric = METRICS[metricKey];

    const rangeCut = d.range === '30' ? addDays(todayStr(), -30) : d.range === '90' ? addDays(todayStr(), -90) : '';
    const filtered = rangeCut ? days.filter(x => x.date >= rangeCut) : days;

    const totalSets = days.reduce((a, x) => a + x.sets, 0);
    const allSets = allSetRecords(d.exId);
    const bestSet = allSets.reduce((a, b) => (!a || b.w > a.w || (b.w === a.w && b.r > a.r)) ? b : a, null);
    const bestReps = allSets.reduce((a, b) => (!a || b.r > a.r) ? b : a, null);
    const lastDay = days[days.length - 1];
    const vals = days.map(metric.get);
    const lastV = vals[vals.length - 1];
    const prevV = vals.length > 1 ? vals[vals.length - 2] : null;
    const delta = prevV == null ? null : lastV - prevV;

    const heroVal = bodyweight ? (bestReps ? bestReps.r : 0) : (bestSet ? bestSet.w : 0);
    const heroUnit = bodyweight ? '次' : unit();
    const heroCap = bodyweight
      ? '单组最多次数 · ' + (bestReps ? fmtMD(bestReps.date) : '')
      : '历史最佳单组 · ' + (bestSet ? fmtMD(bestSet.date) : '');

    const chips = `
      <div class="chips" style="margin:12px 0 4px">
        ${Object.keys(METRICS).filter(k => !(bodyweight && (k === 'weight' || k === 'e1rm'))).map(k =>
          `<button class="chip ${metricKey === k ? 'active' : ''}" data-act="metric" data-m="${k}">${METRICS[k].label}</button>`).join('')}
      </div>
      <div class="chips" style="margin:8px 0 12px">
        ${[['30', '近30天'], ['90', '近90天'], ['all', '全部']].map(([k, t]) =>
          `<button class="chip ${d.range === k ? 'active' : ''}" data-act="range" data-r="${k}">${t}</button>`).join('')}
      </div>`;

    const deltaTxt = delta == null ? '<span class="delta flat">首次记录</span>'
      : delta > 0 ? '<span class="delta up">↑ ' + trimNum(dispW(delta)) + ' ' + (bodyweight ? '次' : unit()) + '</span>'
        : delta < 0 ? '<span class="delta down">↓ ' + trimNum(dispW(Math.abs(delta))) + ' ' + (bodyweight ? '次' : unit()) + '</span>'
          : '<span class="delta flat">持平</span>';

    const prs = allSets.slice().sort((a, b) => b.w - a.w || b.r - a.r).slice(0, 6);
    box.innerHTML = `
      <div class="detail-hero">
        <div class="big num">${bodyweight ? heroVal : fmtW(heroVal)}<small>${heroUnit}</small></div>
        <div class="cap">${heroCap}</div>
      </div>
      <div class="detail-stats">
        <div class="dstat"><div class="k">最近一次</div><div class="v num">${lastDay ? (bodyweight ? lastDay.bestR : fmtW(lastDay.bestW)) : '—'}<small>${bodyweight ? '次' : unit()}</small></div></div>
        <div class="dstat"><div class="k">较上次</div><div class="v" style="padding-top:2px">${deltaTxt}</div></div>
        <div class="dstat"><div class="k">总组数</div><div class="v num">${totalSets}<small>组</small></div></div>
      </div>
      ${chips}
      <div class="chart-wrap" id="detailChart"></div>
      <div class="section-title" style="margin:18px 2px 4px"><span>最佳纪录</span></div>
      ${prs.map((p, i) => `<div class="pr-row">
        <span class="rank">${i + 1}</span>
        <span class="v">${p.w > 0 ? fmtW(p.w) + ' ' + unit() + ' <span>× ' + p.r + ' 次</span>' : '自重 <span>× ' + p.r + ' 次</span>'}</span>
        <span class="d">${fmtMD(p.date)}</span>
      </div>`).join('')}`;

    const wrap = box.querySelector('#detailChart');
    const pts = filtered.map(x => ({ date: x.date, v: metric.get(x) }));
    drawLineChart(wrap, pts, { h: 186, fmt: metric.fmt, unit: metric.unit() });
  }

  /* ---------------- 动作库管理 ---------------- */
  function openExLib() {
    const st = { q: '' };
    const body = `
      <div class="search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-3.6-3.6"/></svg>
        <input id="libSearch" placeholder="搜索动作" autocomplete="off">
      </div>
      <div id="libList"></div>
      <button class="btn btn-ghost btn-block" style="margin-top:10px" data-act="new-ex-lib">＋ 新建自定义动作</button>`;
    openSheet({
      title: '动作库', sub: '隐藏的动作不会出现在选择列表里，历史记录不受影响', body: body,
      onMount: root => {
        const list = root.querySelector('#libList');
        const renderList = () => {
          const q = st.q;
          const hidden = hiddenIds();
          const items = db.exercises.filter(e => !q || e.name.includes(q) || e.group.includes(q));
          let html = '';
          let lastG = '';
          items.forEach(e => {
            if (e.group !== lastG) { html += `<div class="group-title">${esc(e.group)}</div>`; lastG = e.group; }
            const isHidden = hidden.has(e.id);
            const used = exStats(e.id).length;
            html += `<div class="ex-pick" style="opacity:${isHidden ? .45 : 1}">
              <span class="g">${esc(e.group.slice(0, 1))}</span>
              <span style="flex:1;min-width:0">
                <span class="n" style="display:block">${esc(e.name)}${e.custom ? ' <span style="color:var(--accent);font-size:10px">自定义</span>' : ''}</span>
                <span class="h" style="display:block">${used ? used + ' 次训练记录' : '暂无记录'}${isHidden ? ' · 已隐藏' : ''}</span>
              </span>
              <button class="btn btn-sm ${isHidden ? 'btn-ghost' : ''}" data-act="toggle-hide" data-id="${e.id}" style="font-size:12px;height:30px;padding:0 10px">${isHidden ? '恢复' : '隐藏'}</button>
            </div>`;
          });
          list.innerHTML = html || '<div style="padding:20px;text-align:center;color:var(--muted-2)">没有匹配的动作</div>';
          list.querySelectorAll('[data-act="toggle-hide"]').forEach(b => b.addEventListener('click', ev => {
            ev.stopPropagation();
            const id = b.dataset.id;
            const idx = db.settings.hidden.indexOf(id);
            if (idx >= 0) db.settings.hidden.splice(idx, 1); else db.settings.hidden.push(id);
            save(); renderList();
          }));
        };
        root.querySelector('#libSearch').addEventListener('input', ev => { st.q = ev.target.value.trim(); renderList(); });
        renderList();
      }
    });
  }

  /* ---------------- 数据 ---------------- */
  function exportData() {
    const data = JSON.stringify({ app: 'tieji', version: 1, exportedAt: new Date().toISOString(), data: db }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '铁记备份-' + todayStr() + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('备份已导出');
  }

  function importData(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(reader.result);
        const d = obj && obj.data ? obj.data : obj;
        if (!d || !Array.isArray(d.sessions) || !Array.isArray(d.exercises)) throw new Error('格式不对');
        if (!confirm('导入会覆盖当前所有记录，确定吗？\n（共 ' + d.sessions.length + ' 条训练记录）')) return;
        db = d;
        db.settings = Object.assign({ unit: 'kg', hidden: [] }, db.settings || {});
        if (!Array.isArray(db.settings.hidden)) db.settings.hidden = [];
        save(); render(); toast('导入成功');
      } catch (e) {
        alert('导入失败：文件格式无法识别');
      }
    };
    reader.readAsText(file);
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', function (ev) {
    const tabBtn = ev.target.closest('.tab[data-tab]');
    if (tabBtn) {
      ui.tab = tabBtn.dataset.tab;
      if (ui.tab === 'history') ui.calMonth = ui.date.slice(0, 7);
      render();
      return;
    }
    const el = ev.target.closest('[data-act]');
    if (!el || !document.body.contains(el)) return;
    const act = el.dataset.act;

    switch (act) {
      case 'day-prev': ui.date = addDays(ui.date, -1); render(); break;
      case 'day-next': ui.date = addDays(ui.date, 1); render(); break;
      case 'day-today': ev.preventDefault(); ev.stopPropagation(); ui.date = todayStr(); render(); break;
      case 'add-exercise': openPicker(); break;
      case 'pick-ex': {
        const id = el.dataset.id;
        const s = ensureSession(ui.date);
        if (s.exercises.some(e => e.exId === id)) { toast('这个动作今天已经添加了'); closeSheet(); return; }
        s.exercises.push({ exId: id, sets: [] });
        save(); closeSheet(); render();
        const ex = exById(id);
        toast('已添加 ' + (ex ? ex.name : '动作'));
        break;
      }
      case 'add-set': {
        const date = ui.date;
        ensureSession(date); save();
        openSetEditor(date, el.dataset.ex, null);
        break;
      }
      case 'edit-set': openSetEditor(ui.date, el.dataset.ex, +el.dataset.idx); break;
      case 'del-ex': {
        const id = el.dataset.ex;
        const ex = exById(id);
        if (!confirm('从这天移除「' + (ex ? ex.name : '动作') + '」？')) break;
        const s = sessionFor(ui.date);
        if (s) {
          s.exercises = s.exercises.filter(e => e.exId !== id);
          if (!s.exercises.length) db.sessions = db.sessions.filter(x => x.id !== s.id);
          save(); render();
        }
        break;
      }
      case 'copy-last': {
        const src = sessionFor(el.dataset.date);
        if (!src) break;
        if (!confirm('把 ' + fmtMD(src.date) + ' 的训练复制到这一天？')) break;
        const dst = ensureSession(ui.date);
        src.exercises.forEach(e => {
          if (!e.sets.length) return;
          const found = dst.exercises.find(x => x.exId === e.exId);
          if (found) found.sets = found.sets.concat(e.sets.map(x => ({ w: x.w, r: x.r })));
          else dst.exercises.push({ exId: e.exId, sets: e.sets.map(x => ({ w: x.w, r: x.r })) });
        });
        save(); render(); toast('已沿用上次训练');
        break;
      }
      case 'cal-prev': {
        const [y, m] = ui.calMonth.split('-').map(Number);
        const d = new Date(y, m - 2, 1);
        ui.calMonth = d.getFullYear() + '-' + pad(d.getMonth() + 1);
        render();
        break;
      }
      case 'cal-next': {
        const [y, m] = ui.calMonth.split('-').map(Number);
        const d = new Date(y, m, 1);
        ui.calMonth = d.getFullYear() + '-' + pad(d.getMonth() + 1);
        render();
        break;
      }
      case 'cal-day':
      case 'goto-log': {
        const ds = el.dataset.date;
        if (ds) { ui.date = ds; ui.calMonth = ds.slice(0, 7); }
        if (act === 'goto-log') ui.tab = 'log';
        render();
        break;
      }
      case 'open-ex': openExDetail(el.dataset.id); break;
      case 'metric': ui.detail.metric = el.dataset.m; renderDetailBody(); break;
      case 'range': ui.detail.range = el.dataset.r; renderDetailBody(); break;
      case 'set-unit': db.settings.unit = el.dataset.u; save(); render(); break;
      case 'open-exlib': openExLib(); break;
      case 'new-ex': openCustomEx(ui.date); break;
      case 'new-ex-lib': openCustomEx(null); break;
      case 'export': exportData(); break;
      case 'import': $('#importFile').click(); break;
      case 'clear': {
        if (!confirm('确定清空所有训练数据吗？此操作不可恢复。')) break;
        if (!confirm('再确认一次：所有记录都会被删除。')) break;
        db = seedDB(); save(); ui.date = todayStr(); render(); toast('已清空');
        break;
      }
    }
  });

  document.addEventListener('change', function (ev) {
    if (ev.target.id === 'dateInput') {
      const v = ev.target.value;
      if (v) { ui.date = v; ui.calMonth = v.slice(0, 7); render(); }
    }
    if (ev.target.id === 'importFile' && ev.target.files && ev.target.files[0]) {
      importData(ev.target.files[0]);
      ev.target.value = '';
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') closeSheet();
  });

  let resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if ($('#detailBody')) renderDetailBody();
    }, 180);
  });

  /* ---------------- 启动 ---------------- */
  render();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
  window.__tieji = { get db() { return db; }, save: save, render: render };
})();
