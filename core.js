// 純計算：日期、解析一句話、分期、固定收支、預算、資產。沒有畫面，也不碰儲存。
(function (root) {
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, k) => { const d = toD(s); d.setDate(d.getDate() + k); return ymd(d); };
const ymAdd = (ym, k) => { const [y, m] = ym.split('-').map(Number), t = y * 12 + m - 1 + k; return `${Math.floor(t / 12)}-${pad(t % 12 + 1)}`; };
const dim = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const dayIn = (ym, day) => `${ym}-${pad(Math.min(day, dim(ym)))}`;
const vals = o => Object.entries(o || {}).filter(([, v]) => v).map(([id, v]) => ({ ...v, id }));

const CATS = [
  ['food', '餐飲', '食', '早餐 午餐 晚餐 宵夜 早午餐 便當 飲料 咖啡 手搖 奶茶 星巴克 路易莎 麥當勞 火鍋 小吃 餐廳 聚餐 吃飯 點心 水果 麵 飯 鍋貼 水餃 壽司 牛排 早點 下午茶 甜點 蛋糕 麵包 啤酒 買菜 7-11 全家 萊爾富 超商 uber eats foodpanda 85度c'],
  ['move', '交通', '行', '捷運 公車 火車 台鐵 高鐵 客運 計程車 小黃 uber 加油 停車 etc 悠遊卡 加值 ubike 機車 保養 過路費 油錢 機票 輪胎 洗車'],
  ['daily', '日用', '用', '全聯 家樂福 好市多 costco 屈臣氏 康是美 寶雅 衛生紙 洗髮精 牙刷 牙膏 日用品 剪髮 剪頭髮 理髮 洗衣'],
  ['shop', '購物', '購', '衣服 褲子 鞋子 鞋 外套 包包 蝦皮 momo pchome amazon 手機 iphone 電腦 筆電 耳機 相機 家電 冰箱 洗衣機 冷氣 電視 家具 ikea uniqlo 3c'],
  ['home', '居住', '住', '房租 租金 房貸 管理費 修繕 水電行 裝潢 房屋稅 地價稅'],
  ['bill', '帳單', '單', '電費 水費 瓦斯 網路費 電話費 手機費 電信 保險 保費 牌照稅 燃料稅 所得稅 稅'],
  ['fun', '娛樂', '樂', '電影 遊戲 steam 唱歌 ktv 旅遊 住宿 飯店 展覽 門票 演唱會 netflix spotify youtube disney kkbox 訂閱 健身房 健身 運動'],
  ['med', '醫療', '醫', '看醫生 掛號 診所 醫院 藥局 藥 牙醫 看牙 健檢 維他命 保健'],
  ['study', '學習', '學', '書 書籍 課程 學費 學分費 影印 文具 講座 claude chatgpt'],
  ['gift', '人情', '禮', '禮物 紅包 白包 禮金 孝親 請客 捐款'],
  ['etc', '其他', '他', ''],
].map(([id, name, g, kw]) => ({ id, name, g, kw: kw.split(' ').filter(Boolean).concat(name) }));
// 「uber eats」含空白，另外補回
CATS[0].kw = CATS[0].kw.filter(k => k !== 'uber' && k !== 'eats').concat('uber eats', 'ubereats');
CATS[2].kw = CATS[2].kw.filter(Boolean);
const INC = [
  ['pay', '薪資', '薪', '薪水 薪資 月薪 發薪 工資'],
  ['bonus', '獎金', '獎', '獎金 年終 分紅 中獎 發票中'],
  ['yield', '投資收益', '息', '利息 股利 配息 股息'],
  ['sale', '賣貨收入', '貨', '賣貨便 貨款 賣場收入 賣二手'],
  ['allow', '零用錢', '零', '零用錢 零用金 給我 阿嬤給 阿公給 奶奶給 爺爺給 外婆給 外公給 爸爸給 媽媽給 爸媽給'],
  ['inc', '其他收入', '收', '收入 收到 賣掉 接案'],
].map(([id, name, g, kw]) => ({ id, name, g, inc: 1, kw: kw.split(' ') }));

// ---------- 一句話解析 ----------
const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function cnNum(s) { // 一百二 → 120、一萬二 → 12000、兩千五百 → 2500
  let tot = 0, sec = 0, n = 0, unit = 0;
  for (const c of s) {
    if (c in CN) { n = CN[c]; if (c === '零' || c === '〇') unit = 0; }
    else { const u = { 十: 10, 百: 100, 千: 1000, 萬: 10000 }[c]; if (u === 10000) { tot = (tot + sec + n) * u; sec = 0; } else sec += (n || 1) * u; n = 0; unit = u; }
  }
  return tot + sec + (n && unit > 10 ? n * unit / 10 : n);
}
const WD = '日一二三四五六';
function findDate(s, today) {
  let m, ym = today.slice(0, 7);
  if (m = s.match(/大前天|前天|昨天|昨日|昨晚|今天|今日|今早|今晚/)) return [m[0], addDays(today, -({ 大前天: 3, 前天: 2, 昨天: 1, 昨日: 1, 昨晚: 1 }[m[0]] || 0))];
  if (m = s.match(/(上|這)?(?:個)?(?:週|周|星期|禮拜)([一二三四五六日天])/)) {
    const w = m[2] === '天' ? 0 : WD.indexOf(m[2]), now = toD(today).getDay(), mon = (now + 6) % 7, wk = (w + 6) % 7;
    return [m[0], m[1] === '上' ? addDays(today, wk - mon - 7) : addDays(today, wk > mon ? wk - mon - 7 : wk - mon)];
  }
  if (m = s.match(/(?<!\d)(1[0-2]|0?[1-9])(?:\/|月)(3[01]|[12]\d|0?[1-9])(?!\d)[日號]?/)) {
    let y = +today.slice(0, 4), d = dayIn(`${y}-${pad(m[1])}`, +m[2]);
    if (d > today) d = dayIn(`${y - 1}-${pad(m[1])}`, +m[2]);
    return [m[0], d];
  }
  if (m = s.match(/(?<!\d)(3[01]|[12]\d|[1-9])[號](?!線)/)) {
    let d = dayIn(ym, +m[1]); if (d > today) d = dayIn(ymAdd(ym, -1), +m[1]);
    return [m[0], d];
  }
  return null;
}
const bare = n => n.replace(/(信用卡|銀行|帳戶|卡|錢包)$/, '');

function parse(raw, ctx) {
  const { accts, cats, today, def, learn = {} } = ctx;
  let s = raw.normalize('NFKC').replace(/(\d),(?=\d{3})/g, '$1').trim();
  const r = { type: 'expense', amt: 0, cat: null, acct: null, to: null, date: today, note: '', n: 0, every: null, unsure: false };
  if (!s) return null;
  const cut = x => { s = s.replace(x, ' '); };
  let m;
  // 名字裡的數字先藏起來，避免當成金額
  const kept = [];
  const hide = re => { s = s.replace(re, x => { kept.push(x); return String.fromCharCode(0xE000 + kept.length - 1); }); };
  const show = t => t.replace(/[\uE000-\uF8FF]/g, c => kept[c.charCodeAt(0) - 0xE000]);
  for (const a of accts) if (/\d/.test(a.name)) hide(new RegExp(a.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'));
  hide(/7-?11|7-eleven|85度c|(?<![\d.])0\d{3,5}(?!\d)/gi);

  if (m = s.match(/每個?月\s*(?:(\d{1,2})\s*[號日])?/)) { r.every = { freq: 'm', day: m[1] ? Math.min(31, +m[1]) : +today.slice(8) }; cut(m[0]); }
  else if (m = s.match(/每年\s*(?:(\d{1,2})\s*[\/月]\s*(\d{1,2})\s*[號日]?)?/)) { r.every = { freq: 'y', month: +(m[1] || today.slice(5, 7)), day: +(m[2] || today.slice(8)) }; cut(m[0]); }
  let per = 0;
  if (m = s.match(/每期\s*\$?\s*(\d+)\s*[元塊]?/)) { per = +m[1]; cut(m[0]); }
  if (m = s.match(/分?\s*(\d{1,2}|[一二三四五六七八九十]{1,3})\s*期(零利率|免息)?/)) { r.n = /\d/.test(m[1]) ? +m[1] : cnNum(m[1]); cut(m[0]); if (r.n < 2) r.n = 0; }
  if (!r.every && (m = findDate(s, today))) { r.date = m[1]; cut(m[0]); }

  // 金額
  const mul = u => ({ 萬: 1e4, 千: 1e3, k: 1e3, K: 1e3 }[u] || 1);
  const amount = () => {
    if (m = s.match(/(\d+)\s*萬\s*(\d)(?!\d)/)) { r.amt = +m[1] * 1e4 + +m[2] * 1e3; return cut(m[0]), true; }
    if (m = s.match(/(\d+)\s*萬\s*(\d{4})(?!\d)/)) { r.amt = +m[1] * 1e4 + +m[2]; return cut(m[0]), true; }
    if (m = s.match(/\d+(?:\s*\+\s*\d+)+/)) { r.amt = m[0].split('+').reduce((a, b) => a + +b, 0); return cut(m[0]), true; }
    if (m = s.match(/(?:NT\s*\$?|\$)\s*(\d+(?:\.\d+)?)\s*(萬|千|k)?/i) || s.match(/(\d+(?:\.\d+)?)\s*(萬|千|k)?\s*(?:元|塊錢?|圓)/i)) { r.amt = Math.round(m[1] * mul(m[2])); return cut(m[0]), true; }
    const all = [...s.matchAll(/(?<![A-Za-z\d.])(\d+(?:\.\d+)?)\s*(萬|千|k(?![a-z]))?(?!\d)(?!\s*[杯個份張人次瓶包盒件顆本支罐堂天週月年度樓號路股日吋分])/gi)];
    if (m = all.at(-1)) { r.amt = Math.round(m[1] * mul(m[2])); s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length); return true; }
    if (m = s.match(/([A-Za-z])(\d{2,})(?!\d)/)) { r.amt = +m[2]; s = s.replace(m[2], ' '); return true; }
    if (m = s.match(/[一二兩三四五六七八九十][零一二兩三四五六七八九十百千萬]*[十百千萬][零一二兩三四五六七八九十百千萬]*/)) { r.amt = cnNum(m[0]); return cut(m[0]), true; }
    return false;
  };
  if (per) { r.amt = per * (r.n || 1); } else amount();

  // 帳戶
  const by = t => accts.find(a => a.type === t), low = show(s).toLowerCase();
  const named = accts.map(a => { const b = bare(a.name), k = [a.name, b.length > 1 ? b : a.name].find(x => low.includes(x.toLowerCase())); return k ? { a, k, i: low.indexOf(k.toLowerCase()) } : null; })
    .filter(Boolean).sort((x, y) => y.k.length - x.k.length);
  // 同一段字只給最長的帳戶名稱
  const hit = []; for (const x of named) if (!hit.some(h => x.i < h.i + h.k.length && h.i < x.i + x.k.length)) hit.push(x);
  hit.sort((x, y) => x.i - y.i);
  const nm = hit.map(h => h.a), first = t => nm.find(a => a.type === t) || by(t);
  const drop = () => { for (const h of hit) { const t = show(s), i = t.toLowerCase().indexOf(h.k.toLowerCase()); if (i >= 0) s = t.slice(0, i) + ' ' + t.slice(i + h.k.length); } };
  const text = show(s), has = re => re.test(text);
  const xfer = (a, b) => { if (a && b && a !== b) { r.type = 'transfer'; r.acct = a.id; r.to = b.id; return true; } };
  const src = nm.find(a => a.type === 'bank' || a.type === 'cash') || by('bank') || by('cash');

  if (has(/退款|退貨|退費/)) { r.type = 'refund'; }
  else if (has(/卡費|卡款|繳.{0,6}卡(?!拉)|信用卡帳單/) && xfer(src, first('card'))) { drop(); r.note = '繳卡費'; }
  else if (has(/提款|領錢|領現/) && xfer(first('bank'), first('cash'))) { drop(); r.note = '提款'; }
  else if (has(/存款|存錢|存入|存現/) && xfer(first('cash'), first('bank'))) { drop(); r.note = '存款'; }
  else if (has(/定期定額|申購|買進|買入|買(股票|基金|etf|\s*\d{4})|投資(?!收益)/i) && xfer(src, first('invest'))) { drop(); r.note = show(s).replace(/\s+/g, ' ').trim() || '投資'; }
  else if (has(/轉/) && nm.length > 1 && xfer(nm[0], nm[1])) { r.note = '轉帳'; }
  else if (!has(/運費|寄件|手續費|付.{0,2}貨款|買/) && cats.some(c => c.inc && c.kw.some(k => text.includes(k)))) r.type = 'income';

  if (r.type !== 'transfer') {
    r.acct = nm[0]?.id || null;
    const way = [[/刷卡|信用卡|(^|\s)刷(?=\s|$)/, 'card'], [/付現|現金/, 'cash'], [/即時轉帳|轉帳|匯款/, 'bank'], ];
    for (const [re, t] of way) if (has(re)) { r.acct ||= by(t)?.id; s = s.replace(re, ' '); }
    drop();
    if (r.n && !r.acct) r.acct = by('card')?.id;
    r.acct ||= (r.type === 'income' && by('bank')?.id) || def || accts[0]?.id;
    r.note = show(s).replace(/[\s,。、;]+/g, ' ').replace(/^[\s\-:]+|[\s\-:]+$/g, '').trim();
    const nt = r.note.toLowerCase(), pool = cats.filter(c => !!c.inc === (r.type === 'income'));
    let best = null, len = 0;
    for (const c of pool) for (const k of c.kw) if (k.length > len && nt.includes(k.toLowerCase())) { best = c; len = k.length; }
    r.cat = learn[(r.type === 'income' ? '+' : '') + nt] || best?.id || null;
    if (r.cat && !pool.some(c => c.id === r.cat)) r.cat = best?.id || null;
    if (!r.cat) { r.cat = r.type === 'income' ? 'inc' : 'etc'; r.unsure = !!r.note; }
    if (r.type !== 'expense') r.n = 0;
  } else r.n = 0;
  if (r.n) r.every = null;
  return r;
}

// ---------- 分期 ----------
function parts(p) { // 除不盡的零頭放第一期
  const per = Math.floor(p.total / p.n), day = p.day || +p.date.slice(8), ym = p.date.slice(0, 7), out = [];
  for (let k = 0; k < p.n; k++) out.push({ k, date: dayIn(ymAdd(ym, k), day), amt: k ? per : p.total - per * (p.n - 1) });
  return out;
}
const liveParts = p => parts(p).slice(p.paid0 || 0);
function planInfo(p, today) {
  const all = parts(p), done = all.filter(x => x.k < (p.paid0 || 0) || x.date <= today), rest = all.slice(done.length);
  return { all, done: done.length, left: rest.length, owe: rest.reduce((a, x) => a + x.amt, 0), next: rest[0] || null, end: all.at(-1).date, per: all.at(-1).amt };
}

// ---------- 固定收支 ----------
function occ(rec, ym) {
  if (rec.freq === 'y' && +ym.slice(5) !== rec.month) return null;
  const d = dayIn(ym, rec.day);
  return d >= rec.start && !(rec.end && d > rec.end) ? d : null;
}
function dueRecs(book, today) { // 到期但還沒入帳的
  const out = [];
  for (const rec of vals(book.recs)) for (let ym = (rec.posted || rec.start).slice(0, 7); ym <= today.slice(0, 7); ym = ymAdd(ym, 1)) {
    const d = occ(rec, ym); if (d && d <= today && !(rec.posted && d <= rec.posted)) out.push({ rec, date: d });
  }
  return out;
}
function nextOcc(rec, today) {
  for (let i = 0, ym = today.slice(0, 7); i < 13; i++, ym = ymAdd(ym, 1)) { const d = occ(rec, ym); if (d && d > today) return d; }
  return null;
}
function upcoming(book, from, to) { // from < 日期 <= to
  const out = [];
  for (const p of vals(book.plans)) for (const x of liveParts(p)) if (x.date > from && x.date <= to) out.push({ date: x.date, amt: x.amt, name: p.name, sub: `第 ${x.k + 1}／${p.n} 期`, type: 'expense', cat: p.cat, acct: p.acct, plan: p.id });
  for (const rec of vals(book.recs)) for (let ym = from.slice(0, 7); ym <= to.slice(0, 7); ym = ymAdd(ym, 1)) { const d = occ(rec, ym); if (d && d > from && d <= to) out.push({ date: d, amt: rec.amt, name: rec.name, sub: rec.freq === 'y' ? '每年' : '每月', type: rec.type, cat: rec.cat, acct: rec.acct, to: rec.to, rec: rec.id }); }
  return out.sort((a, b) => a.date < b.date ? -1 : 1);
}

// ---------- 彙總 ----------
const txns = st => Object.values(st.months).flatMap(vals);
function monthRows(st, ym, today) { // 已發生的每一筆，含分期當期
  const rows = vals(st.months[ym]);
  for (const p of vals(st.book.plans)) for (const x of liveParts(p)) if (x.date.slice(0, 7) === ym && x.date <= today) rows.push({ id: `${p.id}#${x.k}`, plan: p.id, type: 'expense', amt: x.amt, cat: p.cat, acct: p.acct, date: x.date, note: p.name, memo: p.memo, sub: `第 ${x.k + 1}／${p.n} 期`, at: 0 });
  return rows.sort((a, b) => a.date === b.date ? (b.at || 0) - (a.at || 0) : a.date < b.date ? 1 : -1);
}
// 代墊：t.amt 是實際付出去的全額，t.split 記誰欠多少；花費只算自己那份，還款記在 back（不算收入）
const lent = t => vals(t.split).reduce((a, x) => a + x.amt, 0);
const cost = t => t.type === 'expense' ? t.amt - lent(t) : t.type === 'refund' ? -t.amt : 0;
function summary(st, ym, today) {
  const rows = monthRows(st, ym, today), by = {}; let spent = 0, income = 0, hold = 0;
  const at = c => by[c] ||= { spent: 0, hold: 0 };
  for (const t of rows) { const c = cost(t); if (c) { at(t.cat).spent += c; spent += c; } if (t.type === 'income') income += t.amt; }
  if (ym === today.slice(0, 7)) for (const u of upcoming(st.book, today, dayIn(ym, 31))) if (u.type === 'expense') { at(u.cat).hold += u.amt; hold += u.amt; }
  const b = st.book.budgets || {}, cap = b._total || Object.entries(b).reduce((a, [k, v]) => a + (k === '_total' ? 0 : v || 0), 0);
  const days = dim(ym) - +today.slice(8) + 1, left = cap - spent - hold;
  return { rows, by, spent, income, hold, cap, left, days, daily: Math.floor(left / days) };
}
function balances(st, today) {
  const b = {}, fut = {};
  for (const a of vals(st.book.accts)) { b[a.id] = a.open || 0; fut[a.id] = 0; }
  const add = (id, x) => { if (id in b) b[id] += x; };
  for (const t of txns(st)) {
    if (t.type === 'income' || t.type === 'refund') add(t.acct, t.amt);
    else if (t.type === 'adjust') add(t.acct, t.amt);
    else { add(t.acct, -t.amt); if (t.type === 'transfer') add(t.to, t.amt); }
    for (const x of vals(t.split)) if (x.back) add(x.back.acct, x.amt);
  }
  for (const p of vals(st.book.plans)) for (const x of liveParts(p)) { add(p.acct, -x.amt); if (x.date > today && p.acct in fut) fut[p.acct] += x.amt; }
  let own = 0, owe = 0; for (const v of Object.values(b)) v < 0 ? owe -= v : own += v;
  return { b, fut, own, owe, net: own - owe };
}
const debts = st => txns(st).flatMap(t => vals(t.split).map(x => ({ t, x }))).sort((a, b) => a.t.date < b.t.date ? 1 : -1);
const learnFrom = st => { const o = {}; for (const t of txns(st).sort((a, b) => (a.at || 0) - (b.at || 0))) if (t.note && t.cat && t.type !== 'transfer') o[(t.type === 'income' ? '+' : '') + t.note.toLowerCase()] = t.cat; return o; };

// ---------- 信用卡帳單 ----------
function bill(st, id, today) { // 最近一次結帳的金額，扣掉結帳後繳的；結帳日和截止日都有設才算
  const a = st.book.accts && st.book.accts[id]; if (!a || !a.close || !a.due) return null;
  const ym = today.slice(0, 7); let close = dayIn(ym, a.close); if (close > today) close = dayIn(ymAdd(ym, -1), a.close);
  const nm = close.slice(0, 7) === ym ? ymAdd(ym, 1) : ym, next = dayIn(nm, a.close);
  let due = dayIn(close.slice(0, 7), a.due); if (due <= close) due = dayIn(ymAdd(close.slice(0, 7), 1), a.due);
  const x = balances(st, today), total = Math.max(0, -x.b[id] - x.fut[id]); let owed = -(a.open || 0), paid = 0;
  for (const t of txns(st)) {
    const v = (t.acct === id ? (t.type === 'income' || t.type === 'refund' || t.type === 'adjust' ? t.amt : -t.amt) : 0) + (t.type === 'transfer' && t.to === id ? t.amt : 0);
    if (t.date <= close) owed -= v; else if (t.type === 'transfer' && t.to === id) paid += t.amt;
  }
  for (const p of vals(st.book.plans)) if (p.acct === id) for (const q of liveParts(p)) if (q.date <= close) owed += q.amt;
  const left = a.unset ? null : Math.min(total, Math.max(0, owed - paid));
  return { close, next, due, left, later: a.unset ? null : total - left, days: Math.round((toD(due) - toD(today)) / 864e5) };
}

// ---------- 分析 ----------
function firstDay(st) { // 這本帳從哪天開始有資料
  const d = txns(st).map(t => t.date).sort()[0], s = st.book.since; return d && s ? (d < s ? d : s) : d || s || null;
}
function analysis(st, ym, today) {
  const cur = today.slice(0, 7), sum = l => l.reduce((a, t) => a + cost(t), 0), first = firstDay(st) || today, fm = first.slice(0, 7);
  const whole = m => m > fm || (m === fm && +first.slice(8) <= 5); // 開始那個月只記了一部分，就不拿來比
  const end = ymAdd(ym, 5) < cur ? ymAdd(ym, 2) : cur, trend = [];
  for (let k = 5; k >= 0; k--) { const m = ymAdd(end, -k); if (m >= fm) trend.push({ ym: m, v: sum(monthRows(st, m, today)) }); }
  const full = trend.filter(x => x.ym < cur && whole(x.ym)), avg = full.length > 1 ? Math.round(full.reduce((a, x) => a + x.v, 0) / full.length) : null;
  const rows = monthRows(st, ym, today), pm = ymAdd(ym, -1), cut = ym === cur && +today.slice(8) < dim(cur) ? dayIn(pm, +today.slice(8)) : dayIn(pm, 31);
  const old = whole(pm) ? monthRows(st, pm, today).filter(t => t.date <= cut) : null;
  const by = {}; for (const t of rows) if (cost(t)) (by[t.cat] ||= { v: 0, p: 0 }).v += cost(t); if (old) for (const t of old) if (cost(t)) (by[t.cat] ||= { v: 0, p: 0 }).p += cost(t);
  const spent = sum(rows), prev = old && sum(old), pos = Object.values(by).reduce((a, x) => a + Math.max(0, x.v), 0) || 1;
  const cats = Object.entries(by).map(([id, x]) => ({ id, ...x, share: Math.max(0, x.v) / pos, df: x.v - x.p })).sort((a, b) => b.v - a.v);
  const df = old && spent - prev, why = old && df ? cats.filter(c => Math.sign(c.df) === Math.sign(df)).sort((a, b) => Math.abs(b.df) - Math.abs(a.df))[0] : null;
  const top = rows.filter(t => t.type === 'expense' && !t.rec && !t.plan && cost(t) > 0).sort((a, b) => cost(b) - cost(a)).slice(0, 5);
  // 網購：看選到的那一年，依賣家加總
  const y = ym.slice(0, 4), sell = {}; let buy = 0, n = new Set();
  for (const t of txns(st)) { const o = t.order && st.book.orders && st.book.orders[t.order]; if (!o || t.date.slice(0, 4) !== y) continue; buy += cost(t); n.add(t.order); const s = sell[o.seller] ||= { v: 0, n: new Set() }; s.v += cost(t); s.n.add(t.order); }
  const sellers = Object.entries(sell).map(([name, s]) => ({ name, v: s.v, n: s.n.size })).sort((a, b) => b.v - a.v);
  return { trend, avg, spent, prev, cut, df, why, cats, top, year: y, buy, buyN: n.size, sellers, first };
}

const api = { lent, debts, bill, analysis, firstDay, pad, ymd, toD, addDays, ymAdd, dim, dayIn, vals, CATS, INC, cnNum, parse, parts, liveParts, planInfo, occ, dueRecs, nextOcc, upcoming, txns, monthRows, cost, summary, balances, learnFrom };
if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(typeof self !== 'undefined' ? self : this);
