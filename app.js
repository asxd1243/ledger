{
const C = Core, $ = i => document.getElementById(i), { vals } = C;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n0 = n => Math.abs(Math.round(n)).toLocaleString('en-US'), $$ = n => (n < 0 ? '−$' : '$') + n0(n);
const today = () => C.ymd(new Date()), uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const md = d => `${+d.slice(5, 7)}/${+d.slice(8)}`, wd = d => '日一二三四五六'[C.toD(d).getDay()];
const TYPES = { cash: '現金', bank: '銀行', card: '信用卡', invest: '投資' };
const KIND = { expense: '支出', income: '收入', transfer: '轉帳', refund: '退款', adjust: '校正餘額' };
const TRIAL = !!document.querySelector('meta[name=trial]'); // 試用頁：只有範例，不存檔

// ---------- 存檔：整本帳是一個 JSON，放在這台裝置的瀏覽器 ----------
const KEY = 'ledger.v1';
const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(o[k] || {}, b[k]) : b[k]; return o; };
const apply = (s, p) => p.ym ? { ...s, months: { ...s.months, [p.ym]: merge(s.months[p.ym] || {}, p.d) } } : { ...s, book: merge(s.book, p.d) };
const load = () => { if (TRIAL) return null; const t = localStorage.getItem(KEY); return t ? JSON.parse(t) : null; };
const clean = v => Array.isArray(v) || !v || typeof v !== 'object' ? v : Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null).map(([k, x]) => [k, clean(x)]));
let mode = 'demo', st, broken = '';
function store(next) { // 先存成功，才更新畫面
  if (mode === 'live') try { localStorage.setItem(KEY, JSON.stringify(clean(next))); } catch { toast('沒有存成功，瀏覽器空間可能滿了'); return false; }
  st = next; return true;
}
function write(list) { const ok = store(list.reduce(apply, st)); draw(); return ok; }
const putTx = (id, t, old) => { const ym = t.date.slice(0, 7), l = [{ ym, d: { [id]: t } }]; if (old && old !== ym) l.unshift({ ym: old, d: { [id]: null } }); return l; };
const paysOf = id => C.txns(st).filter(t => t.order === id).sort((a, b) => a.date === b.date ? (a.at || 0) - (b.at || 0) : a.date < b.date ? -1 : 1);
const delTx = t => [{ ym: t.date.slice(0, 7), d: { [t.id]: null } }];
const strip = ({ id, sub, ...t }) => t;
function postDue() { // 固定收支到期自動入帳；編號固定，重複執行也不會多記
  const l = [], last = {};
  for (const { rec, date } of C.dueRecs(st.book, today())) {
    l.push(...putTx(`${rec.id}_${date.slice(0, 7)}`, { type: rec.type, amt: rec.amt, cat: rec.cat || null, acct: rec.acct, to: rec.to || null, date, note: rec.name, memo: rec.memo || null, at: C.toD(date).getTime(), rec: rec.id }));
    last[rec.id] = { posted: date };
  }
  if (l.length) write([...l, { d: { recs: last } }]);
}

function sample() {
  const T = today(), y = T.slice(0, 7), p = C.ymAdd(y, -1), months = {};
  const put = (ym, day, note, amt, cat, acct, type = 'expense', to = null) => { const date = C.dayIn(ym, day); if (date <= T) (months[ym] ||= {})[uid('t')] = { type, amt, cat, acct, to, date, note, at: C.toD(date).getTime() + amt }; };
  const day = [[1, '早餐', 65, 'food', 'cash'], [2, '午餐', 120, 'food', 'card1'], [2, '捷運', 40, 'move', 'cash'], [3, '超市', 486, 'daily', 'card1'], [5, '加油', 780, 'move', 'card1'], [6, '火鍋聚餐', 860, 'food', 'card1'], [8, '午餐', 120, 'food', 'card1'], [9, '咖啡', 85, 'food', 'cash'], [11, '收納盒', 420, 'shop', 'card2'], [12, '電費', 1140, 'home', 'bank'], [13, '電影', 320, 'fun', 'card1'], [15, '午餐', 120, 'food', 'card1'], [16, '看牙', 250, 'med', 'cash'], [17, '停車', 90, 'move', 'cash'], [19, '超市', 1260, 'daily', 'card1'], [20, '晚餐', 380, 'food', 'card1'], [21, '外套', 1980, 'shop', 'card2'], [22, '午餐', 120, 'food', 'card1'], [23, '書籍', 560, 'study', 'card1'], [24, '咖啡', 85, 'food', 'cash'], [26, '生日禮物', 1200, 'gift', 'card1'], [28, '晚餐', 450, 'food', 'card1']];
  for (const r of day) put(y, ...r); for (const [d, a, b, c, e] of day) put(p, d, a, /午餐|咖啡|捷運/.test(a) ? b : Math.round(b * (d % 3 ? 1.1 : .8)), c, e);
  [.9, 1.25, .8, 1.05].forEach((k, i) => { const m = C.ymAdd(y, i - 5); for (const [d, a, b, c, e] of day) if ((d + i) % 5) put(m, d, a, /午餐|咖啡|捷運/.test(a) ? b : Math.round(b * k), c, e); put(m, 10, '繳卡費', 5200, null, 'bank', 'transfer', 'card1'); });
  for (const m of [p, y]) { put(m, 10, '繳卡費', 6200, null, 'bank', 'transfer', 'card1'); put(m, 1, '提款', 3000, null, 'bank', 'transfer', 'cash'); }
  const buy = (oid, ym, d, note, amt) => { const date = C.dayIn(ym, d); if (date <= T) (months[ym] ||= {})[uid('t')] = { type: 'expense', amt, cat: 'shop', acct: 'bank', to: null, date, note, at: C.toD(date).getTime() + amt, order: oid }; };
  buy('o1', p, 9, '演唱會手燈', 1650); buy('o2', p, 20, '小卡套組 訂金', 500); buy('o2', y, 1, '小卡套組 二補', 180); buy('o3', p, 3, '專輯兩張', 980);
  const din = Object.values(months[p]).find(t => t.note === '火鍋聚餐'); if (din) din.split = { s1: { who: '小明', amt: 300 }, s2: { who: '小美', amt: 300, back: { date: C.addDays(din.date, 2), acct: 'bank' } } };
  const rec = (name, amt, cat, acct, day, x) => ({ name, amt, cat, acct, day, freq: 'm', type: 'expense', start: C.ymAdd(y, -5) + '-01', ...x });
  return { months, book: {
    accts: { cash: { name: '現金', type: 'cash', open: 5200, o: 1 }, bank: { name: '薪轉銀行', type: 'bank', open: 16000, o: 2 }, card1: { name: '生活卡', type: 'card', open: -4300, o: 3 }, card2: { name: '網購卡', type: 'card', open: -900, o: 4 }, inv: { name: '證券帳戶', type: 'invest', open: 120000, o: 5 } },
    plans: { p1: { name: '冰箱', total: 25000, n: 12, cat: 'shop', acct: 'card1', date: C.dayIn(C.ymAdd(y, -4), 18), day: 18, paid0: 0 }, p2: { name: '筆電', total: 36900, n: 24, cat: 'shop', acct: 'card2', date: C.dayIn(C.ymAdd(y, -2), 28), day: 28, paid0: 0 } },
    recs: { r1: rec('房租', 12000, 'home', 'bank', 5), r2: rec('影音訂閱', 390, 'fun', 'card1', 27), r3: rec('雲端空間', 90, 'bill', 'card1', 14), r4: rec('手機費', 499, 'bill', 'card1', 30), r5: rec('薪水', 45000, 'pay', 'bank', 5, { type: 'income' }), r6: rec('定期定額', 5000, null, 'bank', 6, { type: 'transfer', to: 'inv' }) },
    budgets: { _total: 38000, food: 7000, move: 3000, shop: 8000, fun: 1500 }, def: 'card1',
    orders: { o1: { item: '演唱會手燈', seller: '小橘代購', contact: 'LINE 群組「小橘連線」', total: 1650, receipt: '感謝您填寫「11 月韓國連線 手燈團」\n品項：手燈 1 支\n匯款金額：1650\n預計一月到貨', note: '', eta: C.ymd(new Date(Date.now() + 12 * 864e5)), at: 3 }, o2: { item: '小卡套組', seller: '阿星代買', contact: 'IG 私訊', total: 900, receipt: '', note: '國際運費到貨再補', at: 2 }, o3: { item: '專輯兩張', seller: '小橘代購', contact: 'LINE 群組「小橘連線」', total: 980, receipt: '', note: '', got: 1, at: 1 } } } };
}

// ---------- 分類、帳戶 ----------
const ICON = {
  food: 'M6 3v7a2 2 0 0 0 4 0V3M8 12v9M17 3c-2 1-3 4-3 7h3v11', move: 'M5 5h14v11H5zM5 11h14M8 16v3M16 16v3', daily: 'M4 10h16l-2 9H6zM8 10l3-6M16 10l-3-6', shop: 'M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2',
  home: 'M4 11l8-7 8 7M6 10v10h12V10', fun: 'M4 7h16v4a2 2 0 0 0 0 3v4H4v-4a2 2 0 0 0 0-3zM14 7v11', med: 'M5 5h14v14H5zM12 8v8M8 12h8', bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', study: 'M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14',
  gift: 'M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9c-5 0-5-5-2-5 2 0 2 5 2 5s0-5 2-5c3 0 3 5-2 5', etc: 'M12 4v16M4 12h16', pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', more: 'M5 12h.01M12 12h.01M19 12h.01', back: 'M9 5h12v14H9l-6-7zM12 9l6 6M18 9l-6 6',
  set: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M8 14.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5' };
const svg = (k, s = 26) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[k]}"/></svg>`;
const ITEMS = { food: '早餐 午餐 晚餐 咖啡 飲料', move: '捷運 公車 加油 停車 高鐵', daily: '超市 清潔 衛生紙 理髮 藥妝', shop: '衣服 鞋子 網購 3C 家電', home: '房租 管理費 電費 水費 瓦斯', fun: '電影 遊戲 旅遊 展覽 運動', med: '掛號 看牙 藥局 健檢 保健', bill: '網路費 手機費 保險 稅', study: '書籍 課程 文具 講座', gift: '禮物 紅包 請客 孝親', pay: '薪水', bonus: '年終 獎金 中獎', yield: '股利 利息', sale: '賣貨便 貨款 賣二手', allow: '阿嬤零用錢 爸媽零用錢' };
const HOME = ['food', 'move', 'daily', 'shop', 'home', 'fun', 'med'];
const itemsOf = id => (st.book.items?.[id] ?? ITEMS[id] ?? '').split(/\s+/).filter(Boolean);
const cats = () => [...C.CATS, ...vals(st.book.cats).map(c => ({ ...c, g: [...c.name][0], kw: [c.name] })), ...C.INC].map(c => ({ ...c, kw: [...c.kw, ...itemsOf(c.id)] }));
const cat = id => cats().find(c => c.id === id) || { name: '未分類', g: '？' };
const face = c => ICON[c.id] && !c.inc ? svg(c.id) : `<i>${esc(c.g)}</i>`;
const homeCats = () => { const l = (st.book.home || HOME).filter(id => cats().some(c => c.id === id && !c.inc)); return [...new Set(l)].slice(0, 7); };
const accts = () => vals(st.book.accts).sort((a, b) => (a.o || 0) - (b.o || 0));
const acct = id => st.book.accts?.[id]?.name || '已刪除的帳戶';
const defAcct = () => st.book.accts?.[st.book.def] ? st.book.def : accts()[0]?.id;
const opt = (list, v) => list.map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('');
const catOpts = inc => cats().filter(c => !!c.inc === !!inc).map(c => [c.id, c.name]), acctOpts = f => accts().filter(f || (() => 1)).map(a => [a.id, a.name]);
// 付款方式：帳戶照種類分成現金、即時轉帳（哪家銀行）、信用卡（哪一張）；還沒取名的先只顯示方式
const PLAIN = { bank: '銀行帳戶', card: '信用卡' }, plain = a => PLAIN[a.type] === a.name.trim();
const payName = id => { const a = st.book.accts?.[id]; return !a ? acct(id) : a.type === 'bank' ? '即時轉帳' + (plain(a) ? '' : '・' + a.name) : a.type === 'card' && !plain(a) && !a.name.includes('卡') ? '信用卡・' + a.name : a.name; };
const payOpts = (inc, keep) => ['cash', 'bank', 'card', 'invest'].flatMap(k => accts().filter(a => a.type === k && (a.id === keep || (k !== 'invest' && !(inc && k === 'card')))).map(a => [a.id, payName(a.id)]));
const payPill = (id, inc) => { const a = st.book.accts?.[id]; return !a || !PLAIN[a.type] || (plain(a) && !inc) ? esc(payName(id)) : `<small>${a.type === 'card' ? '信用卡' : inc ? '轉入' : '即時轉帳'}</small>${esc(plain(a) && inc ? '銀行' : a.name)}`; };

