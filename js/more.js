// more.js — 🔍もっと知りたい＝印を付けたお題の一覧（深掘りの順番待ち）
//   ✅ 本文に反映済み＝クロコが本文に組み込んだ（印を付けたあとの「深掘り」の結果がある）／📝 深掘りメモあり＝話した中身の仮置き（まだ本文に入っていない）
var More = (function () {
  function render() {
    var list = Store.topics.filter(function (t) { return t.mark === 'もっと知りたい'; });
    var badge = document.getElementById('moreBadge');
    var waiting = list.filter(function (t) { return !t.fuka && !t.memo; }).length;
    badge.hidden = !waiting;
    badge.textContent = waiting;

    if (!list.length) {
      document.getElementById('moreBody').innerHTML = '<div class="empty"><b>まだありません</b>ノートの下の「🔍 もっと知りたい」を押すと、ここにたまります</div>';
      return;
    }
    // まだのもの → メモあり → 反映済み の順（反映済みは下にたまる）
    function rank(t) { return t.fuka ? 2 : (t.memo ? 1 : 0); }
    list = list.slice().sort(function (a, b) { return rank(a) - rank(b); });
    document.getElementById('moreBody').innerHTML =
      '<p class="info">毎朝クロコが、印を付けた古い順に1日2本ずつ調べて、ノートの本文に組み込みます（「知りたいこと」を書いておくと、そこを中心に）。すぐ話したいときは、クロコに「仕組みの深掘り」と言ってください。</p>' +
      '<div class="list">' + list.map(function (t) {
        var tag = t.fuka ? '<span class="time">✅ 本文に反映済み</span>' : (t.memo ? '<span class="time">📝 深掘りメモあり</span>' : '<span class="time">順番待ち</span>');
        return '<button class="card" data-id="' + UI.esc(t.id) + '">' +
          '<div class="meta"><span class="bunya">' + UI.esc(t.f) + '</span>' + tag + '</div>' +
          '<div class="title">' + UI.esc(t.title) + '</div>' +
          (t.hito ? '<div class="lead">知りたいこと：' + UI.esc(t.hito) + '</div>' : '') + '</button>';
      }).join('') + '</div>';
  }

  document.getElementById('moreBody').addEventListener('click', function (e) {
    var el = e.target.closest('[data-id]');
    if (el) Note.open(el.dataset.id);
  });

  return { render: render };
})();
