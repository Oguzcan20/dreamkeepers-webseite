/* Suche im Dream-Wiki (wiki/index.html). Liest window.DK_WIKI_INDEX aus wiki-index.js:
   Einträge { u: Adresse unterhalb von wiki/, t: Seitentitel, h: Überschrift des Abschnitts, x: Text }.
   Kein Server, keine Übertragung: gesucht wird im Browser. Die Adresse ?q=wort öffnet die Seite mit dieser Suche. */
(function () {
  "use strict";
  var input = document.getElementById("wiki-suche");
  var list = document.getElementById("wiki-treffer");
  var count = document.getElementById("wiki-treffer-zahl");
  if (!input || !list || !count) return;

  function fold(s) {   // klein, Umlaute wie ausgeschrieben: "Blüte" findet auch "bluete"
    return s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
  }
  var MAX = 40;
  var EN = document.documentElement.lang === "en";   // Claude 2026-12-07: the English wiki uses this search too

  // Ladezeit (2026-12-12): der Index (280 KB) ist kein Skript der Seite mehr. Er wird geladen, sobald jemand das
  // Suchfeld anwählt oder tippt (Adresse in data-index), oder gleich, wenn ?q= gesetzt ist. Steht er schon da
  // (alte Seite mit Skript-Tag), wird er direkt benutzt.
  var rows = null, loading = false, waiting = null;
  function build() {
    rows = window.DK_WIKI_INDEX.map(function (e, i) {
      return { e: e, i: i, t: fold(e.t), h: fold(e.h), x: fold(e.x) };
    });
  }
  function ready(then) {
    if (rows) { if (then) then(); return; }
    if (window.DK_WIKI_INDEX) { build(); if (then) then(); return; }
    if (then) waiting = then;
    var src = input.getAttribute("data-index");
    if (loading || !src) return;
    loading = true;
    var s = document.createElement("script");
    s.src = src;
    s.onload = function () {
      if (!window.DK_WIKI_INDEX) { s.onerror(); return; }
      build();
      var w = waiting; waiting = null;
      if (w) w();
    };
    s.onerror = function () {
      loading = false;
      count.textContent = EN ? "The search could not be loaded. Please reload the page." : "Die Suche konnte nicht geladen werden. Bitte lade die Seite neu.";
    };
    document.head.appendChild(s);
  }

  function search(q) {
    var words = fold(q).split(/\s+/).filter(function (w) { return w.length > 1; });
    if (!words.length) return null;
    var hits = [];
    rows.forEach(function (r) {
      var score = 0;
      for (var k = 0; k < words.length; k++) {
        var w = words[k], s = 0;
        if (r.t.indexOf(w) >= 0) s += r.t === w ? 140 : 100;
        if (r.h.indexOf(w) >= 0) s += 60;
        if (r.x.indexOf(w) >= 0) s += 10;
        if (!s) return;
        score += s;
      }
      if (r.e.h) score += 5;   // ein Abschnitt führt genauer hin als die ganze Seite
      hits.push({ r: r, score: score });
    });
    hits.sort(function (a, b) { return b.score - a.score || a.r.i - b.r.i; });
    return { hits: hits, words: words };
  }

  function snippet(text, words) {
    var low = text.toLowerCase(), at = -1, len = 0;
    for (var k = 0; k < words.length && at < 0; k++) {
      at = low.indexOf(words[k]);
      len = words[k].length;
    }
    if (at < 0) {   // Treffer nur über die Umlaut-Schreibweise oder im Titel: Anfang des Textes zeigen
      return [text.length > 170 ? text.slice(0, 170) + " …" : text, -1, 0];
    }
    var from = Math.max(0, at - 70), to = Math.min(text.length, at + len + 100);
    if (from > 0) { var sp = text.indexOf(" ", from); if (sp >= 0 && sp < at) from = sp + 1; }
    return [(from > 0 ? "… " : "") + text.slice(from, to) + (to < text.length ? " …" : ""), at - from + (from > 0 ? 2 : 0), len];
  }

  function show(q) {
    while (list.firstChild) list.removeChild(list.firstChild);
    var res = search(q);
    if (!res) { count.textContent = ""; return; }
    var n = res.hits.length;
    count.textContent = EN ?
      (n === 0 ? "No results. Try a shorter word." :
        n === 1 ? "1 result" : (n > MAX ? "The first " + MAX + " of " + n + " results" : n + " results")) :
      (n === 0 ? "Kein Treffer. Versuche ein kürzeres Wort." :
        n === 1 ? "1 Treffer" : (n > MAX ? "Die ersten " + MAX + " von " + n + " Treffern" : n + " Treffer"));
    res.hits.slice(0, MAX).forEach(function (hit) {
      var e = hit.r.e;
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = e.u;
      var strong = document.createElement("strong");
      strong.textContent = e.t;
      a.appendChild(strong);
      if (e.h) a.appendChild(document.createTextNode(" › " + e.h));
      li.appendChild(a);
      var s = snippet(e.x, res.words);
      var p = document.createElement("p");
      if (s[1] >= 0) {
        p.appendChild(document.createTextNode(s[0].slice(0, s[1])));
        var mark = document.createElement("mark");
        mark.textContent = s[0].slice(s[1], s[1] + s[2]);
        p.appendChild(mark);
        p.appendChild(document.createTextNode(s[0].slice(s[1] + s[2])));
      } else {
        p.textContent = s[0];
      }
      li.appendChild(p);
      list.appendChild(li);
    });
  }

  var timer = 0;
  var showNow = function () { show(input.value); };
  input.addEventListener("focus", function () { ready(null); });
  input.addEventListener("pointerdown", function () { ready(null); });
  input.addEventListener("input", function () {
    clearTimeout(timer);
    timer = setTimeout(function () { ready(showNow); }, 120);
  });
  var m = /[?&]q=([^&]*)/.exec(location.search);
  if (m) {
    try { input.value = decodeURIComponent(m[1].replace(/\+/g, " ")); } catch (err) { input.value = ""; }
    ready(showNow);
  }
})();