// ---------- 畫面 ----------
const TABS = ['home', 'over', 'orders', 'fixed', 'assets', 'setup'];
let tab = 'home', month = today().slice(0, 7), sel = today(), view = '', cur = null, got = false, oq = '';
const fresh = () => ({ n: '', cat: homeCats()[0] || 'food', item: '', memo: '', split: null, acct: defAcct(), date: today(), per: 0, text: null, last: '', undo: null });
let H;
const bills = T => accts().filter(a => a.type === 'card').map(a => ({ a, b: C.bill(st, a.id, T) })).filter(x => x.b && x.b.left > 0 && x.b.days <= 7).sort((x, y) => x.b.days - y.b.days);
const dueText = b => b.days < 0 ? `${md(b.due)} 已截止` : b.days === 0 ? '今天截止' : `${md(b.due)} 前要繳`;
const isFix = t => !!(t.rec || t.plan);
function nums(T) { // 首頁和總覽共用：今天、本月還能花
  const m = C.summary(st, T.slice(0, 7), T), day = m.rows.filter(t => t.date === T && !isFix(t)).reduce((a, t) => a + C.cost(t), 0);
  const quota = Math.floor((m.left + day) / m.days), fix = m.rows.filter(isFix).reduce((a, t) => a + C.cost(t), 0);
  return { ...m, day, todayLeft: quota - day, fix };
}
function draw() {
  if (cur?.k === 'boot') return;
  const T = today(), f = document.activeElement?.id, pg = $('page'), top = pg.scrollTop, same = pg.dataset.tab === tab;
  $('demo').hidden = mode !== 'demo';
  $('demo').innerHTML = `<span>${TRIAL ? '試用頁：範例帳目，不會存' : '範例，不會存'}</span>${TRIAL ? '' : '<span class="db"><button data-act="restore">我有備份</button><button data-act="start">開始記我的帳</button></span>'}`;
  document.querySelectorAll('nav [data-tab]').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  pg.innerHTML = ({ home, over, orders, fixed, assets, setup })[tab](T); pg.dataset.tab = tab; pg.scrollTop = same ? top : 0;
  if (f && same && $(f) && $(f) !== document.activeElement) $(f).focus({ preventScroll: true });
}
const gear = '<button class="ic" data-tab="setup" aria-label="設定">' + svg('set', 24) + '</button>';

function home(T) {
  const m = nums(T), c = cat(H.cat), main = homeCats(), other = !main.includes(H.cat), card = st.book.accts?.[H.acct]?.type === 'card';
  const pc = main.map(id => cat(id)), day = H.date === T ? '今天' : H.date === C.addDays(T, -1) ? '昨天' : H.date === C.addDays(T, -2) ? '前天' : `${md(H.date)} 週${wd(H.date)}`;
  const tile = (id, name, ic, on) => `<button class="cat" id="c-${esc(id)}" data-pick="${esc(id)}" aria-pressed="${on}">${ic}<span>${esc(name)}</span></button>`;
  const key = (t, r, k) => `<button id="k-${t}" data-key="${t}" style="grid-area:${r}/${k}">${t}</button>`;
  return `<div class="hd"><span>今天花了 <b>${$$(m.day)}</b></span><span class="${m.cap && m.left < 0 ? 'red' : 'dim'}">${m.cap ? (m.left < 0 ? '這個月超支 $' + n0(m.left) : '這個月還能花 $' + n0(m.left)) : '這個月花了 ' + $$(m.spent)}</span></div>
  <div class="amt" id="amt">${amt()}</div>
  <div class="memo">${svg('pen', 20)}<input id="memo" aria-label="備註" placeholder="點一下加備註" maxlength="200" enterkeyhint="done" autocomplete="off" value="${esc(H.memo)}">${(!c.inc && !H.per) || H.split ? `<button id="o-split" data-act="split">${H.split ? '代墊 $' + n0(mine(H.split)) : '代墊'}</button>` : ''}</div>
  ${H.text !== null ? `<div class="say"><input id="say" aria-label="打一句話記帳" placeholder="午餐 120 刷卡" enterkeyhint="done" autocomplete="off" value="${esc(H.text)}"><div id="ask">${ask()}</div><button class="go" id="save" data-act="save">記下</button><button class="ic dim" style="width:auto;font-size:15px" data-act="tap">改回按鍵</button></div>` : `
  <div class="cats">${pc.map(x => tile(x.id, x.name, face(x), x.id === H.cat)).join('')}${tile('_more', other ? c.name : '更多', other ? face(c) : svg('more'), other)}</div>
  <div class="items">${itemsOf(H.cat).map((t, i) => `<button id="i-${i}" data-item="${esc(t)}" aria-pressed="${t === H.item}">${esc(t)}</button>`).join('')}</div>
  <div class="opts"><button class="opt" id="o-acct" data-act="way" aria-label="${c.inc ? '收到哪裡' : '怎麼付'}，目前是${esc(payName(H.acct))}"><span>${payPill(H.acct, c.inc)}</span></button>
  <label class="opt"><span>${day}</span><input type="date" id="o-date" aria-label="日期" value="${H.date}"></label>
  ${c.inc ? '' : `<label class="opt"><span>${H.per ? `分 ${H.per} 期` : '不分期'}</span><select id="o-per" aria-label="分期">${opt([[0, '不分期'], ...[...new Set([3, 6, 10, 12, 18, 24, 30, 36, H.per])].filter(Boolean).sort((a, b) => a - b).map(n => [n, `分 ${n} 期`])], H.per)}</select></label>`}
  <button class="opt kb" data-act="text" aria-label="改用打字記帳">打字</button></div>
  <div class="keys">${key('7', 1, 1)}${key('8', 1, 2)}${key('9', 1, 3)}${key('4', 2, 1)}${key('5', 2, 2)}${key('6', 2, 3)}${key('1', 3, 1)}${key('2', 3, 2)}${key('3', 3, 3)}${key('00', 4, 1)}${key('0', 4, 2)}${key('000', 4, 3)}
  <button id="k-back" data-key="back" aria-label="刪除一個數字" style="grid-area:1/4">${svg('back', 28)}</button><button id="save" class="go" data-act="save" style="grid-area:2/4/5/5">記下</button></div>`}`;
}
const mine = l => l.reduce((a, x) => a + (x.amt || 0), 0);
const parsed = () => { const r = C.parse(H.text || '', { accts: accts(), cats: cats(), today: today(), def: defAcct(), learn: C.learnFrom(st) }); return r && H.over ? { ...r, cat: H.over, unsure: false } : r; };
function amt() { // 金額列：按鍵和打字兩種模式共用
  let n = +H.n || 0, label, right = '', left = H.last;
  if (H.text !== null) {
    const r = parsed(); n = r?.amt || 0; label = r ? (r.type === 'transfer' ? '轉帳' : cat(r.cat).name) + (r.note ? '・' + r.note : '') : '打一句話';
    if (r?.amt) { left = r.type === 'transfer' ? `${acct(r.acct)} → ${acct(r.to)}` : `${KIND[r.type]}・${r.type === 'income' ? acct(r.acct) : payName(r.acct)}・${r.every ? (r.every.freq === 'y' ? `每年 ${r.every.month}/${r.every.day}` : `每月 ${r.every.day} 號`) : r.date === today() ? '今天' : md(r.date)}`; if (r.n) right = `分 ${r.n} 期，每期約 $${n0(r.amt / r.n)}`; }
  } else { const c = cat(H.cat); label = (c.inc ? '收入・' : '') + c.name + (H.item ? '・' + H.item : ''); if (H.per && n) right = `每期約 $${n0(Math.floor(n / H.per))}`; }
  const nag = !left && !H.split && !right && H.text === null && bills(today())[0]; if (nag) return `<div><span class="lb">${esc(label)}</span><h1>$${n0(n)}</h1></div><div class="last"><span class="red">${esc(nag.a.name)} ${dueText(nag.b)} $${n0(nag.b.left)}</span><button data-tab="assets">去看</button></div>`;
  if (H.split && n) right = `自己 $${n0(Math.max(0, n - mine(H.split)))}`;
  return `<div><span class="lb">${esc(label)}</span><h1>$${n0(n)}</h1></div><div class="last"><span aria-live="polite">${esc(left)}</span>${right ? `<span>${right}</span>` : H.undo && left === H.last && left ? '<button data-act="undo">復原</button>' : ''}</div>`;
}
function ask() {
  const r = parsed(); if (!H.text) return `<div class="chips">${['晚餐 280', '冷氣 32000 分12期', '訂閱 390 每月5號'].map(t => `<button data-try="${t}">${t}</button>`).join('')}</div>`;
  if (!r?.amt) return '<p class="dim">再加上金額，例如「午餐 120」。</p>';
  return r.unsure || H.over ? `<p class="s dim" style="margin-bottom:8px">「${esc(r.note)}」算哪一類？選一次，下次就記得。</p><div class="chips">${cats().filter(c => !c.inc && c.id !== 'etc').map(c => `<button data-over="${esc(c.id)}"${H.over === c.id ? ' style="background:var(--ink);color:#fff"' : ''}>${esc(c.name)}</button>`).join('')}</div>` : '';
}
function save() {
  const T = today(), txt = H.text !== null, r = txt ? parsed() : { type: cat(H.cat).inc ? 'income' : 'expense', amt: +H.n || 0, cat: H.cat, acct: H.acct, to: null, date: H.date, note: H.item, n: cat(H.cat).inc ? 0 : H.per };
  if (!r?.amt) return toast('先輸入金額');
  if (H.split && (r.type !== 'expense' || r.n || r.every)) return toast('代墊只能用在一次付清的支出');
  if (H.split && mine(H.split) > r.amt) return toast('代墊的金額比這筆還多，請點「代墊」修改');
  const split = H.split ? Object.fromEntries(H.split.map(x => [uid('s'), { who: x.who, amt: x.amt }])) : null;
  const memo = H.memo.trim() || null; if (document.activeElement?.id === 'memo') document.activeElement.blur();
  if (!r.acct) return toast('先新增一個帳戶', '新增', () => form('acct'));
  if (r.date > T) return toast('還沒到的日期請用「固定」頁');
  if (r.type === 'transfer' && r.acct === r.to) return toast('轉出和轉入要選不同帳戶');
  const before = st, keep = { ...H }; let msg, ok;
  if (r.n) {
    if (st.book.accts[r.acct]?.type !== 'card') return toast('分期要記在信用卡上，請先新增一張', '新增', () => form('way', null, { type: 'card' }));
    ok = store(apply(st, { d: { plans: { [uid('p')]: { name: r.note || cat(r.cat).name, total: r.amt, n: r.n, cat: r.cat, acct: r.acct, date: r.date, day: +r.date.slice(8), paid0: 0, memo } } } })); msg = `已加入分期 ${r.note || cat(r.cat).name} ${r.n} 期`;
  } else if (r.every) {
    const rec = { name: r.note || '固定支出', amt: r.amt, type: r.type === 'refund' ? 'expense' : r.type, cat: r.cat, acct: r.acct, to: r.to, start: T, memo, ...r.every };
    ok = store(apply(st, { d: { recs: { [uid('r')]: rec } } })); msg = `已設定 ${rec.name}，到期自動入帳`; if (ok) postDue();
  } else { ok = store(putTx(uid('t'), { type: r.type, amt: r.amt, cat: r.cat, acct: r.acct, to: r.to, date: r.date, note: r.note, memo, split, at: Date.now() }).reduce(apply, st)); msg = `已記下 ${r.note || cat(r.cat).name} $${n0(r.amt)}${split ? `，代墊 $${n0(mine(H.split))}` : ''}`; }
  if (!ok) return;
  H = { ...fresh(), cat: txt ? H.cat : r.cat, text: txt ? '' : null, last: msg, undo: () => { if (store(before)) { H = { ...keep, last: '已復原', undo: null }; draw(); } } };
  draw();
}

