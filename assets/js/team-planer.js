// Erzeugt von web_extra.py (Claude 2026-12-08): der Team-Planer des Wikis (wiki/team-planer.html, en/wiki/team-planer.html).
// Keeper aus figuren.js / figuren-en.js (nur öffentliche Keeper); Elemente, Faktoren, Rollen und Zwillingsband aus den
// Seiten des Wikis und dem Export des Spiels. Das Team steht in der Adresse (#team=...&gegner=...), damit man es teilen kann.
(function () {
  "use strict";
  var D = {"max": 4, "min": 2, "m": [[1, 0.8, 1.25, 1, 1], [1.25, 1, 0.8, 1, 1], [0.8, 1.25, 1, 1, 1], [1, 1, 1, 1, 1], [1, 1, 1, 1, 1]], "files": ["ember", "tide", "bloom", "lunar", "astral"], "twin": ["igo", "ames"], "tank": 0, "guard": 5, "healer": 3, "de": {"empty": "– leer –", "anyFoe": "– alle Elemente zeigen –", "pick": "Wähle oben mindestens einen Keeper.", "teamH": "Rollen im Team", "elH": "Elemente", "noFront": "Kein Tank und kein Wächter: Niemand zieht die Angriffe der Gegner auf sich.", "noHealer": "Kein Heiler im Team.", "tooFew": "Für Bosse und viele Spielmodi braucht es mindestens 2 Keeper.", "capFoe": "Deine Keeper gegen einen Gegner des Elements {el}", "keeper": "Keeper", "youHit": "Dein Angriff", "foeHits": "Angriff des Gegners", "normal": "normal", "capAll": "Gegen welches Element deine Keeper stärker oder schwächer treffen", "foeEl": "Gegner-Element", "adv": "trifft stärker (+25 %)", "dis": "trifft schwächer (−20 %)", "none": "–", "copied": "Link kopiert.", "copyFail": "Kopieren ging nicht. Der Link steht jetzt in der Adresszeile.", "pickFirst": "Wähle zuerst einen Keeper.", "pct": " %", "twin": "Zwillingsband", "twinText": "Stehen Igo und Ames zusammen im Team, haben beide × 1,75 Angriff und Verteidigung.", "el": ["Glut", "Flut", "Blüte", "Mond", "Astral"], "roles": [{"name": "Tank", "short": "Hält die Front."}, {"name": "Schaden", "short": "Richtet den meisten Schaden an."}, {"name": "Unterstützer", "short": "Macht das Team stärker."}, {"name": "Heiler", "short": "Hält das Team am Leben."}, {"name": "Kontrolle", "short": "Setzt Gegner außer Gefecht."}, {"name": "Wächter", "short": "Schützt das ganze Team."}]}, "en": {"empty": "– empty –", "anyFoe": "– show all elements –", "pick": "Pick at least one keeper above.", "teamH": "Roles in the team", "elH": "Elements", "noFront": "No tank and no guardian: nobody draws the enemies' attacks.", "noHealer": "No healer in the team.", "tooFew": "Bosses and many game modes need at least 2 keepers.", "capFoe": "Your keepers against a foe of the element {el}", "keeper": "Keeper", "youHit": "Your attack", "foeHits": "Foe's attack", "normal": "normal", "capAll": "Against which element your keepers hit harder or weaker", "foeEl": "Foe's element", "adv": "hits harder (+25%)", "dis": "hits weaker (−20%)", "none": "–", "copied": "Link copied.", "copyFail": "Copying did not work. The link is now in the address bar.", "pickFirst": "Pick a keeper first.", "pct": "%", "twin": "Twin Bond", "twinText": "When Igo and Ames are in the same team, both have × 1.75 attack and defense.", "el": ["Ember", "Tide", "Bloom", "Lunar", "Astral"], "roles": [{"name": "Tank", "short": "Holds the front line."}, {"name": "Damage", "short": "Deals the most damage."}, {"name": "Support", "short": "Makes the team stronger."}, {"name": "Healer", "short": "Keeps the team alive."}, {"name": "Control", "short": "Puts enemies out of action."}, {"name": "Guardian", "short": "Protects the whole team."}]}};
  var root = document.getElementById("planer");
  if (!root || !window.DK_FIGUREN) return;
  var en = document.documentElement.lang === "en", L = en ? D.en : D.de, img = root.getAttribute("data-img") || "";
  var K = {}, R = {}, list = window.DK_FIGUREN.slice(), slots = [], i;
  list.forEach(function (k) { K[k.id] = k; });
  L.roles.forEach(function (r, n) { R[r.name] = n; });
  list.sort(function (a, b) { return a.el - b.el || a.name.localeCompare(b.name, en ? "en" : "de"); });
  var foe = document.getElementById("tp-gegner"), out = document.getElementById("tp-ergebnis"), status = document.getElementById("tp-status");
  for (i = 1; i <= D.max; i++) slots.push(document.getElementById("tp-" + i));
  function make(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function opt(parent, value, txt) { var o = make("option", "", txt); o.value = value; parent.appendChild(o); }
  slots.forEach(function (sel) {
    opt(sel, "", L.empty);
    for (var e = 0; e < 5; e++) {
      var g = document.createElement("optgroup");
      g.label = L.el[e];
      list.forEach(function (k) { if (k.el === e) opt(g, k.id, k.name + " · " + k.role); });
      sel.appendChild(g);
    }
  });
  opt(foe, "", L.anyFoe);
  L.el.forEach(function (n, e) { opt(foe, String(e), n); });
  function crystal(e) { var p = make("img", "kr"); p.src = img + "kristall-" + D.files[e] + ".png"; p.alt = ""; return p; }
  function pct(m) {
    if (m > 1) return "+" + Math.round((m - 1) * 100) + L.pct;
    if (m < 1) return "−" + Math.round((1 - m) * 100) + L.pct;
    return L.normal;
  }
  function cls(m) { return m > 1 ? "good" : m < 1 ? "bad" : "muted"; }
  function keeperLink(k) {
    var a = make("a", "tag el-" + k.el);
    a.href = "keeper/" + k.id + ".html";
    a.appendChild(crystal(k.el));
    a.appendChild(document.createTextNode(k.name));
    return a;
  }
  function table(caption, heads) {
    var w = make("div", "table-wrap"), t = make("table", "data"), hr = document.createElement("tr"), th;
    t.appendChild(make("caption", "", caption));
    heads.forEach(function (h) { th = make("th", "", h); th.scope = "col"; hr.appendChild(th); });
    var thead = document.createElement("thead"), tbody = document.createElement("tbody");
    thead.appendChild(hr); t.appendChild(thead); t.appendChild(tbody); w.appendChild(t);
    return { wrap: w, body: tbody };
  }
  function team() { return slots.map(function (s) { return K[s.value]; }).filter(Boolean); }
  function render() {
    var t = team(), f = foe.value === "" ? -1 : +foe.value;
    out.textContent = "";
    var ids = slots.map(function (s) { return s.value; });
    while (ids.length && !ids[ids.length - 1]) ids.pop();
    var hash = ids.length ? "#team=" + ids.join(",") + (f >= 0 ? "&gegner=" + f : "") : (f >= 0 ? "#gegner=" + f : "");
    if (window.history && history.replaceState) history.replaceState(null, "", hash || location.pathname + location.search);
    if (!t.length) { out.appendChild(make("p", "muted", L.pick)); return; }
    // roles
    var b1 = make("div", "frame box");
    b1.appendChild(make("h2", "", L.teamH));
    var tags = make("p", "tags");
    t.forEach(function (k) { tags.appendChild(keeperLink(k)); });
    b1.appendChild(tags);
    var have = {}, ul = document.createElement("ul");
    t.forEach(function (k) { if (k.role in R) have[R[k.role]] = (have[R[k.role]] || 0) + 1; });
    L.roles.forEach(function (r, n) {
      if (!have[n]) return;
      var li = document.createElement("li"), s = make("strong", "", r.name + (have[n] > 1 ? " ×" + have[n] : ""));
      li.appendChild(s); li.appendChild(document.createTextNode(": " + r.short)); ul.appendChild(li);
    });
    b1.appendChild(ul);
    var notes = [];
    if (!have[D.tank] && !have[D.guard]) notes.push(L.noFront);
    if (!have[D.healer]) notes.push(L.noHealer);
    if (t.length < D.min) notes.push(L.tooFew);
    notes.forEach(function (n) { b1.appendChild(make("p", "muted", n)); });
    var ids2 = t.map(function (k) { return k.id; });
    if (D.twin.every(function (id) { return ids2.indexOf(id) >= 0; })) {
      var p = make("p", "formel"); p.appendChild(make("strong", "", L.twin + ": ")); p.appendChild(document.createTextNode(L.twinText));
      b1.appendChild(p);
    }
    out.appendChild(b1);
    // elements
    var b2 = make("div", "frame box");
    b2.appendChild(make("h2", "", L.elH));
    var tb, tr, td, th;
    if (f >= 0) {
      tb = table(L.capFoe.replace("{el}", L.el[f]), [L.keeper, L.youHit, L.foeHits]);
      t.forEach(function (k) {
        tr = document.createElement("tr"); th = make("th"); th.scope = "row";
        th.appendChild(crystal(k.el)); th.appendChild(document.createTextNode(k.name)); tr.appendChild(th);
        [D.m[k.el][f], D.m[f][k.el]].forEach(function (m) { tr.appendChild(make("td", cls(m), pct(m))); });
        tb.body.appendChild(tr);
      });
    } else {
      tb = table(L.capAll, [L.foeEl, L.adv, L.dis]);
      for (var e = 0; e < 5; e++) {
        tr = document.createElement("tr"); th = make("th"); th.scope = "row";
        th.appendChild(crystal(e)); th.appendChild(document.createTextNode(L.el[e])); tr.appendChild(th);
        [function (m) { return m > 1; }, function (m) { return m < 1; }].forEach(function (test, col) {
          var names = t.filter(function (k) { return test(D.m[k.el][e]); }).map(function (k) { return k.name; });
          tr.appendChild(make("td", names.length ? (col ? "bad" : "good") : "muted", names.length ? names.join(", ") : L.none));
        });
        tb.body.appendChild(tr);
      }
    }
    b2.appendChild(tb.wrap);
    out.appendChild(b2);
  }
  // team from the address
  var h = location.hash.replace(/^#/, ""), parts = {};
  h.split("&").forEach(function (x) { var kv = x.split("="); if (kv.length === 2) parts[kv[0]] = decodeURIComponent(kv[1]); });
  if (parts.team) parts.team.split(",").slice(0, D.max).forEach(function (id, n) { if (K[id]) slots[n].value = id; });
  if (parts.gegner && /^[0-4]$/.test(parts.gegner)) foe.value = parts.gegner;
  slots.concat([foe]).forEach(function (s) { s.addEventListener("change", function () { status.textContent = ""; render(); }); });
  document.getElementById("tp-leeren").addEventListener("click", function () {
    slots.forEach(function (s) { s.value = ""; }); foe.value = ""; status.textContent = ""; render();
  });
  document.getElementById("tp-link").addEventListener("click", function () {
    if (!team().length) { status.textContent = L.pickFirst; return; }
    var url = location.href;
    function done() { status.textContent = L.copied; }
    function old() {   // browsers that refuse the clipboard API (no focus, old browser): the classic copy command
      try {
        var ta = document.createElement("textarea"); ta.value = url; ta.setAttribute("readonly", "");
        ta.style.position = "fixed"; ta.style.top = "0"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select(); var ok = document.execCommand("copy"); document.body.removeChild(ta);
        status.textContent = ok ? L.copied : L.copyFail;
      } catch (e) { status.textContent = L.copyFail; }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, old);
    else old();
  });
  render();
})();
