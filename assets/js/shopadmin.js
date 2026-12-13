// DreamKeepers – Shop im Verwaltungs-Panel (Reiter „Shop“). Claude 2026-12-13 (Sitzung Echtgeld-Shop), Auftrag des Users:
// „A: Ja, bauen“ auf „Soll ich die Shop-Übersicht im Admin-Panel bauen?“ – Käufe, Erstattungen, offene Schulden und
// Einnahmen auf einen Blick, ohne Stripe-Dashboard. Quelle: shop-20261208/shopadmin/web/ (Sitzung Echtgeld-Shop);
// admin.js (Sitzung Webseite) stellt window.dkAdminApi und den Reiter bereit.
// Der Server (ShopAdmin.js) prüft jede Anfrage mit derselben Anmeldung wie das Panel und liest nur. Diese Seite ist nur
// die Anzeige: alles vom Server landet nur als Text in der Seite (textContent), nie als HTML.
(function () {
  "use strict";
  // window.dkAdminApi = { call(script, action, params), errText(out), reason(e) } kommt aus admin.js (Sitzung Webseite)
  function apiHas(fn) { return !!(window.dkAdminApi && typeof window.dkAdminApi[fn] === "function"); }
  var rootEl = null, started = false, busy = false, last = null, filter = "all";

  var ST = {
    paid: "bezahlt", refunded: "erstattet", blocked: "gesperrtes Land", review: "prüfen", "new": "Kasse offen", open: "Kasse offen",
    expired: "abgelaufen", failed: "nicht gestartet"
  };
  var ATT = {
    review: "Der bezahlte Betrag passt nicht zur Bestellung. Nichts wurde gutgeschrieben. Bei Stripe nachsehen.",
    minus_open: "Erstattet, der Abzug im Spiel ist noch nicht verschickt. Er geht beim nächsten Spielstart des Spielers raus.",
    goods_open: "Bezahlt, die Ware ist noch nicht verschickt. Sie geht beim nächsten Spielstart des Spielers raus.",
    blocked_open: "Gesperrtes Land: Die automatische Rückzahlung ist noch offen (neuer Versuch nach einer Stunde)."
  };
  var FILTERS = [["all", "Alle"], ["paid", "Bezahlt"], ["refunded", "Erstattet"], ["att", "Zu prüfen"], ["waiting", "Offen oder abgebrochen"], ["blocked", "Gesperrte Länder"]];
  var ERR = {
    no_player: "Diesen Spieler gibt es nicht (Name oder ID prüfen).",
    bad_action: "Unbekannte Anfrage.",
    db: "Der Server konnte die Daten gerade nicht lesen. Versuche es gleich noch einmal."
  };

  // ------------------------------------------------------------ kleine Helfer
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  }
  function clear(e) { while (e.firstChild) e.removeChild(e.firstChild); }
  function num(n) { var v = Number(n); return isFinite(v) ? v.toLocaleString("de-DE") : "–"; }
  function eur(cents) {
    var v = Number(cents);
    if (!isFinite(v)) return "–";
    return (v / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
  }
  function when(s) {
    if (!s) return "–";
    var d = new Date(s);
    if (isNaN(d.getTime())) return String(s);
    return d.toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
  }
  function day(s) {
    if (!s) return "–";
    var d = new Date(s);
    if (isNaN(d.getTime())) return String(s);
    return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  }
  function monthName(m) {
    var d = new Date(String(m) + "-01T12:00:00Z");
    if (isNaN(d.getTime())) return String(m);
    return d.toLocaleDateString("de-DE", { month: "long", year: "numeric" });
  }
  function itemName(id) {
    var l = last && last.items ? last.items : [];
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i].de;
    return String(id);
  }
  function short(id) { return id ? "…" + String(id).slice(-6) : ""; }
  function who(o) { return o.name ? o.name : "ohne Namen " + short(o.p || o.id); }
  function stText(o) {
    if (o.st === "refunded") return o.why === "dispute" ? "Rückbuchung der Bank" : "erstattet";
    return ST[o.st] || o.st;
  }
  function errText(r) {
    var code = r && r.error ? String(r.error) : "db";
    if (ERR[code]) return ERR[code];
    if (apiHas("errText")) return window.dkAdminApi.errText(r);
    return "Fehler: " + code;
  }
  function btn(text, cls, fn) {
    var b = el("button", "sa-btn" + (cls ? " " + cls : ""), text);
    b.type = "button";
    b.addEventListener("click", function () { fn(b); });
    return b;
  }
  function kv(list, label, value, cls) {
    var row = el("div", "sa-kv");
    row.appendChild(el("span", "sa-k", label));
    row.appendChild(el("span", "sa-v" + (cls ? " " + cls : ""), value));
    list.appendChild(row);
  }
  function say(box, text, bad) {
    box.textContent = text || "";
    box.className = "sa-msg" + (bad ? " sa-bad" : text ? " sa-good" : "");
  }
  async function call(action, params) {
    if (!apiHas("call")) throw new Error("Das Panel stellt die Verbindung nicht bereit (dkAdminApi fehlt).");
    return await window.dkAdminApi.call("ShopAdmin", action, params || {});
  }
  // eine Anfrage nach der anderen; Fehler der Verbindung als Text. Bei e.kind "signin" zeigt admin.js selbst die Anmeldung.
  async function run(box, fn) {
    if (busy) return;
    busy = true;
    try { await fn(); }
    catch (e) {
      if (e && e.kind === "signin") { say(box, ""); return; }
      if (e && e.kind === "quiet") return;
      var text = "";
      if (e && e.kind && apiHas("reason")) { try { text = String(window.dkAdminApi.reason(e) || ""); } catch (x) { text = ""; } }
      if (!text && e && e.message && !e.kind) text = e.message;
      say(box, text || "Keine Verbindung oder der Server antwortet nicht. Versuche es gleich noch einmal.", true);
    }
    finally { busy = false; }
  }
  function table(head, rows, numCols) {
    var wrap = el("div", "sa-tablewrap");
    var t = el("table", "sa-table");
    var tr = el("tr");
    head.forEach(function (h, i) { var th = el("th", numCols.indexOf(i) >= 0 ? "sa-num" : "", h); th.scope = "col"; tr.appendChild(th); });
    var thead = el("thead"); thead.appendChild(tr); t.appendChild(thead);
    var tb = el("tbody");
    rows.forEach(function (r) {
      var row = el("tr");
      r.forEach(function (c, i) { row.appendChild(el("td", numCols.indexOf(i) >= 0 ? "sa-num" : "", c)); });
      tb.appendChild(row);
    });
    t.appendChild(tb);
    wrap.appendChild(t);
    return wrap;
  }

  // ------------------------------------------------------------ Gerüst
  var parts = {};
  function build() {
    clear(rootEl);
    var head = el("div", "sa-head");
    head.appendChild(el("h2", "sa-title", "Shop"));
    head.appendChild(el("p", "sa-hint", "Nur lesen. Beträge sind die Preise der Bestellungen inklusive Umsatzsteuer. " +
      "Gebühren, Steuer und Auszahlungen stehen bei Stripe. Erstattungen erkennt der Server spätestens einen Tag danach, wenn der Spieler spielt."));
    rootEl.appendChild(head);
    var nav = el("div", "sa-row");
    nav.appendChild(btn("Aktualisieren", "", function () { load(); }));
    parts.stamp = el("span", "sa-hint", "");
    nav.appendChild(parts.stamp);
    rootEl.appendChild(nav);
    parts.msg = el("p", "sa-msg", "");
    rootEl.appendChild(parts.msg);
    parts.over = el("div", "sa-over");
    rootEl.appendChild(parts.over);

    rootEl.appendChild(el("h3", "sa-sub", "Spieler nachsehen"));
    var find = el("div", "sa-row");
    var lab = el("label", "sa-field");
    lab.appendChild(el("span", "sa-label", "Name oder Spieler-ID"));
    parts.q = el("input", "sa-input");
    parts.q.type = "text";
    parts.q.setAttribute("maxlength", "64");
    parts.q.setAttribute("autocomplete", "off");
    parts.q.addEventListener("keydown", function (ev) { if (ev.key === "Enter") showPlayer(parts.q.value); });
    lab.appendChild(parts.q);
    find.appendChild(lab);
    find.appendChild(btn("Zeigen", "", function () { showPlayer(parts.q.value); }));
    rootEl.appendChild(find);
    parts.pmsg = el("p", "sa-msg", "");
    rootEl.appendChild(parts.pmsg);
    parts.player = el("div", "sa-player");
    rootEl.appendChild(parts.player);
  }

  // ------------------------------------------------------------ Übersicht
  function load() {
    run(parts.msg, async function () {
      say(parts.msg, "Lade …");
      var r = await call("sover", {});
      if (!r || !r.ok) { say(parts.msg, errText(r), true); return; }
      last = r;
      say(parts.msg, "");
      parts.stamp.textContent = "Stand " + when(r.at);
      drawOver();
    });
  }
  function drawOver() {
    var r = last, s = r.sum, box = parts.over;
    clear(box);
    var card = el("div", "sa-card");
    var kvs = el("div", "sa-kvs");
    kv(kvs, "Einnahmen (bezahlt, nicht erstattet)", eur(s.net), "sa-big");
    kv(kvs, "Käufe / Käufer", num(s.paid.n) + " Käufe von " + num(s.buyers) + (s.buyers === 1 ? " Spieler" : " Spielern"));
    kv(kvs, "Erstattet", s.refunded.n ? num(s.refunded.n) + " (" + eur(s.refunded.eur) + ")" + (s.dispute.n ? ", davon " + num(s.dispute.n) + " Rückbuchung der Bank" : "") : "keine");
    kv(kvs, "Insgesamt bezahlt (mit Erstatteten)", eur(s.gross));
    kv(kvs, "Gesperrte Länder", s.blocked.n ? (s.blocked.n === 1 ? "1 Kauf, " : num(s.blocked.n) + " Käufe, ") + num(s.blockedBack) + " automatisch zurückgezahlt" : "keine");
    kv(kvs, "Kassen offen / abgelaufen / nicht gestartet", num(s.waiting) + " / " + num(s.expired) + " / " + num(s.failed));
    kv(kvs, "Noch beobachtet", num(s.watched) + " bezahlte Käufe (120 Tage nach der Zahlung prüft der Server auf Erstattung)");
    kv(kvs, "Erster / letzter Kauf", s.first ? when(s.first) + " / " + when(s.last) : "noch keiner");
    card.appendChild(kvs);
    box.appendChild(card);

    if (s.attention) {
      box.appendChild(el("h3", "sa-sub", "Zu prüfen (" + num(s.attention) + ")"));
      var att = el("div", "sa-list");
      r.orders.filter(function (o) { return o.att; }).forEach(function (o) { att.appendChild(orderCard(o, true)); });
      if (s.attention > att.childNodes.length) att.appendChild(el("p", "sa-hint", "Weitere stehen weiter unten in der Liste (nur die neuesten " + num(r.orders.length) + " Bestellungen werden geladen)."));
      box.appendChild(att);
    }

    var owing = r.debts.filter(function (d) { return d.gems || d.gold; });
    box.appendChild(el("h3", "sa-sub", "Offene Schulden aus Erstattungen"));
    if (!r.debts.length) box.appendChild(el("p", "sa-empty", "Keine Erstattungen, also keine Schulden."));
    else {
      box.appendChild(el("p", "sa-hint", "Was ein Spieler bei der Erstattung schon ausgegeben hatte, bleibt als Schuld in seinem Spielstand. " +
        "Spätere Edelsteine und späteres Gold zahlen sie ab. Stand: letzter hochgeladener Spielstand."));
      var rows = r.debts.map(function (d) {
        var g = d.gems === null || d.gems === undefined ? "?" : num(d.gems), c = d.gold === null || d.gold === undefined ? "?" : num(d.gold);
        return [who(d), g, c, d.at ? when(d.at) : "kein Spielstand"];
      });
      box.appendChild(table(["Spieler", "Edelsteine", "Gold", "Spielstand von"], rows, [1, 2]));
      if (!owing.length) box.appendChild(el("p", "sa-hint", "Alle Schulden sind abbezahlt."));
    }

    box.appendChild(el("h3", "sa-sub", "Nach Artikel"));
    box.appendChild(table(["Artikel", "Preis", "verkauft", "davon erstattet", "Summe"], r.items.map(function (it) {
      var x = s.items[it.id] || { n: 0, sum: 0, back: 0 };
      return [it.de, eur(it.eur), num(x.n), num(x.back), eur(x.sum)];
    }), [1, 2, 3, 4]));
    box.appendChild(el("p", "sa-hint", "„Summe“ zählt alles, was bezahlt wurde, auch später Erstattetes."));

    box.appendChild(el("h3", "sa-sub", "Nach Monat"));
    if (!s.months.length) box.appendChild(el("p", "sa-empty", "Noch keine Käufe."));
    else box.appendChild(table(["Monat", "Käufe", "bezahlt", "Erstattungen"], s.months.map(function (m) {
      return [monthName(m.m), num(m.n), eur(m.paid), m.nb ? num(m.nb) + " (" + eur(m.back) + ")" : "–"];
    }), [1, 2, 3]));

    box.appendChild(el("h3", "sa-sub", "Bestellungen (" + num(r.total) + (r.total > r.orders.length ? ", die neuesten " + num(r.orders.length) + " geladen" : "") + ")"));
    var nav = el("div", "sa-row");
    FILTERS.forEach(function (f) {
      var b = btn(f[1], "sa-small", function () { filter = f[0]; drawOver(); });
      b.setAttribute("aria-pressed", filter === f[0] ? "true" : "false");
      nav.appendChild(b);
    });
    box.appendChild(nav);
    var list = el("div", "sa-list");
    var shown = r.orders.filter(function (o) {
      if (filter === "all") return true;
      if (filter === "att") return !!o.att;
      if (filter === "waiting") return ["new", "open", "expired", "failed"].indexOf(o.st) >= 0;
      return o.st === filter;
    });
    shown.forEach(function (o) { list.appendChild(orderCard(o, false)); });
    if (!shown.length) list.appendChild(el("p", "sa-empty", "Keine Bestellungen in dieser Auswahl."));
    box.appendChild(list);
  }
  function orderCard(o, withAtt) {
    var c = el("div", "sa-card sa-order" + (o.att ? " sa-card-warn" : o.st === "refunded" ? " sa-card-back" : ""));
    var top = el("div", "sa-card-top");
    top.appendChild(el("span", "sa-strong", o.de + " · " + eur(o.eur)));
    top.appendChild(el("span", "sa-tag sa-st-" + o.st, stText(o)));
    c.appendChild(top);
    var meta = el("div", "sa-meta");
    var name = btn(who(o), "sa-link", function () { parts.q.value = o.p; showPlayer(o.p, true); });
    meta.appendChild(name);
    var bits = [o.paid ? "bezahlt " + when(o.paid) : "angelegt " + when(o.at)];
    if (o.cc) bits.push("Land " + o.cc);
    if (o.st === "refunded" && o.back) bits.push("erkannt " + when(o.back));
    if (o.watch) bits.push("beobachtet bis " + day(o.watch));
    if (o.st === "blocked") bits.push(o.rf ? "automatisch zurückgezahlt" : "Rückzahlung offen");
    bits.push("Bestellung " + o.o);
    meta.appendChild(el("span", "", " · " + bits.join(" · ")));
    c.appendChild(meta);
    if (o.att && (withAtt || filter === "att")) c.appendChild(el("p", "sa-warn", ATT[o.att] || o.att));
    return c;
  }

  // ------------------------------------------------------------ ein Spieler
  function showPlayer(q, isId) {
    q = String(q || "").trim();
    if (!q) { say(parts.pmsg, "Bitte einen Namen oder eine Spieler-ID eingeben.", true); return; }
    run(parts.pmsg, async function () {
      say(parts.pmsg, "Lade …");
      var looksId = isId === true || /^[A-Za-z0-9_-]{20,64}$/.test(q);
      var r = await call("splayer", looksId ? { id: q } : { name: q });
      if ((!r || !r.ok) && looksId && isId !== true) r = await call("splayer", { name: q });
      clear(parts.player);
      if (!r || !r.ok) { say(parts.pmsg, errText(r), true); return; }
      say(parts.pmsg, "");
      drawPlayer(r.player);
      if (parts.player.scrollIntoView) parts.player.scrollIntoView({ block: "start" });
    });
  }
  function drawPlayer(p) {
    var box = parts.player;
    clear(box);
    var card = el("div", "sa-card");
    var top = el("div", "sa-card-top");
    top.appendChild(el("span", "sa-strong", who(p)));
    if (window.dkGuard && typeof window.dkGuard.player === "function") top.appendChild(btn("In DreamGuard öffnen", "sa-small", function () { window.dkGuard.player(p.id); }));
    card.appendChild(top);
    var kvs = el("div", "sa-kvs");
    kv(kvs, "Spieler-ID", p.id);
    kv(kvs, "Bezahlt (nicht erstattet)", p.sum.paid.n ? num(p.sum.paid.n) + " Käufe, " + eur(p.sum.paid.eur) : "nichts");
    kv(kvs, "Erstattet", p.sum.refunded.n ? num(p.sum.refunded.n) + " (" + eur(p.sum.refunded.eur) + ")" : "nichts");
    kv(kvs, "VIP-Pass", p.vip ? "ja" : "nein");
    kv(kvs, "Einmalige Käufe", p.once.length ? p.once.map(itemName).join(", ") : "keine");
    var d = p.debt || {};
    kv(kvs, "Offene Schuld", d.gems === null || d.gems === undefined ? "kein Spielstand gelesen" : num(d.gems) + " Edelsteine, " + num(d.gold) + " Gold" + (d.at ? " (Spielstand von " + when(d.at) + ")" : ""));
    card.appendChild(kvs);
    box.appendChild(card);
    var list = el("div", "sa-list");
    p.orders.forEach(function (o) { o.name = p.name; list.appendChild(orderCard(o, true)); });
    if (!p.orders.length) list.appendChild(el("p", "sa-empty", "Dieser Spieler hat keine Bestellungen."));
    box.appendChild(list);
  }

  window.dkShop = {
    open: function () {
      rootEl = document.getElementById("shop-root");
      if (!rootEl) return;
      if (!started) { started = true; build(); }
      load();
    },
    player: function (id) { window.dkShop.open(); if (parts.q) { parts.q.value = String(id || ""); showPlayer(String(id || ""), true); } }
  };
})();
