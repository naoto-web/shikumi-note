// memo.js — 📝自分のメモ（11/30・要件定義§10）
//   入れる＝右下の「＋」（どの画面でも）。雑でよい → 毎晩PCのクロコが読める文に整えて、テーマ（分野）に入れる
//   見る＝テーマのページ（field.js）にクロコのノートと並ぶ／📚ノート帳の一番上の「📥 メモ箱」＝全部（新しい順・整理前も）
//   直す＝文・テーマの移動・削除。自動では見返しに出さない（読みたいときに自分で開く）
//   保存はGASだけ（端末には Main が init の写しを持つだけ）
var Memo = (function () {
  var esc = UI.esc;

  function find(id) {
    for (var i = 0; i < Store.memos.length; i++) if (Store.memos[i].id === id) return Store.memos[i];
    return null;
  }
  function ofField(f) {
    return Store.memos.filter(function (m) { return m.done && m.f === f; });
  }
  function waiting() {
    return Store.memos.filter(function (m) { return !m.done; }).length;
  }
  function okUrl(u) { return /^https?:\/\//.test(u || ''); }

  // 疑問のメモ＝毎朝の調べて書く役に回してある（11/30〜）。答えがノートに入ったら「書きました」に変わる
  //   kind 深掘り＝つながるノートの本文に足す（1日2本までの順番待ち）／お題＝新しいノートとして書く（次の回で先に）
  function shiraHtml(m) {
    var s = m.shira;
    var t = s && Store.byId[s.id];
    if (!t) return '';
    var done = s.kind === '深掘り' ? t.fuka : t.has;
    return '<div class="mc-lb">' + (done ? '✅ 調べて、ノートに書きました' : '🔍 調べて、ノートに書きます（' + (s.kind === '深掘り' ? '順番待ち・1日2本まで' : '次の朝の回で先に書く') + '）') + '</div>' +
      '<div class="mc-links"><button data-link="' + esc(s.id) + '">' + esc(t.title) + '</button></div>';
  }

  // メモ1枚。opt.where＝テーマの名前も出す（メモ箱・検索から開いたとき）
  function cardHtml(m, opt) {
    opt = opt || {};
    var src = '';
    if (m.title || m.url) {
      var label = '🔗 ' + esc(m.title || m.url);
      src = '<div class="mc-src">' + (okUrl(m.url) ? '<a href="' + esc(m.url) + '" target="_blank" rel="noopener">' + label + '</a>' : label) + '</div>';
    }
    var links = (m.links || []).filter(function (id) { return Store.byId[id]; });
    return '<div class="mcard' + (m.done ? '' : ' wait') + '" data-memo="' + esc(m.id) + '">' +
      '<div class="mc-head"><span>📝 ' + UI.dateShort(m.at) + (m.from && m.from !== 'アプリ' ? '・' + esc(m.from) : '') + '</span>' +
      (opt.where && m.done && m.f ? '<button class="mc-where" data-field-open="' + esc(m.f) + '">' + esc(m.f) + ' ›</button>' : '') + '</div>' +
      src +
      (m.text ? (m.done ? '<div class="mc-lb">Naoto が思ったこと</div>' : '') + '<div class="mc-text">' + esc(m.text) + '</div>' : '') +
      (m.done ? '' : '<div class="mc-wait">🕐 整理前（今夜クロコが読める文に整えて、テーマに入れます）</div>') +
      (m.hosoku ? '<div class="mc-lb">クロコの補足</div><div class="mc-hosoku">' + esc(m.hosoku) + '</div>' : '') +
      (links.length ? '<div class="mc-lb">つながるノート</div><div class="mc-links">' + links.map(function (id) {
        return '<button data-link="' + esc(id) + '">' + esc(Store.byId[id].title) + '</button>';
      }).join('') + '</div>' : '') +
      shiraHtml(m) +
      '<div class="mc-foot"><button class="btn sub small" data-memo-edit="' + esc(m.id) + '">直す</button></div></div>';
  }

  // テーマのページに出す分
  function fieldHtml(f) {
    var list = ofField(f);
    if (!list.length) return '';
    return '<h3 class="mc-title">📝 自分のメモ（' + list.length + '）</h3>' + list.map(function (m) { return cardHtml(m); }).join('');
  }

  // ── 入れる ──
  function openAdd() {
    UI.openSheet(
      '<div class="kind-line">📝 メモを入れる</div><h2>思ったこと・学んだこと</h2>' +
      '<textarea id="memoText" class="memo-in" placeholder="雑でOK（単語だけ・音声入力のままでも）"></textarea>' +
      '<input id="memoUrl" class="memo-url" type="url" inputmode="url" placeholder="動画や記事のURL（あれば）">' +
      '<p class="info">今夜クロコが読める文に整えて、テーマに入れます。</p>' +
      '<button class="btn wide" id="memoSend">入れる</button>'
    );
    setTimeout(function () { var t = document.getElementById('memoText'); if (t) t.focus(); }, 50);
  }

  function sendAdd(btn) {
    var text = document.getElementById('memoText').value.trim();
    var url = document.getElementById('memoUrl').value.trim();
    if (!text && !url) { UI.toast('メモを書いてください'); return; }
    btn.disabled = true;
    btn.textContent = '入れています…';
    API.call('boxAdd', { text: text, url: url, from: 'アプリ' }).then(function (res) {
      Store.memos.unshift(res.memo);
      UI.closeSheet();
      Main.render();
      UI.toast('📝 入れました（📚ノート帳 → 📥メモ箱 で見られます）');
    }).catch(function (err) {
      // 書いた文は消さない（シートは開いたまま）
      btn.disabled = false;
      btn.textContent = '入れる';
      UI.toast('入れられませんでした：' + err.message);
    });
  }

  // ── 📥メモ箱（全部・新しい順）──
  function openBox() {
    var n = Store.memos.length;
    var w = waiting();
    UI.openSheet(
      '<div class="kind-line">📥 メモ箱</div><h2>自分のメモ（' + n + '）</h2>' +
      '<p class="info">' + (w ? '整理前 ' + w + '件＝今夜クロコが整えてテーマに入れます。' : '') + '整理が済んだメモは、テーマのページにクロコのノートと並びます。</p>' +
      (n ? Store.memos.map(function (m) { return cardHtml(m, { where: true }); }).join('')
        : '<div class="empty"><b>まだありません</b>右下の「＋」から入れられます</div>')
    );
  }

  function show(id) {
    var m = find(id);
    if (m) UI.openSheet('<div class="kind-line">📝 自分のメモ</div>' + cardHtml(m, { where: true }));
  }

  // ── 直す ──
  function openEdit(id) {
    var m = find(id);
    if (!m) return;
    var opts = '';
    Store.groups.forEach(function (g) {
      opts += '<optgroup label="' + esc(g.name) + '">' + g.fields.map(function (f) {
        return '<option' + (f.name === m.f ? ' selected' : '') + '>' + esc(f.name) + '</option>';
      }).join('') + '</optgroup>';
    });
    UI.openSheet(
      '<div class="kind-line">📝 メモを直す</div><h2>' + UI.dateShort(m.at) + ' のメモ</h2>' +
      '<textarea id="memoEditText" class="memo-in">' + esc(m.text) + '</textarea>' +
      (m.done ? '<h3>テーマ</h3><select id="memoEditF" class="memo-sel">' + opts + '<option value="__new">＋ 新しいテーマを作る</option></select>' +
        '<input id="memoEditNew" class="memo-url" placeholder="新しいテーマの名前" hidden>' : '') +
      '<button class="btn wide" id="memoEditSave" data-id="' + esc(m.id) + '">保存</button>' +
      '<button class="btn sub wide memo-del" id="memoDel" data-id="' + esc(m.id) + '">このメモを消す</button>'
    );
  }

  function saveEdit(btn) {
    var m = find(btn.dataset.id);
    if (!m) return;
    var data = { id: m.id };
    var text = document.getElementById('memoEditText').value.trim();
    if (text !== m.text) data.text = text;
    var sel = document.getElementById('memoEditF');
    if (sel) {
      var f = sel.value === '__new' ? document.getElementById('memoEditNew').value.trim() : sel.value;
      if (sel.value === '__new' && !f) { UI.toast('新しいテーマの名前を書いてください'); return; }
      if (f && f !== m.f) data.bunya = f;
    }
    if (data.text === undefined && data.bunya === undefined) { UI.closeSheet(); return; }
    btn.disabled = true;
    API.call('boxEdit', data).then(function (res) {
      Object.keys(res.memo).forEach(function (k) { m[k] = res.memo[k]; });
      Store.rebuild();
      UI.closeSheet();
      Main.render();
      UI.toast('直しました');
    }).catch(function (err) { btn.disabled = false; UI.toast('保存できませんでした：' + err.message); });
  }

  function del(btn) {
    var id = btn.dataset.id;
    if (!window.confirm('このメモを消しますか？（元に戻せません）')) return;
    btn.disabled = true;
    API.call('boxEdit', { id: id, del: true }).then(function () {
      Store.memos = Store.memos.filter(function (m) { return m.id !== id; });
      Store.rebuild();
      UI.closeSheet();
      Main.render();
      UI.toast('消しました');
    }).catch(function (err) { btn.disabled = false; UI.toast('消せませんでした：' + err.message); });
  }

  document.getElementById('fab').addEventListener('click', openAdd);

  var sheet = document.getElementById('sheet');
  sheet.addEventListener('click', function (e) {
    var t = e.target;
    if (t.id === 'memoSend') { sendAdd(t); return; }
    if (t.id === 'memoEditSave') { saveEdit(t); return; }
    if (t.id === 'memoDel') { del(t); return; }
    var el = t.closest('button');
    if (!el || !el.closest('.mcard')) return;
    if (el.dataset.memoEdit) openEdit(el.dataset.memoEdit);
    else if (el.dataset.fieldOpen) { UI.closeSheet(); Main.show('list'); Field.open(el.dataset.fieldOpen); }
    // つながるノート（data-link）は note.js のシートの処理が開く
  });
  sheet.addEventListener('change', function (e) {
    if (e.target.id !== 'memoEditF') return;
    document.getElementById('memoEditNew').hidden = e.target.value !== '__new';
  });

  return { cardHtml: cardHtml, fieldHtml: fieldHtml, openAdd: openAdd, openBox: openBox, openEdit: openEdit, show: show, waiting: waiting };
})();