function over(T) {
  const now = month === T.slice(0, 7), m = now ? nums(T) : C.summary(st, month, T), len = C.dim(month), up = now ? C.upcoming(st.book, T, C.dayIn(month, 31)) : [];
  if (sel.slice(0, 7) !== month) sel = now ? T : C.dayIn(month, 31);
  const fix = m.rows.filter(isFix).reduce((a, t) => a + C.cost(t), 0) + m.hold, lim = m.cap ? Math.max(0, (m.cap - fix) / len) : 0;
  const [lab, big, sub] = !now ? [`${+month.slice(5)} 月花了`, $$(m.spent), m.cap ? `預算 $${n0(m.cap)}，${m.spent > m.cap ? '超過' : '剩下'} $${n0(m.cap - m.spent)}` : '']
    : m.cap ? [m.todayLeft < 0 ? '今天超過了' : '今天還能花', '$' + n0(m.todayLeft), `這個月${m.left < 0 ? '已超支' : '還剩'} $${n0(m.left)}，還有 ${m.days} 天`] : ['這個月花了', $$(m.spent), '設定每月預算，就能看到每天還能花多少'];
  const old = mode === 'live' && C.txns(st).length > 9 && (Date.now() - (st.book.backup || C.toD(st.book.since || T).getTime())) / 864e5;
  return `<div class="mon"><button class="ic" data-mon="-1" aria-label="上個月">‹</button><h1>${month.slice(0, 4)} 年 ${+month.slice(5)} 月</h1><button class="ic" data-mon="1" aria-label="下個月"${now ? ' disabled' : ''}>›</button>${gear}</div>
  <div class="sum"><div>${lab}</div><div class="big${now && m.cap && m.todayLeft < 0 ? ' red' : ''}">${big}</div><div class="s dim">${sub}</div></div>
  ${old >= 30 ? `<div class="warn"><span>${st.book.backup ? `${Math.floor(old)} 天沒備份了` : '這本帳還沒備份過'}</span><button class="pill" style="background:#fff" data-act="backup">現在備份</button></div>` : ''}
  <div class="seg" style="margin:0 16px 8px">${[['', '哪天花的'], ['cat', '花在哪類'], ['ana', '分析']].map(([k, t], i) => `<button id="v${i}" data-view="${k}" aria-pressed="${view === k}">${t}</button>`).join('')}</div>` + (view === 'cat' ? groups(m) : view === 'ana' ? insight(T) : calendar(m, T, up, lim, len));
}
function calendar(m, T, up, lim, len) {
  const by = {}, fx = {};
  for (const t of m.rows) if (C.cost(t)) isFix(t) ? fx[t.date] = 1 : by[t.date] = (by[t.date] || 0) + C.cost(t);
  for (const u of up) if (u.type === 'expense') fx[u.date] = 1;
  let d = '<span></span>'.repeat((C.toD(month + '-01').getDay() + 6) % 7);
  for (let i = 1; i <= len; i++) { const x = C.dayIn(month, i), v = Math.max(0, by[x] || 0), o = m.cap && v > lim, z = v ? Math.round(17 + Math.sqrt(Math.min(v, 2000)) * .5) : 0; d += `<button id="d${i}" data-day="${x}" class="${o ? 'o' : x > T ? 'f' : ''}" aria-pressed="${x === sel}" aria-label="${md(x)}，${v ? '花了 $' + n0(v) : '沒有花費'}${fx[x] ? '，有固定扣款' : ''}"><i style="width:${z}px;height:${z}px"></i><span>${i}</span>${fx[x] ? '<u></u>' : ''}</button>`; }
  const rows = [...m.rows.filter(t => t.date === sel).map(t => row(t)), ...up.filter(u => u.date === sel).map(u => `<button class="row" data-${u.plan ? 'plan' : 'rec'}="${esc(u.plan || u.rec)}"><span>${esc(u.name)}<small>${esc(u.sub)}・到期自動入帳</small></span><span class="num dim">${u.type === 'income' ? '+' : ''}$${n0(u.amt)}</span></button>`)];
  for (const { t, x } of C.debts(st)) if (x.back?.date === sel) rows.push(`<button class="row" data-split="${esc(t.id)}"><span>${esc(x.who)}還你<small>${esc(t.note || cat(t.cat).name)}・收到${esc(acct(x.back.acct))}，不算收入</small></span><span class="num dim">+$${n0(x.amt)}</span></button>`);
  const tot = m.rows.filter(t => t.date === sel).reduce((a, t) => a + C.cost(t), 0);
  return `<div class="cal"><div class="wk">${[...'一二三四五六日'].map(x => `<span>${x}</span>`).join('')}</div><div class="days">${d}</div>
  <div class="lg"><span>圓越大花越多</span>${m.cap ? `<span><i style="width:11px;height:11px;border-radius:50%;background:var(--red)"></i>超過 $${n0(lim)}</span>` : ''}<span><i style="width:14px;height:3px;border-radius:2px;background:var(--ink)"></i>固定扣款</span></div></div>
  <div class="dayb"><div class="t"><span>${md(sel)} 週${wd(sel)}${sel === T ? '，今天' : ''}</span><span>${tot ? $$(tot) : ''}</span></div>${rows.join('') || `<p class="dim" style="padding-top:8px">${sel > T ? '還沒有安排扣款' : '沒有帳目'}</p>`}</div>`;
}
const splitText = t => { const o = vals(t.split).filter(x => !x.back); return `付了 $${n0(t.amt)}，代墊 $${n0(C.lent(t))}${o.length ? `，${esc(o.map(x => x.who).join('、'))}還沒還` : '，都還了'}`; };
function row(t, date) {
  const tr = t.type === 'transfer', adj = t.type === 'adjust', plus = t.type === 'income' || t.type === 'refund' || (adj && t.amt > 0);
  const sub = [date && `${t.date.slice(0, 4)}/${md(t.date)}`, tr ? `${acct(t.acct)} → ${acct(t.to)}` : adj ? acct(t.acct) : `${cat(t.cat).name}・${t.type === 'income' ? acct(t.acct) : payName(t.acct)}`, t.sub, t.type === 'refund' && '退款', t.rec && '固定', t.order && st.book.orders?.[t.order] && `網購${st.book.orders[t.order].got ? '' : '，等收貨'}`].filter(Boolean).join('・');
  return `<button class="row" data-${t.plan ? 'plan' : 'tx'}="${esc(t.plan || t.id)}"><span>${esc(t.note || (tr ? '轉帳' : adj ? '校正餘額' : cat(t.cat).name))}<small>${esc(sub)}</small>${t.memo ? `<small class="mm">${esc(t.memo)}</small>` : ''}${t.split ? `<small>${splitText(t)}</small>` : ''}</span><span class="num${tr || adj ? ' dim' : ''}">${plus ? '+$' + n0(t.amt) : $$(t.split ? C.cost(t) : t.amt)}</span></button>`;
}
function insight(T) {
  const a = C.analysis(st, month, T), now = month === T.slice(0, 7), mm = +month.slice(5), pm = +C.ymAdd(month, -1).slice(5), mx = Math.max(1, ...a.trend.map(x => x.v)), part = now && a.cut !== C.dayIn(C.ymAdd(month, -1), 31);
  const vs = part ? `${pm} 月 1 日到 ${+a.cut.slice(8)} 日` : `${pm} 月`, sign = n => `${n > 0 ? '多' : '少'} $${n0(n)}`;
  const head = a.prev === null ? `<h2>${month < a.first.slice(0, 7) ? '這個月還沒開始記帳' : '還沒有完整的上個月可以比'}</h2><p class="dim">記滿一個完整的月份後，下個月就會自動比較。</p>`
    : `<h2>${a.df ? `比 ${vs}${a.df > 0 ? '多' : '少'}花 $${n0(a.df)}` : `和 ${vs}花得一樣多`}</h2>${a.why ? `<p class="dim">差最多的是${esc(cat(a.why.id).name)}，${sign(a.why.df)}。</p>` : ''}`;
  const most = a.sellers[0]?.v || 1;
  return `<div class="ana"><section>${head}</section>
  <section><h2>每個月花多少</h2>${a.avg !== null ? `<p class="dim">完整月份平均 $${n0(a.avg)}</p>` : ''}<div class="tr">${a.trend.map(x => `<button data-ym="${x.ym}" id="y${x.ym}" aria-pressed="${x.ym === month}" aria-label="${+x.ym.slice(5)} 月花了 $${n0(x.v)}"><span>${n0(x.v)}</span><i style="height:${Math.max(0, x.v) / mx * 110}px"></i><span>${+x.ym.slice(5)} 月</span></button>`).join('')}</div><p class="s dim">點一個月份，整頁換成那個月。${a.trend.some(x => x.ym === T.slice(0, 7)) ? `${+T.slice(5, 7)} 月只算到今天。` : ''}</p></section>
  <section><h2>${mm} 月花在哪裡</h2>${a.cats.map(c => `<button class="g" data-group="${esc(c.id)}"><span><span>${esc(cat(c.id).name)} <span class="s dim">${Math.round(c.share * 100)}%</span></span><b>${$$(c.v)}</b></span><span class="bar"><i style="width:${c.share * 100}%"></i></span>${a.prev !== null ? `<span class="s dim">${c.df ? `比上個月${part ? '同期' : ''}${sign(c.df)}` : '和上個月一樣'}</span>` : ''}</button>`).join('') || '<p class="empty">這個月還沒有花費。</p>'}</section>
  ${a.top.length ? `<section><h2>${mm} 月最大的 ${a.top.length} 筆</h2><p class="s dim">不含分期和固定扣款</p>${a.top.map(t => row(t, 1)).join('')}</section>` : ''}
  <section><h2>${a.year} 年網購</h2>${a.buyN ? `<div class="big" style="font-size:40px">${$$(a.buy)}</div><p class="dim">買了 ${a.buyN} 次，平均一次 $${n0(a.buy / a.buyN)}</p>${a.sellers.slice(0, 5).map(s => `<button class="g" data-seller="${esc(s.name)}"><span><span>${esc(s.name || '沒寫在哪買')} <span class="s dim">${s.n} 次</span></span><b>${$$(s.v)}</b></span><span class="bar"><i style="width:${Math.max(0, s.v) / most * 100}%"></i></span></button>`).join('')}` : '<p class="empty">這一年還沒有網購。在「網購」頁記了就會算進來。</p>'}</section></div>`;
}
function groups(m) {
  const b = st.book.budgets || {}, g = Object.entries(m.by).filter(([id, v]) => v.spent > 0 || v.hold || b[id]).sort((x, y) => y[1].spent - x[1].spent), top = Math.max(1, ...g.map(x => x[1].spent));
  return `<div class="gs">${g.map(([id, v]) => { const rest = b[id] ? b[id] - v.spent - v.hold : 0; return `<button class="g" data-group="${esc(id)}"><span><span>${esc(cat(id).name)}</span><span class="s ${rest < 0 ? 'red' : 'dim'}">${b[id] ? (rest < 0 ? '超過 $' : '預算還有 $') + n0(rest) : ''}</span><b>${$$(v.spent)}</b></span><span class="bar"><i class="${rest < 0 ? 'o' : ''}" style="width:${v.spent > 0 ? Math.max(2, v.spent / top * 100) : 0}%"></i></span></button>`; }).join('') || '<p class="empty">這個月還沒有花費。</p>'}
  <div class="row ln" style="margin-top:8px"><span>收入</span><b>$${n0(m.income)}</b></div>${Object.entries(m.rows.reduce((a, t) => (t.type === 'income' && (a[t.cat] = (a[t.cat] || 0) + t.amt), a), {})).sort((a, b) => b[1] - a[1]).map(([id, v]) => `<button class="row" data-group="${esc(id)}"><span class="dim">${esc(cat(id).name)}</span><span>$${n0(v)}</span></button>`).join('')}<div class="row ln"><span>結餘</span><b>${$$(m.income - m.spent)}</b></div><button class="pill" data-act="find" style="margin-top:4px">搜尋全部帳目</button></div>`;
}
function fixed(T) {
  const m = nums(T), ps = vals(st.book.plans).map(p => ({ p, i: C.planInfo(p, T) })).sort((a, b) => !a.i.left - !b.i.left || (a.i.end < b.i.end ? -1 : 1)), rs = vals(st.book.recs).map(r => ({ r, d: C.nextOcc(r, T) })).sort((a, b) => (a.d || '9') < (b.d || '9') ? -1 : 1);
  return `<div class="top"><h1>固定支出</h1>${gear}</div><div class="body"><div><div>這個月月底前還會扣</div><div class="big">$${n0(m.hold)}</div><div class="s dim">整個月共 $${n0(m.fix + m.hold)}，已經扣了 $${n0(m.fix)}</div></div>
  <div class="head"><h2>信用卡分期</h2><button class="pill" data-new="plan">新增分期</button></div>
  ${ps.map(({ p, i }) => `<button class="card" data-plan="${esc(p.id)}"><span class="a"><b style="font-weight:700">${esc(p.name)}</b><span class="s">每期 <b style="font-size:20px">$${n0(i.per)}</b></span></span><span class="cells">${i.all.map((_, k) => `<i class="${k < i.done ? 'on' : ''}"></i>`).join('')}</span><span class="z"><span>${i.left ? `已扣 ${i.done}／${p.n} 期，還欠 $${n0(i.owe)}` : `${p.n} 期全部扣完`}</span>${i.next ? `<span>${md(i.next.date)} 扣${esc(acct(p.acct))}</span>` : ''}</span>${p.memo ? `<span class="z mm">${esc(p.memo)}</span>` : ''}</button>`).join('') || '<p class="empty">填總額和期數，就會算出每期金額和剩餘款項。</p>'}
  <div class="head" style="margin-top:8px"><h2>訂閱與帳單</h2><button class="pill" data-new="rec">新增固定</button></div>
  <div>${rs.map(({ r, d }) => `<button class="row ln" data-rec="${esc(r.id)}"><span class="d">${d ? md(d) : '—'}</span><span class="m">${esc(r.name)}<small>${r.freq === 'y' ? '每年・' : ''}${esc(acct(r.acct))}${r.type === 'transfer' ? ' → ' + esc(acct(r.to)) : ''}</small>${r.memo ? `<small class="mm">${esc(r.memo)}</small>` : ''}</span><span class="num${r.type === 'expense' ? '' : ' dim'}">${r.type === 'income' ? '+' : ''}$${n0(r.amt)}</span></button>`).join('') || '<p class="empty">房租、訂閱、薪水設定一次，到期就自動入帳。</p>'}</div></div>`;
}
// 網購（含代購、預購）：付了錢還沒拿到的東西。訂單放在 book.orders，每次付款是一筆帶 order 編號的帳目，所以不會記兩次
const sumOf = l => l.reduce((a, t) => a + (t.type === 'refund' ? -t.amt : t.amt), 0);
function orders() {
  return `<div class="top"><h1>網購</h1>${gear}</div><div class="body"><div class="head"><input id="oq" type="search" class="q" aria-label="搜尋網購" placeholder="搜尋商品、賣家、金額、回條" autocomplete="off" value="${esc(oq)}"><button class="pill" data-new="order">新增</button></div>
  <div class="seg"><button id="g0" data-got="" aria-pressed="${!got}">等收貨</button><button id="g1" data-got="1" aria-pressed="${got}">已收到</button></div>${!got && !oq ? waiting() : ''}<div id="olist" style="display:grid;gap:10px">${orderList()}</div></div>`;
}
const late = o => !o.got && o.eta && o.eta < today() ? Math.round((C.toD(today()) - C.toD(o.eta)) / 864e5) : 0;
const waitDays = l => l.length ? Math.round((C.toD(today()) - C.toD(l[0].date)) / 864e5) : 0;
function waiting() { const w = vals(st.book.orders).filter(o => !o.got); return w.length ? `<p id="owait">還有 <b>${w.length}</b> 件沒收到，已經付了 <b>$${n0(w.reduce((a, o) => a + sumOf(paysOf(o.id)), 0))}</b>${w.some(late) ? `，<span class="red">${w.filter(late).length} 件過了預計到貨日</span>` : ''}</p>` : ''; }
function orderList() {
  const q = oq.trim().toLowerCase(), all = vals(st.book.orders).map(o => ({ o, l: paysOf(o.id) })).sort((a, b) => (b.o.at || 0) - (a.o.at || 0));
  const l = all.filter(({ o, l }) => q ? [o.item, o.seller, o.contact, o.receipt, o.note, o.total, ...l.flatMap(t => [t.amt, t.note, t.memo, acct(t.acct), md(t.date)])].join(' ').toLowerCase().includes(q) : !!o.got === got);
  if (!q) l.sort((a, b) => got ? b.o.got - a.o.got : (a.o.eta || '9') < (b.o.eta || '9') ? -1 : (a.o.eta || '9') > (b.o.eta || '9') ? 1 : 0); // 等收貨的，快到的排前面
  return (l.length ? `<table class="tb"><thead><tr><th>品項</th><th>賣家</th><th class="n">金額</th><th class="n">${q ? '到貨' : got ? '收到日' : '預計到貨'}</th></tr></thead><tbody>${l.map(({ o, l }) => { const paid = sumOf(l), due = (o.total || 0) - paid, t = l.at(-1), w = waitDays(l); return `<tr data-order="${esc(o.id)}"><td><button>${esc(o.item)}</button><small>${t ? `${md(t.date)} ${esc(acct(t.acct))}${l.length > 1 ? `，共 ${l.length} 次` : ''}` : '還沒付款'}</small></td><td>${esc(o.seller || '—')}</td><td class="n"><b>$${n0(paid)}</b>${due > 0 ? `<small class="red">還要付 $${n0(due)}</small>` : ''}</td><td class="n">${o.got ? `${md(C.ymd(new Date(o.got)))}${q ? '<small>已收到</small>' : ''}` : `${o.eta ? md(o.eta) : '—'}${late(o) ? `<small class="red">過了 ${late(o)} 天</small>` : w > 0 ? `<small>等了 ${w} 天</small>` : ''}`}</td></tr>`; }).join('')}</tbody></table>` : '')
    || `<p class="empty">${q ? '找不到符合的網購。' : got ? '還沒有收到的東西。' : '付了錢還沒拿到的都記在這裡，網購、預購、代購都算。收到了再按「收到了」。'}</p>`;
}
function orderView(id) {
  const o = st.book.orders?.[id]; if (!o) return; const l = paysOf(id), paid = sumOf(l), due = (o.total || 0) - paid, urls = [...new Set(`${o.contact || ''} ${o.receipt || ''}`.match(/https?:\/\/[^\s<>"'，。）)]+/g) || [])].slice(0, 3);
  cur = { k: 'orderView', id };
  show(`<div class="f"><h2>${esc(o.item)}</h2><div class="row"><span>在哪買、跟誰買<small>${esc(o.contact || '')}</small></span><b>${esc(o.seller || '沒寫')}</b></div>
  ${o.eta || !o.got ? `<div class="row"><span>預計到貨</span><b class="${late(o) ? 'red' : ''}">${o.eta ? md(o.eta) + (late(o) ? `，過了 ${late(o)} 天` : '') : '沒填'}</b></div>` : ''}
  <div class="row"><span>已經付了${o.total ? `<small>總額 $${n0(o.total)}</small>` : ''}</span><b style="font-size:20px">$${n0(paid)}</b></div>${due > 0 ? `<div class="row"><span>還要付</span><b class="red">$${n0(due)}</b></div>` : ''}
  <div>${l.map(t => `<button class="row ln" data-tx="${esc(t.id)}"><span class="d">${md(t.date)}</span><span class="m">從${esc(acct(t.acct))}<small>${esc([t.note, t.memo].filter(Boolean).join('・'))}</small></span><span class="num">${t.type === 'refund' ? '+$' + n0(t.amt) : '$' + n0(t.amt)}</span></button>`).join('')}</div>
  <button class="pill" data-act="repay">${l.length ? '再付一筆（二補、運費、退款）' : '記付款'}</button>
  ${o.note ? `<p>${esc(o.note)}</p>` : ''}${o.receipt ? `<div class="empty rc">${esc(o.receipt)}</div>` : ''}${urls.map(u => `<a class="pill" href="${esc(u)}" target="_blank" rel="noopener noreferrer">開啟 ${esc(u.replace(/^https?:\/\//, '').slice(0, 28))}…</a>`).join('')}
  <div class="acts"><button class="btn" data-act="gotit">${o.got ? '改回等收貨' : '收到了'}</button><button class="btn alt" data-act="editorder">修改</button><button class="btn alt" data-act="close">關閉</button></div></div>`);
}
// 貼上 Google 表單回條時，把還空著的欄位先猜好
function guess(txt) {
  const s = txt.normalize('NFKC'), pay = s.match(/(?:匯款|轉帳|付款|應付|總)?(?:金額|總計|總額|合計)[^\d\n]{0,12}\n?\s*(?:NT)?\$?\s*(\d[\d,]*)(?!\d)/), ti = txt.match(/「([^」\n]{2,40})」/), se = txt.match(/(?:賣家|賣場|商店|團主|代購|主購)[^\S\n]*[:：][^\S\n]*(\S[^\n]{0,20})/);
  return { item: ti?.[1], seller: se?.[1].trim(), amt: pay ? +pay[1].replace(/,/g, '') : null };
}
function worth(T) { // 還沒設定餘額的帳戶不算進淨資產
  const x = C.balances(st, T); let own = 0, owe = 0, un = 0;
  for (const a of accts()) a.unset ? un++ : x.b[a.id] < 0 ? owe -= x.b[a.id] : own += x.b[a.id];
  const due = C.debts(st).filter(d => !d.x.back).reduce((a, d) => a + d.x.amt, 0); own += due;
  return { ...x, own, owe, net: own - owe, un, due };
}
function assets(T) {
  const x = worth(T), tot = x.own + x.owe || 1, as = accts(), cards = as.filter(a => a.type === 'card');
  return `<div class="top"><h1>資產</h1>${gear}</div><div class="body">${x.un === as.length ? '<p class="empty">這頁不設定也能記帳。想知道自己有多少錢時，再點下面的帳戶填餘額。</p>' : `<div><div>淨資產</div><div class="big" style="font-size:clamp(34px,13vw,56px)">${$$(x.net)}</div></div>
  <div style="display:flex;gap:3px;height:28px;border-radius:10px;overflow:hidden;background:var(--soft)"><i style="width:${x.own / tot * 100}%;background:var(--ink)"></i><i style="width:${x.owe / tot * 100}%;background:var(--red)"></i></div>
  <div class="row" style="min-height:0"><span>擁有 <b>$${n0(x.own)}</b></span><span>欠款 <b class="red">$${n0(x.owe)}</b></span></div>${x.un ? `<p class="s dim">還有 ${x.un} 個帳戶沒設定餘額，沒有算進來。</p>` : ''}`}
  <div class="head"><h2>我的錢</h2><button class="pill" data-new="acct">新增帳戶</button></div>
  <div>${as.filter(a => a.type !== 'card').map(a => `<button class="row ln" data-acct="${esc(a.id)}"><span>${esc(a.name)}</span>${a.unset ? '<span class="red s">設定餘額</span>' : `<span class="num${x.b[a.id] < 0 ? ' red' : ''}">${$$(x.b[a.id])}</span>`}</button>`).join('')}</div>
  ${C.debts(st).length ? `<button class="card cc" data-act="owed"><span class="m"><b style="font-size:17px;font-weight:700">別人欠我</b><small>${x.due ? '看誰還沒還' : '都還清了，點進去看紀錄'}</small></span><b style="font-size:20px">$${n0(x.due)}</b></button>` : ''}
  ${cards.length ? '<h2 style="margin-top:8px">信用卡</h2>' : ''}${cards.map(a => { const due = -x.b[a.id] - x.fut[a.id]; if (a.unset) return `<button class="card cc" data-acct="${esc(a.id)}"><span class="m"><b style="font-size:17px;font-weight:700">${esc(a.name)}</b><small>${a.close ? `每月 ${a.close} 號結帳，${a.due} 號截止` : `未到期分期 $${n0(x.fut[a.id])}`}</small></span><span class="red s">${a.close ? '設定欠款' : '設定欠款、結帳日'}</span></button>`; const q = C.bill(st, a.id, T); if (q) return `<div class="card cc"><button class="m" data-acct="${esc(a.id)}"><b style="font-size:17px;font-weight:700">${esc(a.name)}</b><small class="${q.left > 0 && q.days <= 7 ? 'red' : ''}">${q.left > 0 ? dueText(q) : '這期沒有要繳的'}</small><small>${md(q.next)} 結帳，還沒出帳 $${n0(q.later)}</small><small>未到期分期 $${n0(x.fut[a.id])}</small></button><span style="text-align:right"><small class="s dim">這期待繳</small><br><b class="${q.left > 0 ? 'red' : ''}" style="font-size:20px">$${n0(q.left)}</b></span>${q.left > 0 ? `<button class="pay" data-pay="${esc(a.id)}">繳卡費</button>` : ''}</div>`; return `<div class="card cc"><button class="m" data-acct="${esc(a.id)}"><b style="font-size:17px;font-weight:700">${esc(a.name)}</b><small>未到期分期 $${n0(x.fut[a.id])}</small><small class="red">設定結帳日、截止日</small></button><span style="text-align:right"><small class="s dim">${due < 0 ? '溢繳' : '待繳'}</small><br><b class="${due > 0 ? 'red' : ''}" style="font-size:20px">$${n0(due)}</b></span>${due > 0 ? `<button class="pay" data-pay="${esc(a.id)}">繳卡費</button>` : ''}</div>`; }).join('')}</div>`;
}
function setup() {
  const b = st.book.budgets || {}, has = ['_total', ...cats().filter(c => !c.inc && b[c.id]).map(c => c.id)], bk = st.book.backup;
  const act = (k, t, s) => `<button class="set" data-act="${k}"><b>${t}</b><small>${s}</small></button>`;
  return `<div class="top" style="justify-content:flex-start;padding-left:8px"><button class="ic" data-tab="over" aria-label="回總覽">‹</button><h1>設定</h1></div><div class="body"><h2>每月預算</h2>
  <div>${has.map(id => `<div class="bl"><label for="b-${esc(id)}">${id === '_total' ? '整個月' : esc(cat(id).name)}</label><input id="b-${esc(id)}" data-b="${esc(id)}" inputmode="numeric" placeholder="${id === '_total' ? '分類加總' : '不設'}" value="${b[id] ? n0(b[id]) : ''}"></div>`).join('')}</div>
  <label class="set" style="align-self:flex-start;min-height:44px;border-radius:22px;display:grid;place-items:center"><b class="red" style="font-size:15px;font-weight:700">加一類預算</b><select id="addb" aria-label="加一類預算"><option value="">選一類</option>${opt(catOpts().filter(([k]) => !has.includes(k)))}</select></label>
  <h2 style="margin-top:10px">分類與帳戶</h2>${act('cats', '編輯分類與常用品項', '首頁八格和下方小字都從這裡改')}
  <label class="set"><b>預設付款方式</b><small>目前是${esc(payName(defAcct()))}</small><select id="defacct" aria-label="預設付款方式">${opt(payOpts(false, defAcct()), defAcct())}</select></label>
  <h2 style="margin-top:10px">資料</h2>${TRIAL ? '<p class="empty">匯出、備份和還原要在正式版才能用。</p>' : act('xls', '匯出 Excel', '帳目、網購、分期、帳戶各一張表') + act('backup', '備份到檔案', bk ? `上次備份：${bk >= C.toD(today()).getTime() ? '今天' : md(C.ymd(new Date(bk)))}` : '換手機或清除瀏覽器前先存一份') + act('restore', '從備份還原', '用備份檔換掉現在這本帳')}
  <p class="s dim">${mode === 'live' ? '帳目只存在這台裝置的瀏覽器裡，沒有上傳到任何地方。清除瀏覽器資料或手機遺失，就只能靠備份檔救回來。' : ''}</p></div>`;
}

// ---------- 表單 ----------
const F = {
  tx: { t: v => v.id ? '修改這筆' : v.note === '繳卡費' ? '繳卡費' : '新增一筆', f: v => v.type === 'adjust' ? [['amt', '調整金額', 'num'], ['date', '日期', 'date'], ['note', '備註', 'text']] : [['type', '', 'seg', (v.split ? ['expense'] : v.order ? ['expense', 'refund'] : ['expense', 'income', 'transfer', 'refund']).map(k => [k, KIND[k]])], ['amt', '金額', 'num'], ['note', '品項', 'text'], ...(v.type === 'transfer' ? [['acct', '從', 'sel', acctOpts()], ['to', '到', 'sel', acctOpts()]] : [['cat', '分類', 'sel', catOpts(v.type === 'income')], ['acct', v.type === 'income' ? '收到哪裡' : v.type === 'refund' ? '退到哪裡' : '怎麼付', 'sel', payOpts(v.type === 'income', v.acct)]]), ['date', '日期', 'date'], ['memo', '備註（選填）', 'text']],
    ok: v => !v.amt ? '請填金額' : C.lent(v) > v.amt ? `代墊共 $${n0(C.lent(v))}，金額不能比它少` : v.type !== 'adjust' && v.amt < 0 ? '金額請填正數，退款請選「退款」' : v.type === 'transfer' && v.acct === v.to ? '轉出和轉入要選不同帳戶' : !v.date ? '請選日期' : v.date > today() ? '還沒到的日期請用「固定」頁' : '',
    save(v, old) { const t = { ...strip(v), cat: v.type === 'transfer' || v.type === 'adjust' ? null : v.cat, to: v.type === 'transfer' ? v.to : null, at: v.at || Date.now() }; return write(putTx(v.id || uid('t'), t, old?.date.slice(0, 7))); }, del: v => delTx(v) },
  order: { t: v => v.id ? '修改網購' : '新增網購', f: v => [['item', '品項', 'text', , '買了什麼'], ['seller', '賣家', 'text', , '賣場、官網或代購'], ...(v.id ? [] : [['amt', '金額', 'num', , '還沒付就空著'], ['acct', '怎麼付', 'sel', payOpts(false, v.acct)], ['date', '付款日', 'date'], ['cat', '分類', 'sel', catOpts()]]), ['eta', '預計到貨', 'date'],
      ['', '更多：回條、分次付款、備註（選填）', 'more'], ['receipt', '回條', 'area', , '整段貼上，會試著帶入上面的空格'], ['total', '總額', 'num', , '分次付才填'], ['contact', '聯絡方式', 'text', , 'IG、LINE 或網址'], ['note', '備註', 'text', , '例如匯款末五碼']],
    info: v => v.id ? `刪除會連同 ${paysOf(v.id).length} 筆付款一起刪掉。` : '付款會自動記進帳本，不用再記一次。',
    ok: v => !v.item?.trim() ? '請填買了什麼' : v.total < 0 || v.amt < 0 ? '金額請填正數' : !v.id && v.amt && !v.date ? '請選付款日' : !v.id && v.amt && v.date > today() ? '付款日不能是未來' : '',
    save(v) { const id = v.id || uid('o'), o = { item: v.item.trim(), seller: (v.seller || '').trim(), eta: v.eta || null, contact: (v.contact || '').trim(), total: v.total || null, receipt: (v.receipt || '').trim(), note: (v.note || '').trim(), at: v.at || Date.now() }; return write([{ d: { orders: { [id]: o } } }, ...(!v.id && v.amt ? putTx(uid('t'), { type: 'expense', amt: v.amt, cat: v.cat, acct: v.acct, to: null, date: v.date, note: o.item, at: Date.now(), order: id }) : [])]); },
    del: v => [{ d: { orders: { [v.id]: null } } }, ...paysOf(v.id).flatMap(delTx)] },
  plan: { t: v => v.id ? '修改分期' : '新增分期', f: () => [['name', '品項', 'text'], ['total', '總金額', 'num'], ['n', '總期數', 'num'], ['paid0', '開始記帳前已經繳了幾期', 'num'], ['nx', '下一期扣款日', 'date'], ['cat', '分類', 'sel', catOpts()], ['acct', '信用卡', 'sel', acctOpts(a => a.type === 'card')], ['memo', '備註（選填）', 'text']],
    info: v => { if (!(v.total > 0 && v.n > 1 && v.n <= 120)) return ''; const p = C.parts({ total: v.total, n: v.n, date: '2026-01-01' }), left = p.slice(v.paid0 || 0); return `每期 $${n0(p.at(-1).amt)}${p[0].amt !== p[1].amt ? `（第一期 $${n0(p[0].amt)}）` : ''}，還剩 ${left.length} 期共 $${n0(left.reduce((a, x) => a + x.amt, 0))}`; },
    ok: v => !v.name ? '請填品項' : !(v.total > 0) ? '請填總金額' : !(v.n > 1 && v.n <= 120) ? '期數請填 2 到 120' : (v.paid0 || 0) < 0 || v.paid0 >= v.n ? '已繳期數要小於總期數' : !v.nx ? '請選下一期扣款日' : !v.acct ? '分期要記在信用卡上，請先到「資產」新增信用卡' : '',
    save(v) { const k = v.paid0 || 0, day = +v.nx.slice(8); return write([{ d: { plans: { [v.id || uid('p')]: { name: v.name, total: v.total, n: v.n, paid0: k, cat: v.cat, acct: v.acct, day, memo: v.memo || null, date: C.dayIn(C.ymAdd(v.nx.slice(0, 7), -k), day) } } } }]); }, del: v => [{ d: { plans: { [v.id]: null } } }] },
  rec: { t: v => v.id ? '修改固定收支' : '新增固定收支', f: v => [['type', '', 'seg', ['expense', 'income', 'transfer'].map(k => [k, KIND[k]])], ['name', '名稱', 'text'], ['amt', '金額', 'num'], ['freq', '', 'seg', [['m', '每月'], ['y', '每年']]], ...(v.freq === 'y' ? [['month', '月份', 'sel', Array.from({ length: 12 }, (_, i) => [i + 1, `${i + 1} 月`])]] : []), ['day', '幾號', 'num'], ...(v.type === 'transfer' ? [['acct', '從', 'sel', acctOpts()], ['to', '到', 'sel', acctOpts()]] : [['cat', '分類', 'sel', catOpts(v.type === 'income')], ['acct', v.type === 'income' ? '收到哪裡' : v.type === 'refund' ? '退到哪裡' : '怎麼付', 'sel', payOpts(v.type === 'income', v.acct)]]), ['memo', '備註（選填）', 'text']],
    info: v => v.id ? '改金額只影響之後的扣款，已入帳的不變。' : '從今天起算，到期自動入帳。', ok: v => !v.name ? '請填名稱' : !(v.amt > 0) ? '請填金額' : !(v.day >= 1 && v.day <= 31) ? '日期請填 1 到 31' : v.type === 'transfer' && v.acct === v.to ? '轉出和轉入要選不同帳戶' : '',
    save(v, old) { const { id, ...r } = v; if (!old) r.start = today(); else if (old.day !== r.day || old.freq !== r.freq || old.month !== r.month) r.posted = today(); r.month = r.freq === 'y' ? +r.month : null; r.to = r.type === 'transfer' ? r.to : null; if (r.type === 'transfer') r.cat = null; const ok = write([{ d: { recs: { [id || uid('r')]: r } } }]); if (ok) postDue(); return ok; }, del: v => [{ d: { recs: { [v.id]: null } } }] },
  way: { t: v => `${v.id ? (v.type === 'bank' ? '這是哪家銀行？' : '這是哪張卡？') : v.type === 'bank' ? '新增銀行' : '新增信用卡'}`, f: v => [['name', v.type === 'bank' ? '銀行名稱，自己看得懂就好' : '卡片名稱，自己看得懂就好', 'text']],
    info: v => v.id ? '之前用它記的帳，名稱會一起換。' : `${v.type === 'bank' ? '餘額' : '欠款、結帳日和截止日'}想管的時候再到「資產」設定。`, ok: v => !v.name ? '請填名稱' : accts().some(a => a.id !== v.id && a.type === v.type && a.name === v.name) ? '已經有同樣名稱的了' : '',
    save(v) { const id = v.id || uid('a'); if (!write([{ d: { accts: { [id]: v.id ? { name: v.name } : { name: v.name, type: v.type, open: 0, o: Date.now(), unset: 1 } } } }])) return false; setWay(id); return true; }, can: () => false },
  acct: { t: v => v.id ? v.name0 : '新增帳戶', f: v => [['name', '名稱', 'text'], ...(v.id ? [] : [['type', '種類', 'sel', Object.entries(TYPES)]]), ['bal', v.type === 'card' ? '目前欠款（不含未到期分期）' : v.type === 'invest' ? '目前市值' : '目前餘額', 'num'], ...(v.type === 'card' ? [['close', '結帳日，每月幾號（選填，月底填 31）', 'num'], ['due', '繳款截止日，每月幾號（選填）', 'num']] : [])],
    info: v => v.unset ? '填了之後就會跟著每筆帳自動增減，不會算成收入或支出。' : v.id ? '改了數字會記成一筆「校正餘額」，不算收入或支出。' : '', ok: v => !v.name ? '請填名稱' : v.bal == null && !v.unset ? '請填金額，沒有就填 0' : v.type === 'card' && [v.close, v.due].some(x => x != null && !(x >= 1 && x <= 31)) ? '日期請填 1 到 31' : v.type === 'card' && !v.close !== !v.due ? '結帳日和截止日要一起填，才算得出這期要繳多少' : v.type === 'card' && v.close && v.close === v.due ? '結帳日和截止日不能是同一天' : '',
    save(v, old) { const s = v.type === 'card' ? -1 : 1, cd = v.type === 'card' ? { close: v.close || null, due: v.due || null } : {}; if (!v.id) return write([{ d: { accts: { [uid('a')]: { name: v.name, type: v.type, open: v.bal * s, o: Date.now(), ...cd } } } }]); const l = []; if (v.unset) { const d = { name: v.name, ...cd }; if (v.bal != null) { d.open = v.bal * s - (old.real - old.open); d.unset = null; } return write([{ d: { accts: { [v.id]: d } } }]); } const df = (v.bal - old.bal) * s; if (v.name !== old.name || (cd.close || null) !== (old.close || null) || (cd.due || null) !== (old.due || null)) l.push({ d: { accts: { [v.id]: { name: v.name, ...cd } } } }); if (df) l.push(...putTx(uid('t'), { type: 'adjust', amt: df, acct: v.id, cat: null, to: null, date: today(), note: v.type === 'invest' ? '更新市值' : '校正餘額', at: Date.now() })); return !l.length || write(l); },
    can: v => accts().length > 1 && ![...C.txns(st), ...vals(st.book.plans), ...vals(st.book.recs)].some(t => t.acct === v.id || t.to === v.id || vals(t.split).some(x => x.back?.acct === v.id)), del: v => [{ d: { accts: { [v.id]: null } } }] },
};
const T0 = {
  tx: id => C.txns(st).find(t => t.id === id),
  plan: id => { const p = st.book.plans?.[id]; return p && { ...p, id, paid0: p.paid0 || 0, nx: C.parts(p)[p.paid0 || 0].date }; },
  way: id => { const a = st.book.accts?.[id]; return a && { id, type: a.type, name: plain(a) ? '' : a.name }; },
  order: id => st.book.orders?.[id] && { ...st.book.orders[id], id },
  rec: id => st.book.recs?.[id] && { ...st.book.recs[id], id },
  acct: id => { const a = st.book.accts?.[id], x = C.balances(st, today()); return a && { id, name: a.name, name0: a.name, type: a.type, close: a.close, due: a.due, unset: a.unset, open: a.open, real: x.b[id] + (a.type === 'card' ? x.fut[id] : 0), bal: a.unset ? null : a.type === 'card' ? -x.b[id] - x.fut[id] : x.b[id] }; },
};
const aCard = () => accts().find(a => a.type === 'card')?.id;
const lastPay = () => C.txns(st).filter(t => t.order).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
const blank = { way: () => ({ name: '' }), order: () => { const t = lastPay(); return { date: today(), cat: t?.cat || 'shop', acct: st.book.accts[t?.acct] ? t.acct : accts().find(a => a.type === 'bank')?.id || defAcct() }; }, tx: () => ({ type: 'expense', cat: 'etc', acct: defAcct(), date: today(), note: '' }), plan: () => ({ paid0: 0, cat: 'shop', acct: aCard(), nx: today() }), rec: () => ({ type: 'expense', freq: 'm', day: +today().slice(8), month: +today().slice(5, 7), cat: 'fun', acct: aCard() || defAcct() }), acct: () => ({ type: 'bank' }) };
const show = html => { $('dlg').innerHTML = html; if (!$('dlg').open) $('dlg').showModal(); };
const close = () => { cur = null; if ($('dlg').open) $('dlg').close(); };
function form(k, id, over) { const old = id ? T0[k](id) : null; if (id && !old) return; cur = { k, id, v: { ...(old || blank[k]()), ...over }, old }; paint(); }
// 買過的賣家：最近用的排前面，打字時只留符合的
function sellers(txt) {
  const q = (txt || '').trim().toLowerCase(), l = [...new Set(vals(st.book.orders).sort((a, b) => (b.at || 0) - (a.at || 0)).map(o => o.seller).filter(Boolean))];
  return l.some(s => s.toLowerCase() === q) ? '' : l.filter(s => s.toLowerCase().includes(q)).slice(0, 6).map(s => `<button type="button" data-use="${esc(s)}">${esc(s)}</button>`).join('');
}
function useSeller(s) {
  const v = cur.v, c = vals(st.book.orders).filter(o => o.seller === s && o.contact).sort((a, b) => (b.at || 0) - (a.at || 0))[0]?.contact; v.seller = $('f-seller').value = s;
  if (c && (!v.contact || v.contact === cur.auto?.contact)) { v.contact = $('f-contact').value = c; (cur.auto ||= {}).contact = c; } $('sellers').innerHTML = '';
}
function paint() {
  const { k, v, old } = cur, d = F[k], fs = d.f(v); if ($('more') && $('dlg').open) cur.more = $('more').open;
  for (const [n, , t, o] of fs) if (t === 'sel' && o.length && !o.some(x => String(x[0]) === String(v[n]))) v[n] = o[0][0];
  show(`<form class="f${k === 'order' ? ' tbf' : ''}" data-form autocomplete="off"><h2>${esc(d.t(v))}</h2>${fs.map(([n, l, t, o, ph]) => t === 'more' ? `<details id="more"${cur.more || v.receipt || v.total || v.contact || v.note ? ' open' : ''}><summary>${esc(l)}</summary>` : t === 'seg' ? `<div class="seg">${o.map(([a, b]) => `<button type="button" data-seg="${n}" data-v="${a}" aria-pressed="${v[n] === a}">${b}</button>`).join('')}</div>` : `<label>${esc(l)}${t === 'sel' ? `<select id="f-${n}" data-f="${n}">${opt(o, v[n])}</select>` : t === 'area' ? `<textarea id="f-${n}" data-f="${n}" rows="3" placeholder="${esc(ph || '')}">${esc(v[n] ?? '')}</textarea>` : `<input id="f-${n}" data-f="${n}" data-t="${t}" ${t === 'num' ? `inputmode="${k === 'tx' && v.type === 'adjust' || k === 'acct' ? 'text' : 'numeric'}"` : `type="${t}"`} placeholder="${esc(ph || '')}" value="${esc(v[n] ?? '')}">`}</label>${n === 'seller' ? `<div class="chips" id="sellers">${sellers(v.seller)}</div>` : ''}`).join('')}${fs.some(x => x[2] === 'more') ? '</details>' : ''}
  ${k === 'order' && old ? '<button type="button" class="pill" data-act="unorder">移出網購，只留下帳目</button>' : ''}${k === 'tx' && old && v.type === 'expense' && !v.rec && !st.book.orders?.[v.order] ? '<button type="button" class="pill" data-act="toorder">還沒拿到東西，放進網購</button>' : ''}
  ${k === 'tx' && old && v.type === 'expense' ? `<button type="button" class="pill" data-split="${esc(v.id)}">${v.split ? '代墊：看誰還沒還' : '這筆有幫別人代墊'}</button>` : ''}<p class="s dim" id="info">${esc(d.info?.(v) || '')}</p><p class="err" id="ferr" role="alert"></p>
  <div class="acts"><button class="btn">儲存</button>${old && (!d.can || d.can(v)) ? '<button type="button" class="btn del" data-act="del">刪除</button>' : ''}<button type="button" class="btn alt" data-act="close">取消</button></div></form>`);
}
const num = s => { const t = String(s).normalize('NFKC').replace(/[,\s$]/g, '').replace(/−/g, '-'); return t === '' || isNaN(t) ? null : Math.round(+t); };

function more() {
  const g = l => `<div class="cats" style="padding:0">${l.map(c => `<button class="cat" data-pick="${esc(c.id)}" aria-pressed="${c.id === H.cat}">${face(c)}<span>${esc(c.name)}</span></button>`).join('')}</div>`, main = homeCats();
  cur = { k: 'more' }; show(`<div class="f"><h2>其他支出</h2>${g(cats().filter(c => !c.inc && !main.includes(c.id)))}<h2>收入</h2>${g(cats().filter(c => c.inc && c.id !== 'inc').concat(cats().filter(c => c.id === 'inc')))}<div class="acts"><button class="btn alt" style="flex:1" data-act="xfer">轉帳／提款／存款</button><button class="btn alt" data-act="cats">調整八格</button><button class="btn alt" data-act="close">關閉</button></div></div>`);
}
function way() { // 一張選單選完：方式和哪家銀行、哪張卡
  const inc = cat(H.cat).inc, l = k => accts().filter(a => a.type === k);
  const line = a => `<div class="way"><button data-way="${esc(a.id)}" aria-pressed="${a.id === H.acct}">${esc(a.name)}${PLAIN[a.type] && plain(a) ? '<small>還沒取名</small>' : ''}</button>${PLAIN[a.type] ? `<button class="red" data-rename="${esc(a.id)}" aria-label="${esc(a.name)} ${plain(a) ? '取名' : '改名'}">${plain(a) ? '取名' : '改名'}</button>` : ''}</div>`;
  const sec = (t, sub, k, add) => `<section><div class="head"><h2>${t}${sub ? `<small>${sub}</small>` : ''}</h2>${add ? `<button class="pill" data-addway="${k}">${add}</button>` : ''}</div>${l(k).map(line).join('') || `<p class="s dim">還沒有，按右邊新增。</p>`}</section>`;
  cur = { k: 'way' }; show(`<div class="f">${l('cash').length ? sec('現金', '', 'cash') : ''}${sec('即時轉帳', inc ? '轉入哪家銀行' : '從哪家銀行轉出', 'bank', '新增銀行')}${inc ? '' : sec('信用卡', '刷哪一張', 'card', '新增信用卡')}<div class="acts"><button class="btn alt" style="flex:1" data-act="close">關閉</button></div></div>`);
}
function setWay(id) { H = { ...H, acct: id, last: '', undo: null }; if (H.per && st.book.accts[id]?.type !== 'card') { H.per = 0; toast('分期只能用信用卡，已改成不分期'); } }
// 代墊：同一張表，給首頁還沒記的那筆（tx 為空）或已經記好的帳用
function split(id) {
  const t = id ? T0.tx(id) : null; if (id && !t) return;
  const total = t ? t.amt : H.text !== null ? parsed()?.amt || 0 : +H.n || 0, l = t ? vals(t.split) : (H.split || []).map(x => ({ ...x }));
  cur = { k: 'split', tx: id || null, fix: !!t || H.text !== null, total, old: l, rows: l.length ? l.map(x => ({ ...x })) : [{ who: '', amt: null }] }; paintSplit();
}
const people = () => [...new Set(C.debts(st).map(d => d.x.who))];
function paintSplit(err) {
  const { rows, total, fix, tx } = cur, used = rows.map(x => x.who), sug = people().filter(w => !used.includes(w)).slice(0, 6);
  show(`<form class="f" data-splitf autocomplete="off"><h2>幫誰先付了多少</h2><label>這筆總共付了<input id="sp-t" inputmode="numeric" value="${total || ''}"${fix ? ' readonly' : ''}></label>
  <div style="display:grid;gap:8px">${rows.map((x, i) => x.back ? `<div class="sp"><span>${esc(x.who)} $${n0(x.amt)}<small class="dim"> ${md(x.back.date)} 還到${esc(acct(x.back.acct))}</small></span><button type="button" class="red" data-unback="${esc(x.id)}">改成沒還</button></div>` : `<div class="sp"><input id="sp-w${i}" data-sp="${i}" data-c="who" maxlength="12" aria-label="誰" placeholder="誰" value="${esc(x.who)}"><input id="sp-a${i}" data-sp="${i}" data-c="amt" inputmode="numeric" aria-label="欠多少" placeholder="欠多少" value="${x.amt ?? ''}">${x.id ? `<button type="button" class="red" data-back="${esc(tx)}" data-sid="${esc(x.id)}">已還</button>` : `<button type="button" class="red" data-sprm="${i}" aria-label="拿掉這一列">刪除</button>`}</div>`).join('')}</div>
  ${sug.length ? `<div class="chips">${sug.map(w => `<button type="button" data-who="${esc(w)}">${esc(w)}</button>`).join('')}</div>` : ''}
  <div class="acts"><button type="button" class="pill" data-act="spadd">再加一個人</button><button type="button" class="pill" data-act="speven">和我平分</button></div>
  <p id="sp-me">${splitMe()}</p><p class="err" id="ferr" role="alert">${esc(err || '')}</p>
  <div class="acts"><button class="btn">${tx ? '儲存' : '好'}</button>${!tx && H.split ? '<button type="button" class="btn del" data-act="spoff">不代墊了</button>' : ''}${people().length && !tx ? '<button type="button" class="btn alt" data-act="owed">誰還沒還</button>' : ''}<button type="button" class="btn alt" data-act="close">取消</button></div></form>`);
}
const splitMe = () => { const m = (cur.total || 0) - mine(cur.rows); return m < 0 ? '<span class="red">代墊的加起來比總金額還多</span>' : `自己的部分 <b>$${n0(m)}</b>，只有這部分算進花費。`; };
function saveSplit() {
  const { tx, total, old } = cur, l = cur.rows.map(x => ({ ...x, who: x.who.trim() })).filter(x => x.who || x.amt), bad = m => { $('ferr').textContent = m; };
  if (!(total > 0)) return bad('請填總共付了多少'); if (l.some(x => !x.who)) return bad('請填是誰欠的'); if (l.some(x => !(x.amt > 0))) return bad('請填每個人欠多少'); if (mine(l) > total) return bad('代墊的加起來比總金額還多');
  if (!tx) { if (H.text === null) H.n = String(total); H = { ...H, split: l.length ? l : null, last: '', undo: null }; close(); return draw(); }
  const t = T0.tx(tx), d = {}; for (const x of old) if (!l.some(y => y.id === x.id)) d[x.id] = null; for (const x of l) d[x.id || uid('s')] = { who: x.who, amt: x.amt };
  close(); if (write([{ ym: t.date.slice(0, 7), d: { [tx]: { split: l.length ? d : null } } }])) toast('已儲存');
}
function owed() {
  const all = C.debts(st), by = {}; for (const d of all) if (!d.x.back) (by[d.x.who] ||= []).push(d);
  const done = all.filter(d => d.x.back).sort((a, b) => a.x.back.date < b.x.back.date ? 1 : -1).slice(0, 30), nm = t => esc(t.note || cat(t.cat).name);
  cur = { k: 'owed' }; show(`<div class="f"><h2>誰還沒還</h2>${Object.entries(by).map(([w, l]) => [w, l, l.reduce((a, d) => a + d.x.amt, 0)]).sort((a, b) => b[2] - a[2]).map(([w, l, n]) => `<section><div class="head"><h2>${esc(w)}<small>$${n0(n)}</small></h2>${l.length > 1 ? `<button class="pill" data-backall="${esc(w)}">全部已還</button>` : ''}</div>${l.map(({ t, x }) => `<div class="sp"><button class="m" data-split="${esc(t.id)}">${nm(t)}<small class="dim"> ${md(t.date)}</small></button><b>$${n0(x.amt)}</b><button class="red" data-back="${esc(t.id)}" data-sid="${esc(x.id)}">已還</button></div>`).join('')}</section>`).join('') || '<p class="empty">都還清了。</p>'}
  ${done.length ? `<section><h2>已經還的</h2>${done.map(({ t, x }) => `<button class="row" data-split="${esc(t.id)}"><span>${esc(x.who)}<small>${nm(t)}・${md(x.back.date)} 還到${esc(acct(x.back.acct))}</small></span><span class="num dim">$${n0(x.amt)}</span></button>`).join('')}</section>` : ''}<div class="acts"><button class="btn alt" style="flex:1" data-act="close">關閉</button></div></div>`);
}
function back(list) { // 選收到哪裡就完成；只還一部分時，剩下的留著
  if (!list.length) return; const n = list.reduce((a, d) => a + d.x.amt, 0), one = list.length === 1;
  cur = { k: 'back', list, amt: n }; show(`<div class="f"><h2>${esc(list[0].x.who)}還你 $${n0(n)}</h2>${one ? `<label>這次還了多少<input id="bk" inputmode="numeric" value="${n}"></label>` : `<p class="dim">${list.length} 筆一起還清。</p>`}<h2>收到哪裡？</h2><p class="s dim">點一下就記好，不會算成收入。</p>${payOpts(true).map(([id, t]) => `<div class="way"><button data-into="${esc(id)}">${esc(acct(id))}</button></div>`).join('')}<p class="err" id="ferr" role="alert"></p><div class="acts"><button class="btn alt" style="flex:1" data-act="close">取消</button></div></div>`);
}
function into(id) {
  const { list, amt } = cur, one = list.length === 1, full = list[0].x.amt; if (one && !(amt > 0 && amt <= full)) return $('ferr').textContent = `金額請填 1 到 ${n0(full)}`;
  const b = { date: today(), acct: id }, before = st, who = list[0].x.who;
  const l = list.map(({ t, x }) => ({ ym: t.date.slice(0, 7), d: { [t.id]: { split: one && amt < full ? { [x.id]: { amt, back: b }, [uid('s')]: { who, amt: full - amt } } : { [x.id]: { back: b } } } } }));
  close(); if (write(l)) toast(`${who}還了 $${n0(one ? amt : mine(list.map(d => d.x)))}，記到${acct(id)}`, '復原', () => { if (store(before)) draw(); });
}
function editCats() {
  const main = homeCats(); while (main.length < 7) main.push('');
  cur = { k: 'cats' }; show(`<form class="f" data-cats autocomplete="off"><h2>首頁的七格</h2><p class="s dim">第八格固定是「更多」，沒放上首頁的分類都在裡面。</p><div class="slots">${main.map((id, i) => `<label>第 ${i + 1} 格<select id="h-${i}" data-slot>${opt([['', '空著'], ...catOpts()], id)}</select></label>`).join('')}</div>
  <h2>新增分類</h2><label>名稱（選填）<input id="newcat" maxlength="8" placeholder="例如：寵物"></label><label>種類<select id="newkind"><option value="">支出</option><option value="1">收入</option></select></label><label>放在<select id="newslot">${opt([['', '「更多」裡面'], ...main.map((id, i) => [i, `第 ${i + 1} 格${id ? '，換掉' + cat(id).name : ''}`])], '')}</select></label>
  <h2>常用品項</h2><p class="s dim">用空格分開，建議每類五個以內。</p>${cats().map(c => `<label>${esc(c.name)}<input id="it-${esc(c.id)}" data-items="${esc(c.id)}" value="${esc(itemsOf(c.id).join(' '))}"></label>`).join('')}
  <div class="acts"><button class="btn">儲存</button><button type="button" class="btn alt" data-act="close">取消</button></div></form>`);
}
const listHtml = l => l.slice(0, 100).map(t => row(t, 1)).join('') || '<p class="empty">找不到符合的帳目。</p>';
function group(id) { cur = { k: 'group' }; show(`<div class="f"><h2>${+month.slice(5)} 月・${esc(cat(id).name)}</h2><div>${listHtml(C.monthRows(st, month, today()).filter(t => t.cat === id && (C.cost(t) || t.type === 'income')))}</div><div class="acts"><button class="btn alt" style="flex:1" data-act="close">關閉</button></div></div>`); }
const hits = q => C.txns(st).filter(t => `${t.note} ${vals(t.split).map(x => x.who).join(' ')} ${t.memo || ''} ${acct(t.acct)} ${t.to ? acct(t.to) : ''} ${t.cat ? cat(t.cat).name : ''} ${t.amt}`.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => a.date < b.date ? 1 : -1);
function find() { cur = { k: 'find' }; show(`<div class="f"><h2>搜尋帳目</h2><label>品項、備註、帳戶、分類或金額<input id="q" type="search" autocomplete="off"></label><div id="hits">${listHtml(hits(''))}</div><p class="s dim">最多列出最近 100 筆。分期請到「固定」頁看。</p><div class="acts"><button class="btn alt" style="flex:1" data-act="close">關閉</button></div></div>`); }

// ---------- 開帳、備份、還原、匯出 ----------
const app = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
function start() { // 從主畫面圖示打開就直接開帳；在瀏覽器裡先提醒加到主畫面
  if (app()) return begun();
  cur = { k: 'start' }; show(`<div class="f"><h2>先加到主畫面，再開始記</h2><p>iPhone 按「分享」→「加入主畫面」，Android 在瀏覽器選單裡加入，之後都從圖示打開。</p><p class="dim">網頁和主畫面圖示可能各存一本帳，網頁版久沒開也可能被手機清掉。</p><div class="acts"><button class="btn" data-act="begun">還是在這裡開始</button><button class="btn alt" data-act="close">取消</button></div></div>`);
}
function begun() { // 先給三個常用帳戶，餘額等想管的時候再到「資產」設定
  const k = Date.now().toString(36), ac = { ['a0' + k]: { name: '現金', type: 'cash', open: 0, o: 0, unset: 1 }, ['a1' + k]: { name: '銀行帳戶', type: 'bank', open: 0, o: 1, unset: 1 }, ['a2' + k]: { name: '信用卡', type: 'card', open: 0, o: 2, unset: 1 } };
  open({ v: 1, months: {}, book: { since: today(), accts: ac, def: 'a2' + k, budgets: {}, plans: {}, recs: {} } }, '可以開始記了，輸入金額、選分類就好');
}
function open(next, msg) { // 換成正式帳本；存不進去就維持原樣
  const was = mode, back = st; mode = 'live'; if (!store(next)) { mode = was; return; }
  navigator.storage?.persist?.().catch(() => {}); close(); H = fresh(); tab = 'home'; month = today().slice(0, 7); draw(); postDue();
  toast(msg, was === 'live' ? '復原' : '', () => { if (store(back)) { H = fresh(); draw(); } });
}
function check(o) { // 備份檔格式不對就整份拒絕，不要存進壞資料
  const isN = x => typeof x === 'number' && isFinite(x), isD = x => /^\d{4}-\d\d-\d\d$/.test(x), ob = x => x && typeof x === 'object' && !Array.isArray(x), all = (x, f) => x == null || (ob(x) && Object.values(x).every(v => v === null || (ob(v) && f(v))));
  if (!ob(o) || o.app !== 'ledger' || o.v !== 1 || !ob(o.book) || !ob(o.months) || !ob(o.book.accts)) return false;
  const B = o.book, str = x => typeof x === 'string', id = x => x == null || str(x);
  return Object.keys(o.months).every(k => /^\d{4}-\d\d$/.test(k)) && Object.entries(o.months).every(([ym, m]) => all(m, t => KIND[t.type] && isN(t.amt) && isD(t.date) && t.date.startsWith(ym) && str(t.acct) && id(t.cat) && id(t.to) && id(t.order) && id(t.memo) && all(t.split, x => str(x.who) && isN(x.amt) && (x.back == null || (ob(x.back) && isD(x.back.date) && str(x.back.acct))))))
    && Object.keys(B.accts).length > 0 && all(B.accts, a => str(a.name) && TYPES[a.type] && isN(a.open) && [a.close, a.due].every(x => x == null || (Number.isInteger(x) && x >= 1 && x <= 31))) && all(B.plans, p => isN(p.total) && Number.isInteger(p.n) && p.n > 1 && p.n <= 120 && isD(p.date) && isN(p.paid0 || 0) && (p.paid0 || 0) < p.n && id(p.memo)) && all(B.recs, r => KIND[r.type] && isN(r.amt) && isN(r.day) && isD(r.start) && (!r.posted || isD(r.posted)) && (r.freq === 'm' || r.freq === 'y') && id(r.memo))
    && all(B.orders, x => str(x.item) && str(x.seller) && id(x.contact) && id(x.receipt) && id(x.note) && (x.total == null || isN(x.total)) && (x.eta == null || /^\d{4}-\d\d-\d\d$/.test(x.eta))) && all(B.cats, c => str(c.name) && c.name) && (B.home == null || Array.isArray(B.home)) && (B.items == null || (ob(B.items) && Object.values(B.items).every(id))) && (B.budgets == null || (ob(B.budgets) && Object.values(B.budgets).every(x => x === null || isN(x))));
}
async function give(name, type, data) { // 手機用分享（可存到「檔案」），其他用下載；回傳 false 表示取消
  const file = new File([data], name, { type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return true;
}
async function backup() {
  if (mode !== 'live') return toast('範例帳目不用備份');
  if (await give(`我的帳本-備份-${today()}.json`, 'application/json', JSON.stringify({ app: 'ledger', v: 1, at: new Date().toISOString(), ...clean({ book: st.book, months: st.months }) }))) { write([{ d: { backup: Date.now() } }]); toast('備份檔已送出，請確認有存到'); }
}
async function restore(file) {
  let o; try { o = JSON.parse(await file.text()); } catch {}
  if (!check(o)) return toast('這不是這本帳的備份檔，沒有改動任何帳目');
  const next = { v: 1, book: o.book, months: o.months }, l = C.txns(next), ds = l.map(t => t.date).sort();
  cur = { k: 'restore', next }; show(`<div class="f"><h2>還原這份備份？</h2><p>裡面有 ${n0(l.length)} 筆帳目${ds.length ? `，從 ${ds[0].replaceAll('-', '/')} 到 ${ds.at(-1).replaceAll('-', '/')}` : ''}。</p>${mode === 'live' ? `<p class="red">現在這本帳的 ${n0(C.txns(st).length)} 筆會被整本換掉。</p>` : ''}<div class="acts"><button class="btn" data-act="dorestore">還原</button><button class="btn alt" data-act="close">取消</button></div></div>`);
}
let lp; const lib = () => lp ||= new Promise((ok, no) => { if (window.XLSX) return ok(); const s = document.createElement('script'); s.src = 'xlsx.js'; s.onload = ok; s.onerror = () => { lp = null; no(); }; document.head.append(s); });
function workbook() {
  const T = today(), x = worth(T), day = s => ({ t: 'n', v: Math.round((Date.UTC(...s.split('-').map((n, i) => i === 1 ? n - 1 : +n)) - Date.UTC(1899, 11, 30)) / 864e5), z: 'yyyy-mm-dd' });
  const wb = XLSX.utils.book_new(), add = (n, rows, w) => { const s = XLSX.utils.aoa_to_sheet(rows); s['!cols'] = w.map(wch => ({ wch })); if (rows.length > 1) s['!autofilter'] = { ref: s['!ref'] }; XLSX.utils.book_append_sheet(wb, s, n); };
  add('帳目', [['日期', '類型', '品項', '分類', '金額', '帳戶', '轉入帳戶', '備註', '其中代墊', '自己的花費'], ...C.txns(st).sort((a, b) => a.date < b.date ? 1 : -1).map(t => [day(t.date), KIND[t.type], t.note || '', t.cat ? cat(t.cat).name : '', t.amt, acct(t.acct), t.to ? acct(t.to) : '', t.memo || '', C.lent(t) || '', t.type === 'expense' || t.type === 'refund' ? C.cost(t) : ''])], [12, 10, 24, 12, 12, 16, 16, 30, 10, 12]);
  add('代墊', [['日期', '品項', '誰', '金額', '狀態', '還款日', '收到哪裡'], ...C.debts(st).map(({ t, x }) => [day(t.date), t.note || cat(t.cat).name, x.who, x.amt, x.back ? '已還' : '還沒還', x.back ? day(x.back.date) : '', x.back ? acct(x.back.acct) : ''])], [12, 24, 14, 10, 10, 12, 16]);
  add('分期', [['品項', '總額', '期數', '每期', '已扣期數', '剩餘期數', '剩餘金額', '結束日', '信用卡', '備註'], ...vals(st.book.plans).map(p => { const i = C.planInfo(p, T); return [p.name, p.total, p.n, i.per, i.done, i.left, i.owe, day(i.end), acct(p.acct), p.memo || '']; })], [20, 12, 8, 12, 10, 10, 12, 12, 16, 30]);
  add('分期每期明細', [['品項', '第幾期', '扣款日', '金額', '狀態'], ...vals(st.book.plans).flatMap(p => C.parts(p).map(q => [p.name, q.k + 1, day(q.date), q.amt, q.k < (p.paid0 || 0) || q.date <= T ? '已扣' : '未到期']))], [20, 8, 12, 12, 10]);
  add('固定收支', [['名稱', '類型', '金額', '週期', '日期', '帳戶', '轉入帳戶', '備註'], ...vals(st.book.recs).map(r => [r.name, KIND[r.type], r.amt, r.freq === 'y' ? '每年' : '每月', r.freq === 'y' ? `${r.month}月${r.day}日` : `${r.day}號`, acct(r.acct), r.to ? acct(r.to) : '', r.memo || ''])], [20, 8, 12, 8, 10, 16, 16, 30]);
  add('網購', [['商品', '在哪買', '去哪找賣家', '總額', '已付', '付款紀錄', '預計到貨', '狀態', '備註', '回條或訂單信'], ...vals(st.book.orders).map(o => { const l = paysOf(o.id); return [o.item, o.seller, o.contact || '', o.total || '', sumOf(l), l.map(t => `${t.date} ${acct(t.acct)} ${t.type === 'refund' ? '退 ' : ''}$${n0(t.amt)}`).join('；'), o.eta || '', o.got ? '已收到' : '等收貨', o.note || '', (o.receipt || '').slice(0, 32000)]; })], [20, 16, 20, 10, 10, 36, 12, 10, 20, 40]);
  add('帳戶', [['帳戶', '種類', '目前餘額', '其中未到期分期', '結帳日', '繳款截止日'], ...accts().map(a => [a.name, TYPES[a.type], a.unset ? '還沒設定' : x.b[a.id], x.fut[a.id], a.close || '', a.due || '']), ['淨資產', '', x.net, '']], [18, 10, 14, 16, 10, 12]);
  add('預算', [['分類', '每月預算'], ...Object.entries(st.book.budgets || {}).filter(([, v]) => v).map(([k, v]) => [k === '_total' ? '整個月' : cat(k).name, v])], [14, 12]);
  return wb;
}
async function xls() {
  try { await lib(); if (await give(`我的帳本-${mode === 'demo' ? '範例-' : ''}${today()}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', XLSX.write(workbook(), { type: 'array', bookType: 'xlsx' }))) toast('Excel 已送出'); }
  catch { toast('沒有匯出成功，再按一次'); }
}

// ---------- 事件 ----------
let tt; function toast(m, act, fn) { const b = $('toast'); b.className = tab === 'home' || $('dlg').open ? 'up' : ''; b.innerHTML = `<span>${esc(m)}</span>${act ? `<button>${esc(act)}</button>` : ''}`; b.hidden = false; if (act) b.querySelector('button').onclick = () => { b.hidden = true; fn(); }; clearTimeout(tt); tt = setTimeout(() => b.hidden = true, act ? 7000 : 3500); }
const goTab = t => { tab = t; $('toast').className = t === 'home' ? 'up' : ''; if (t === 'over') { month = today().slice(0, 7); sel = today(); } if (t === 'setup' && !TRIAL) lib().catch(() => {}); H = { ...H, last: '', undo: null }; history.replaceState(null, '', '#' + t); draw(); };
const say = () => { $('amt').innerHTML = amt(); $('ask').innerHTML = ask(); };
const ACT = {
  toorder() { const t = cur.old, id = uid('o'); if (!write([{ d: { orders: { [id]: { item: t.note || cat(t.cat).name, seller: '', contact: '', total: null, receipt: '', note: '', at: t.at || Date.now() } } } }, { ym: t.date.slice(0, 7), d: { [t.id]: { order: id } } }])) return; form('order', id); toast('已放進網購，可以補上在哪買'); },
  unorder() { const id = cur.id, before = st, l = paysOf(id); close(); if (write([...l.map(t => ({ ym: t.date.slice(0, 7), d: { [t.id]: { order: null } } })), { d: { orders: { [id]: null } } }])) toast('已移出網購，帳目還在', '復原', () => { if (store(before)) draw(); }); },
  split: () => split(), owed, spadd() { cur.rows.push({ who: '', amt: null }); paintSplit(); $('sp-w' + (cur.rows.length - 1)).focus(); }, spoff() { H.split = null; close(); draw(); },
  speven() { const l = cur.rows.filter(x => !x.back), rest = (cur.total || 0) - mine(cur.rows.filter(x => x.back)), e = Math.floor((cur.total || 0) / (cur.rows.length + 1)); if (!(cur.total > 0)) return $('ferr').textContent = '先填總共付了多少'; if (e * l.length > rest) return $('ferr').textContent = '已還的金額太多，沒辦法平分'; l.forEach(x => x.amt = e); paintSplit(); },
  way, save, start, begun, backup, xls, find, close, cats: editCats, undo: () => H.undo?.(), text() { H = { ...H, text: '', over: null, last: '', undo: null }; draw(); $('say').focus(); }, tap() { H = { ...H, text: null, last: '', undo: null }; draw(); },
  repay() { const id = cur.id, o = st.book.orders[id], l = paysOf(id), t = l.at(-1), due = (o.total || 0) - sumOf(l); form('tx', null, { order: id, note: o.item + (l.length ? ' 二補' : ''), amt: due > 0 ? due : null, cat: t?.cat || 'shop', acct: t?.acct || accts().find(a => a.type === 'bank')?.id || defAcct() }); },
  gotit() { const id = cur.id, o = st.book.orders[id]; close(); if (write([{ d: { orders: { [id]: { got: o.got ? null : Date.now() } } } }])) toast(o.got ? '已改回等收貨' : '已移到「已收到」'); }, editorder: () => form('order', cur.id),
  xfer: () => { const bank = accts().find(a => a.type === 'bank')?.id; form('tx', null, { type: 'transfer', acct: bank || defAcct(), to: accts().find(a => a.type === 'cash')?.id, amt: +H.n || null }); },
  restore: () => $('file').click(), dorestore: () => open(cur.next, '已還原'),
  del() { const { k, v, old } = cur, before = st; close(); if (write(F[k].del(k === 'tx' ? old : v))) toast('已刪除', '復原', () => { if (store(before)) draw(); }); },
};
function press(k) { H.n = k === 'back' ? H.n.slice(0, -1) : String(+(H.n + k)).slice(0, 8).replace(/^0$/, ''); H.last = ''; H.undo = null; $('amt').innerHTML = amt(); }
document.addEventListener('click', e => {
  if (e.target.id === 'o-date') try { e.target.showPicker(); } catch {}
  const b = e.target.closest('tr[data-order]') || e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.use) return useSeller(d.use);
  if (d.key) return press(d.key); if (d.act) return ACT[d.act](); if (d.tab) return goTab(d.tab);
  if (d.pick) { if (d.pick === '_more') return more(); H = { ...H, cat: d.pick, item: '', per: cat(d.pick).inc ? 0 : H.per, last: '', undo: null }; if (cat(d.pick).inc && st.book.accts[H.acct]?.type === 'card') H.acct = accts().find(a => a.type === 'bank')?.id || H.acct; close(); return draw(); }
  if (d.into) return into(d.into); if (d.back) return back(C.debts(st).filter(x => x.t.id === d.back && x.x.id === d.sid)); if (d.backall) return back(C.debts(st).filter(x => !x.x.back && x.x.who === d.backall));
  if (d.unback) { const id = cur.tx, t = T0.tx(id); if (write([{ ym: t.date.slice(0, 7), d: { [id]: { split: { [d.unback]: { back: null } } } } }])) split(id); return; }
  if (d.who) { const e = cur.rows.find(x => !x.back && !x.who.trim()); e ? e.who = d.who : cur.rows.push({ who: d.who, amt: null }); return paintSplit(); } if (d.sprm) { cur.rows.splice(+d.sprm, 1); return paintSplit(); }
  if (d.split) return split(d.split); if (d.way) { setWay(d.way); close(); return draw(); } if (d.addway) return form('way', null, { type: d.addway }); if (d.rename) return form('way', d.rename);
  if (d.item) { H.item = H.item === d.item ? '' : d.item; H.last = ''; H.undo = null; return draw(); }
  if (d.try) { H.text = d.try; H.over = null; return draw(); } if (d.over) { H.over = d.over; return say(); }
  if (d.mon) { month = C.ymAdd(month, +d.mon); return draw(); } if (d.day) { sel = d.day; return draw(); } if ('view' in d) { view = d.view; return draw(); } if (d.ym) { month = d.ym; return draw(); }
  if ('seller' in d) { oq = d.seller; return goTab('orders'); } if (d.group) return group(d.group); if (d.new) return form(d.new);
  if (d.order) return orderView(d.order); if ('got' in d) { got = !!d.got; oq = ''; return draw(); }
  for (const k of ['tx', 'plan', 'rec', 'acct']) if (d[k]) return form(k, d[k]);
  if (d.pay) { const x = C.balances(st, today()); return form('tx', null, { type: 'transfer', amt: C.bill(st, d.pay, today())?.left || -x.b[d.pay] - x.fut[d.pay], to: d.pay, acct: accts().find(a => a.type === 'bank' || a.type === 'cash')?.id, note: '繳卡費' }); }
  if (d.seg) { cur.v[d.seg] = d.v; if (d.v === 'income' && !cur.old && st.book.accts[cur.v.acct]?.type === 'card') cur.v.acct = accts().find(a => a.type === 'bank')?.id || cur.v.acct; return paint(); }
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'memo' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); return e.target.blur(); }
  if (e.target.id === 'say' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); return save(); }
  if (tab !== 'home' || H.text !== null || $('dlg').open || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT/.test(e.target.tagName)) return;
  if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('back'); else if (e.key === 'Enter' && e.target === document.body) save();
});
$('page').addEventListener('focusout', e => { if (/^(memo|say|oq)$/.test(e.target.id)) scrollTo(0, 0); }); // iPhone 收起鍵盤後把畫面推回原位
$('page').addEventListener('input', e => { if (e.target.id === 'memo') { H.memo = e.target.value; return; } if (e.target.id === 'oq') { oq = e.target.value; $('olist').innerHTML = orderList(); return; } if (e.target.id === 'say') { H.text = e.target.value; H.over = null; H.last = ''; H.undo = null; say(); } });
$('page').addEventListener('change', e => {
  const { id, value: v, dataset: d } = e.target;
  if (id === 'o-date') { if (v > today()) toast('還沒到的日期請用「固定」頁'); else if (v) H.date = v; draw(); }
  if (id === 'o-per') { if (+v && !aCard()) { toast('分期要記在信用卡上，請先新增一張', '新增', () => form('way', null, { type: 'card' })); return draw(); } H.per = +v; if (H.per && st.book.accts[H.acct]?.type !== 'card') H.acct = aCard(); draw(); }
  if (d.b) { const n = num(v); if (v.trim() && !(n > 0) && n !== 0) { toast('預算請填數字'); return draw(); } write([{ d: { budgets: { [d.b]: n || null } } }]); toast('預算已儲存'); }
  if (id === 'addb' && v) { write([{ d: { budgets: { [v]: 1000 } } }]); $('b-' + v).focus(); $('b-' + v).select(); toast('先放 $1,000，改成你要的數字'); }
  if (id === 'defacct') { write([{ d: { def: v } }]); H.acct = v; toast(`預設改成${payName(v)}`); }
});
$('dlg').addEventListener('input', e => { const x = e.target.dataset; if (e.target.id === 'q') return $('hits').innerHTML = listHtml(hits(e.target.value)); if (e.target.id === 'bk') return cur.amt = num(e.target.value); if (e.target.id === 'sp-t' || x.sp) { if (x.sp) cur.rows[x.sp][x.c] = x.c === 'amt' ? num(e.target.value) : e.target.value; else cur.total = num(e.target.value); $('ferr').textContent = ''; return $('sp-me').innerHTML = splitMe(); } if (x.f) { const v = cur.v; v[x.f] = x.t === 'num' ? num(e.target.value) : x.f === 'month' ? +e.target.value : e.target.value; $('info').textContent = F[cur.k].info?.(v) || ''; if (x.f === 'type') paint(); if (x.f === 'receipt' && !v.id) { const g = guess(v.receipt); for (const k of ['item', 'seller', 'amt']) if (g[k] && (!v[k] || v[k] === cur.auto?.[k])) { v[k] = g[k]; $('f-' + k).value = g[k]; (cur.auto ||= {})[k] = g[k]; } } if (cur.k === 'order' && /^(seller|receipt)$/.test(x.f)) $('sellers').innerHTML = sellers(v.seller); } });
$('dlg').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  if ('splitf' in f.dataset) return saveSplit();
  if ('cats' in f.dataset) {
    const slots = [...f.querySelectorAll('[data-slot]')].map(s => s.value), at = $('newslot').value, d = { items: {} }, nc = $('newcat').value.trim();
    f.querySelectorAll('[data-items]').forEach(i => { const v = i.value.trim().replace(/[\s、,，]+/g, ' '); if (v !== itemsOf(i.dataset.items).join(' ')) d.items[i.dataset.items] = v; });
    if (nc && !cats().some(c => c.name === nc)) { const id = uid('c'); const inc = !!$('newkind').value; d.cats = { [id]: inc ? { name: nc, inc: 1 } : { name: nc } }; if (at !== '' && !inc) slots[+at] = id; }
    d.home = slots.filter(Boolean);
    close(); if (write([{ d }])) { if (!cats().some(c => c.id === H.cat)) H.cat = 'food'; toast(d.cats ? `已新增「${nc}」${at === '' || vals(d.cats)[0].inc ? '，可在「更多」找到' : '到首頁'}` : '分類已儲存'); } return;
  }
  const { k, v, old } = cur; if (typeof v.name === 'string') v.name = v.name.trim(); const er = F[k].ok(v); if (er) return $('ferr').textContent = er;
  if (F[k].save(v, old)) { close(); draw(); toast('已儲存'); }
});
$('dlg').addEventListener('close', () => cur = null);
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) close(); });
$('file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f); });
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { mode = 'live'; st = JSON.parse(e.newValue); H = { ...H, undo: null }; draw(); } }); // 另一個分頁改了帳
let seen = today(); document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (seen !== today()) { if (H.date === seen) H.date = today(); seen = today(); month = seen.slice(0, 7); sel = seen; } if (!$('dlg').open) draw(); postDue(); });

// ---------- 啟動 ----------
try { const s = load(); if (s) { st = s; mode = 'live'; } } catch { broken = '帳本讀不出來，先不要記帳。請用備份檔還原。'; }
st ||= sample(); H = fresh();
if (TABS.includes(location.hash.slice(1))) tab = location.hash.slice(1);
draw(); postDue(); if (broken) toast(broken, '還原', ACT.restore);
if (!TRIAL && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
// 從背景切回來時看看有沒有新版；正在輸入就先不打斷，下次再換
const ver = h => h.match(/app\.js\?v=(\d+)/)?.[1], myVer = ver(document.documentElement.innerHTML);
if (!TRIAL && myVer) document.addEventListener('visibilitychange', async () => {
  if (document.hidden) return;
  try { const r = await fetch('./', { cache: 'no-cache' }), v = r.ok && ver(await r.text()); if (v && v !== myVer && !document.hidden && !$('dlg').open && !H.n && !H.text && !H.memo && !H.split) location.reload(); } catch {}
});
}
