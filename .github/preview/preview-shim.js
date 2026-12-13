// 試作版（/preview/）だけで読み込む。本番には入らない。
// 1. 保存データを本番と分ける：localStorage のキーを "preview:" 付きに読み替える。
//    初めて開いたときだけ、本番の保存データ（ikai. で始まるキー）を写して続きから試せるようにする。
// 2. 画面の隅に「試作版」と版の目印を出す。
(function () {
  var P = 'preview:', SHA = '__PREVIEW_SHA__';
  try {
    var S = Storage.prototype, get = S.getItem, set = S.setItem, rm = S.removeItem, ls = window.localStorage;
    if (get.call(ls, P + '__init') === null) {
      var keys = [];
      for (var i = 0; i < ls.length; i++) keys.push(ls.key(i));
      keys.forEach(function (k) {
        if (k && k.indexOf('ikai.') === 0 && get.call(ls, P + k) === null) set.call(ls, P + k, get.call(ls, k));
      });
      set.call(ls, P + '__init', String(Date.now()));
    }
    S.getItem = function (k) { return get.call(this, this === ls ? P + k : k); };
    S.setItem = function (k, v) { return set.call(this, this === ls ? P + k : k, v); };
    S.removeItem = function (k) { return rm.call(this, this === ls ? P + k : k); };
  } catch (e) { /* 保存できない環境ではそのまま */ }

  function mark() {
    var d = document.createElement('div');
    d.textContent = '試作版 ' + SHA;
    d.style.cssText = 'position:fixed;left:2px;bottom:2px;z-index:99999;font:10px/1.2 sans-serif;color:#ffd479;background:rgba(0,0,0,.55);padding:1px 4px;border-radius:3px;pointer-events:none;opacity:.8';
    document.body.appendChild(d);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mark); else mark();
})();
