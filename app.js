/* らくらく堂のポートフォリオ。外部の部品は使っていません。 */

/* ===== 表を片づける決まり（はじめの動きと「自分の表で試す」の両方で使う） ===== */
var Tidy = (function () {
  var CORPS = ['株式会社', '有限会社', '合同会社', '合資会社', '合名会社', '一般社団法人', '医療法人'];
  var SHORT = { '(株)': '株式会社', '(有)': '有限会社', '(同)': '合同会社', '(資)': '合資会社', '(名)': '合名会社', '(医)': '医療法人' };

  function half(s) { return String(s).normalize('NFKC').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s+/g, ' ').trim(); }

  function company(s) {
    var t = half(s), type = '';
    Object.keys(SHORT).forEach(function (k) { t = t.replace(k, SHORT[k]); });
    CORPS.forEach(function (c) { if (!type && t.indexOf(c) >= 0) { type = c; t = t.replace(c, ''); } });
    return { name: t.trim(), type: type };
  }

  function digits(s) { return half(s).replace(/\D/g, ''); }
  function isPhone(s) { return /^[\d\s()+\-.]+$/.test(half(s)) && /^0\d{9,10}$/.test(digits(s)); }

  // 固定電話の区切りは市外局番で変わるので、元の区切りがあればそれを使い、無ければ「要確認」にする
  function phone(s) {
    var d = digits(s), parts = half(s).split(/[^\d]+/).filter(Boolean);
    if (!d) return { text: '', sure: true };
    if (d.length === 11) return { text: d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7), sure: true };
    if (parts.length === 3) return { text: parts.join('-'), sure: true };
    if (/^0(120|800|570)/.test(d)) return { text: d.slice(0, 4) + '-' + d.slice(4, 7) + '-' + d.slice(7), sure: true };
    if (/^0[36]/.test(d)) return { text: d.slice(0, 2) + '-' + d.slice(2, 6) + '-' + d.slice(6), sure: true };
    return { text: d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6), sure: false };
  }

  function address(s) {
    return half(s).replace(/ /g, '')
      .replace(/(\d+)丁目(?=\d)/g, '$1-').replace(/(\d+)番地?(?=\d)/g, '$1-').replace(/(\d+)(番地?|号)(?!\d)/g, '$1');
  }

  function hira(s) { return s.replace(/[\u30a1-\u30f6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); }); }
  function hasKanji(s) { return /[\u4e00-\u9fff]/.test(s); }

  function better(a, b) { // 2つの書き方のうち、情報の多い方を残す
    if (!a || !b) return a || b;
    if (hasKanji(a) !== hasKanji(b)) return hasKanji(a) ? a : b;
    return b.length > a.length ? b : a;
  }

  var NAMES = { company: /会社|社名|取引先|顧客|店名|名称/, phone: /電話|TEL|携帯/i, address: /住所|所在地/ };

  function kinds(rows, header) {
    var n = Math.max.apply(null, rows.map(function (r) { return r.length; }).concat(header ? header.length : 0)), out = [];
    for (var i = 0; i < n; i++) {
      var cells = rows.map(function (r) { return r[i] || ''; }).filter(function (c) { return c.trim(); });
      var rate = function (f) { return cells.length ? cells.filter(f).length / cells.length : 0; };
      var h = header ? half(header[i] || '') : '';
      out.push(
        NAMES.phone.test(h) || rate(isPhone) > .5 ? 'phone' :
        NAMES.address.test(h) || rate(function (c) { return /[都道府県市区町村].*\d|丁目/.test(half(c)); }) > .5 ? 'address' :
        NAMES.company.test(h) || rate(function (c) { return company(c).type; }) > .4 ? 'company' : 'text');
    }
    if (out.indexOf('company') < 0) { var t = out.indexOf('text'); if (t >= 0) out[t] = 'company'; }
    var seen = false; // 会社名の列は最初の1つだけ
    return out.map(function (k) { if (k !== 'company') return k; if (seen) return 'text'; seen = true; return k; });
  }

  function parse(text) {
    return text.split(/\r?\n/).filter(function (l) { return l.trim(); }).map(function (l) {
      return l.split(l.indexOf('\t') >= 0 ? '\t' : /[,、，]/).map(function (c) { return c.replace(/^"|"$/g, '').trim(); });
    });
  }

  function run(raw) {
    var rows = raw.slice(), header = null;
    if (rows.length && !rows[0].some(isPhone) && rows[0].filter(function (c) {
      return c.length < 12 && !company(c).type && /会社|社名|取引先|顧客|名|電話|TEL|住所|所在地|担当|備考|メール/i.test(c);
    }).length >= Math.max(1, rows[0].length / 2)) header = rows.shift();
    var kind = kinds(rows, header), out = [];

    rows.forEach(function (r, index) {
      var item = { cells: [], type: '', notes: [], from: [index], key: '', tel: '' };
      kind.forEach(function (k, i) {
        var v = r[i] || '';
        if (k === 'company') { var c = company(v); item.type = c.type; item.key = hira(c.name).replace(/ /g, '').toLowerCase(); item.cells.push(c.name); }
        else if (k === 'phone') { var p = phone(v); if (!item.tel) item.tel = digits(v); if (!p.sure) item.unsure = true; item.cells.push(p.text); }
        else if (k === 'address') item.cells.push(address(v));
        else item.cells.push(half(v));
      });
      var same = out.filter(function (o) { return o.key && o.key === item.key && (!o.tel || !item.tel || o.tel === item.tel) && (!o.type || !item.type || o.type === item.type); })[0];
      if (!same) { out.push(item); return; }
      kind.forEach(function (k, i) {
        if (k === 'company') return;
        if (k === 'phone' && same.unsure && item.cells[i] && !item.unsure) { same.cells[i] = item.cells[i]; same.unsure = false; }
        else if (k === 'phone') { if (!same.cells[i]) { same.cells[i] = item.cells[i]; same.unsure = item.unsure; } }
        else same.cells[i] = better(same.cells[i], item.cells[i]);
      });
      same.type = same.type || item.type; same.tel = same.tel || item.tel; same.from.push(index);
    });

    out.forEach(function (o) {
      if (o.from.length > 1) o.notes.push(o.from.length + '件を1行に');
      if (o.unsure) o.check = '電話の区切りを要確認';
      kind.forEach(function (k, i) { if (k === 'address' && /丁目$/.test(o.cells[i])) o.check = '番地なし・要確認'; });
      if (o.tel && out.some(function (p) { return p !== o && p.tel === o.tel; })) o.check = '電話が同じ別の行あり・要確認';
    });
    var label = { company: '会社名', phone: '電話', address: '住所', text: '項目' };
    return { header: kind.map(function (k, i) { return (header && header[i]) || label[k]; }), kind: kind, rows: out, before: rows.length };
  }
  return { parse: parse, run: run };
})();

