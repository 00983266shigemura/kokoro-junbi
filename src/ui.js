/* こころの じゅんび ―― 画面（ui.js・古い Safari で動く書き方だけ） */
(function (global) {
  'use strict';
  var KJ = global.KJ, doc = global.document, IMG = global.KJ_IMG || {}, AG = global.AGAIN;   /* AG＝まちがえたとき の 共通部品（again.js） */
  var S = KJ.loadState();   /* きろく */
  var G = null;             /* いまの 1まわり */
  var screen = 'home';
  var timers = [];

  function el(id) { return doc.getElementById(id); }
  function setText(node, text) { if (node) { node.textContent = text; } }
  function on(id, fn) { var n = el(id); if (n) { n.addEventListener('click', fn, false); } }
  function yobi() { return KJ.YOBIKATA[S.yobikata] || KJ.YOBIKATA[0]; }
  function later(fn, ms) { timers.push(global.setTimeout(fn, ms)); }
  function clearTimers() { var i; for (i = 0; i < timers.length; i++) { global.clearTimeout(timers[i]); } timers = []; }
  function show(id) {
    var ids = ['scr-home', 'scr-breath', 'scr-play', 'scr-magic', 'scr-final', 'scr-grown'], i;
    clearTimers();
    for (i = 0; i < ids.length; i++) { el(ids[i]).style.display = (ids[i] === 'scr-' + id) ? 'block' : 'none'; }
    screen = id;
    if (id !== 'play') { try { KJ.snd.hush(); if (global.KV && global.KV.hideBand) { global.KV.hideBand(); } } catch (eh) { /* なくても */ } }   /* クイズを 出たら こえと おとなの 帯を 止める */
    if (id === 'home') { checkUpdate(); reloadIfIdle(); }
    global.scrollTo(0, 0);
  }
  /* 共通の 見た目（KIDUI・v5）＝玉・ほし・粒・紙ふぶき。無くても あそびは 止まらない */
  function ku(name) { try { return global.KU && global.KU[name] ? global.KU : null; } catch (e) { return null; } }
  function setImg(node, key) { if (IMG[key]) { node.src = IMG[key]; node.style.display = 'block'; } else { node.removeAttribute('src'); node.style.display = 'none'; } }

  /* ================= はじめ ================= */
  function renderHome() {
    setImg(el('home-img'), 'toi');
    setText(el('home-len'), S.shortMode ? 'ばめん 5' : 'ばめん 10');
    setText(el('home-ver'), 'v' + KJ.APP_VERSION);
  }

  /* ================= ふうせん いき ================= */
  function startBreath() {
    var ball = el('ball'), say = el('ball-say'), B = KJ.BREATH, n = 0;
    show('breath');
    el('breath-next').style.display = 'none';
    el('breath-skip').style.display = 'inline-block';
    ball.className = 'ball';
    setText(say, '');
    if (ku('dots')) { global.KU.dots(el('breath-dots'), B.times, 0); }
    function cycle() {
      if (ku('dots')) { global.KU.dots(el('breath-dots'), B.times, n); }   /* おわった いきは ぬる */
      if (n >= B.times) {
        ball.style.webkitTransitionDuration = '1s'; ball.style.transitionDuration = '1s';
        ball.className = 'ball';
        setText(say, 'できたね');
        el('breath-next').style.display = 'inline-block';
        el('breath-skip').style.display = 'none';
        return;
      }
      n++;
      ball.style.webkitTransitionDuration = (B.inhale / 1000) + 's'; ball.style.transitionDuration = (B.inhale / 1000) + 's';
      ball.className = 'ball big';
      setText(say, 'すって ' + n);
      KJ.snd.play('inhale');
      later(function () {
        ball.style.webkitTransitionDuration = (B.exhale / 1000) + 's'; ball.style.transitionDuration = (B.exhale / 1000) + 's';
        ball.className = 'ball';
        setText(say, 'はいて ' + n);
        KJ.snd.play('exhale');
        later(cycle, B.exhale);
      }, B.inhale);
    }
    later(cycle, 400);
  }

  /* ================= クイズ ================= */
  function startQuiz() {
    G = { scenes: KJ.pickScenes(!!S.shortMode), idx: 0, tries: 0, done: false, stars: 0, firstOk: 0, fin: 0, order: [], got: [false, false, false] };
    G.planned = G.scenes.length;
    show('play');
    renderScene();
  }
  function paintStars() {
    var h = '', i;
    /* すすみぐあい＝玉（v5・数字と ほしの 列の かわり）。こたえた ばめんは ぬる */
    if (ku('dots')) { global.KU.dots(el('play-dots'), G.planned, G.fin); }   /* 玉の 数は かわらない。まちがえた ばめんは もう いちど が おわってから ぬる */
    for (i = 0; i < KJ.MAGIC.length; i++) { h += '<span class="' + (G.got[i] ? 'on' : '') + '">' + (i + 1) + '</span>'; }
    el('play-kotoba').innerHTML = 'ことば ' + h;
  }
  function renderScene() {
    var sc = G.scenes[G.idx], box = el('choices'), opts, i, b, t, at = 0, qi = el('q-img');
    AG.stop(); el('miss-next').style.display = 'none';
    G.tries = sc.retry ? 1 : 0; G.done = false;
    el('scr-play').className = 'screen';
    setText(el('play-title'), sc.title);   /* 「もう いちど」は 下の ことば（msg）で 言う＝帯が 2ぎょうに なると 答えの 絵が ちいさくなる */
    paintStars();
    setImg(qi, sc.stem);
    qi.className = (sc.stem === 'toi') ? 'tiny' : '';
    setText(el('q-text'), KJ.fill(sc.q, yobi()));   /* といかけは 画面に 出さない（display:none）＝こえで 読む（v6） */
    setText(el('msg'), sc.retry ? AG.HEAD + KJ.HINT : (sc.extra ? 'まえの ばめんの おさらい' : '')); el('msg').className = 'msg';
    /* もう いちど＝こたえの 場所を かならず 前と かえる */
    for (t = 0; t < 60; t++) {
      opts = KJ.options(sc);
      for (i = 0; i < opts.length; i++) { if (opts[i].good) { at = i; } }
      if (!sc.retry || at !== sc.at) { break; }
    }
    G.order = opts; G.at = at;
    box.innerHTML = '';
    box.className = (opts.length > 2) ? 'three' : '';
    for (i = 0; i < opts.length; i++) {
      b = doc.createElement('button');
      b.className = 'choice'; b.setAttribute('data-i', String(i));
      b.innerHTML = '<span class="mark"></span><span class="txt"></span>';
      b.getElementsByTagName('span')[1].textContent = KJ.fill(opts[i].t, yobi());
      box.appendChild(b);
    }
    box.style.display = 'block';
    el('reveal').style.display = 'none'; el('reveal').className = 'reveal';
    AG.hold(box, sc.retry ? 2000 : 500, !!sc.retry);
    sayQ();
  }
  /* 1回目の まちがい＝この ばめんは ここで いったん おわり。あとで もう いちど（しくみは 共通部品 again.js）。
     さいごの ばめんで まちがえた ときは、あいだに 前に 出た ばめんの おさらいを 1つ はさむ */
  function firstMiss() {
    var g = G, i = G.idx, at = G.at;
    G.tries++; G.done = true;
    KJ.snd.play('oshii');
    AG.put(G.scenes, G.idx, null, function () { var f = AG.clone(G.scenes[0]); f.retry = false; return f; }, function (rq) { rq.at = at; return rq; });
    el('msg').className = 'msg warn';
    setText(el('msg'), 'おしい！ ' + AG.MSG);
    AG.later(function () { el('miss-next').style.display = 'inline-block'; }, 1200, function () { return G === g && G.idx === i && G.done; });
  }
  /* といかけを きいて まる の こえで 読む（しげ指示 12/19）。こえが 出せない ときは KV が おとなの 帯を 出す */
  function sayQ() {
    var sc = G && G.scenes[G.idx];
    if (!sc) { return; }
    KJ.snd.say(KJ.fill(sc.q, yobi()));
  }
  function onChoice(i) {
    var cards = el('choices').getElementsByTagName('button'), card = cards[i], m = el('msg'), sc = G && G.scenes[G.idx];
    if (!G || G.done || !card) { return; }
    if (G.order[i].good) {
      G.done = true;
      if (!sc.extra) { G.fin++; G.stars++; if (G.tries === 0) { G.firstOk++; } }   /* おさらい は 数えない */
      card.className = 'choice right';
      card.getElementsByTagName('span')[0].textContent = '✓ トイくんと おなじ';
      if (ku('sparkle')) { global.KU.sparkle(card); }   /* こたえた あとの 小さな 粒（K27・10個） */
      m.className = 'msg good';
      setText(m, G.tries === 0 ? KJ.praise() : KJ.NAOSETA);
      KJ.snd.play('ok');
      later(function () { KJ.snd.play('star'); }, 450);
      paintStars();
      later(showReveal, 700);
    } else {
      card.className = 'choice wrong';
      card.getElementsByTagName('span')[0].textContent = '！ ちがう';
      if (!sc.retry && !sc.extra) { firstMiss(); return; }
      /* もう いちど でも まちがえた＝トイくんの こたえを 見せて、絵と やくそくへ */
      G.tries++; G.done = true;
      if (!sc.extra) { G.fin++; }
      cards[G.at].className = 'choice right';
      cards[G.at].getElementsByTagName('span')[0].textContent = '✓ トイくんの こたえ';
      m.className = 'msg warn';
      setText(m, KJ.OSHII2);
      KJ.snd.play('oshii');
      paintStars();
      later(showReveal, 2200);
    }
  }
  /* こたえの 絵の はば＝画面の たかさに あわせて できるだけ おおきく（絵は 1000×728） */
  function sizePic() {
    var pic = el('rv-pic'), zoom = el('scr-play').className.indexOf('zoom') >= 0, box = el('rv-l'), vw, vh, wmax, hmax;
    if (!pic || pic.style.display === 'none') { return; }
    vw = global.innerWidth || 1024; vh = global.innerHeight || 640;
    wmax = zoom ? vw - 32 : (box.clientWidth || vw * 0.7);
    /* 56＝場面の 上下の すきま（14）＋こたえの カードの ふち・うちがわ（22）＋カードの かげ（5）＋帯の 下の あき（6）＋ゆとり */
    hmax = zoom ? vh - 24 : vh - el('play-bar').offsetHeight - 56;
    pic.style.width = Math.floor(Math.min(wmax, hmax * 1000 / 728)) + 'px';
  }
  function toggleZoom() {
    var sp = el('scr-play');
    if (screen !== 'play' || !G || !G.done || el('rv-pic').style.display === 'none') { return; }
    sp.className = (sp.className.indexOf('zoom') >= 0) ? 'screen revealing' : 'screen revealing zoom';
    sizePic();
  }
  function showMagic(sc) {
    var box = el('rv-magic'), m = sc.magic, first;
    if (!(m >= 0)) { box.style.display = 'none'; return false; }
    first = !G.got[m];
    G.got[m] = true;
    setText(el('rv-magic-h'), 'だいじな ことば ' + (m + 1) + 'つめ');
    setText(el('rv-magic-w'), KJ.MAGIC[m].w);
    setText(el('rv-magic-say'), first ? 'こえに だして いって みよう' : 'もう いちど こえに だして みよう');
    box.className = first ? 'kotoba new' : 'kotoba';
    box.style.display = 'block';
    paintStars();
    return first;
  }
  function showReveal() {
    var sc = G.scenes[G.idx], rv = el('reveal'), ring = el('rv-ring'), card = el('rv-card'), r, h;
    el('choices').style.display = 'none';
    el('scr-play').className = 'screen revealing';
    setText(el('rv-msg'), el('msg').textContent);
    if (sc.reveal === 'card') {
      el('rv-pic').style.display = 'none';
      h = '<div class="half quiet"><b></b><ul></ul></div><div class="half talk"><b></b><ul></ul></div>';
      card.innerHTML = h;
      fillHalf(card.getElementsByTagName('div')[0], KJ.CARD.left);
      fillHalf(card.getElementsByTagName('div')[1], KJ.CARD.right);
      card.style.display = 'block';
    } else {
      card.style.display = 'none';
      el('rv-pic').style.display = 'block';
      setImg(el('rv-img'), sc.reveal);
      r = sc.ring;
      /* 絵は もとの わく（1262×892）の 88,48 から 1090×794 を 切りだしたもの */
      ring.style.left = ((r[0] - 88) / 1090 * 100) + '%';
      ring.style.top = ((r[1] - 48) / 794 * 100) + '%';
      ring.style.width = (r[2] / 1090 * 100) + '%';
      ring.style.height = (r[3] / 794 * 100) + '%';
    }
    setText(el('rv-yaku'), KJ.fill(sc.yaku, yobi()));
    setText(el('rv-tip'), sc.tip ? KJ.fill(sc.tip, yobi()) : '');
    el('rv-tip').style.display = sc.tip ? 'block' : 'none';
    el('rv-zoom').style.display = (sc.reveal === 'card') ? 'none' : 'block';
    if (showMagic(sc)) { later(function () { KJ.snd.play('magic'); }, 300); }
    setText(el('next-txt'), G.idx + 1 < G.scenes.length ? 'つぎへ' : 'さいごの 3つへ');
    rv.style.display = 'block';
    sizePic();
    later(function () { rv.className = 'reveal show'; }, 30);
  }
  function fillHalf(div, data) {
    var ul = div.getElementsByTagName('ul')[0], i, li;
    div.getElementsByTagName('b')[0].textContent = data.h;
    for (i = 0; i < data.items.length; i++) { li = doc.createElement('li'); li.textContent = data.items[i]; ul.appendChild(li); }
  }
  function onNext() {
    if (!G || !G.done) { return; }
    G.idx++;
    if (G.idx < G.scenes.length) { renderScene(); } else { startMagic(); }
  }

  /* ================= 3つの ことば（おもいだす れんしゅう） ================= */
  function startMagic() {
    var list = el('magic-list'), i, b;
    show('magic');
    setImg(el('magic-img'), 'toi');
    list.innerHTML = '';
    G.opened = 0;
    if (ku('dots')) { global.KU.dots(el('magic-dots'), KJ.MAGIC.length, 0); }
    el('scr-play').className = 'screen';
    for (i = 0; i < KJ.MAGIC.length; i++) {
      b = doc.createElement('button');
      b.className = 'magic'; b.setAttribute('data-m', String(i));
      b.innerHTML = '<span class="num"></span><b><i class="hd"></i><i class="tl"></i></b><span class="sb"></span>';
      b.getElementsByTagName('span')[0].textContent = String(i + 1);
      b.getElementsByTagName('i')[0].textContent = KJ.MAGIC[i].head;
      b.getElementsByTagName('i')[1].textContent = '？';
      b.getElementsByTagName('span')[1].textContent = 'さいごの ことばを いってから さわってね';
      list.appendChild(b);
    }
    el('magic-next').style.display = 'none';
  }
  function openMagic(i) {
    var b = el('magic-list').getElementsByTagName('button')[i], m = KJ.MAGIC[i];
    if (!b || b.className.indexOf('open') >= 0) { return; }
    b.className = 'magic open';
    b.getElementsByTagName('i')[1].textContent = m.tail;
    b.getElementsByTagName('span')[1].textContent = m.sub;
    KJ.snd.play('magic');
    G.opened++;
    if (ku('sparkle')) { global.KU.sparkle(b); }
    if (ku('dots')) { global.KU.dots(el('magic-dots'), KJ.MAGIC.length, G.opened); }
    if (G.opened >= KJ.MAGIC.length) { el('magic-next').style.display = 'inline-block'; }
  }

  /* ================= さいご ================= */
  function startFinal() {
    var h = '', i, y = yobi();
    show('final');
    setImg(el('fin-img'), 'hug');
    setText(el('fin-title'), (S.name ? S.name + '、' : '') + 'じゅんび できたね！');
    for (i = 0; i < G.planned; i++) { h += (i < G.firstOk) ? '★' : (i < G.stars ? '☆' : '・'); }
    setText(el('fin-stars'), h);
    if (ku('stars')) { global.KU.stars(el('fin-stars'), G.firstOk, G.stars, G.planned); }   /* 字は 同じ ★。1つずつ 出す */
    setText(el('fin-msg'), y + 'から：「どんな ときも だいすき。' + y + 'は いつも こころの なかに いっしょに いるよ。」');
    setText(el('fin-hug'), 'ここで ぎゅっと しよう。');
    KJ.snd.play('finale');
    if (ku('confetti')) { global.KU.confetti(); }   /* 大きな 達成（さいごまで できた）だけ 紙ふぶき（K27） */
    S.done = (S.done || 0) + 1;
    KJ.saveState(S);
  }

  /* ================= おとなのひと ================= */
  function renderGrown() {
    var sel = el('grown-yobi'), i, o;
    sel.innerHTML = '';
    for (i = 0; i < KJ.YOBIKATA.length; i++) { o = doc.createElement('option'); o.value = String(i); o.textContent = KJ.YOBIKATA[i]; sel.appendChild(o); }
    sel.value = String(S.yobikata || 0);
    el('grown-name').value = S.name || '';
    el('grown-len').value = S.shortMode ? 'short' : 'full';
    el('grown-snd').value = (S.sound === false) ? 'off' : 'on';
    el('grown-voice').value = (S.voice === false) ? 'off' : 'on';
    setText(el('grown-ver'), 'v' + KJ.APP_VERSION + '・さいごまで いった かいすう ' + (S.done || 0));
    setText(el('grown-off'), offText());
  }
  var holdTimer = null;
  function holdStart() { holdTimer = global.setTimeout(function () { holdTimer = null; renderGrown(); show('grown'); }, 1200); }
  function holdEnd() { if (holdTimer) { global.clearTimeout(holdTimer); holdTimer = null; } }

  /* ================= 版の 取りなおし（くるくる ずけい と同型） ================= */
  var UPD_KEY = 'kokoro_upd';
  function tidyUrl() {
    if (!global.history || !global.history.replaceState) { return; }
    if (global.location.search.indexOf('v=') < 0) { return; }
    try { global.history.replaceState(null, '', global.location.pathname); } catch (e) { /* 見ためだけ */ }
  }
  function bootOk() { try { if (global.KU && global.KU.bootOk) { global.KU.bootOk(); } } catch (e) { /* おおいは 8秒で 自分で 消える */ } }
  function checkUpdate() {
    var x;
    if (!global.XMLHttpRequest) { bootOk(); return; }
    try { x = new global.XMLHttpRequest(); } catch (e) { bootOk(); return; }
    try { x.open('GET', 'version.txt?t=' + (new Date()).getTime(), true); } catch (e2) { bootOk(); return; }
    x.onreadystatechange = function () {
      var v;
      if (x.readyState !== 4) { return; }
      if (x.status !== 200) { bootOk(); return; }
      v = parseInt(String(x.responseText).replace(/[^0-9]/g, ''), 10);
      if (!(v > KJ.APP_VERSION) || screen !== 'home' || !global.KU || !global.KU.bootGo) { bootOk(); return; }
      /* 新しい 版＝おおいの まま 入れかえる（30秒の くりかえし止め・しまう しくみの とちゅうは 待つ＝KIDUI の D12） */
      global.KU.bootGo(v, UPD_KEY);
    };
    try { x.send(null); } catch (e5) { bootOk(); }
  }
  var cacheReady = false;
  function reloadIfIdle() { if (!cacheReady || screen !== 'home') { return; } cacheReady = false; global.location.reload(); }
  /* 通信なしの じゅんび（K16・12/21 しげ「オフラインでひらけるための読み込みの数値」）＝端末へ しまえたかを 数つきで おとなのひと に出す。
     パソコンでは確かめられない（今のブラウザに しくみが無い）ので、実機で見る入口。わけを はなそう と 同じ 形に 数を 足した */
  var OFF_NAME = ['まだ しまっていない', 'しまいおわり＝つうしん なしで ひらける', 'あたらしい はんが あるか たしかめている', 'しまっている とちゅう', 'あたらしい はんを しまいおわり＝はじめの がめんで いれかわる', 'いちらんが みつからない'];
  var off = { err: false, loaded: 0, total: 0, done: false };
  function offText() {
    var ac = global.applicationCache, st = -1, n = '';
    if (!ac) { return 'つうしん なしの じゅんび：この たんまつに しまう しくみが ない'; }
    try { st = ac.status; } catch (e) { st = -1; }
    if (off.total) { n = '（' + Math.min(off.loaded, off.total) + '／' + off.total + ' ファイル・' + Math.floor(Math.min(off.loaded, off.total) * 100 / off.total) + '％）'; }
    return 'つうしん なしの じゅんび：' + (OFF_NAME[st] || 'わからない') + ((st === 3 || off.done) ? n : '') + (off.err ? '・しまえなかった（つうしんか ようりょう）。つうしんの ある ところで ひらきなおす' : '');
  }
  function showOff() { if (screen === 'grown') { setText(el('grown-off'), offText()); } }
  KJ.offText = offText;
  function watchOff() {
    var ac = global.applicationCache;
    if (!ac || !ac.addEventListener) { return; }
    ac.addEventListener('checking', function () { showOff(); }, false);
    ac.addEventListener('downloading', function () { off.err = false; off.done = false; off.loaded = 0; showOff(); }, false);
    ac.addEventListener('progress', function (ev) { off.err = false; off.loaded = ev && ev.loaded ? ev.loaded : off.loaded + 1; off.total = ev && ev.total ? ev.total : off.total; showOff(); }, false);
    ac.addEventListener('error', function () { off.err = true; showOff(); }, false);
    ac.addEventListener('cached', function () { off.err = false; off.done = true; off.loaded = off.total; showOff(); }, false);
    ac.addEventListener('updateready', function () { off.err = false; off.done = true; off.loaded = off.total; showOff(); }, false);
    ac.addEventListener('noupdate', function () { off.err = false; showOff(); }, false);
  }
  function watchCache() {
    var ac = global.applicationCache;
    if (!ac || !ac.addEventListener) { return; }
    ac.addEventListener('updateready', function () { try { ac.swapCache(); } catch (e) { /* つぎに */ } cacheReady = true; reloadIfIdle(); }, false);
  }

  /* ================= 押した 手ごたえ（K26・おかえりクエスト の .card.press と 同じ 形） =================
     さわった しゅんかんに すこし へこみ、はなすと いきすぎて もどる。おす しょり（click）には さわらない＝2かい はしらない。
     子どもが おす ボタン ぜんぶ と こたえの 絵（rv-pic）。おとなの ボタン（ながおし・おとなのひと の 画面）は のぞく */
  var pressed = null;
  function adultNode(t) {
    while (t && t !== doc) { if (t.id === 'grown-btn' || t.id === 'scr-grown') { return true; } t = t.parentNode; }
    return false;
  }
  function pressTarget(t) {
    var n = 0;
    while (t && t !== doc && n < 5) {
      if (t.nodeType === 1 && (t.tagName === 'BUTTON' || t.id === 'rv-pic')) { return adultNode(t) ? null : t; }
      t = t.parentNode; n++;
    }
    return null;
  }
  function pressOff() {
    var p = pressed;
    pressed = null;
    if (p) { p.className = (' ' + p.className + ' ').replace(' press ', ' ').replace(/^\s+|\s+$/g, ''); }
  }
  function pressOn(ev) {
    var t;
    try {
      pressOff();
      t = pressTarget(ev.target);
      if (t && (' ' + t.className + ' ').indexOf(' press ') < 0) { t.className = t.className ? t.className + ' press' : 'press'; }
      pressed = t;
    } catch (e) { /* 手ごたえが なくても おせる */ }
  }
  KJ.press = { target: pressTarget, adult: adultNode };

  /* ================= 押したときの 受けとり ================= */
  function init() {
    var gb = el('grown-btn');
    on('start-btn', startBreath);
    on('breath-skip', startQuiz);
    on('breath-next', startQuiz);
    on('play-back', function () { renderHome(); show('home'); });
    on('breath-back', function () { renderHome(); show('home'); });
    on('magic-back', function () { renderHome(); show('home'); });
    on('next-btn', onNext); on('miss-next', onNext);
    on('say-btn', sayQ);
    on('rv-pic', toggleZoom);
    on('rv-zoom', toggleZoom);
    on('grown-snd-test', function () {
      var was = KJ.snd.on;
      KJ.snd.on = true; KJ.snd.unlock();
      var played = KJ.snd.play('finale'), c = KJ.snd.ctx, k = KJ.snd.keep;
      /* そのときの 状態も 出す（実機で 鳴らない ときの てがかり） */
      setText(el('grown-snd-res'), (played ? 'ならしました' : 'おとの しくみが つくれません') +
        '・おと: ' + (c ? (c.state || 'ふめい') : 'なし') + '・むおんの ループ: ' + (k ? (k.paused ? 'とまって いる' : 'あり') : 'なし'));
      KJ.snd.on = was;
    });
    global.addEventListener('resize', sizePic, false);
    doc.addEventListener('visibilitychange', function () { if (doc.hidden && KJ.snd.keep) { try { KJ.snd.keep.pause(); } catch (e) { /* つぎの タッチで もどる */ } } }, false);
    on('magic-next', startFinal);
    on('fin-home', function () { renderHome(); show('home'); });
    el('choices').addEventListener('click', function (ev) {
      var t = ev.target, n = 0;
      while (t && n < 4) { if (t.getAttribute && t.getAttribute('data-i') !== null) { if (!AG.held()) { onChoice(parseInt(t.getAttribute('data-i'), 10)); } return; } t = t.parentNode; n++; }
    }, false);
    el('magic-list').addEventListener('click', function (ev) {
      var t = ev.target, n = 0;
      while (t && n < 4) { if (t.getAttribute && t.getAttribute('data-m') !== null) { openMagic(parseInt(t.getAttribute('data-m'), 10)); return; } t = t.parentNode; n++; }
    }, false);
    gb.addEventListener('touchstart', function (ev) { ev.preventDefault(); holdStart(); }, false);
    gb.addEventListener('touchend', holdEnd, false); gb.addEventListener('touchcancel', holdEnd, false);
    gb.addEventListener('mousedown', holdStart, false); gb.addEventListener('mouseup', holdEnd, false); gb.addEventListener('mouseleave', holdEnd, false);
    on('grown-back', function () { renderHome(); show('home'); });
    on('grown-save', function () {
      var y = parseInt(el('grown-yobi').value, 10);
      S.yobikata = (y >= 0 && y < KJ.YOBIKATA.length) ? y : 0;
      S.name = String(el('grown-name').value || '').slice(0, 8);
      S.shortMode = el('grown-len').value === 'short';
      S.sound = el('grown-snd').value !== 'off'; S.voice = el('grown-voice').value !== 'off';
      KJ.snd.on = S.sound; KJ.snd.voice = S.voice;
      if (!S.sound && KJ.snd.keep) { try { KJ.snd.keep.pause(); } catch (e) { /* つぎに */ } }
      KJ.saveState(S); renderHome(); show('home');
    });
    KJ.snd.on = (S.sound !== false); KJ.snd.voice = (S.voice !== false);
    doc.addEventListener('touchstart', pressOn, false);
    doc.addEventListener('touchend', pressOff, false);
    doc.addEventListener('touchcancel', pressOff, false);
    doc.addEventListener('click', pressOff, false);
    /* ピンチの 拡大を とめる（iOS 10 は user-scalable=no を きかない） */
    doc.addEventListener('gesturestart', function (ev) { ev.preventDefault(); }, false);
    doc.addEventListener('touchend', function () { KJ.snd.unlock(); }, false);
    doc.addEventListener('click', function (ev) { KJ.snd.unlock(); if (ev.target && ev.target.tagName === 'BUTTON') { KJ.snd.play('tap'); } }, false);
    if (ku('decorate')) { global.KU.decorate(); }   /* ボタンの 絵（data-ic）。字は 変えない */
    tidyUrl();
    watchCache();
    watchOff();
    renderHome();
    show('home');
  }
  /* 試験用＝画面を 直接 うごかす 入口 */
  KJ.ui = { startQuiz: startQuiz, showReveal: function () { clearTimers(); showReveal(); }, toggleZoom: toggleZoom, startBreath: startBreath, onChoice: onChoice, onNext: onNext, openMagic: openMagic, startFinal: startFinal,
    startMagic: startMagic, renderScene: renderScene, home: function () { renderHome(); show('home'); },
    round: function () { return G; }, state: function () { return S; }, flush: function () { var t = timers.slice(0); return t.length; } };

  if (doc.readyState === 'loading') { doc.addEventListener('DOMContentLoaded', init, false); } else { init(); }
})(window);
