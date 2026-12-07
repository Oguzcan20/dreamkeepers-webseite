// DreamKeepers – DreamGuard im Verwaltungs-Panel (Reiter „DreamGuard“). Claude 2026-12-07 (Sitzung Endspiel/Mauern),
// Auftrag des Users: DreamGuard als richtiges Programm – alle Einzelheiten sehen, Spieler selbst beobachten, sperren und
// entsperren, Einstellungen selbst vornehmen. Diese Datei gehört der Sitzung Endspiel/Mauern (Quelle:
// dreamguard-20261206/guardadmin/web/); admin.js (Sitzung Webseite) stellt window.dkAdminApi und den Reiter bereit.
// Der Server (GuardAdmin.js) prüft jede Anfrage mit derselben Anmeldung wie das Panel; diese Seite ist nur die Anzeige.
// Alles vom Server landet nur als Text in der Seite (textContent), nie als HTML.
(function () {
  "use strict";
  // window.dkAdminApi = { call(script, action, params), errText(out), reason(e) } kommt aus admin.js (Sitzung Webseite)
  function apiHas(fn) { return !!(window.dkAdminApi && typeof window.dkAdminApi[fn] === "function"); }
  var rootEl = null, started = false, busy = false;

  var KIND = {
    konto_gems: "Edelsteine über dem Server-Konto",
    konto_gold: "Gold über dem Server-Konto",
    konto_unpaid: "Beschwörungen ohne Bezahlung",
    konto_short: "Ausgabe über dem Guthaben",
    konto_new_gems: "neues Konto: zu viele Edelsteine",
    konto_new_gold: "neues Konto: zu viel Gold",
    konto_moved: "Spielstand umgezogen (neues Gerät/Anmeldung)",
    konto_foreign: "fremde Konto-Nummer im Spielstand",
    hero_level: "Hüter-Stufe zu hoch für den Fortschritt",
    rolled_back: "Spielstand zurückgespielt",
    bad_seal: "Siegel des Spielstands falsch"
  };
  var TUNE = {
    gemsDays: ["Edelstein-Vorrat (Tage)", "So viele Tage Edelstein-Einkommen darf sich ansammeln (offline spielen)."],
    startDays: ["Start-Vorrat neues Konto (Tage)", "Ein neues Server-Konto startet mit so vielen Tagen Einkommen."],
    goldBase: ["Gold pro Tag (Grund)", "Gold am Tag, das immer erklärt ist."],
    goldStage: ["Gold pro Tag je Etappe", "Dazu je erreichter Etappe."],
    goldDays: ["Gold-Vorrat (Tage)", "So viele Tage Gold-Einkommen darf sich ansammeln."],
    newDayGems: ["Weit fortgeschrittenes neues Konto (Tage)", "Ein alter Spielstand auf neuer Anmeldung bekommt so viele Tage Einkommen."],
    sealsDay: ["Siegel pro Tag", "So viele Beschwörungen am Tag dürfen mit Siegeln (ohne Server) bezahlt sein."],
    sealsSlack: ["Siegel-Spielraum", "So viele unbezahlte Beschwörungen gehen immer durch."]
  };
  var ERR = {
    no_konto: "Dieser Spieler hat noch kein Server-Konto (er hat seit dem Start nicht gespielt).",
    bad_cfg: "Die Einstellungen sind nicht lesbar.",
    bad_key: "Unbekannte Einstellung.",
    bad_gems: "Edelsteine: 0 bis 1.000.000.",
    bad_gold: "Gold: 0 bis 100.000.000.",
    empty: "Nichts geändert.",
    need_tfa: "Das geht erst mit eingeschalteter Zwei-Faktor-Anmeldung (Reiter „Sicherheit“).",
    need_code: "Bitte den 6-stelligen Code aus deiner Authenticator-App eingeben.",
    wrong_code: "Der Code stimmt nicht oder wurde schon benutzt. Nimm den nächsten Code aus der App.",
    locked: "Zu viele falsche Codes. Warte 15 Minuten.",
    no_player: "Diesen Spieler gibt es nicht.",
    bad_scope: "Unbekannte Sperre.",
    busy: "Gerade ändert sich etwas anderes. Versuche es gleich noch einmal.",
    db: "Der Server hat einen Fehler gemeldet. Versuche es gleich noch einmal."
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
  function when(s) {
    if (!s) return "–";
    var d = new Date(s);
    if (isNaN(d.getTime())) return String(s);
    return d.toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  }
  function short(id) { return id ? "…" + String(id).slice(-6) : ""; }
  function kindText(w) { return KIND[w] || w; }
  function errText(r) {
    var code = r && r.error ? String(r.error) : "db";
    if (ERR[code]) return ERR[code];
    if (code.indexOf("bad_") === 0 && TUNE[code.slice(4)]) return TUNE[code.slice(4)][0] + ": Wert außerhalb der Grenzen.";
    if (code === "bad_gemsDay") return "Edelsteine pro Tag: drei Zahlen von 0 bis 1.000.000.";
    if (code === "bad_enforce" || code === "bad_checkPulls") return "Schalter: nur an oder aus.";
    if (apiHas("errText")) return window.dkAdminApi.errText(r);
    return "Fehler: " + code;
  }
  function btn(text, cls, fn) {
    var b = el("button", "dg-btn" + (cls ? " " + cls : ""), text);
    b.type = "button";
    b.addEventListener("click", function () { fn(b); });
    return b;
  }
  function field(label, input, hint) {
    var w = el("label", "dg-field");
    w.appendChild(el("span", "dg-label", label));
    w.appendChild(input);
    if (hint) w.appendChild(el("span", "dg-hint", hint));
    return w;
  }
  function input(type, value, attrs) {
    var i = el("input", "dg-input");
    i.type = type;
    if (value !== undefined && value !== null) i.value = String(value);
    for (var k in (attrs || {})) i.setAttribute(k, attrs[k]);
    return i;
  }
  function codeInput() { return input("text", "", { inputmode: "numeric", autocomplete: "one-time-code", maxlength: "7", placeholder: "123456" }); }
  function cleanCode(v) { return String(v || "").replace(/\D/g, ""); }
  function kv(list, label, value) {
    var row = el("div", "dg-kv");
    row.appendChild(el("span", "dg-k", label));
    row.appendChild(el("span", "dg-v", value));
    list.appendChild(row);
  }
  function say(box, text, bad) {
    box.textContent = text || "";
    box.className = "dg-msg" + (bad ? " dg-bad" : text ? " dg-good" : "");
  }
  async function call(action, params) {
    if (!apiHas("call")) throw new Error("Das Panel stellt die Verbindung nicht bereit (dkAdminApi fehlt).");
    return await window.dkAdminApi.call("GuardAdmin", action, params || {});
  }
  // eine Aktion nach der anderen; Fehler der Verbindung als Text. Bei e.kind "signin" zeigt admin.js selbst die Anmeldung.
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

  // ------------------------------------------------------------ Gerüst
  var parts = {};
  function build() {
    clear(rootEl);
    var head = el("div", "dg-head");
    head.appendChild(el("h2", "dg-title", "DreamGuard"));
    parts.state = el("p", "dg-state", "");
    head.appendChild(parts.state);
    var nav = el("div", "dg-nav");
    [["over", "Übersicht"], ["player", "Spieler"], ["scan", "Prüfung"], ["cfg", "Einstellungen"], ["lists", "Sperren & Ausnahmen"]].forEach(function (p) {
      var b = btn(p[1], "dg-tab", function () { view(p[0]); });
      b.setAttribute("data-dg", p[0]);
      nav.appendChild(b);
    });
    head.appendChild(nav);
    rootEl.appendChild(head);
    parts.msg = el("p", "dg-msg", "");
    rootEl.appendChild(parts.msg);
    ["over", "player", "scan", "cfg", "lists"].forEach(function (n) {
      var s = el("section", "dg-view");
      s.setAttribute("data-dgview", n);
      s.hidden = true;
      parts[n] = s;
      rootEl.appendChild(s);
    });
  }
  var current = "over", lastOver = null;
  function view(name) {
    current = name;
    ["over", "player", "scan", "cfg", "lists"].forEach(function (n) { parts[n].hidden = n !== name; });
    var tabs = rootEl.querySelectorAll("[data-dg]");
    for (var i = 0; i < tabs.length; i++) tabs[i].setAttribute("aria-pressed", tabs[i].getAttribute("data-dg") === name ? "true" : "false");
    say(parts.msg, "");
    if (name === "over") loadOver();
    else if (name === "player" && !parts.player.firstChild) drawPlayerSearch();
    else if (name === "scan" && !parts.scan.firstChild) drawScan();
    else if (name === "cfg") loadCfg();
    else if (name === "lists") loadLists();
  }

  // ------------------------------------------------------------ Übersicht
  function stateLine(st) {
    if (!st) { parts.state.textContent = ""; return; }
    var on = st.enforce.now;
    parts.state.textContent = "Server-Konto: " + (on ? "DURCHSETZEN (zu hohe Stände werden gekürzt)" : "nur BEOBACHTEN (nichts wird gekürzt)")
      + (st.enforce.value !== null ? " – von dir eingestellt" : " – Grundwert") + (st.at ? ", letzte Änderung " + when(st.at) : "");
    parts.state.className = "dg-state " + (on ? "dg-on" : "dg-off");
  }
  async function loadOver() {
    var s = parts.over;
    await run(parts.msg, async function () {
      say(parts.msg, "Lade …");
      var r = await call("gover");
      if (!r.ok) { say(parts.msg, errText(r), true); return; }
      lastOver = r;
      say(parts.msg, "");
      stateLine(r.settings);
      clear(s);
      var bar = el("div", "dg-row");
      bar.appendChild(btn("Neu laden", "", function () { loadOver(); }));
      bar.appendChild(el("span", "dg-hint", "Stand " + when(r.at) + " · " + num(r.total) + " Spieler mit Befunden"));
      s.appendChild(bar);
      var kinds = Object.keys(r.kinds || {});
      if (kinds.length) {
        var kl = el("ul", "dg-chips");
        kinds.sort(function (a, b) { return r.kinds[b] - r.kinds[a]; }).forEach(function (k) { kl.appendChild(el("li", "dg-chip", kindText(k) + ": " + num(r.kinds[k]))); });
        s.appendChild(kl);
      }
      if (!r.findings.length) { s.appendChild(el("p", "dg-empty", "Keine Befunde des Server-Kontos. Alles ruhig.")); return; }
      s.appendChild(el("h3", "dg-sub", "Letzte Befunde (neueste zuerst)"));
      var list = el("div", "dg-list");
      r.findings.forEach(function (f) { list.appendChild(findingCard(f)); });
      s.appendChild(list);
    });
  }
  function findingCard(f) {
    var c = el("article", "dg-card" + (f.r ? " dg-card-bad" : ""));
    var top = el("div", "dg-card-top");
    top.appendChild(el("strong", "dg-name", f.name || ("ohne Namen " + short(f.id))));
    top.appendChild(el("span", "dg-time", when(f.t)));
    c.appendChild(top);
    c.appendChild(el("p", "dg-kinds", f.w.length ? f.w.map(kindText).join(" · ") : (f.r ? "Ausgabe abgelehnt" : "")));
    var cut = f.e && (f.sg > f.g || f.sc > f.c);
    c.appendChild(el("p", "dg-nums", "Spiel meldete " + num(f.sg) + " Edelsteine / " + num(f.sc) + " Gold · Server " + num(f.g) + " / " + num(f.c)
      + (cut ? " · GEKÜRZT" : f.e ? "" : " · nur beobachtet")));
    c.appendChild(el("p", "dg-meta", "Stufe " + f.lv + " · Etappe " + f.st + " · Befunde gesamt " + num(f.n)
      + (f.free ? " · Ausnahme (nur beobachten)" : "") + (f.ban && f.ban.rift ? " · Riss gesperrt" : "") + (f.ban && f.ban.forum ? " · Forum gesperrt" : "")));
    c.appendChild(btn("Öffnen", "dg-small", function () { openPlayer(f.id); }));
    return c;
  }

  // ------------------------------------------------------------ Spieler
  var playerBox = null, searchIn = null;
  function drawPlayerSearch() {
    var s = parts.player;
    clear(s);
    var form = el("form", "dg-row");
    searchIn = input("text", "", { placeholder: "Spielername oder Spieler-ID", autocomplete: "off" });
    form.appendChild(field("Spieler", searchIn));
    var go = el("button", "dg-btn", "Anzeigen");
    go.type = "submit";
    form.appendChild(go);
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var q = searchIn.value.trim();
      if (q) openPlayer(q);
    });
    s.appendChild(form);
    playerBox = el("div", "dg-player");
    s.appendChild(playerBox);
  }
  function who(q) { return /^[A-Za-z0-9_-]{10,64}$/.test(q) && !/^[a-zäöüß0-9]{1,20}$/i.test(q) ? { id: q } : /^[A-Za-z0-9_-]{20,64}$/.test(q) ? { id: q } : { name: q }; }
  async function openPlayer(q) {
    if (current !== "player") { view("player"); }
    if (!playerBox) drawPlayerSearch();
    if (searchIn && searchIn.value !== q) searchIn.value = q;
    await run(parts.msg, function () { return loadPlayer(q); });
  }
  // ohne eigene Sperre: auch aus einer laufenden Aktion heraus (nach Sperren, Ausnahme, Guthaben …)
  async function loadPlayer(q) {
    say(parts.msg, "Lade Spieler …");
    var r = await call("gplayer", who(q));
    if (!r.ok && r.error === "no_player" && who(q).id) r = await call("gplayer", { name: q });
    if (!r.ok) { say(parts.msg, errText(r), true); clear(playerBox); return; }
    say(parts.msg, "");
    drawPlayer(r.player);
  }
  function drawPlayer(p) {
    clear(playerBox);
    var head = el("div", "dg-card");
    head.appendChild(el("h3", "dg-sub", (p.name || "ohne Namen") + "  " + short(p.id)));
    var info = el("div", "dg-kvs");
    kv(info, "Spieler-ID", p.id);
    kv(info, "zuletzt gespielt", p.seen || "–");
    kv(info, "erster Spieltag", p.first || "–");
    kv(info, "Namensänderungen", num(p.nameChanges));
    if (p.save) {
      kv(info, "Spielstand (Cloud)", "Stufe " + (p.save.level === null ? "–" : p.save.level) + ", Etappe " + (p.save.stage === null ? "–" : p.save.stage)
        + ", " + num(p.save.gems) + " Edelsteine, " + num(p.save.gold) + " Gold, " + num(p.save.keepers) + " Hüter · gespeichert " + when(p.save.at));
    }
    kv(info, "Sperren", (p.ban.rift ? "Riss bis " + (p.ban.rift.until === "always" ? "immer" : when(p.ban.rift.until)) + (p.ban.rift.why ? " (" + p.ban.rift.why + ")" : "") : "Riss frei")
      + " · " + (p.ban.forum ? "Forum bis " + (p.ban.forum.until === "always" ? "immer" : when(p.ban.forum.until)) : "Forum frei"));
    kv(info, "Ausnahme", p.free ? "nur beobachten seit " + when(p.free.at) + (p.free.why ? " (" + p.free.why + ")" : "") : "nein");
    kv(info, "Geschenke", num(p.gift.n) + " geschickt, " + num(p.gift.paid) + " abgeholt"
      + (p.gift.sum ? " · Summe " + num(p.gift.sum.gems) + " Edelsteine, " + num(p.gift.sum.gold) + " Gold" : ""));
    head.appendChild(info);
    playerBox.appendChild(head);

    var k = p.konto, kc = el("div", "dg-card");
    kc.appendChild(el("h3", "dg-sub", "Server-Konto"));
    if (!k) kc.appendChild(el("p", "dg-empty", "Noch kein Server-Konto (seit dem Start nicht gespielt)."));
    else {
      var ki = el("div", "dg-kvs");
      kv(ki, "Stand auf dem Server", num(k.gems) + " Edelsteine · " + num(k.gold) + " Gold");
      kv(ki, "Guthaben (Fortschritt, Geschenke …)", num(k.creditGems) + " Edelsteine · " + num(k.creditGold) + " Gold");
      kv(ki, "Tages-Vorrat jetzt", num(k.tokGems) + " Edelsteine · " + num(k.tokGold) + " Gold");
      kv(ki, "Abgleiche / Befunde", num(k.syncs) + " / " + num(k.findings) + (k.short ? " · " + num(k.short) + "× zu wenig für Ausgabe" : ""));
      kv(ki, "Zu viel gemeldet (gesamt)", num(k.over.n) + "× · " + num(k.over.gems) + " Edelsteine · " + num(k.over.gold) + " Gold" + (k.over.last ? " · zuletzt " + when(k.over.last) : ""));
      kv(ki, "Fortschritt laut Server", "Stufe " + k.level + " · Etappe " + k.stage);
      kv(ki, "seit / zuletzt", when(k.first) + " / " + when(k.t));
      if (k.from) kv(ki, "übernommen von", short(k.from));
      if (k.take) kv(ki, "Marke", "„Spielstand übernehmen“ wartet auf den nächsten Abgleich");
      kc.appendChild(ki);
      if (k.log.length) {
        kc.appendChild(el("h4", "dg-sub2", "Verlauf (neueste zuerst)"));
        var t = el("div", "dg-log");
        k.log.forEach(function (e) {
          var line = el("div", "dg-logline" + (e.r ? " dg-card-bad" : ""));
          var what = e.kind === "take" ? "Admin: Spielstand übernehmen angeordnet" : e.kind === "taken" ? "Spielstand übernommen: " + num(e.g) + " Edelsteine / " + num(e.c) + " Gold"
            : e.kind === "credit" ? "Admin: Guthaben +" + num(e.ag) + " Edelsteine, +" + num(e.ac) + " Gold"
            : (e.w.length ? e.w.map(kindText).join(" · ") : "") + (e.r ? " · Ausgabe abgelehnt" + (e.kind ? " (" + e.kind + ")" : "") : "")
              + " · Spiel " + num(e.sg) + "/" + num(e.sc) + " → Server " + num(e.g) + "/" + num(e.c) + (e.e ? "" : " (nur beobachtet)");
          line.appendChild(el("span", "dg-time", when(e.t)));
          line.appendChild(el("span", "", what));
          t.appendChild(line);
        });
        kc.appendChild(t);
      }
    }
    playerBox.appendChild(kc);

    if (p.guard) {
      var gc = el("div", "dg-card");
      gc.appendChild(el("h3", "dg-sub", "DreamGuard-Notizen"));
      var gi = el("div", "dg-kvs");
      kv(gi, "Notizen gesamt", num(p.guard.n) + (p.guard.forced ? " · erzwungen " + num(p.guard.forced) : ""));
      kv(gi, "erste / letzte", when(p.guard.first) + " / " + when(p.guard.last));
      Object.keys(p.guard.why).forEach(function (w) { kv(gi, kindText(w), num(p.guard.why[w]) + "×"); });
      gc.appendChild(gi);
      playerBox.appendChild(gc);
    }
    playerBox.appendChild(actions(p));
  }
  function actions(p) {
    var box = el("div", "dg-card");
    box.appendChild(el("h3", "dg-sub", "Eingreifen"));
    var msg = el("p", "dg-msg", "");
    var why = input("text", "", { maxlength: "200", placeholder: "Grund (kommt ins Protokoll)" });
    box.appendChild(field("Grund", why));
    var row = el("div", "dg-row");
    var actCode = codeInput();
    row.appendChild(field("Code", actCode, p.free ? "nicht nötig zum Aufheben" : "für „Nur beobachten“ und „Übernehmen“"));
    row.appendChild(btn(p.free ? "Ausnahme aufheben" : "Nur beobachten (nie kürzen)", "", function () {
      var c = cleanCode(actCode.value);
      if (!p.free && c.length !== 6) { say(msg, ERR.need_code, true); return; }
      run(msg, async function () {
        var args = { id: p.id, on: p.free ? "0" : "1", why: why.value };
        if (!p.free) args.c = c;
        var r = await call("gfree", args);
        actCode.value = "";
        if (!r.ok) { say(msg, errText(r), true); return; }
        await loadPlayer(p.id);
      });
    }));
    row.appendChild(btn("Spielstand übernehmen", "", function () {
      var c = cleanCode(actCode.value);
      if (c.length !== 6) { say(msg, ERR.need_code, true); return; }
      if (!window.confirm("Beim nächsten Abgleich übernimmt der Server die Edelsteine und das Gold, die das Spiel dann zeigt – einmal ohne Kürzung. Weiter?")) return;
      run(msg, async function () {
        var r = await call("gtake", { id: p.id, why: why.value, c: c });
        actCode.value = "";
        if (!r.ok) { say(msg, errText(r), true); return; }
        await loadPlayer(p.id);
      });
    }));
    box.appendChild(row);
    box.appendChild(el("p", "dg-hint", "„Nur beobachten“: dieser Spieler wird nie gekürzt, Befunde werden weiter notiert. „Spielstand übernehmen“: der nächste Abgleich nimmt den Stand des Spiels als neuen Server-Stand. Beides braucht einen Code aus der Authenticator-App. Fehlende Edelsteine zurückgeben geht über ein Geschenk (Reiter Spieler im Panel)."));

    box.appendChild(el("h4", "dg-sub2", "Guthaben geben (erklärt künftiges Einkommen, braucht Code)"));
    var gems = input("number", "0", { min: "0", max: "1000000", step: "1" }), gold = input("number", "0", { min: "0", max: "100000000", step: "1" }), code = codeInput();
    var cr = el("div", "dg-row");
    cr.appendChild(field("Edelsteine", gems)); cr.appendChild(field("Gold", gold)); cr.appendChild(field("Code", code));
    cr.appendChild(btn("Guthaben geben", "", function () {
      var c = cleanCode(code.value);
      if (c.length !== 6) { say(msg, ERR.need_code, true); return; }
      run(msg, async function () {
        var r = await call("gcredit", { id: p.id, gems: gems.value || "0", gold: gold.value || "0", c: c, why: why.value });
        code.value = "";
        if (!r.ok) { say(msg, errText(r), true); return; }
        await loadPlayer(p.id);
        say(parts.msg, "Guthaben gegeben.");
      });
    }));
    box.appendChild(cr);

    box.appendChild(el("h4", "dg-sub2", "Sperren"));
    var scope = el("select", "dg-input");
    [["rift", "Riss (Ranglisten und Wochenpreise)"], ["forum", "Forum"], ["all", "Riss und Forum"]].forEach(function (o) { var op = el("option", "", o[1]); op.value = o[0]; scope.appendChild(op); });
    var days = input("number", "0", { min: "0", max: "3650", step: "1" });
    var banCode = codeInput();
    var br = el("div", "dg-row");
    br.appendChild(field("Was", scope)); br.appendChild(field("Tage (0 = bis aufgehoben)", days)); br.appendChild(field("Code", banCode));
    br.appendChild(btn("Sperren", "dg-danger", function () {
      if (!why.value.trim()) { say(msg, "Bitte einen Grund eingeben.", true); return; }
      var c = cleanCode(banCode.value);
      if (c.length !== 6) { say(msg, ERR.need_code, true); return; }
      if (!window.confirm("Spieler " + (p.name || short(p.id)) + " sperren: " + scope.options[scope.selectedIndex].text + "?")) return;
      run(msg, async function () {
        var r = await call("gban", { id: p.id, scope: scope.value, days: days.value || "0", why: why.value, c: c });
        banCode.value = "";
        if (!r.ok) { say(msg, errText(r), true); return; }
        await loadPlayer(p.id);
        say(parts.msg, "Gesperrt.");
      });
    }));
    br.appendChild(btn("Entsperren", "", function () {
      var c = cleanCode(banCode.value);
      if (c.length !== 6) { say(msg, ERR.need_code, true); return; }
      run(msg, async function () {
        var r = await call("gunban", { id: p.id, scope: scope.value, c: c });
        banCode.value = "";
        if (!r.ok) { say(msg, errText(r), true); return; }
        await loadPlayer(p.id);
        say(parts.msg, "Entsperrt.");
      });
    }));
    box.appendChild(br);
    box.appendChild(el("p", "dg-hint", "Eine Riss-Sperre schließt Ranglisten und Wochenpreise des Risses; das Spiel und der Cloud-Spielstand laufen weiter. Sperren und Entsperren brauchen einen Code aus der Authenticator-App."));
    box.appendChild(msg);
    return box;
  }

  // ------------------------------------------------------------ Prüfung (alle gesehenen Spieler)
  function drawScan() {
    var s = parts.scan;
    clear(s);
    var from = el("select", "dg-input");
    [["today", "heute"], ["7", "7 Tage"], ["30", "30 Tage"], ["all", "alle"]].forEach(function (o) { var op = el("option", "", o[1]); op.value = o[0]; from.appendChild(op); });
    from.value = "7";
    var out = el("div", "dg-list");
    var row = el("div", "dg-row");
    row.appendChild(field("Gespielt in", from));
    row.appendChild(btn("Prüfen", "", function () {
      run(parts.msg, async function () {
        say(parts.msg, "Prüfe Spieler …");
        var r = await call("gscan", { from: from.value });
        if (!r.ok) { say(parts.msg, errText(r), true); return; }
        say(parts.msg, num(r.total) + " Spieler geprüft" + (r.total >= 300 ? " (die 300 zuletzt gesehenen)" : "") + ".");
        clear(out);
        r.players.forEach(function (p) {
          var c = el("article", "dg-card" + (p.n ? " dg-card-warn" : ""));
          var top = el("div", "dg-card-top");
          top.appendChild(el("strong", "dg-name", p.name || ("ohne Namen " + short(p.id))));
          top.appendChild(el("span", "dg-time", p.seen));
          c.appendChild(top);
          var w = Object.keys(p.why || {});
          c.appendChild(el("p", "dg-kinds", p.error ? "nicht lesbar" : w.length ? w.map(function (k) { return kindText(k) + " " + p.why[k] + "×"; }).join(" · ") : "keine Notizen"));
          c.appendChild(el("p", "dg-meta", (p.gems === null ? "kein Server-Konto" : "Server " + num(p.gems) + " Edelsteine / " + num(p.gold) + " Gold · Befunde " + num(p.findings))
            + (p.ban && p.ban.rift ? " · Riss gesperrt" : "") + (p.ban && p.ban.forum ? " · Forum gesperrt" : "")));
          c.appendChild(btn("Öffnen", "dg-small", function () { openPlayer(p.id); }));
          out.appendChild(c);
        });
      });
    }));
    s.appendChild(row);
    s.appendChild(el("p", "dg-hint", "Liest die DreamGuard-Notizen aller Spieler, die im Zeitraum gespielt haben (auch die Prüfungen außerhalb des Server-Kontos)."));
    s.appendChild(out);
  }

  // ------------------------------------------------------------ Einstellungen
  async function loadCfg() {
    await run(parts.msg, async function () {
      say(parts.msg, "Lade …");
      var r = await call("gover");
      if (!r.ok) { say(parts.msg, errText(r), true); return; }
      lastOver = r;
      say(parts.msg, "");
      stateLine(r.settings);
      drawCfg(r.settings);
    });
  }
  function drawCfg(st) {
    var s = parts.cfg;
    clear(s);
    s.appendChild(el("p", "dg-hint", "Jede Änderung gilt beim nächsten Abgleich jedes Spielers, ohne neue Spielversion. Leeres Feld = Grundwert aus der Datei. Speichern braucht einen frischen Code aus der Authenticator-App."
      + (st.at ? " Zuletzt geändert " + when(st.at) + (st.note ? " („" + st.note + "“)" : "") + "." : "")));
    var form = el("div", "dg-card");
    var sw = function (label, key, hint) {
      var sel = el("select", "dg-input");
      [["", "Grundwert (" + (st[key].base ? "an" : "aus") + ")"], ["1", "an"], ["0", "aus"]].forEach(function (o) { var op = el("option", "", o[1]); op.value = o[0]; sel.appendChild(op); });
      sel.value = st[key].value === null ? "" : st[key].value ? "1" : "0";
      form.appendChild(field(label, sel, hint));
      return sel;
    };
    var enf = sw("Durchsetzen", "enforce", "an = zu hohe Stände werden gekürzt und Ausgaben über dem Guthaben abgelehnt; aus = nur beobachten (alle Spieler).");
    var pulls = sw("Beschwörungen prüfen", "checkPulls", "Meldet Beschwörungen, die weder über den Server noch mit Siegeln bezahlt sind.");
    var gd = [];
    var gr = el("div", "dg-row");
    ["bis Etappe 10", "Kampagne", "nach der Kampagne"].forEach(function (lab, i) {
      var v = st.gemsDay.value ? st.gemsDay.value[i] : "";
      var inp = input("number", v, { min: "0", max: "1000000", step: "1", placeholder: String(st.gemsDay.base[i]) });
      gd.push(inp);
      gr.appendChild(field("Edelsteine/Tag " + lab, inp));
    });
    form.appendChild(gr);
    form.appendChild(el("p", "dg-hint", "Edelstein-Einkommen pro Tag, das der Server erklärt (Grundwert " + st.gemsDay.base.join(" / ") + "). Alle drei oder keines ausfüllen."));
    var nums = {};
    Object.keys(st.nums).forEach(function (key) {
      var n = st.nums[key], lab = TUNE[key] ? TUNE[key][0] : key;
      var inp = input("number", n.value === null ? "" : n.value, { min: String(n.lo), max: String(n.hi), step: "any", placeholder: String(n.base) });
      nums[key] = inp;
      form.appendChild(field(lab, inp, (TUNE[key] ? TUNE[key][1] + " " : "") + "Grundwert " + num(n.base) + ", erlaubt " + num(n.lo) + " bis " + num(n.hi) + "."));
    });
    var note = input("text", "", { maxlength: "200", placeholder: "Notiz (warum?)" });
    form.appendChild(field("Notiz", note));
    var code = codeInput();
    form.appendChild(field("Code", code));
    var msg = el("p", "dg-msg", "");
    form.appendChild(btn("Speichern", "", function () {
      var cfg = { note: note.value };
      var bool = function (v) { return v === "" ? null : v === "1"; };
      if (bool(enf.value) !== st.enforce.value) cfg.enforce = bool(enf.value);
      if (bool(pulls.value) !== st.checkPulls.value) cfg.checkPulls = bool(pulls.value);
      var filled = gd.filter(function (x) { return x.value !== ""; }).length;
      if (filled !== 0 && filled !== 3) { say(msg, "Edelsteine pro Tag: alle drei oder keines ausfüllen.", true); return; }
      var gNew = filled ? gd.map(function (x) { return Number(x.value); }) : null;
      if (JSON.stringify(gNew) !== JSON.stringify(st.gemsDay.value)) cfg.gemsDay = gNew;
      for (var key in nums) {
        var v = nums[key].value === "" ? null : Number(nums[key].value);
        if (v !== null && !isFinite(v)) { say(msg, (TUNE[key] ? TUNE[key][0] : key) + ": keine Zahl.", true); return; }
        if (v !== st.nums[key].value) cfg[key] = v;
      }
      if (Object.keys(cfg).length === 1) { say(msg, ERR.empty, true); return; }
      var c = cleanCode(code.value);
      if (c.length !== 6) { say(msg, ERR.need_code, true); return; }
      if (cfg.enforce === false || (cfg.enforce === null && st.enforce.base === false)) {
        if (!window.confirm("Durchsetzen ausschalten: dann wird niemand mehr gekürzt. Weiter?")) return;
      }
      run(msg, async function () {
        var r = await call("gset", { cfg: JSON.stringify(cfg), c: c });
        code.value = "";
        if (!r.ok) { say(msg, errText(r), true); return; }
        stateLine(r.settings);
        drawCfg(r.settings);
        say(parts.msg, "Einstellungen gespeichert. Sie gelten ab dem nächsten Abgleich.");
      });
    }));
    form.appendChild(msg);
    s.appendChild(form);
  }

  // ------------------------------------------------------------ Sperren & Ausnahmen
  async function loadLists() { await run(parts.msg, drawLists); }
  // ohne eigene Sperre: auch nach Entsperren / Ausnahme aufheben
  async function drawLists() {
    var s = parts.lists;
    {
      say(parts.msg, "Lade …");
      var r = await call("gover");
      if (!r.ok) { say(parts.msg, errText(r), true); return; }
      say(parts.msg, "");
      stateLine(r.settings);
      clear(s);
      var listCode = codeInput();
      if (r.bans.rift.length || r.bans.forum.length) s.appendChild(field("Code", listCode, "zum Entsperren: Code aus deiner Authenticator-App"));
      var part = function (title, rows, text, act) {
        s.appendChild(el("h3", "dg-sub", title + " (" + rows.length + ")"));
        if (!rows.length) { s.appendChild(el("p", "dg-empty", "keine")); return; }
        var l = el("div", "dg-list");
        rows.forEach(function (x) {
          var c = el("article", "dg-card");
          var top = el("div", "dg-card-top");
          top.appendChild(el("strong", "dg-name", x.name || ("ohne Namen " + short(x.id))));
          top.appendChild(el("span", "dg-time", text(x)));
          c.appendChild(top);
          if (x.why) c.appendChild(el("p", "dg-meta", x.why));
          var row = el("div", "dg-row");
          row.appendChild(btn("Öffnen", "dg-small", function () { openPlayer(x.id); }));
          row.appendChild(btn(act[0], "dg-small", function () {
            var args = act[2](x);
            if (act[1] === "gunban") {
              var c = cleanCode(listCode.value);
              if (c.length !== 6) { say(parts.msg, ERR.need_code, true); return; }
              args.c = c;
            }
            if (!window.confirm(act[0] + ": " + (x.name || short(x.id)) + "?")) return;
            run(parts.msg, async function () {
              var q = await call(act[1], args);
              listCode.value = "";
              if (!q.ok) { say(parts.msg, errText(q), true); return; }
              await drawLists();
            });
          }));
          c.appendChild(row);
          l.appendChild(c);
        });
        s.appendChild(l);
      };
      var until = function (x) { return x.until === "always" || !x.until ? "bis aufgehoben" : "bis " + when(x.until); };
      part("Riss gesperrt", r.bans.rift, until, ["Entsperren", "gunban", function (x) { return { id: x.id, scope: "rift" }; }]);
      part("Forum gesperrt", r.bans.forum, until, ["Entsperren", "gunban", function (x) { return { id: x.id, scope: "forum" }; }]);
      part("Nur beobachten (Ausnahmen)", r.free, function (x) { return "seit " + when(x.at); }, ["Ausnahme aufheben", "gfree", function (x) { return { id: x.id, on: "0" }; }]);
    }
  }

  // ------------------------------------------------------------ Einstieg (admin.js ruft open() beim Zeigen des Reiters)
  window.dkGuard = {
    open: function () {
      rootEl = document.getElementById("dg-root");
      if (!rootEl) return;
      if (!started) { started = true; build(); }
      view(current);
    },
    player: function (id) { window.dkGuard.open(); openPlayer(String(id || "")); }
  };
})();
