// 春香園 現金出納帳 ― 「売上」タブ（日計明細の品目ごとの点数・金額、累計、グラフ）
// 2026-12 追加。あとで別のアプリに分けやすいように、このファイルの中だけで完結させている。
// index.html から借りているもの：$ / esc / yen / jpDate / today / api / resizeImage / imgCache / showImage / toNum / D(出納帳の記録)
// タブのボタン・画面・見た目(CSS)は、このファイルが自分で足す。
(function () {
  'use strict';
  var COLORS = ['#257de0', '#f47230', '#00b894'];
  var GROUPS = ['いちご狩り', 'いちご販売', 'その他'];
  var SEASON_START = 11; // シーズンは11月〜翌年10月で数える
  var S = {loaded: false, loading: false, days: [], master: [], view: 'month', month: '', season: 0, open: '', busy: false};
  var F = null; // 入力中の1日分

  // ---- 見た目 ----
  var css = '' +
    '.sv-seg{display:flex;gap:8px;margin-bottom:10px}.sv-seg button{flex:1;padding:11px 4px;font-size:17px;font-weight:700;border:1px solid #aeb6c2;border-radius:999px;background:#fff;color:#232a33}' +
    '.sv-seg button.on{background:var(--soft);color:var(--accent);border:2px solid var(--accent)}' +
    '.sv-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px}' +
    '.sv-tiles div{background:#f2f4f7;border-radius:10px;padding:9px 6px;text-align:center;font-size:13px;color:#5b6573;line-height:1.5}' +
    '.sv-tiles b{display:block;font-size:20px;color:#232a33}' +
    '.sv-items{width:100%;border-collapse:collapse}.sv-items td,.sv-items th{padding:5px 3px;border-top:1px solid var(--line)}' +
    '.sv-items th{font-size:13px;color:#5b6573;text-align:left;border-top:0}' +
    '.sv-items input{font-size:18px;padding:8px;min-height:44px;text-align:right}' +
    '.sv-items td.nm{font-weight:700;white-space:nowrap}.sv-items td.tx{font-size:12px;color:#5b6573;white-space:nowrap}' +
    '.sv-items td.c{width:26%}.sv-items td.a{width:34%}' +
    '.sv-sum{margin-top:10px;padding:10px 12px;border-radius:10px;background:#f2f4f7;font-size:16px;line-height:1.8}' +
    '.sv-sum.ok{background:var(--okSoft);color:var(--ok)}.sv-sum.ng{background:var(--outSoft);color:var(--out)}' +
    '.sv-chart{position:relative;margin-top:6px}.sv-chart svg{display:block;width:100%;height:auto;overflow:visible}' +
    '.sv-chart text{font-size:12px;fill:#5b6573;font-family:system-ui,sans-serif}' +
    '.sv-legend{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:14px;color:#232a33;margin-top:4px}' +
    '.sv-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-1px}' +
    '.sv-tip{position:absolute;pointer-events:none;background:#fff;border:1px solid var(--line);box-shadow:0 2px 8px #0002;border-radius:8px;padding:6px 9px;font-size:13px;line-height:1.5;color:#232a33;white-space:nowrap;z-index:5;display:none}' +
    '.sv-tbl{width:100%;border-collapse:collapse;font-size:15px}.sv-tbl th{font-size:13px;color:#5b6573;white-space:nowrap;border-top:0}' +
    '.sv-tbl td,.sv-tbl th{padding:7px 4px;border-top:1px solid var(--line);text-align:right}.sv-tbl td:first-child,.sv-tbl th:first-child{text-align:left;white-space:nowrap}' +
    '.sv-tbl tr[data-sday]{cursor:pointer}.sv-tbl tr.open td{background:#eef3fb}.sv-tbl tr.tot td{font-weight:700;background:#f6f7f9}' +
    '.sv-wrap{overflow-x:auto}' +
    '@media(max-width:560px){.sv-tiles{grid-template-columns:1fr 1fr}.sv-tbl{font-size:13px}.sv-tbl td,.sv-tbl th{padding:6px 2px}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---- タブのボタンと画面を足す ----
  var tabBtn = document.createElement('button');
  tabBtn.type = 'button'; tabBtn.setAttribute('role', 'tab'); tabBtn.dataset.tab = 'sales'; tabBtn.textContent = '売上';
  var tabs = $('mainTabs'), exp = tabs.querySelector('[data-tab=export]');
  tabs.insertBefore(tabBtn, exp);
  var sec = document.createElement('section');
  sec.dataset.tab = 'sales'; sec.hidden = true;
  sec.innerHTML = '' +
    '<div class="card"><h2 id="svFormTitle">日計を入れる</h2>' +
    '<p class="note" style="margin:0 0 8px">レジの日計明細を撮ると、品目ごとの点数と金額を読み取って入れます。数字はレシートと見比べてから保存してください。</p>' +
    '<div class="pick"><label class="btn">レシートを撮る<input type="file" accept="image/*" capture="environment" id="svCam"></label>' +
    '<label class="btn alt">写真を選ぶ<input type="file" accept="image/*" id="svFile"></label></div>' +
    '<div class="status" id="svPhotoStatus" role="status" aria-live="polite"></div>' +
    '<div id="svImgBox"></div>' +
    '<div class="two"><div><label for="svDate">日付</label><input type="date" id="svDate"></div>' +
    '<div><label for="svZ">日計番号</label><input id="svZ" placeholder="例：Z0007" autocomplete="off"></div></div>' +
    '<div class="two"><div><label for="svChecks">お会計の件数</label><input id="svChecks" inputmode="numeric" autocomplete="off"></div>' +
    '<div><label for="svRTotal">レシートの総売(確かめ用)</label><input id="svRTotal" inputmode="numeric" autocomplete="off"></div></div>' +
    '<label>品目ごとの点数と金額</label>' +
    '<table class="sv-items"><thead><tr><th>品目</th><th></th><th>点数</th><th>金額(円)</th></tr></thead><tbody id="svItems"></tbody></table>' +
    '<div class="sv-sum" id="svSum"></div>' +
    '<label class="chk"><input type="checkbox" id="svToBook" checked> 出納帳にも売上(8%・10%)を入れる</label>' +
    '<div class="note" id="svBookNote"></div>' +
    '<label for="svMemo">メモ</label><input id="svMemo" autocomplete="off">' +
    '<button class="primary in" type="button" id="svSave">保存する</button>' +
    '<button class="sub" type="button" id="svClear">入力を空にする</button>' +
    '<div class="status" id="svStatus" role="status" aria-live="polite"></div></div>' +

    '<div class="card"><h2>まとめ</h2>' +
    '<div class="sv-seg" id="svView"><button type="button" data-v="month">月ごと</button><button type="button" data-v="season">シーズン</button></div>' +
    '<div class="monthNav"><button type="button" id="svPrev" aria-label="前へ">‹</button><strong id="svTitle"></strong><button type="button" id="svNext" aria-label="次へ">›</button></div>' +
    '<div class="sv-tiles" id="svTiles"></div></div>' +

    '<div class="card"><h2 id="svC1t">売上</h2><div class="sv-chart" id="svC1"></div>' +
    '<h3>売上の累計</h3><div class="sv-chart" id="svC2"></div>' +
    '<h3>いちご狩りの人数</h3><div class="sv-chart" id="svC3"></div>' +
    '<h3>いちごのパック数</h3><div class="sv-chart" id="svC4"></div></div>' +

    '<div class="card"><h2>品目ごとの合計</h2><div class="sv-wrap" id="svItemSum"></div></div>' +
    '<div class="card"><h2 id="svListTitle">日ごとの表</h2><p class="note" style="margin:0 0 6px" id="svListNote">行を押すと「直す・消す・写真」が出ます。</p><div class="sv-wrap" id="svList"></div></div>';
  $('app').appendChild(sec);

  tabBtn.addEventListener('click', function () {
    showTab('sales');
    if (!S.loaded && !S.loading) loadSales();
  });

  // ---- 読み込み ----
  function loadSales() {
    S.loading = true;
    $('svStatus').textContent = '売上を読み込んでいます…';
    api('loadSales').then(function (res) { setSales(res.sales); $('svStatus').textContent = ''; })
      .catch(function (e) { $('svStatus').textContent = e.message; $('svStatus').style.color = 'var(--warn)'; })
      .then(function () { S.loading = false; });
  }
  function setSales(s) {
    S.days = s.days || []; S.master = s.master || []; S.loaded = true;
    if (!S.month) {
      var last = S.days.length ? S.days[S.days.length - 1].date : today();
      S.month = last.slice(0, 7); S.season = seasonOf(last);
    }
    if (!F) newForm();
    renderForm(); renderSummary();
  }

  // ---- 小さな道具 ----
  function seasonOf(date) { var y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7)); return m >= SEASON_START ? y : y - 1; }
  function seasonName(y) { return y + '〜' + String(y + 1).slice(2) + 'シーズン'; }
  function monthName(ym) { return Number(ym.slice(0, 4)) + '年' + Number(ym.slice(5, 7)) + '月'; }
  function shiftMonth(ym, n) { var d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function num(v) { var n = toNum(v); return n === null ? 0 : n; }
  function master(name) { return S.master.filter(function (m) { return m.name === name; })[0]; }
  function normName(s) { return String(s || '').replace(/[\s　]/g, ''); }
  function bookHas(date) { return (D.entries || []).filter(function (e) { return e.date === date && e.party === '春香園 レジ' && e.acct === '販売金額'; }); }
  function dayOf(date) { return S.days.filter(function (d) { return d.date === date; })[0]; }

  // ---- 入力 ----
  function newForm(date) {
    F = {editing: false, date: date || today(), z: '', checks: '', rtotal: '', memo: '', items: {}, receiptId: '', receiptFile: '', extra: []};
  }
  function formItems() {
    // 使う品目＋入力中にある品目
    var names = S.master.filter(function (m) { return m.use; }).map(function (m) { return m.name; });
    Object.keys(F.items).forEach(function (n) { if (names.indexOf(n) < 0) names.push(n); });
    return names;
  }
  function renderForm() {
    if (!F) return;
    $('svDate').value = F.date; $('svZ').value = F.z; $('svChecks').value = F.checks; $('svRTotal').value = F.rtotal; $('svMemo').value = F.memo;
    $('svItems').innerHTML = formItems().map(function (n) {
      var m = master(n), v = F.items[n] || {count: '', amount: ''};
      return '<tr data-item="' + esc(n) + '"><td class="nm">' + esc(n) + '</td><td class="tx">' + (m ? (m.tax === '軽減8%' ? '8%' : '10%') : '<span style="color:var(--warn)">一覧にない</span>') + '</td>' +
        '<td class="c"><input data-k="count" inputmode="numeric" value="' + esc(v.count) + '" aria-label="' + esc(n) + 'の点数"></td>' +
        '<td class="a"><input data-k="amount" inputmode="numeric" value="' + esc(v.amount) + '" aria-label="' + esc(n) + 'の金額"></td></tr>';
    }).join('');
    updateSum();
  }
  function readForm() {
    F.date = $('svDate').value; F.z = $('svZ').value.trim(); F.checks = $('svChecks').value.trim(); F.rtotal = $('svRTotal').value.trim(); F.memo = $('svMemo').value.trim();
    document.querySelectorAll('#svItems tr[data-item]').forEach(function (tr) {
      var c = tr.querySelector('[data-k=count]').value.trim(), a = tr.querySelector('[data-k=amount]').value.trim();
      if (c || a) F.items[tr.dataset.item] = {count: c, amount: a}; else delete F.items[tr.dataset.item];
    });
  }
  function totals() {
    var t = {total: 0, t8: 0, t10: 0, count: 0};
    Object.keys(F.items).forEach(function (n) {
      var a = num(F.items[n].amount), m = master(n);
      t.total += a; if (m && m.tax === '軽減8%') t.t8 += a; else t.t10 += a;
      if (m && m.unit !== '割引') t.count += num(F.items[n].count);
    });
    return t;
  }
  function updateSum() {
    var t = totals(), r = num(F.rtotal), box = $('svSum');
    var html = '品目の合計 <b>' + yen(t.total) + '</b>（8% ' + yen(t.t8) + '・10% ' + yen(t.t10) + '）';
    box.className = 'sv-sum';
    if (F.rtotal) {
      if (r === t.total) { box.className = 'sv-sum ok'; html += '<br>レシートの総売と合っています。'; }
      else { box.className = 'sv-sum ng'; html += '<br>レシートの総売 ' + yen(r) + ' と ' + yen(Math.abs(r - t.total)) + ' ちがいます。'; }
    }
    box.innerHTML = html;
    var has = bookHas(F.date), d = dayOf(F.date);
    $('svToBook').disabled = has.length > 0;
    $('svBookNote').textContent = has.length ? 'この日の売上は出納帳にもう入っているので、出納帳には足しません（品目の記録だけ保存します）。' : '';
    if (has.length) $('svToBook').checked = false; else if (!$('svToBook').dataset.touched) $('svToBook').checked = true;
    $('svSave').textContent = d ? (F.editing ? jpDate(F.date) + 'の記録を直す' : '保存する（' + jpDate(F.date) + 'の記録を置きかえ）') : '保存する';
    $('svFormTitle').textContent = F.editing ? '日計を直す' : '日計を入れる';
  }

  // レジの日計明細の文字から、日付・日計番号・件数・品目を拾う
  function parseDaily(text) {
    var lines = String(text || '').split(/\n/).map(function (l) { return half(l).replace(/[ 　]+/g, ' ').trim(); }).filter(Boolean);
    var out = {date: '', z: '', checks: '', total: null, items: [], unknown: []};
    var all = lines.join('\n');
    var m = all.match(/精算\s*(20\d\d)[-\/.](\d{1,2})[-\/.](\d{1,2})/);
    if (m) out.date = m[1] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[3]).padStart(2, '0');
    m = all.match(/Z\s*(\d{3,5})/); if (m) out.z = 'Z' + m[1].padStart(4, '0');
    var start = lines.findIndex(function (l) { return /日計明細/.test(l); });
    var end = lines.findIndex(function (l) { return /^総売/.test(l); });
    if (end < 0) end = lines.length;
    // 品目の名前（日計明細〜総売のあいだの、数字でない行）
    var known = S.master.map(function (x) { return x.name; });
    var names = [];
    for (var i = start + 1; i < end; i++) {
      var l = lines[i];
      if (/^Z\s*\d/.test(l) || /^[-¥#\d,.\s点件]+$/.test(l) || /^[-‐−]?\s*[¥#]?\s*[\d,.\s]+$/.test(l)) continue;
      var nn = normName(l.replace(/\d+\s*点.*$/, ''));
      if (!nn) continue;
      names.push(nn);
    }
    // 「◯点」とその次の金額を順番に拾う（読み取りは名前と数字が別々に並ぶことが多い）
    var pairs = [];
    for (var j = Math.max(start, 0); j < lines.length; j++) {
      var pm = lines[j].match(/(\d+)\s*点/);
      if (!pm) continue;
      var after = lines[j].slice(pm.index + pm[0].length), amt = moneyOf(after);
      if (amt === null) for (var k = j + 1; k < Math.min(j + 3, lines.length); k++) { amt = moneyOf(lines[k]); if (amt !== null) { j = k; break; } if (/点|件/.test(lines[k])) break; }
      pairs.push({count: Number(pm[1]), amount: amt === null ? 0 : amt});
    }
    m = all.match(/純売[\s\S]*?(\d+)\s*件/); if (m) out.checks = m[1];
    names.forEach(function (n, idx) {
      var p = pairs[idx]; if (!p) return;
      var name = known.indexOf(n) >= 0 ? n : (known.filter(function (k) { return normName(k) === n; })[0] || n);
      if (known.indexOf(name) < 0) out.unknown.push(name);
      out.items.push({name: name, count: p.count, amount: name.indexOf('割引') >= 0 ? -Math.abs(p.amount) : p.amount});
    });
    if (pairs[names.length]) out.total = pairs[names.length].amount;
    return out;
  }
  function moneyOf(s) {
    var t = String(s || '').replace(/\s/g, '');
    var mm = t.match(/^([-‐−]?)[¥#]?([\d][\d,.]*)$/);
    if (!mm) return null;
    var v = Number(mm[2].replace(/[,.]/g, ''));
    return mm[1] ? -v : v;
  }
  function half(s) { return String(s || '').replace(/[０-９Ａ-Ｚａ-ｚ％．，／：－￥]/g, function (c) { return c === '￥' ? '¥' : String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }); }

  function readPhoto(file) {
    var stEl = $('svPhotoStatus');
    if (!file) return;
    if (S.busy) {
      // 読み取り中に撮った写真も捨てない：レシートタブの送り待ちに回す（届くと「確かめ待ち」に入る）
      if (window.queueFiles) { window.queueFiles([file]); stEl.textContent = '前の写真を読み取っているところでした。いま撮った写真は捨てずに「レシート」タブの「確かめ待ち」に送ります。'; }
      else stEl.textContent = '前の写真を読み取っているところです。終わってから、もう一度撮ってください。';
      stEl.style.color = 'var(--warn)'; return;
    }
    S.busy = true;
    stEl.style.color = 'var(--accent)';
    var shot = '';
    stEl.textContent = '写真を保存して、文字を読み取っています…（10秒ほど）';
    resizeImage(file).then(function (dataUrl) {
      shot = dataUrl;
      return api('addReceipt', {data: dataUrl.split(',')[1], mime: 'image/jpeg', direct: true}).then(function (res) {
        imgCache[res.receipt.fileId] = dataUrl;
        $('svImgBox').innerHTML = '<img class="rimg" alt="日計の写真" src="' + dataUrl + '">';
        if (res.ocrError) { stEl.textContent = res.ocrError; stEl.style.color = 'var(--warn)'; }
        var p = parseDaily(res.receipt.text);
        readForm();
        var keepBook = $('svToBook').checked;
        var old = p.date ? dayOf(p.date) : null;
        newForm(p.date || F.date);
        F.receiptId = res.receipt.id; F.z = p.z; F.checks = p.checks; F.rtotal = p.total === null ? '' : String(p.total);
        p.items.forEach(function (it) { F.items[it.name] = {count: String(it.count), amount: String(it.amount)}; });
        renderForm();
        $('svToBook').checked = keepBook && !bookHas(F.date).length;
        var t = totals(), msgs = [];
        if (!p.items.length) msgs.push('品目が読み取れませんでした。手で入れてください。');
        else if (p.total !== null && p.total === t.total) msgs.push('読み取りました。品目の合計が総売と合っています。点数もレシートと見比べてください。');
        else msgs.push('読み取りました。合計が合わないので、レシートと見比べて直してください。');
        if (p.unknown.length) msgs.push('「' + p.unknown.join('」「') + '」は品目一覧にありません。スプレッドシートの「売上_品目一覧」に足すと保存できます。');
        if (old) msgs.push(jpDate(old.date) + 'はもう記録があります。保存すると置きかえます。');
        if (!res.ocrError) { stEl.textContent = msgs.join('\n'); stEl.style.color = (p.unknown.length || p.total !== t.total) ? 'var(--warn)' : 'var(--accent)'; }
      });
    }).catch(function (e) {
      stEl.textContent = e.message; stEl.style.color = 'var(--warn)';
      // 送れなかった写真は捨てずに、レシートタブの送り待ちに回す（届くと「確かめ待ち」に入る）
      if (shot && window.queueDataUrl && !/合言葉/.test(e.message)) {
        window.queueDataUrl(shot, '日計', e.message);
        stEl.textContent = e.message + '\n写真はこのスマホに残しました。「レシート」タブの「送れなかった写真」から送り直せます。届いたら「確かめ待ち」に入ります。';
      }
    })
      .then(function () { S.busy = false; });
  }

  function save() {
    if (S.busy) return;
    readForm();
    var s = $('svStatus');
    var setS = function (m, err) { s.textContent = m; s.style.color = err ? 'var(--warn)' : 'var(--accent)'; };
    if (!F.date) return setS('日付を入れてください。', true);
    var items = Object.keys(F.items).map(function (n) { return {name: n, count: num(F.items[n].count), amount: num(F.items[n].amount)}; })
      .filter(function (it) { return it.count || it.amount; });
    if (!items.length) return setS('品目の点数と金額を入れてください。', true);
    var t = totals();
    if (F.rtotal && num(F.rtotal) !== t.total && !s.dataset.sure) {
      s.dataset.sure = '1';
      return setS('品目の合計がレシートの総売と合っていません。このまま保存するなら、もう一度「保存する」を押してください。', true);
    }
    delete s.dataset.sure;
    S.busy = true; setS('保存しています…');
    api('saveDaily', {date: F.date, z: F.z, checks: num(F.checks), items: items, receiptId: F.receiptId, receiptFile: F.receiptFile, memo: F.memo, toBook: $('svToBook').checked && !$('svToBook').disabled})
      .then(function (res) {
        var date = F.date;
        setSales(res.sales);
        newForm(); $('svImgBox').innerHTML = ''; $('svPhotoStatus').textContent = ''; delete $('svToBook').dataset.touched;
        S.month = date.slice(0, 7); S.season = seasonOf(date);
        renderForm(); renderSummary();
        setS(res.message);
      })
      .catch(function (e) { setS(e.message, true); })
      .then(function () { S.busy = false; });
  }
  function startEdit(id) {
    var d = S.days.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    newForm(d.date);
    F.editing = true;
    F.z = d.z; F.checks = d.checks ? String(d.checks) : ''; F.rtotal = String(d.total); F.memo = d.memo; F.receiptFile = '';
    d.items.forEach(function (it) { F.items[it.name] = {count: String(it.count), amount: String(it.amount)}; });
    $('svImgBox').innerHTML = ''; $('svPhotoStatus').textContent = '';
    renderForm();
    $('svStatus').textContent = jpDate(d.date) + 'の記録を読み込みました。直して「記録を直す」を押してください。'; $('svStatus').style.color = 'var(--accent)';
    sec.querySelector('.card').scrollIntoView({behavior: 'smooth'});
  }
  function askDelete(btn) {
    if (S.busy) return;
    if (!btn.classList.contains('sure')) { btn.classList.add('sure'); btn.textContent = '本当に消す'; return; }
    S.busy = true;
    api('deleteDaily', {id: btn.dataset.sdel}).then(function (res) { setSales(res.sales); $('svStatus').textContent = res.message; $('svStatus').style.color = 'var(--accent)'; })
      .catch(function (e) { window.alert(e.message); }).then(function () { S.busy = false; });
  }

  // ---- まとめ ----
  function periodDays() {
    if (S.view === 'month') return S.days.filter(function (d) { return d.date.slice(0, 7) === S.month; });
    return S.days.filter(function (d) { return seasonOf(d.date) === S.season; });
  }
  function sumItems(days) {
    var o = {};
    days.forEach(function (d) { d.items.forEach(function (it) { var x = o[it.name] = o[it.name] || {count: 0, amount: 0}; x.count += it.count; x.amount += it.amount; }); });
    return o;
  }
  function groupOf(name) { var m = master(name); return m ? m.group : 'その他'; }
  function unitOf(name) { var m = master(name); return m ? m.unit : '点'; }
  // 表やグラフの1本ぶん（月ごと＝1日ずつ、シーズン＝1か月ずつ）
  function buckets(days) {
    if (S.view === 'month') {
      return days.map(function (d) { return {key: d.date, label: Number(d.date.slice(8)) + '', long: jpDate(d.date), days: [d], day: d}; });
    }
    if (!days.length) return [];
    var first = days[0].date.slice(0, 7), last = days[days.length - 1].date.slice(0, 7), out = [];
    for (var ym = first; ym <= last; ym = shiftMonth(ym, 1)) {
      (function (k) {
        out.push({key: k, label: Number(k.slice(5)) + '月', long: monthName(k), days: days.filter(function (d) { return d.date.slice(0, 7) === k; })});
      })(ym);
    }
    return out;
  }
  function bStats(b) {
    var it = sumItems(b.days), s = {total: 0, g: {}, people: {}, packs: {}, items: it};
    GROUPS.forEach(function (g) { s.g[g] = 0; });
    Object.keys(it).forEach(function (n) {
      s.total += it[n].amount; s.g[groupOf(n)] = (s.g[groupOf(n)] || 0) + it[n].amount;
      if (unitOf(n) === '人') s.people[n] = it[n].count;
      if (unitOf(n) === 'パック') s.packs[n] = it[n].count;
    });
    return s;
  }
  function namesBy(unit) { return S.master.filter(function (m) { return m.unit === unit; }).map(function (m) { return m.name; }); }

  function renderSummary() {
    if (!S.loaded) return;
    document.querySelectorAll('#svView button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === S.view); });
    $('svTitle').textContent = S.view === 'month' ? monthName(S.month) : seasonName(S.season);
    var days = periodDays(), bs = buckets(days), all = bStats({days: days});
    var people = namesBy('人'), packs = namesBy('パック');
    var pSum = people.reduce(function (a, n) { return a + (all.people[n] || 0); }, 0);
    var kSum = packs.reduce(function (a, n) { return a + (all.packs[n] || 0); }, 0);
    var milk = all.items['練乳'] ? all.items['練乳'].count : 0;
    $('svTiles').innerHTML =
      '<div>売上<b>' + yen(all.total) + '</b>' + days.length + '日</div>' +
      '<div>いちご狩り<b>' + pSum + '人</b>' + people.map(function (n) { return n + (all.people[n] || 0); }).join('・') + '</div>' +
      '<div>パック<b>' + kSum + '</b>' + packs.map(function (n) { return n.replace('いちご', '') + (all.packs[n] || 0); }).join('・') + '</div>' +
      '<div>練乳<b>' + milk + '点</b>' + (all.items['加工用'] ? '加工用' + all.items['加工用'].count + '点' : '') + '</div>';

    $('svC1t').textContent = S.view === 'month' ? '日ごとの売上' : '月ごとの売上';
    var labels = bs.map(function (b) { return b.label; }), longs = bs.map(function (b) { return b.long; }), stats = bs.map(bStats);
    barChart($('svC1'), labels, longs, GROUPS.map(function (g, i) { return {name: g, color: COLORS[i], values: stats.map(function (s) { return s.g[g] || 0; })}; }), '円');
    var cum = 0;
    lineChart($('svC2'), labels, longs, stats.map(function (s) { cum += s.total; return cum; }), '円');
    barChart($('svC3'), labels, longs, people.slice(0, 3).map(function (n, i) { return {name: n, color: COLORS[i], values: stats.map(function (s) { return s.people[n] || 0; })}; }), '人');
    barChart($('svC4'), labels, longs, packs.slice(0, 3).map(function (n, i) { return {name: n, color: COLORS[i], values: stats.map(function (s) { return s.packs[n] || 0; })}; }), 'パック');

    // 品目ごとの合計
    var names = S.master.map(function (m) { return m.name; });
    Object.keys(all.items).forEach(function (n) { if (names.indexOf(n) < 0) names.push(n); });
    names = names.filter(function (n) { return all.items[n]; });
    $('svItemSum').innerHTML = names.length ? '<table class="sv-tbl"><thead><tr><th>品目</th><th>点数</th><th>金額</th><th>税</th></tr></thead><tbody>' +
      names.map(function (n) { var m = master(n); return '<tr><td>' + esc(n) + '</td><td>' + all.items[n].count.toLocaleString() + (m && m.unit !== '割引' ? m.unit : '点') + '</td><td>' + yen(all.items[n].amount) + '</td><td>' + (m && m.tax === '軽減8%' ? '8%' : '10%') + '</td></tr>'; }).join('') +
      '<tr class="tot"><td>合計</td><td></td><td>' + yen(all.total) + '</td><td></td></tr></tbody></table>' : '<div class="note">この期間の記録はありません。</div>';

    // 日ごと(月ごと)の表
    $('svListTitle').textContent = S.view === 'month' ? '日ごとの表' : '月ごとの表';
    $('svListNote').style.display = S.view === 'month' ? '' : 'none';
    var head = '<tr><th>' + (S.view === 'month' ? '日付' : '月') + '</th>' + people.map(function (n) { return '<th>' + esc(n) + '</th>'; }).join('') +
      packs.map(function (n) { return '<th>' + esc(n.replace('いちご', '')) + '</th>'; }).join('') + '<th>練乳</th><th>売上</th><th>累計</th></tr>';
    var run = 0, cols = people.length + packs.length + 4;
    var body = bs.map(function (b, i) {
      var s = stats[i]; run += s.total;
      var key = b.day ? b.day.id : '';
      var first = S.view === 'month' ? esc(b.label) + '日' + (b.day && b.day.z ? ' <span style="color:#5b6573;font-size:12px">' + esc(b.day.z) + '</span>' : '') : esc(b.label);
      var tr = '<tr' + (key ? ' data-sday="' + esc(key) + '"' + (S.open === key ? ' class="open"' : '') : '') + '><td>' + first + '</td>' +
        people.map(function (n) { return '<td>' + (s.people[n] || '') + '</td>'; }).join('') +
        packs.map(function (n) { return '<td>' + (s.packs[n] || '') + '</td>'; }).join('') +
        '<td>' + (s.items['練乳'] ? s.items['練乳'].count : '') + '</td><td>' + s.total.toLocaleString() + '</td><td>' + run.toLocaleString() + '</td></tr>';
      if (key && S.open === key) {
        tr += '<tr class="actrow"><td colspan="' + (cols + 1) + '" style="text-align:left"><div class="acts" style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0">' +
          '<button type="button" class="small" data-sedit="' + esc(key) + '">直す</button>' +
          (b.day.receipt ? '<button type="button" class="small" data-simg="' + esc(b.day.receipt) + '">写真</button>' : '') +
          '<button type="button" class="small del" data-sdel="' + esc(key) + '">消す</button></div>' +
          '<div class="note">お会計 ' + (b.day.checks || '-') + '件・8% ' + yen(b.day.t8) + '・10% ' + yen(b.day.t10) + (b.day.bookIds ? '・出納帳に入っています' : '・出納帳とはつながっていません') + (b.day.memo ? '・' + esc(b.day.memo) : '') + '</div>' +
          '<div data-simgbox></div></td></tr>';
      }
      return tr;
    }).join('');
    var tot = '<tr class="tot"><td>合計</td>' + people.map(function (n) { return '<td>' + (all.people[n] || 0) + '</td>'; }).join('') +
      packs.map(function (n) { return '<td>' + (all.packs[n] || 0) + '</td>'; }).join('') + '<td>' + milk + '</td><td>' + all.total.toLocaleString() + '</td><td></td></tr>';
    $('svList').innerHTML = bs.length ? '<table class="sv-tbl"><thead>' + head + '</thead><tbody>' + body + tot + '</tbody></table>' : '<div class="note">この期間の記録はありません。</div>';
  }

  // ---- グラフ（SVG。押す・なぞると数字が出る） ----
  var W = 640, H = 230, PL = 56, PR = 10, PT = 12, PB = 26;
  // 目盛りは4本。人数やパックは目盛りが整数になるように
  function niceMax(v, unit) {
    if (v <= 0) return 4;
    var raw = v / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    var steps = unit === '円' ? [1, 2, 2.5, 5, 10] : [1, 2, 5, 10];
    var step = steps.filter(function (x) { return x >= f - 1e-9; })[0] * p;
    if (unit !== '円') step = Math.max(1, Math.round(step));
    return step * 4;
  }
  function fmt(v, unit) { return unit === '円' && v >= 10000 ? (Math.round(v / 100) / 100) + '万' : Math.round(v).toLocaleString(); }
  function axes(max, unit, n, labels) {
    var g = '', i;
    for (i = 0; i <= 4; i++) {
      var y = PT + (H - PT - PB) * (1 - i / 4), v = max * i / 4;
      g += '<line x1="' + PL + '" x2="' + (W - PR) + '" y1="' + y + '" y2="' + y + '" stroke="' + (i ? '#e3e7ee' : '#aeb6c2') + '" stroke-width="1"/>';
      g += '<text x="' + (PL - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + fmt(v, unit) + '</text>';
    }
    var step = Math.max(1, Math.ceil(n / 16)), bw = (W - PL - PR) / Math.max(n, 1);
    for (i = 0; i < n; i += step) g += '<text x="' + (PL + bw * (i + 0.5)) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(labels[i]) + '</text>';
    return g;
  }
  function legend(series) {
    if (series.length < 2) return '';
    return '<div class="sv-legend">' + series.map(function (s) { return '<span><i style="background:' + s.color + '"></i>' + esc(s.name) + '</span>'; }).join('') + '</div>';
  }
  function empty(el) { el.innerHTML = '<div class="note">この期間の記録はありません。</div>'; }
  function barChart(el, labels, longs, series, unit) {
    W = Math.max(300, el.clientWidth || 640);
    var n = labels.length;
    if (!n) return empty(el);
    var tot = labels.map(function (_, i) { return series.reduce(function (a, s) { return a + Math.max(0, s.values[i]); }, 0); });
    var max = niceMax(Math.max.apply(null, tot), unit), ih = H - PT - PB, bw = (W - PL - PR) / n, w = Math.min(36, bw * 0.7);
    var g = axes(max, unit, n, labels), hits = '';
    labels.forEach(function (_, i) {
      var x = PL + bw * i + (bw - w) / 2, y0 = PT + ih, segs = [];
      series.forEach(function (s, j) { var v = Math.max(0, s.values[i]); if (v > 0) segs.push({h: ih * v / max, c: s.color, j: j}); });
      segs.forEach(function (sg, k) {
        var top = k === segs.length - 1, y = y0 - sg.h, gap = k > 0 ? 2 : 0, h = Math.max(0, sg.h - gap);
        if (top && h > 4) {
          var r = Math.min(4, w / 2);
          g += '<path d="M' + x + ',' + (y0 - gap) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y0 - gap) + 'Z" fill="' + sg.c + '"/>';
        } else g += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + sg.c + '"/>';
        y0 = y;
      });
      hits += '<rect data-i="' + i + '" x="' + (PL + bw * i) + '" y="' + PT + '" width="' + bw + '" height="' + ih + '" fill="transparent"/>';
    });
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="棒グラフ">' + g + hits + '</svg>' + legend(series) + '<div class="sv-tip"></div>';
    var cw = W;
    tip(el, cw, function (i) {
      return '<b>' + esc(longs[i]) + '</b>' + series.map(function (s) { return '<br><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:' + s.color + ';margin-right:5px"></i>' + esc(s.name) + '：' + s.values[i].toLocaleString() + unit; }).join('') +
        (series.length > 1 ? '<br>合計：' + tot[i].toLocaleString() + unit : '');
    }, n);
  }
  function lineChart(el, labels, longs, values, unit) {
    W = Math.max(300, el.clientWidth || 640);
    var n = labels.length;
    if (!n) return empty(el);
    var max = niceMax(Math.max.apply(null, values), unit), ih = H - PT - PB, bw = (W - PL - PR) / n;
    var pts = values.map(function (v, i) { return [PL + bw * (i + 0.5), PT + ih * (1 - v / max)]; });
    var g = axes(max, unit, n, labels);
    g += '<path d="M' + pts[0][0] + ',' + (PT + ih) + 'L' + pts.map(function (p) { return p.join(','); }).join('L') + 'L' + pts[n - 1][0] + ',' + (PT + ih) + 'Z" fill="' + COLORS[0] + '" opacity=".12"/>';
    g += '<polyline points="' + pts.map(function (p) { return p.join(','); }).join(' ') + '" fill="none" stroke="' + COLORS[0] + '" stroke-width="2" stroke-linejoin="round"/>';
    pts.forEach(function (p) { g += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="' + COLORS[0] + '" stroke="#fff" stroke-width="2"/>'; });
    var last = pts[n - 1];
    g += '<text x="' + Math.min(last[0], W - PR) + '" y="' + Math.max(last[1] - 9, 10) + '" text-anchor="end" style="font-weight:700;fill:#232a33">' + values[n - 1].toLocaleString() + unit + '</text>';
    var hits = '';
    for (var i = 0; i < n; i++) hits += '<rect data-i="' + i + '" x="' + (PL + bw * i) + '" y="' + PT + '" width="' + bw + '" height="' + ih + '" fill="transparent"/>';
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="累計の折れ線グラフ">' + g + '<line class="sv-cross" x1="0" x2="0" y1="' + PT + '" y2="' + (PT + ih) + '" stroke="#5b6573" stroke-width="1" stroke-dasharray="3 3" style="display:none"/>' + hits + '</svg><div class="sv-tip"></div>';
    var cw = W;
    tip(el, cw, function (i) {
      var cross = el.querySelector('.sv-cross'); cross.setAttribute('x1', pts[i][0]); cross.setAttribute('x2', pts[i][0]); cross.style.display = '';
      return '<b>' + esc(longs[i]) + 'まで</b><br>累計：' + values[i].toLocaleString() + unit;
    }, n, function () { var c = el.querySelector('.sv-cross'); if (c) c.style.display = 'none'; });
  }
  function tip(el, W, html, n, onHide) {
    var t = el.querySelector('.sv-tip'), svg = el.querySelector('svg');
    function show(e) {
      var r = e.target.closest('rect[data-i]'); if (!r) return hide();
      var i = Number(r.dataset.i), box = el.getBoundingClientRect(), sb = svg.getBoundingClientRect();
      t.innerHTML = html(i); t.style.display = 'block';
      var cx = (PL + (W - PL - PR) / n * (i + 0.5)) / W * sb.width + (sb.left - box.left);
      var left = Math.min(Math.max(cx - t.offsetWidth / 2, 0), box.width - t.offsetWidth);
      t.style.left = left + 'px'; t.style.top = '-6px';
    }
    function hide() { t.style.display = 'none'; if (onHide) onHide(); }
    svg.addEventListener('mousemove', show); svg.addEventListener('click', show);
    svg.addEventListener('mouseleave', hide);
  }

  // ---- 操作 ----
  $('svCam').addEventListener('change', function () { readPhoto(this.files[0]); this.value = ''; });
  $('svFile').addEventListener('change', function () { readPhoto(this.files[0]); this.value = ''; });
  $('svItems').addEventListener('input', function () { readForm(); updateSum(); });
  $('svItems').addEventListener('change', function (e) { var n = toNum(e.target.value); if (n !== null) e.target.value = String(n); readForm(); updateSum(); });
  ['svDate', 'svRTotal', 'svZ', 'svChecks', 'svMemo'].forEach(function (id) { $(id).addEventListener('input', function () { readForm(); updateSum(); }); });
  $('svDate').addEventListener('change', function () { readForm(); updateSum(); });
  $('svToBook').addEventListener('change', function () { this.dataset.touched = '1'; });
  $('svSave').addEventListener('click', save);
  $('svClear').addEventListener('click', function () { newForm(); $('svImgBox').innerHTML = ''; $('svPhotoStatus').textContent = ''; $('svStatus').textContent = ''; delete $('svToBook').dataset.touched; renderForm(); });
  $('svView').addEventListener('click', function (e) { var b = e.target.closest('button[data-v]'); if (b) { S.view = b.dataset.v; S.open = ''; renderSummary(); } });
  $('svPrev').addEventListener('click', function () { if (S.view === 'month') S.month = shiftMonth(S.month, -1); else S.season--; S.open = ''; renderSummary(); });
  $('svNext').addEventListener('click', function () { if (S.view === 'month') S.month = shiftMonth(S.month, 1); else S.season++; S.open = ''; renderSummary(); });
  sec.addEventListener('click', function (e) {
    if (e.target.matches('#svImgBox img, [data-simgbox] img')) { e.target.classList.toggle('big'); return; }
    var b = e.target.closest('button[data-sedit]'); if (b) return startEdit(b.dataset.sedit);
    b = e.target.closest('button[data-sdel]'); if (b) return askDelete(b);
    b = e.target.closest('button[data-simg]'); if (b) { var box = b.closest('td').querySelector('[data-simgbox]'); if (box) showImage(b.dataset.simg, '', box); return; }
    var row = e.target.closest('tr[data-sday]');
    if (row && !e.target.closest('button')) { S.open = S.open === row.dataset.sday ? '' : row.dataset.sday; renderSummary(); }
  });
  // 外から使えるように（別のアプリに分けるときや、ためしに動かすとき用）
  var rz = 0;
  window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (!sec.hidden) renderSummary(); }, 200); });
  tabBtn.addEventListener('click', function () { if (S.loaded) setTimeout(renderSummary, 0); });
  window.Uriage = {parseDaily: parseDaily, reload: loadSales};
})();