(function () {
  var $ = function (id) { return document.getElementById(id); };
  var all = function (q, el) { return Array.prototype.slice.call((el || document).querySelectorAll(q)); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  var SAMPLE = [
    ['会社名', '担当者', '電話', '住所'],
    ['株式会社　さくら商事', 'ｻｸﾗ ﾀﾛｳ', '090-1234-5678', '新潟県上越市本町１－２－３'],
    ['(株)さくら商事', '佐倉 太郎', '09012345678', '新潟県上越市本町1-2-3'],
    ['みどり工業 株式会社', '緑川 花子', '025-123-4567', '新潟県上越市春日山町3丁目4番5号'],
    ['有限会社あおば', '青葉 一郎', '０２５－５５５－１２３４', '上越市高田２－５'],
    ['アオバ（有）', '青葉一郎', '025-555-1234', '新潟県上越市高田2-5'],
    ['ひかり運送㈱', '光 次郎', '080 9876 5432', '新潟県 上越市 直江津１丁目'],
    ['株式会社つばめ', '燕 三郎', '', '新潟県上越市大潟区5-6'],
    ['つばめ(株)', '燕 三郎', '0255-11-2233', '新潟県上越市大潟区５－６']
  ];

  /* ===== はじめ：散らばった表が片づく ===== */
  (function hero() {
    var board = $('board'), btn = $('board-btn'), sum = $('board-sum'), heads = $('board-heads');
    var result = Tidy.run(SAMPLE), raw = SAMPLE.slice(1), cells = [], timers = [], touched = false;
    var HEAD = 40, ROW = 46;
    var cols = [['会社名', .2], ['法人格', .12], ['担当者', .14], ['電話', .18], ['住所', .36]];
    var small = [['会社名', .36], ['法人格', .25], null, ['電話', .39], null];

    var owner = [];
    result.rows.forEach(function (r, y) { r.from.forEach(function (f, i) { owner[f] = { row: r, y: y, main: i === 0 }; }); });
    var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; }

    cols.forEach(function (c) { heads.appendChild(el('span', '', c[0])); });
    raw.forEach(function (r, y) {
      var o = owner[y], clean = [o.row.cells[0], o.row.type, o.row.cells[1], o.row.cells[2], o.row.cells[3]];
      var messy = [r[0], '', r[1], r[2], r[3]];
      cols.forEach(function (c, x) {
        var e = el('div', 'scrap' + (x === 1 ? ' born' : '') + (o.main ? '' : ' dup') + (messy[x] !== clean[x] ? ' fix' : ''));
        e.appendChild(el('span', 'm', messy[x] || (x === 1 ? '' : '（空欄）')));
        var k = el('span', 'c', clean[x]);
        if (x === 4 && o.row.check) k.appendChild(el('b', '', o.row.check));
        e.appendChild(k);
        board.appendChild(e);
        cells.push({ e: e, w: 0, x: x, y: y, o: o, jx: rnd(), jy: rnd(), jr: rnd() });
      });
    });

    var state = 'mess';
    function measure() { cells.forEach(function (c) { var m = c.e.firstChild; m.style.position = 'static'; m.style.display = 'inline-block'; c.w = m.offsetWidth + 3; m.style.cssText = ''; }); }
    function place(s) {
      state = s;
      var W = board.clientWidth, spec = W < 720 ? small : cols, left = [], acc = 0;
      spec.forEach(function (c, i) { left[i] = acc; if (c) acc += c[1] * W; heads.children[i].style.cssText = c ? 'left:' + left[i] + 'px;width:' + c[1] * W + 'px' : 'display:none'; });
      board.setAttribute('data-state', s);
      cells.forEach(function (c) {
        var q = spec[c.x]; c.e.style.display = q ? '' : 'none'; if (!q) return;
        var w = q[1] * W - 2, y = HEAD + (s === 'merged' ? c.o.y : c.y) * ROW, x = left[c.x], r = 0, d = 0;
        if (s === 'mess') {
          var base = W < 720 ? x : x * .96; w = Math.min(c.w || w, W * .6);
          x = Math.max(4, Math.min(W - w - 4, base + (c.jx + .35) * W * (W < 720 ? .16 : .19))); y = Math.max(12, Math.min(HEAD + 7 * ROW, y + c.jy * 34)); r = c.jr * 13;
        }
        if (s === 'line') d = (c.y * 45 + c.x * 30);
        c.e.style.width = w + 'px'; c.e.style.transitionDelay = d + 'ms';
        c.e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + r.toFixed(2) + 'deg)';
      });
    }
    function stop() { timers.forEach(clearTimeout); timers = []; }
    function play() {
      stop(); btn.disabled = true;
      if (reduce) { place('merged'); done(); return; }
      place('line');
      timers.push(setTimeout(function () { place('clean'); }, 1250));
      timers.push(setTimeout(function () { place('merged'); }, 2250));
      timers.push(setTimeout(done, 2900));
    }
    function done() { btn.disabled = false; btn.textContent = 'もう一度散らかす'; sum.classList.add('on'); }
    function mess() { stop(); sum.classList.remove('on'); btn.textContent = '片づける'; place('mess'); }
    btn.addEventListener('click', function () { touched = true; if (state === 'merged') mess(); else play(); });

    board.classList.add('still'); place('mess'); measure(); place('mess'); board.offsetWidth;
    if (document.fonts) document.fonts.ready.then(function () { measure(); if (state === 'mess') place('mess'); }); board.classList.remove('still');
    var width = board.clientWidth;
    addEventListener('resize', function () {
      if (board.clientWidth === width) return; width = board.clientWidth;
      board.classList.add('still'); place(state); board.offsetWidth; board.classList.remove('still');
    });
    // 文字の形が届いてから、散らかった様子を少し見せて片づける（届かなくても4秒で始める）
    var started = false;
    function begin() { if (started) return; started = true; setTimeout(function () { if (!touched) play(); }, 1900); }
    if (document.fonts) { document.fonts.ready.then(begin); setTimeout(begin, 4000); } else begin();
  })();

  /* ===== 自分の表で試す ===== */
  (function tryit() {
    var input = $('try-in'), out = $('try-out'), stat = $('try-stat'), copy = $('try-copy'), last = null;
    var sample = SAMPLE.map(function (r) { return r.join('\t'); }).join('\n'), MAX = 300;
    function draw() {
      var raw = Tidy.parse(input.value), cut = raw.length > MAX + 1;
      out.textContent = ''; copy.disabled = !raw.length; last = null;
      if (!raw.length) { stat.textContent = 'Excelの表をコピーして、「片づける前」の欄に貼ってください。'; return; }
      var r = last = Tidy.run(raw.slice(0, MAX + 1)), ci = r.kind.indexOf('company');
      var table = el('table', 'grid'), tr = el('tr'), thead = el('thead'), body = el('tbody');
      r.header.forEach(function (h, i) { tr.appendChild(el('th', '', h)); if (i === ci) tr.appendChild(el('th', '', '法人格')); });
      tr.appendChild(el('th', '', 'メモ')); thead.appendChild(tr); table.appendChild(thead);
      r.rows.forEach(function (o) {
        var t = el('tr', o.check ? 'check' : '');
        o.cells.forEach(function (c, i) { t.appendChild(el('td', '', c)); if (i === ci) t.appendChild(el('td', '', o.type)); });
        t.appendChild(el('td', o.check ? 'warn' : 'ok', o.notes.concat(o.check || []).join('、')));
        body.appendChild(t);
      });
      table.appendChild(body); out.appendChild(table);
      var checks = r.rows.filter(function (o) { return o.check; }).length;
      stat.textContent = r.before + '件が' + r.rows.length + '件になりました。' + (checks ? '人の目で確かめたい行が' + checks + '件あります。' : '') + (cut ? '（ここで試せるのは' + MAX + '件までです）' : '');
    }
    var wait;
    input.value = sample; draw();
    input.addEventListener('input', function () { clearTimeout(wait); wait = setTimeout(draw, 200); });
    $('try-reset').addEventListener('click', function () { input.value = sample; draw(); });
    $('try-clear').addEventListener('click', function () { input.value = ''; draw(); input.focus(); });
    copy.addEventListener('click', function () {
      if (!last) return;
      var lines = all('tr', out).map(function (t) { return all('th,td', t).map(function (c) { return c.textContent; }).join('\t'); }).join('\n');
      var say = function (s) { copy.textContent = s; setTimeout(function () { copy.textContent = '結果をコピー'; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText(lines).then(function () { say('コピーしました'); }, function () { say('表を選んでコピーしてください'); });
      else say('表を選んでコピーしてください');
    });
  })();

  /* ===== エラー修正の見くらべ ===== */
  (function fix() {
    var MASTER = { 'A-101': ['コピー用紙', 450], 'A-102': ['ボールペン', 120], 'B-201': ['クリアファイル', 80], 'B-202': ['付箋', 150] };
    var DATA = [['A-101', 10, 9], ['A-102', 25, 20], ['B-201', 40, 0], ['B-999', 5, 4], ['B-202', 12, 12], ['A-101', 8, 10], ['A-103', 6, 5], ['B-201', 30, 0]];
    var LET = 'ABCDEFGHI'.split(''), HEAD = ['日付', 'コード', '商品名', '数量', '単価', '金額', '前月', '前月比', 'チェック'];
    var yen = function (n) { return n.toLocaleString('ja-JP'); }, table = $('fix-table'), mode = 'before', sel = 'F13';

    function build(after) {
      var m = {}, set = function (a, v, f, why, bad) { m[a] = { v: v, f: f == null ? String(v) : f, why: why || '', bad: bad }; };
      DATA.forEach(function (d, i) {
        var r = i + 4, hit = MASTER[d[0]], na = !hit && !after;
        var look = function (c) { var f = 'VLOOKUP(B' + r + ',商品マスタ!$A$2:$C$5,' + c + ',FALSE)'; return after ? '=IFERROR(' + f + ',' + (c === 2 ? '""' : 0) + ')' : '=' + f; };
        set('A' + r, '12/0' + (i + 1)); set('B' + r, d[0]); set('D' + r, d[1]); set('G' + r, d[2]);
        set('C' + r, hit ? hit[0] : na ? '#N/A' : '', look(2), na ? '商品マスタに ' + d[0] + ' が無いので、名前を引けずエラーになっています。' : !hit ? 'マスタに無いときは空欄にして、I列で知らせます。' : '', na);
        set('E' + r, hit ? yen(hit[1]) : na ? '#N/A' : 0, look(3), na ? '商品マスタに ' + d[0] + ' が無いので、単価も引けません。' : '', na);
        set('F' + r, hit ? yen(hit[1] * d[1]) : na ? '#N/A' : 0, '=D' + r + '*E' + r, na ? '単価のエラーが、そのまま金額に伝わっています。' : '', na);
        var zero = d[2] === 0;
        set('H' + r, zero ? (after ? '-' : '#DIV/0!') : Math.round(d[1] / d[2] * 100) + '%', after ? '=IF(G' + r + '=0,"-",D' + r + '/G' + r + ')' : '=D' + r + '/G' + r,
          zero ? (after ? '前月が0のときは割り算をせず「-」を出します。' : '前月の数量が0なので、0で割ってしまっています。') : '', zero && !after);
        if (after) set('I' + r, hit ? '' : 'マスタ未登録', '=IF(C' + r + '="","マスタ未登録","")', hit ? '' : 'どの行を直せばいいか、ひと目で分かるようにしました。', !hit);
      });
      set('E13', '合計');
      if (after) set('F13', '18,500', '=SUM(F4:F11)', '合計の範囲を、表の最後の行まで広げました。');
      else set('F13', '#N/A', '=SUM(F4:F9)', 'エラーを足しているうえに、範囲が2行足りません（正しくは F11 まで）。', true);
      return m;
    }
    var maps = { before: build(false), after: build(true) };

    function draw() {
      var m = maps[mode], n = mode === 'after' ? 9 : 8, h = el('thead'), b = el('tbody'), t;
      table.textContent = '';
      t = el('tr', 'letters'); t.appendChild(el('th')); LET.slice(0, n).forEach(function (l) { t.appendChild(el('th', 'c' + l, l)); }); h.appendChild(t);
      t = el('tr', 'names'); t.appendChild(el('th', 'n', '3')); HEAD.slice(0, n).forEach(function (l, i) { t.appendChild(el('th', 'c' + LET[i], l)); }); h.appendChild(t);
      for (var r = 4; r <= 13; r++) {
        if (r === 12) continue;
        t = el('tr', r === 13 ? 'total' : ''); t.appendChild(el('th', 'n', r));
        for (var i = 0; i < n; i++) {
          var a = LET[i] + r, c = m[a], td = el('td', 'c' + LET[i] + (c && c.bad ? ' bad' : ''));
          if (c) { var k = el('button', '', c.v === '' ? '\u00a0' : c.v); k.type = 'button'; k.setAttribute('data-a', a); k.setAttribute('aria-label', a + ' ' + (c.v === '' ? '空欄' : c.v)); td.appendChild(k); }
          t.appendChild(td);
        }
        b.appendChild(t);
      }
      table.appendChild(h); table.appendChild(b); pick(m[sel] ? sel : 'F13');
    }
    function pick(a) {
      sel = a; var c = maps[mode][a];
      all('[data-a]', table).forEach(function (k) { k.setAttribute('aria-pressed', k.getAttribute('data-a') === a); });
      $('fix-addr').textContent = a; $('fix-f').textContent = c.f; $('fix-why').textContent = c.why || 'この場所は問題ありません。';
    }
    table.addEventListener('click', function (e) { var k = e.target.closest('[data-a]'); if (k) pick(k.getAttribute('data-a')); });
    all('[data-mode]').forEach(function (b) {
      b.addEventListener('click', function () {
        mode = b.getAttribute('data-mode');
        all('[data-mode]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        draw();
      });
    });
    draw();
  })();

  /* ===== GASの修理：表示している文字が、そのまま動いているプログラム ===== */
  (function gas() {
    var ROWS = [
      ['会社名', 'メール', '期限', '入金', '状態'],
      ['さくら商事', 'sakura@example.com', new Date(2026, 11, 10), '', ''],
      ['みどり工業', 'midori@example.com', new Date(2026, 11, 11), '済', ''],
      ['あおば', 'aoba@example.com', new Date(2026, 11, 12), '', ''],
      ['ひかり運送', 'hikari@example.com', '12月中旬', '', ''],
      ['つばめ', 'tsubame@example.com', new Date(2026, 11, 15), '', '']
    ];
    var data, mails, runs, mode = 'before';

    // Googleの機能の代わり。メールは送らず、届いた数だけ数える
    var SpreadsheetApp = { getActive: function () { return { getSheetByName: function () { return {
      getDataRange: function () { return { getValues: function () { return data.map(function (r) { return r.slice(); }); } }; },
      getRange: function (r, c) { return { setValue: function (v) { data[r - 1][c - 1] = v; } }; }
    }; } }; } };
    var MailApp = { sendEmail: function (to) { mails.push(to); } };

    var code = {
      before: function sendReminders() {
        const sheet = SpreadsheetApp.getActive().getSheetByName('請求');
        const rows = sheet.getDataRange().getValues();

        for (let i = 1; i < rows.length; i++) {
          const [name, mail, due, paid] = rows[i];
          if (paid) continue;

          if (due.getTime() < Date.now()) {
            MailApp.sendEmail(mail, 'お支払い期限のお知らせ', name + ' 様');
          }
        }
      },
      after: function sendReminders() {
        const sheet = SpreadsheetApp.getActive().getSheetByName('請求');
        const rows = sheet.getDataRange().getValues();

        for (let i = 1; i < rows.length; i++) {
          const [name, mail, due, paid, status] = rows[i];
          if (paid || status === '送信済み') continue;

          const cell = sheet.getRange(i + 1, 5);
          if (!(due instanceof Date)) {
            cell.setValue('期限を要確認');
            continue;
          }
          if (due.getTime() < Date.now()) {
            MailApp.sendEmail(mail, 'お支払い期限のお知らせ', name + ' 様');
            cell.setValue('送信済み');
          }
        }
      }
    };
    function lines(f) {
      var l = f.toString().split('\n'), pad = l[l.length - 1].match(/^ */)[0].length;
      return l.map(function (s, i) { return i ? s.slice(pad) : s; });
    }

    function drawCode(error) {
      var box = $('gas-code'), old = lines(code.before);
      box.textContent = '';
      lines(code[mode]).forEach(function (s) {
        var bad = error && s.indexOf('due.getTime()') >= 0, changed = mode === 'after' && s.trim() && old.indexOf(s) < 0 && s.trim().length > 1;
        box.appendChild(el('span', bad ? 'bad' : changed ? 'new' : '', s || ' '));
      });
    }
    function drawTable() {
      var b = $('gas-rows'); b.textContent = '';
      data.slice(1).forEach(function (r) {
        var n = mails.filter(function (m) { return m === r[1]; }).length, tr = el('tr', r[4] === '期限を要確認' ? 'check' : '');
        tr.appendChild(el('td', '', r[0]));
        tr.appendChild(el('td', '', r[2] instanceof Date ? r[2].getMonth() + 1 + '/' + r[2].getDate() : r[2]));
        tr.appendChild(el('td', '', r[3] || '未'));
        tr.appendChild(el('td', n > 1 ? 'warn' : n ? 'ok' : '', n ? n + '通' : r[4] || (runs && !r[3] ? '届いていない' : '-')));
        if (runs && !n && !r[3] || r[4] === '期限を要確認') tr.lastChild.className = 'warn';
        b.appendChild(tr);
      });
    }
    function reset() {
      data = ROWS.map(function (r) { return r.slice(); }); mails = []; runs = 0;
      drawCode(false); drawTable(); $('gas-run').textContent = '実行する';
      $('gas-log').className = 'log'; $('gas-log').textContent = mode === 'before' ? '期限を過ぎた会社にメールを送るプログラムです。実行してみてください。' : '金色の行が、直した所です。実行してみてください。';
    }
    $('gas-run').addEventListener('click', function () {
      var was = mails.length, error = '', log = $('gas-log');
      runs++;
      try { code[mode](); } catch (e) { error = String(e.message).split('. (')[0]; }
      var sent = mails.length - was;
      drawCode(!!error); drawTable(); this.textContent = 'もう一度実行する'; log.className = error ? 'log error' : 'log done';
      log.textContent = error
        ? 'TypeError: ' + error + '\n' + (runs < 2 ? '期限に「12月中旬」と文字が入っていて、' + sent + '通送った所で止まりました。つばめには届きません。もう一度実行すると…' : '同じ2社に、また届いてしまいました。')
        : runs < 2 ? '最後まで動き、' + sent + '通送りました。日付でない1件は飛ばして「要確認」と残します。もう一度実行すると…' : sent + '通。送った会社には、二度と送りません。';
    });
    all('[data-gas]').forEach(function (b) {
      b.addEventListener('click', function () {
        mode = b.getAttribute('data-gas');
        all('[data-gas]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        reset();
      });
    });
    reset();
  })();

  /* ===== 目標だるま：押すとコメントが届き、5件で目が入る ===== */
  (function daruma() {
    var GOAL = 5, NAMES = ['はなさん', 'りくさん', 'もちさん', 'そらさん', 'ゆずさん'];
    var doll = $('doll'), btn = $('doll-btn'), count = 0, shown = 0, tilt = 0, speed = 0, phase = 0, raf = 0, last = 0;
    doll.innerHTML = darumaSVG('shu', '福');
    var wave = doll.querySelector('.wave'), sway = doll.querySelector('.sway'), eye = doll.querySelector('.eye2');
    function paint() { wave.setAttribute('d', waveD(shown, phase, raf ? 8 : 5)); sway.style.transform = 'rotate(' + tilt.toFixed(2) + 'deg)'; }
    function tick(t) {
      var dt = Math.min(.033, (t - last) / 1000); last = t;
      speed += (-90 * tilt - 3.4 * speed) * dt; tilt += speed * dt; phase += dt * 4;
      shown += (count / GOAL - shown) * Math.min(1, dt * 5);
      var live = Math.abs(tilt) > .05 || Math.abs(speed) > .3 || Math.abs(count / GOAL - shown) > .001;
      if (!live) { tilt = speed = 0; shown = count / GOAL; }
      raf = live ? requestAnimationFrame(tick) : 0; paint();
    }
    function move(k) {
      if (reduce) { shown = count / GOAL; paint(); return; }
      speed += k; if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }
    function tag(name) {
      if (reduce) return;
      var t = el('span', 'tag', name); doll.appendChild(t);
      t.addEventListener('animationend', function () { t.remove(); });
    }
    function confetti() {
      if (reduce) return;
      for (var i = 0; i < 36; i++) {
        var p = el('i', 'bit'); p.style.cssText = 'left:' + (i * 37 % 100) + '%;background:' + ['#e9bd57', '#d3282f', '#fff'][i % 3] + ';animation-delay:' + (i % 9) * 60 + 'ms;animation-duration:' + (1300 + i * 53 % 900) + 'ms';
        p.addEventListener('animationend', function () { this.remove(); }); $('doll-stage').appendChild(p);
      }
    }
    btn.addEventListener('click', function () {
      if (count >= GOAL) { count = 0; eye.setAttribute('transform', 'scale(0)'); }
      else { tag(NAMES[count]); count++; }
      if (count === GOAL) { eye.setAttribute('transform', 'scale(1)'); confetti(); }
      $('doll-now').textContent = count === GOAL ? '目標達成！' : count + ' / ' + GOAL + '件';
      btn.textContent = count === GOAL ? 'はじめから' : 'コメントを送る';
      move(count % 2 ? 62 : -62);
    });
    paint();
  })();

  /* ===== 相談の文章を作る ===== */
  (function ask() {
    var form = $('ask'), out = $('ask-out'), copy = $('ask-copy');
    var DETAIL = {
      '数式やマクロの修理': '・いつから、何をすると起きるか：\n・本当はこうなってほしい：',
      '手作業の自動化': '・今の手順：\n・どのくらいの回数か（毎日、毎月など）：',
      'データの整理・入力': '・だいたいの件数か枚数：\n・どんな形にしたいか：',
      '小さなアプリやツール': '・だれが、どこで使うか：\n・いちばんほしい機能：'
    };
    function draw() {
      var v = function (n) { return form.querySelector('[name=' + n + ']:checked').value; };
      out.value = 'はじめまして。ポートフォリオを見て連絡しました。\n' + v('what') + 'をお願いできるか相談したいです。\n\n・使っているもの：' + v('tool') + '\n・希望の時期：' + v('when') + '\n' + DETAIL[v('what')] + '\n\nできるかどうかと、料金の目安を教えてください。';
    }
    form.addEventListener('change', function (e) { if (e.target.name) draw(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    copy.addEventListener('click', function () {
      var say = function (s) { copy.textContent = s; setTimeout(function () { copy.textContent = '文章をコピー'; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(out.value).then(function () { say('コピーしました'); }, function () { out.select(); say('選んだ文章をコピーしてください'); });
      else { out.select(); say('選んだ文章をコピーしてください'); }
    });
    draw();
  })();

  /* ===== 有給の計算 ===== */
  (function leave() {
    var DAYS = [10, 11, 12, 14, 16, 18, 20], input = $('hire'), stairs = $('stairs');
    function addMonths(d, m) { var r = new Date(d.getFullYear(), d.getMonth() + m, d.getDate()); if (r.getDate() !== d.getDate()) r.setDate(0); return r; }
    function months(a, b) { // addMonths と同じ月末の決まりで数える
      var m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
      return addMonths(a, m) > b ? m - 1 : m;
    }
    var fmt = function (d) { return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日'; };
    DAYS.forEach(function (d, i) {
      var li = el('li'), bar = el('i'); bar.style.height = d / 20 * 100 + '%';
      bar.appendChild(el('b', '', d)); li.appendChild(bar);
      li.appendChild(el('span', '', i ? i + '年半' : '半年')); stairs.appendChild(li);
    });
    function calc() {
      if (!input.value) return;
      var p = input.value.split('-'), hire = new Date(+p[0], +p[1] - 1, +p[2]), today = new Date(); today.setHours(0, 0, 0, 0);
      var m = months(hire, today), n = m < 6 ? 0 : Math.floor((m - 6) / 12) + 1;
      $('o-days').textContent = n ? DAYS[Math.min(n, 7) - 1] + '日' : 'まだ0日';
      $('o-len').textContent = hire > today ? '入社前' : Math.floor(m / 12) + '年' + m % 12 + 'か月';
      $('o-next').textContent = fmt(addMonths(hire, 6 + 12 * n)) + 'に' + DAYS[Math.min(n + 1, 7) - 1] + '日';
      all('li', stairs).forEach(function (li, i) { li.className = i + 1 === Math.min(n, 7) ? 'now' : i + 1 < n ? 'past' : ''; });
    }
    input.addEventListener('input', calc); calc();
  })();

  /* ===== 転記：紙と表を対応させる ===== */
  (function transfer() {
    var box = $('transfer');
    function on(k) { all('[data-k]', box).forEach(function (e) { e.classList.toggle('on', e.getAttribute('data-k') === k); }); }
    ['click', 'mouseover', 'focusin'].forEach(function (t) { box.addEventListener(t, function (e) { var k = e.target.closest('[data-k]'); if (k) on(k.getAttribute('data-k')); }); });
    on('3');
  })();

  /* ===== アプリの画面の切り替え ===== */
  all('.app').forEach(function (a) {
    var img = a.querySelector('.phone img');
    all('[data-src]', a).forEach(function (b) {
      b.addEventListener('click', function () {
        img.src = b.getAttribute('data-src'); img.alt = b.getAttribute('data-alt');
        all('[data-src]', a).forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      });
    });
  });
})();
