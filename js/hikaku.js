// hikaku.js — 📊業界くらべ＝業界どうしを、大きさ・大手の売上・大手の利益の割合で並べる（要件定義§5.4・11/29〜）
//   業界の大きさ＝業界マップの本文の size（業界ごとに物差しがちがう＝「何の数字か」と種類をいっしょに出す）
//   大手の売上・利益の割合＝「🏢 大手の会社」の表から計算（どの業界でも同じ物差し）
var Hikaku = (function () {
  var YOSAN = 122.3e12; // 国の1年の予算（2026年度当初・一般会計）＝比べ先
  var SORTS = [['size', '業界の大きさ'], ['uri', '大手の売上'], ['ritsu', '大手の利益の割合']];
  var sort = 'size';
  var rows = [];

  function num(v) { return v == null ? -Infinity : v; }

  // 「国の予算の1.3倍」「国の予算の約4割」「国の予算の約20分の1」
  function vsYosan(v) {
    if (v == null || v <= 0) return '';
    var x = v / YOSAN;
    if (x >= 1) return '国の予算の' + (x >= 10 ? Math.round(x) : x.toFixed(1)) + '倍';
    if (x >= 0.1) return '国の予算の約' + Math.round(x * 10) + '割';
    return '国の予算の約' + Math.round(1 / x) + '分の1';
  }

  function fmtYen(v) {
    if (v == null) return '';
    var a = Math.abs(v);
    var t = a >= 1e12 ? (a / 1e12).toFixed(a >= 1e13 ? 0 : 1) + '兆円' : Math.round(a / 1e8).toLocaleString() + '億円';
    return (v < 0 ? '▲' : '') + t;
  }

  function build() {
    rows = [];
    var byId = {};
    (Store.gyokai || []).forEach(function (g) {
      var r = { id: g.id, gyokai: g.gyokai, s: g.size, size: g.size ? Kaisha.yen(g.size.v) : null, uri: null, rieki: null, n: 0, top: '' };
      byId[g.id] = r;
      rows.push(r);
    });
    // 大手の会社の表＝売上と利益の両方が読める会社だけ足し合わせる（利益の割合＝利益の合計÷売上の合計）
    (Store.kaisha || []).forEach(function (t) {
      var r = byId[t.id];
      if (!r) return;
      r.table = true;
      var best = null;
      (t.rows || []).forEach(function (x) {
        var u = Kaisha.yen(x[1]);
        var p = Kaisha.yen(x[2]);
        if (u != null && (!best || u > best.u)) best = { u: u, name: UI.plain(x[0]) };
        if (u == null || p == null) return;
        r.uri = (r.uri || 0) + u;
        r.rieki = (r.rieki || 0) + p;
        r.n++;
      });
      if (best && !r.top) r.top = best.name;
    });
    rows.forEach(function (r) { r.ritsu = (r.uri && r.rieki != null) ? r.rieki / r.uri * 100 : null; });
  }

  function figHtml(r) {
    var big, small, v;
    // 会社でない世界（医療界など）は、会社の表の代わりに組織の表＝売上・利益は無い
    var none = r.table ? '未確認' : '会社の表なし';
    if (sort === 'uri') { v = r.uri; big = r.n ? fmtYen(r.uri) : none; small = r.n ? '大手' + r.n + '社の合計・' + vsYosan(r.uri) : ''; }
    else if (sort === 'ritsu') { v = r.ritsu; big = r.ritsu == null ? none : r.ritsu.toFixed(1) + '％'; small = r.n ? '利益' + fmtYen(r.rieki) + '÷売上' + fmtYen(r.uri) : ''; }
    else { v = r.size; big = r.s ? r.s.v : '未記入'; small = r.s ? vsYosan(r.size) : ''; }
    return '<span class="fig' + (v != null && v < 0 ? ' neg' : '') + (v == null ? ' na' : '') + '"><b>' + UI.esc(big) + '</b>' +
      (small ? '<small>' + UI.esc(small) + '</small>' : '') + '</span>';
  }

  function subHtml(r) {
    if (sort === 'size') {
      if (!r.s) return '次にこの業界マップを書き直すときに入ります';
      return '<span class="kind">' + UI.esc(r.s.kind || '') + '</span>' + UI.esc(r.s.what || '') + (r.s.when ? '（' + UI.esc(r.s.when) + '）' : '');
    }
    return r.top ? '1位：' + UI.esc(r.top) : '';
  }

  function html() {
    build();
    if (!rows.length) return '<div class="empty"><b>まだありません</b>業界マップが届くと、ここで業界どうしを比べられます</div>';
    var list = rows.slice().sort(function (a, b) { return num(b[sort]) < num(a[sort]) ? -1 : num(b[sort]) > num(a[sort]) ? 1 : 0; });
    var h = '<p class="info">業界マップが届いている ' + rows.length + '業界を並べた表。' +
      (sort === 'size' ? '「業界の大きさ」は業界ごとに測り方がちがいます（<span class="kind">売上</span>＝業界全体の売上にあたる額／<span class="kind">粗利</span>＝売上から仕入れにあたる分を引いた額／<span class="kind">通るお金</span>＝その業界を通って動くお金で、売上ではない）。種類がそろっているものどうしで比べてください。'
        : sort === 'uri' ? '「大手の売上」は各マップの表の会社（5社前後）の合計。どの業界も同じ物差しです。'
        : '「大手の利益の割合」は表の会社の利益の合計÷売上の合計。銀行や保険は「利益」の種類が業界でちがいます（各マップの注記を参照）。') + '</p>';
    h += '<div class="seg co-sort">' + SORTS.map(function (s) {
      return '<button data-hsort="' + s[0] + '"' + (sort === s[0] ? ' class="on"' : '') + '>' + s[1] + '</button>';
    }).join('') + '</div>';
    h += '<div class="group">' + list.map(function (r, i) {
      return '<button class="row co" data-id="' + UI.esc(r.id) + '">' +
        '<span class="no">' + (i + 1) + '</span>' +
        '<span class="name"><b>' + UI.esc(r.gyokai) + '</b><small>' + subHtml(r) + '</small></span>' +
        figHtml(r) + '</button>';
    }).join('') + '</div>';
    return h;
  }

  // 業界タブの中の押しもの。自分の持ち分を処理したら true（行を押したら業界マップのノートを開く＝map.js の data-id がやる）
  function click(e) {
    var s = e.target.closest('[data-hsort]');
    if (s) { sort = s.dataset.hsort; MapTab.render(); return true; }
    return false;
  }

  return { html: html, click: click };
})();
