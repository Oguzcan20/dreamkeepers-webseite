// DreamKeepers – Verwaltung (Admin-Panel) auf dreamkeepers.de. Claude 2026-12-07, Auftrag des Users: ein Panel nur für
// ihn – Spielerzahlen, Downloads, Konten ansehen und sperren, Forum bearbeiten.
// Zugang (User 2026-12-07: ohne Spielkonto, mit seiner E-Mail; erst ein Einmal-Passwort, beim ersten Anmelden legt er
// sein eigenes Passwort fest): E-Mail und Passwort. Erst beim Absenden des Anmeldeformulars legt die Seite eine eigene,
// anonyme Browser-Anmeldung bei Unity an (lokaler Speicher, Schlüssel dk_admin_session_v1, getrennt von „Mein Konto“ und
// Forum) und meldet sie mit E-Mail und Passwort beim Server-Skript HubAdmin an. Der Server prüft jede Anfrage; diese
// Seite ist nur die Anzeige. E-Mail und Passwort speichert die Seite nicht.
// Downloads: die öffentlichen Zahlen der GitHub-Releases (api.github.com, ohne Anmeldung, ohne Daten von dir).
// Alles, was vom Server kommt, landet nur als Text in der Seite (textContent), nie als HTML.
// Seit 2026-12-07 (User: „spielern per name und 2fa auth app sachen zu geben wie char geld diamanten oder was auch
// immer“): Zwei-Faktor-Anmeldung mit einer Authenticator-App (Reiter „Sicherheit“; den Schlüssel macht der Server, die
// Seite zeigt ihn einmal als QR-Code – kleiner QR-Kodierer unten, keine eingebundene Bibliothek, aber im Aufbau eine
// verkürzte Nachbildung der „QR Code generator library“ von Project Nayuki, MIT-Lizenz, Hinweis dort) und Geschenke an
// Spieler (beim Spieler: Währungen, Energie, Hüter, Nachricht; jedes Geschenk braucht einen frischen Code).
(function () {
  "use strict";
  var root = document.getElementById("admin");
  if (!root) return;

  var cfg = window.DK_HUB || {};
  var PROJECT = typeof cfg.projectId === "string" ? cfg.projectId.trim() : "";
  var ENV = typeof cfg.environment === "string" ? cfg.environment.trim() : "";
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var AUTH = LOCAL && typeof cfg.authBase === "string" && cfg.authBase ? cfg.authBase : "https://player-auth.services.api.unity.com";
  var CODE = LOCAL && typeof cfg.codeBase === "string" && cfg.codeBase ? cfg.codeBase : "https://cloud-code.services.api.unity.com";
  var KEY = "dk_admin_session_v1", TIMEOUT_MS = 20000, PW_MIN = 10;

  var T = {
    net: "Keine Verbindung. Prüfe dein Internet und versuche es noch einmal.",
    many: "Zu viele Anfragen in kurzer Zeit. Warte einen Moment.",
    server: "Der Server hat gerade nicht geantwortet. Versuche es gleich noch einmal.",
    storage: "Dein Browser speichert die Anmeldung nicht (privates Fenster?).",
    not_admin: "Bitte melde dich an.",
    wrong: "E-Mail oder Passwort stimmt nicht.",
    must_change: "Lege zuerst dein eigenes Passwort fest.",
    too_long: "Das Passwort ist zu lang (höchstens 200 Zeichen).",
    same_pw: "Das neue Passwort muss anders sein als das bisherige.",
    busy: "Gerade ändert sich etwas anderes. Versuche es gleich noch einmal.",
    no_player: "Diesen Spieler gibt es nicht.",
    bad_scope: "Unbekannte Sperre.",
    no_index: "Die Spielerzählung ist noch nicht eingerichtet (Cloud-Save-Index fehlt).",
    no_board: "Diesen Bereich gibt es nicht.",
    no_thread: "Dieses Thema gibt es nicht mehr.",
    no_post: "Diesen Beitrag gibt es nicht mehr.",
    words: "Der Text enthält ein Wort, das im Forum nicht erlaubt ist.",
    repeat: "Der Text wiederholt dasselbe Zeichen zu oft.",
    bad_op: "Diese Aktion gibt es nicht.",
    db: "Der Server hat einen Fehler gemeldet. Versuche es gleich noch einmal.",
    need_code: "Bitte den 6-stelligen Code aus deiner Authenticator-App eingeben.",
    wrong_code: "Der Code stimmt nicht oder wurde schon benutzt. Nimm den nächsten Code aus der App.",
    need_tfa: "Geschenke und Sperren gehen erst mit eingeschalteter Zwei-Faktor-Anmeldung (Reiter „Sicherheit“).",
    expired: "Der neue Schlüssel ist abgelaufen (10 Minuten). Erzeuge einen neuen.",
    empty: "Das Geschenk ist leer.",
    bad_keeper: "Ein Hüter ist ungültig (unbekannt, oder Stufe, Sterne oder Fähigkeit außerhalb der Grenzen).",
    too_many_keepers: "Höchstens 10 Hüter je Geschenk.",
    full: "Dieser Spieler hat schon 20 nicht abgeholte Geschenke. Warte, bis das Spiel sie abholt, oder ziehe welche zurück.",
    no_gift: "Dieses Geschenk gibt es nicht mehr.",
    collected: "Das Spiel hat dieses Geschenk schon abgeholt. Zurücknehmen geht nur mit einem neuen Geschenk mit Minus-Betrag."
  };
  var CUR = [["gold", "Gold"], ["gems", "Edelsteine"], ["shards", "Astralsplitter"], ["essence", "Waldessenz"], ["seals", "Siegel"], ["energy", "Energie"]];
  function curName(k) { for (var i = 0; i < CUR.length; i++) if (CUR[i][0] === k) return CUR[i][1]; return k; }
  function errText(r, field) {
    if (!r) return T.server;
    if (r.error === "locked" && !r.wait) return "Zu viele falsche Codes. Codes sind für 15 Minuten gesperrt.";
    if (r.error === "locked") return "Zu viele falsche Versuche. Die Anmeldung ist für " + Math.max(1, Math.ceil((Number(r.wait) || 60) / 60)) + " Minuten gesperrt.";
    var m = /^(bad|too_much)_([a-z]+)$/.exec(r.error || "");
    if (m && m[2] !== "keeper" && m[2] !== "scope" && m[2] !== "op" && m[2] !== "action")
      return m[1] === "bad" ? "Bei „" + curName(m[2]) + "“ steht keine ganze Zahl." : "Bei „" + curName(m[2]) + "“ ist der Betrag zu groß.";
    if (r.error === "too_short") return field === "pw" ? "Das neue Passwort braucht mindestens " + PW_MIN + " Zeichen." : r.field === "title" ? "Der Titel ist zu kurz." : "Der Text ist zu kurz.";
    if (r.error === "too_long" && field !== "pw") return r.field === "title" ? "Der Titel ist zu lang." : "Der Text ist zu lang.";
    return T[r.error] || T.server;
  }

  // ---------------------------------------------------------------- kleine Helfer
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = String(text); return e; }
  function out(name) { return root.querySelector('[data-out="' + name + '"]'); }
  function box(name) { return root.querySelector('[data-box="' + name + '"]'); }
  function clear(e) { while (e && e.firstChild) e.removeChild(e.firstChild); }
  function say(e, text, bad) { if (!e) return; e.textContent = text || ""; e.classList.toggle("hub-bad", !!bad); }
  function button(text, cls, fn) {
    var b = el("button", cls || "hub-linkbtn", text);
    b.type = "button";
    b.addEventListener("click", function () { guard(fn); });
    return b;
  }
  // zweimal klicken: der erste Klick fragt nach, der zweite führt aus (Löschen, Entfernen)
  function sureButton(text, cls, fn) {
    var b = el("button", cls || "hub-linkbtn", text), armed = 0;
    b.type = "button";
    b.addEventListener("click", function () {
      if (!armed) {
        b.textContent = "Wirklich? Nochmal klicken";
        armed = setTimeout(function () { armed = 0; b.textContent = text; }, 4000);
        return;
      }
      clearTimeout(armed); armed = 0; b.textContent = text;
      guard(fn);
    });
    return b;
  }
  var nf = new Intl.NumberFormat("de-DE");
  var num = function (n) { return typeof n === "number" && isFinite(n) ? nf.format(n) : "–"; };
  function dayText(d) {
    if (!d) return "–";
    if (d === "0000-00-00") return "vor dem 7.12.2026";
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
    return m ? Number(m[3]) + "." + Number(m[2]) + "." + m[1] : d;
  }
  function timeText(t) {
    if (typeof t !== "number") t = Date.parse(t || "");
    if (!isFinite(t)) return "–";
    return new Date(t).toLocaleString("de-DE", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }
  function untilText(u) { return !u ? "" : u === "always" ? "bis aufgehoben" : "bis " + timeText(u); }
  var working = false;
  function guard(fn) {
    if (working) return;
    working = true;
    root.classList.add("hub-working");
    Promise.resolve().then(fn).catch(function (e) {
      if (e && e.kind === "signin") { showLogin("Die Anmeldung ist abgelaufen. Bitte melde dich neu an."); return; }
      if (e && e.kind === "quiet") return;
      var vis = ["login-msg", "pw-msg"].filter(function (n) { var x = out(n); return x && !x.closest("[hidden]"); });
      say(out(vis[0] || "msg"), reason(e), true);
    }).then(function () {
      working = false;
      root.classList.remove("hub-working");
    });
  }

  // ---------------------------------------------------------------- Anfragen
  function AError(kind, status) { this.kind = kind; this.status = status || 0; }
  function reason(e) {
    if (e && e.kind === "net") return T.net;
    if (e && e.kind === "http" && e.status === 429) return T.many;
    if (e && e.kind === "storage") return T.storage;
    return T.server;
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || "null");
      return s && typeof s.pid === "string" && s.pid && typeof s.st === "string" && s.st ? { pid: s.pid, st: s.st } : null;
    } catch (e) { return null; }
  }
  function store(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return load() !== null; } catch (e) { return false; } }
  function forget() { try { localStorage.removeItem(KEY); } catch (e) { /* nichts */ } token = ""; }
  async function http(method, url, body, opt) {
    var headers = {};
    if (opt && opt.project) { headers["ProjectId"] = PROJECT; if (ENV) headers["UnityEnvironment"] = ENV; }
    if (opt && opt.bearer) headers["Authorization"] = "Bearer " + opt.bearer;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, TIMEOUT_MS) : 0;
    var res;
    try {
      res = await fetch(url, {
        method: method, headers: headers, body: body === undefined ? undefined : JSON.stringify(body),
        mode: "cors", credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
        signal: ctl ? ctl.signal : undefined
      });
    } catch (e) { throw new AError("net"); } finally { if (timer) clearTimeout(timer); }
    if (!res.ok) throw new AError("http", res.status);
    if (res.status === 204) return null;
    var text = await res.text();
    if (!text) return null;
    try { return JSON.parse(text); } catch (e) { throw new AError("shape"); }
  }
  var token = "", tokenUntil = 0;
  function accept(r, oldSt) {
    if (!r || typeof r.idToken !== "string" || !r.idToken || typeof r.userId !== "string" || !r.userId) throw new AError("shape");
    var st = typeof r.sessionToken === "string" && r.sessionToken ? r.sessionToken : oldSt;
    if (!st) throw new AError("shape");
    if (!store({ pid: r.userId, st: st })) throw new AError("storage");
    var secs = Number(r.expiresIn);
    if (!(secs > 0)) secs = 300;
    token = r.idToken;
    tokenUntil = Date.now() + Math.max(30, secs - 60) * 1000;
  }
  // Browser-Anmeldung bei Unity: die gespeicherte; eine neue nur, wenn create (beim Absenden des Anmeldeformulars)
  async function signIn(create) {
    var s = load();
    if (s) {
      try { accept(await http("POST", AUTH + "/v1/authentication/session-token", { sessionToken: s.st }, { project: true }), s.st); return; }
      catch (e) {
        if (!(e.kind === "http" && (e.status === 400 || e.status === 401 || e.status === 404))) throw e;
        forget();
      }
    }
    if (!create) throw new AError("signin");
    accept(await http("POST", AUTH + "/v1/authentication/anonymous", {}, { project: true }), "");
  }
  // Das Skript nimmt die Aktion und alles andere als einen JSON-Text „a“ (Cloud Code erlaubt höchstens 10 Parameter).
  // Seit 2026-12-07 auch GuardAdmin (Reiter DreamGuard, Server der Sitzung Endspiel/Mauern, gleiche Anmeldung).
  // Seit 2026-12-13 auch ShopAdmin (Reiter Shop, Server der Sitzung Echtgeld-Shop, gleiche Anmeldung, liest nur).
  var SCRIPTS = ["HubAdmin", "GuardAdmin", "ShopAdmin"];
  function admin(action, params, create) { return call("HubAdmin", action, params, create); }
  async function call(script, action, params, create) {
    if (SCRIPTS.indexOf(script) < 0) throw new AError("script");
    var args = Object.assign({}, params || {});
    delete args.action;
    for (var i = 0; ; i++) {
      if (!token || Date.now() > tokenUntil) await signIn(!!create);
      try {
        var r = await http("POST", CODE + "/v1/projects/" + encodeURIComponent(PROJECT) + "/scripts/" + script,
          { params: { action: action, a: JSON.stringify(args) } }, { bearer: token });
        if (!r || !r.output || typeof r.output !== "object") throw new AError("shape");
        if (action !== "login" && action !== "setpw" && r.output.error === "not_admin") throw new AError("signin");
        if (action !== "setpw" && r.output.error === "must_change") { showSetPw(true, keptPw); throw new AError("quiet"); }
        return r.output;
      } catch (e) {
        if (i === 0 && e.kind === "http" && e.status === 401) { token = ""; continue; }
        throw e;
      }
    }
  }

  // ---------------------------------------------------------------- Anmelden, Passwort
  var loginForm = root.querySelector('[data-form="login"]'), pwForm = root.querySelector('[data-form="setpw"]');
  var keptPw = "";   // das eben eingegebene Einmal-Passwort, nur bis das eigene festgelegt ist (nur im Speicher der Seite)
  function only(name) {
    ["login", "setpw", "app"].forEach(function (b) { var x = box(b); if (x) x.hidden = b !== name; });
  }
  function showLogin(text, bad) {
    only("login");
    say(out("gate"), "");
    say(out("login-msg"), text || "", !!bad);
    var mail = loginForm && loginForm.querySelector("#admin-mail");
    if (mail && !mail.value) mail.focus();
  }
  function showSetPw(must, oldPw) {
    only("setpw");
    say(out("gate"), "");
    say(out("pw-msg"), "");
    out("pw-intro").textContent = must
      ? "Du hast dich mit dem Einmal-Passwort angemeldet. Lege jetzt dein eigenes Passwort fest (mindestens " + PW_MIN + " Zeichen). Danach gilt das Einmal-Passwort nicht mehr."
      : "Neues Passwort festlegen (mindestens " + PW_MIN + " Zeichen). Andere Browser, in denen du angemeldet bist, melden sich danach neu an.";
    var cur = pwForm.querySelector("#admin-pw-old");
    cur.value = oldPw || "";
    cur.closest("[data-old]").hidden = !!(must && oldPw);
    var cancel = pwForm.querySelector('[data-act="pw-cancel"]');
    cancel.hidden = !!must;
    (cur.closest("[data-old]").hidden ? pwForm.querySelector("#admin-pw-new") : cur).focus();
  }
  if (loginForm) loginForm.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var mail = loginForm.querySelector("#admin-mail"), pw = loginForm.querySelector("#admin-pw");
    var codeBox = loginForm.querySelector("[data-code]"), code = loginForm.querySelector("#admin-code");
    if (!mail.value.trim() || !pw.value) { say(out("login-msg"), "Bitte E-Mail und Passwort eingeben.", true); return; }
    var c = codeBox.hidden ? "" : code.value.replace(/\D/g, "");
    if (!codeBox.hidden && c.length !== 6) { say(out("login-msg"), T.need_code, true); code.focus(); return; }
    guard(async function () {
      say(out("login-msg"), "Anmeldung wird geprüft …");
      var q = { email: mail.value.trim(), pw: pw.value };
      if (c) q.c = c;
      var r = await admin("login", q, true);
      // Zwei-Faktor-Anmeldung an: das Passwort stimmt, jetzt der Code aus der App (das Passwort bleibt bis dahin im Feld)
      if (!r.ok && r.error === "need_code") { codeBox.hidden = false; code.value = ""; say(out("login-msg"), "Passwort stimmt. Jetzt den Code aus deiner Authenticator-App eingeben."); code.focus(); return; }
      if (!r.ok && r.error === "wrong_code") { code.value = ""; say(out("login-msg"), T.wrong_code, true); code.focus(); return; }
      if (!r.ok) { say(out("login-msg"), errText(r), true); pw.value = ""; code.value = ""; codeBox.hidden = true; return; }
      var given = pw.value;
      pw.value = ""; code.value = ""; codeBox.hidden = true;
      say(out("login-msg"), "");
      if (r.must) { keptPw = given; showSetPw(true, given); return; }
      await openApp();
    });
  });
  if (pwForm) pwForm.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var cur = pwForm.querySelector("#admin-pw-old"), neu = pwForm.querySelector("#admin-pw-new"), rep = pwForm.querySelector("#admin-pw-rep");
    var msg = out("pw-msg");
    if (!cur.value) { say(msg, "Bitte dein bisheriges Passwort eingeben.", true); return; }
    if (Array.from(neu.value).length < PW_MIN) { say(msg, "Das neue Passwort braucht mindestens " + PW_MIN + " Zeichen.", true); return; }
    if (neu.value !== rep.value) { say(msg, "Die beiden neuen Passwörter sind verschieden.", true); return; }
    guard(async function () {
      var r = await admin("setpw", { pw: cur.value, neu: neu.value });
      if (!r.ok) {
        if (r.error === "not_admin") { keptPw = ""; showLogin("Die Anmeldung ist abgelaufen. Bitte melde dich neu an."); return; }
        if (r.error === "wrong") cur.closest("[data-old]").hidden = false;
        say(msg, r.error === "wrong" ? "Das bisherige Passwort stimmt nicht." : errText(r, "pw"), true);
        return;
      }
      cur.value = ""; neu.value = ""; rep.value = ""; keptPw = "";
      await openApp("Dein Passwort ist gespeichert. Melde dich ab jetzt damit an.");
    });
  });
  var cancelPw = root.querySelector('[data-act="pw-cancel"]');
  if (cancelPw) cancelPw.addEventListener("click", function () { only("app"); });
  var changePw = root.querySelector('[data-act="pw-change"]');
  if (changePw) changePw.addEventListener("click", function () { showSetPw(false, ""); });
  var logoutBtn = root.querySelector('[data-act="logout"]');
  if (logoutBtn) logoutBtn.addEventListener("click", function () {
    guard(async function () {
      try { await admin("logout"); } catch (e) { /* abgemeldet ist abgemeldet */ }
      token = "";
      showLogin("Du bist abgemeldet.");
    });
  });

  // ---------------------------------------------------------------- Ansichten
  var views = root.querySelectorAll("[data-view]");
  function show(name) {
    for (var i = 0; i < views.length; i++) views[i].hidden = views[i].getAttribute("data-view") !== name;
    var tabs = root.querySelectorAll("[data-tab]");
    for (var j = 0; j < tabs.length; j++) tabs[j].setAttribute("aria-pressed", tabs[j].getAttribute("data-tab") === name ? "true" : "false");
  }
  function stat(list, label, value, unit) {
    var li = el("li", "hub-stat frame");
    li.appendChild(el("span", "hub-stat-label", label));
    li.appendChild(el("span", "hub-stat-value", value));
    if (unit) li.appendChild(el("span", "hub-stat-unit", unit));
    list.appendChild(li);
  }

  async function drawStats() {
    var r = await admin("stats");
    if (!r.ok) { say(out("msg"), errText(r), true); return; }
    var p = out("players"); clear(p);
    if (r.players && !r.players.error) {
      stat(p, "Gespielt heute", num(r.players.today), "Konten mit Spielstart heute (UTC)");
      stat(p, "Gespielt in 7 Tagen", num(r.players.d7));
      stat(p, "Gespielt in 30 Tagen", num(r.players.d30));
      stat(p, "Gesehen seit 7.12.2026", num(r.players.seen) + (r.players.capped ? "+" : ""), "alle Konten mit einem Spielstart seitdem");
      stat(p, "Neue Konten heute", num(r.players.newToday));
      stat(p, "Neue Konten in 7 Tagen", num(r.players.new7));
      stat(p, "Neue Konten seit 7.12.2026", num(r.players.newAll));
    } else stat(p, "Spieler", "–", (r.players && T[r.players.error]) || T.server);
    if (r.snapshot && typeof r.snapshot.players === "number") stat(p, "Konten mit Spielstand", num(r.snapshot.players), "gezählt am " + timeText(r.snapshot.at));
    if (r.deleted) stat(p, "Gelöschte Konten", num(r.deleted.n), "Quartal " + r.deleted.quarter + " (davor " + num(r.deleted.nBefore) + ")");
    var f = out("forum"); clear(f);
    if (r.forum) {
      stat(f, "Themen", num(r.forum.threads));
      stat(f, "Beiträge", num(r.forum.posts));
      stat(f, "Gemeldet, offen", num(r.forum.reports));
      stat(f, "Ausgeblendete Themen", num(r.forum.hidden));
      stat(f, "Forum-Sperren", num(r.forum.bans));
      stat(f, "Riss-Sperren", num(r.riftBans));
      stat(f, "Moderatoren", num(r.forum.mods));
    }
    say(out("stats-at"), "Stand: " + timeText(r.at) + ". Spielerzahlen zählen Spielstarts ab dem 7.12.2026; ältere Starts kennt der Server nicht.");
  }

  // Downloads: öffentliche Zahlen der Releases (die Adresse steht in version.json dieser Seite)
  async function drawDownloads() {
    var holder = out("downloads"), msg = out("dl-msg");
    clear(holder); say(msg, "");
    var repo = "";
    try {
      var v = await (await fetch("version.json", { cache: "no-store", credentials: "omit" })).json();
      var m = /^https:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\/releases\//.exec(String(v.fullUrl || ""));
      repo = m ? m[1] : "";
    } catch (e) { repo = ""; }
    if (!repo) { say(msg, "Keine Download-Adresse in version.json gefunden.", true); return; }
    var list;
    try {
      var res = await fetch("https://api.github.com/repos/" + repo + "/releases?per_page=100",
        { mode: "cors", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", headers: { Accept: "application/vnd.github+json" } });
      if (!res.ok) throw new Error("http " + res.status);
      list = await res.json();
    } catch (e) { say(msg, "Die Download-Zahlen von GitHub sind gerade nicht abrufbar.", true); return; }
    if (!Array.isArray(list)) { say(msg, "Unerwartete Antwort von GitHub.", true); return; }
    var full = 0, upd = 0, rows = [];
    list.forEach(function (rel) {
      var f = 0, u = 0;
      (rel.assets || []).forEach(function (a) {
        var n = Number(a.download_count) || 0;
        if (/update/i.test(String(a.name || ""))) u += n; else f += n;
      });
      full += f; upd += u;
      rows.push({ tag: String(rel.tag_name || ""), name: String(rel.name || ""), at: String(rel.published_at || ""), f: f, u: u });
    });
    var s = el("ul", "hub-stats");
    stat(s, "Downloads gesamt", num(full + upd), "alle Dateien aller Versionen");
    stat(s, "Volles Spiel (ZIP)", num(full));
    stat(s, "Update-Pakete", num(upd));
    stat(s, "Versionen", num(rows.length));
    holder.appendChild(s);
    var t = el("table", "admin-table");
    var head = el("tr");
    ["Version", "Veröffentlicht", "Volles Spiel", "Update-Paket"].forEach(function (h) { head.appendChild(el("th", "", h)); });
    var thead = el("thead"); thead.appendChild(head); t.appendChild(thead);
    var tb = el("tbody");
    rows.slice(0, 30).forEach(function (r) {
      var tr = el("tr");
      tr.appendChild(el("td", "", r.name || r.tag));
      tr.appendChild(el("td", "", timeText(r.at)));
      tr.appendChild(el("td", "admin-num", num(r.f)));
      tr.appendChild(el("td", "admin-num", r.u ? num(r.u) : "–"));
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    var wrap = el("div", "admin-scroll"); wrap.appendChild(t);
    holder.appendChild(wrap);
    say(msg, "Zählt jeden Download einer Datei, auch doppelte vom selben Menschen. Quelle: GitHub, öffentlich.");
  }

  var plFrom = "7", plPage = 0;
  async function drawPlayers() {
    var r = await admin("players", { from: plFrom, page: String(plPage) });
    var holder = out("player-list"); clear(holder);
    if (!r.ok) { say(out("pl-msg"), errText(r), true); return; }
    say(out("pl-msg"), num(r.total) + " Spieler" + (plFrom === "all" ? " seit dem 7.12.2026" : plFrom === "today" ? " heute" : " in den letzten " + plFrom + " Tagen") + ".");
    var t = el("table", "admin-table");
    var head = el("tr");
    ["Name", "Letzter Start", "Erster Start", "Sperren", ""].forEach(function (h) { head.appendChild(el("th", "", h)); });
    var thead = el("thead"); thead.appendChild(head); t.appendChild(thead);
    var tb = el("tbody");
    r.players.forEach(function (x) {
      var tr = el("tr");
      var nameCell = el("td");
      nameCell.appendChild(button(x.name || "(ohne Namen)", "hub-linkbtn", function () { return openPlayer({ id: x.id }); }));
      if (x.mod) nameCell.appendChild(el("span", "admin-tag", "Moderator"));
      tr.appendChild(nameCell);
      tr.appendChild(el("td", "", dayText(x.seen)));
      tr.appendChild(el("td", "", dayText(x.first)));
      tr.appendChild(el("td", x.forumBan || x.riftBan ? "admin-bad" : "", [x.forumBan ? "Forum" : "", x.riftBan ? "Riss" : ""].filter(Boolean).join(", ") || "–"));
      tr.appendChild(el("td", "admin-id", x.id.slice(0, 8) + "…"));
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    var wrap = el("div", "admin-scroll"); wrap.appendChild(t);
    holder.appendChild(wrap);
    var pager = out("pl-pager"); clear(pager);
    if (r.pages > 1) {
      if (r.page > 0) pager.appendChild(button("‹ Zurück", "btn btn-ghost btn-small", function () { plPage = r.page - 1; return drawPlayers(); }));
      pager.appendChild(el("span", "muted", "Seite " + (r.page + 1) + " von " + r.pages));
      if (r.page + 1 < r.pages) pager.appendChild(button("Weiter ›", "btn btn-ghost btn-small", function () { plPage = r.page + 1; return drawPlayers(); }));
    }
  }

  function row(dl, label, value) { dl.appendChild(el("dt", "", label)); dl.appendChild(el("dd", "", value)); }
  async function openPlayer(q) {
    var holder = out("player"), msg = out("pd-msg");
    say(msg, "");
    var r = await admin("player", q);
    clear(holder);
    if (!r.ok) { say(msg, errText(r), true); holder.hidden = true; return; }
    var p = r.player;
    holder.hidden = false;
    holder.appendChild(el("h3", "", p.name || "(ohne Namen)"));
    var dl = el("dl", "admin-dl");
    row(dl, "Spieler-ID", p.id);
    row(dl, "Letzter Spielstart", dayText(p.seen));
    row(dl, "Erster Spielstart", dayText(p.first));
    row(dl, "Namenswechsel", num(p.nameChanges));
    if (p.save) {
      row(dl, "Spielstand", "gespeichert " + timeText(p.save.at) + " (Speicherung Nr. " + num(p.save.rev) + ")" + (p.save.unreadable ? ", nicht lesbar" : ""));
      if (!p.save.unreadable) {
        row(dl, "Kontostufe", num(p.save.level));
        row(dl, "Kampagne", "Stufe " + num(p.save.stage));
        row(dl, "Hüter", num(p.save.keepers));
        row(dl, "Gold / Edelsteine", num(p.save.gold) + " / " + num(p.save.gems));
      }
    } else row(dl, "Spielstand", "keiner online");
    row(dl, "Webseite verbunden", p.webLinks ? num(p.webLinks) + " Browser" : "nein");
    row(dl, "Moderator", p.mod ? "ja" : "nein");
    row(dl, "Forum-Sperre", p.forumBan ? untilText(p.forumBan.until) + (p.forumBan.why ? " – " + p.forumBan.why : "") : "keine");
    row(dl, "Riss-Sperre", p.riftBan ? untilText(p.riftBan.until) + (p.riftBan.why ? " – " + p.riftBan.why : "") : "keine");
    if (p.guard) row(dl, "DreamGuard-Hinweise", p.guard);
    holder.appendChild(dl);

    var form = el("div", "admin-ban");
    form.appendChild(el("h4", "", "Sperren"));
    var why = el("input"); why.type = "text"; why.maxLength = 200; why.placeholder = "Grund (nur für dich sichtbar)"; why.setAttribute("aria-label", "Grund der Sperre");
    var scope = el("select"); scope.setAttribute("aria-label", "Was sperren");
    [["all", "Forum und Riss"], ["forum", "nur Forum"], ["rift", "nur Riss-Ranglisten"]].forEach(function (o) { var op = el("option", "", o[1]); op.value = o[0]; scope.appendChild(op); });
    var days = el("select"); days.setAttribute("aria-label", "Dauer");
    [["1", "1 Tag"], ["7", "7 Tage"], ["30", "30 Tage"], ["0", "bis aufgehoben"]].forEach(function (o) { var op = el("option", "", o[1]); op.value = o[0]; days.appendChild(op); });
    days.value = "7";
    var line = el("p", "admin-row");
    line.appendChild(scope); line.appendChild(days); line.appendChild(why);
    form.appendChild(line);
    // 2026-12-07 (User „a“): Sperren und Aufheben nur mit dem Code der Authenticator-App
    var bcf = codeField("Code aus der App");
    form.appendChild(bcf.wrap);
    var acts = el("p", "hub-actions");
    acts.appendChild(button("Sperren", "btn btn-gold btn-small", async function () {
      if (!bcf.get()) { say(msg, T.need_code, true); bcf.input.focus(); return; }
      var b = await admin("ban", { id: p.id, scope: scope.value, days: days.value, why: why.value, c: bcf.get() });
      bcf.input.value = "";
      if (!b.ok) { say(msg, errText(b), true); return; }
      say(msg, "Gesperrt " + untilText(b.until) + ".");
      await openPlayer({ id: p.id });
    }));
    acts.appendChild(button("Sperre aufheben", "btn btn-ghost btn-small", async function () {
      if (!bcf.get()) { say(msg, T.need_code, true); bcf.input.focus(); return; }
      var b = await admin("unban", { id: p.id, scope: scope.value, c: bcf.get() });
      bcf.input.value = "";
      if (!b.ok) { say(msg, errText(b), true); return; }
      say(msg, "Sperre aufgehoben.");
      await openPlayer({ id: p.id });
    }));
    form.appendChild(acts);
    form.appendChild(el("p", "muted hub-small", "Sperren und Aufheben brauchen jedes Mal einen neuen Code aus deiner Authenticator-App. Forum-Sperre: kann nicht mehr schreiben (eigene Beiträge löschen geht). Riss-Sperre: fehlt in den Riss-Ranglisten, bekommt keine Riss-Belohnungen und keine Freundes-Hilfe. Der Spielstand bleibt in beiden Fällen erhalten; das Spiel selbst lässt sich ohne neue Spielversion nicht sperren."));
    holder.appendChild(form);
    await giftPart(holder, p, msg);
    holder.scrollIntoView({ block: "start" });
  }
  function toPlayer(id) { show("players"); return openPlayer({ id: id }); }

  async function drawBans() {
    var r = await admin("bans");
    var holder = out("ban-list"); clear(holder);
    if (!r.ok) { say(out("ban-msg"), errText(r), true); return; }
    // 2026-12-07 (User „a“): Aufheben nur mit dem Code der Authenticator-App
    var lcf = codeField("Code aus der App (zum Aufheben)");
    if (r.forum.length || r.rift.length) holder.appendChild(lcf.wrap);
    [["forum", "Forum", r.forum], ["rift", "Riss-Ranglisten", r.rift]].forEach(function (part) {
      holder.appendChild(el("h3", "", part[1] + " (" + part[2].length + ")"));
      if (!part[2].length) { holder.appendChild(el("p", "muted", "Niemand gesperrt.")); return; }
      var ul = el("ul", "admin-list");
      part[2].forEach(function (b) {
        var li = el("li");
        li.appendChild(button(b.name || b.id.slice(0, 8) + "…", "hub-linkbtn", function () { return toPlayer(b.id); }));
        li.appendChild(el("span", "muted", " " + untilText(b.until) + (b.why ? " – " + b.why : "")));
        li.appendChild(button("aufheben", "hub-linkbtn admin-right", async function () {
          if (!lcf.get()) { say(out("ban-msg"), T.need_code, true); lcf.input.focus(); return; }
          var u = await admin("unban", { id: b.id, scope: part[0], c: lcf.get() });
          lcf.input.value = "";
          if (!u.ok) { say(out("ban-msg"), errText(u), true); return; }
          say(out("ban-msg"), "Sperre aufgehoben.");
          await drawBans();
        }));
        ul.appendChild(li);
      });
      holder.appendChild(ul);
    });
  }

  // ---------------------------------------------------------------- Forum (über den Server, mit den Regeln des Forums)
  var BOARDS = { news: "Ankündigungen", allgemein: "Allgemeines", hilfe: "Fragen und Hilfe", teams: "Teams und Strategie", ideen: "Ideen und Wünsche", fehler: "Fehler melden" };
  var fBoard = "", fBoardPage = 0, fThread = "", fThreadPage = 0;
  function fmsg(text, bad) { say(out("f-msg"), text, bad); }
  async function fop(params, done) {
    var r = await admin(params.action, params);
    if (!r.ok) { fmsg(errText(r), true); return false; }
    fmsg(done || "Erledigt.");
    return true;
  }
  async function drawForum() {
    fmsg("");
    if (fThread) return drawThread();
    if (fBoard) return drawBoard();
    return drawForumHome();
  }
  async function drawForumHome() {
    var holder = out("f-main"); clear(holder);
    var rep = await admin("freports");
    holder.appendChild(el("h2", "", "Gemeldete Beiträge"));
    if (!rep.ok) holder.appendChild(el("p", "hub-bad", errText(rep)));
    else if (!rep.reports.length) holder.appendChild(el("p", "muted", "Keine offenen Meldungen."));
    else {
      var ul = el("ul", "admin-list admin-reports");
      rep.reports.forEach(function (e) {
        var li = el("li");
        var head = el("p", "admin-post-head");
        head.appendChild(el("strong", "", e.ti || "(ohne Titel)"));
        head.appendChild(el("span", "muted", " – Beitrag " + (e.n + 1) + ", " + e.k + "× gemeldet, " + timeText(e.at)));
        li.appendChild(head);
        if (e.x) li.appendChild(el("p", "admin-post-text", e.x));
        if (e.why) li.appendChild(el("p", "muted hub-small", "Grund: " + e.why));
        var acts = el("p", "admin-acts");
        acts.appendChild(button("Zum Beitrag", "btn btn-ghost btn-small", function () { fThread = e.t; fThreadPage = Math.floor(e.n / 20); return drawThread(); }));
        acts.appendChild(button("Ausblenden", "btn btn-gold btn-small", async function () { if (await fop({ action: "fmod", op: "hide", t: e.t, n: String(e.n) }, "Ausgeblendet.")) await drawForumHome(); }));
        acts.appendChild(button("Erledigt, bleibt sichtbar", "btn btn-ghost btn-small", async function () { if (await fop({ action: "fmod", op: "done", t: e.t, n: String(e.n) }, "Meldung erledigt.")) await drawForumHome(); }));
        li.appendChild(acts);
        ul.appendChild(li);
      });
      holder.appendChild(ul);
    }
    var b = await admin("fboards");
    holder.appendChild(el("h2", "", "Bereiche"));
    if (!b.ok) { holder.appendChild(el("p", "hub-bad", errText(b))); return; }
    var list = el("ul", "admin-list");
    b.boards.forEach(function (x) {
      var li = el("li");
      li.appendChild(button(BOARDS[x.id] || x.id, "hub-linkbtn", function () { fBoard = x.id; fBoardPage = 0; return drawBoard(); }));
      li.appendChild(el("span", "muted", " " + num(x.threads) + " Themen, " + num(x.posts) + " Beiträge" + (x.last ? ", zuletzt " + timeText(x.last.l) : "")));
      list.appendChild(li);
    });
    holder.appendChild(list);
    var mods = await admin("mods");
    holder.appendChild(el("h2", "", "Moderatoren"));
    if (!mods.ok) { holder.appendChild(el("p", "hub-bad", errText(mods))); return; }
    if (!mods.mods.length) { holder.appendChild(el("p", "muted", "Keine. Die Verwaltung braucht keinen Moderator.")); return; }
    var ml = el("ul", "admin-list");
    mods.mods.forEach(function (m) {
      var li = el("li");
      li.appendChild(button(m.name || m.id.slice(0, 8) + "…", "hub-linkbtn", function () { return toPlayer(m.id); }));
      li.appendChild(el("span", "muted", " seit " + timeText(m.since)));
      li.appendChild(sureButton("entfernen", "hub-linkbtn admin-right", async function () {
        if (await fop({ action: "unmod", id: m.id }, "Moderator entfernt.")) await drawForumHome();
      }));
      ml.appendChild(li);
    });
    holder.appendChild(ml);
  }
  function backButton(text, fn) { var p = el("p", "admin-back"); p.appendChild(button(text, "hub-linkbtn", fn)); return p; }
  async function drawBoard() {
    var holder = out("f-main");
    var r = await admin("fboard", { b: fBoard, page: String(fBoardPage) });
    clear(holder);
    holder.appendChild(backButton("‹ Alle Bereiche", function () { fBoard = ""; return drawForumHome(); }));
    holder.appendChild(el("h2", "", BOARDS[fBoard] || fBoard));
    if (!r.ok) { holder.appendChild(el("p", "hub-bad", errText(r))); return; }
    if (!r.threads.length) { holder.appendChild(el("p", "muted", "Noch keine Themen.")); return; }
    var ul = el("ul", "admin-list");
    r.threads.forEach(function (x) {
      var li = el("li");
      li.appendChild(button(x.gone ? "(Thema eines gelöschten Kontos)" : x.ti || "(ohne Titel)", "hub-linkbtn", function () { fThread = x.t; fThreadPage = 0; return drawThread(); }));
      if (x.pin) li.appendChild(el("span", "admin-tag", "angeheftet"));
      if (x.lk) li.appendChild(el("span", "admin-tag", "geschlossen"));
      if (x.hid) li.appendChild(el("span", "admin-tag admin-bad", "entfernt"));
      li.appendChild(el("span", "muted", " " + (x.a ? "von " + x.a + ", " : "") + num(x.n) + " Beiträge, zuletzt " + timeText(x.l)));
      ul.appendChild(li);
    });
    holder.appendChild(ul);
    if (r.pages > 1) {
      var pager = el("div", "admin-pager");
      if (r.page > 0) pager.appendChild(button("‹ Zurück", "btn btn-ghost btn-small", function () { fBoardPage = r.page - 1; return drawBoard(); }));
      pager.appendChild(el("span", "muted", "Seite " + (r.page + 1) + " von " + r.pages));
      if (r.page + 1 < r.pages) pager.appendChild(button("Weiter ›", "btn btn-ghost btn-small", function () { fBoardPage = r.page + 1; return drawBoard(); }));
      holder.appendChild(pager);
    }
  }
  function editForm(t, p, title) {
    var f = el("form", "admin-form admin-edit");
    f.noValidate = true;
    var ti = null;
    if (p.n === 0) {
      var lt = el("label", "", "Titel");
      ti = el("input"); ti.type = "text"; ti.maxLength = 80; ti.value = title || "";
      ti.id = "admin-edit-title-" + p.n; lt.htmlFor = ti.id;
      f.appendChild(lt); f.appendChild(ti);
    }
    var lx = el("label", "", "Text");
    var ta = el("textarea"); ta.maxLength = 2000; ta.value = p.x || ""; ta.rows = 6;
    ta.id = "admin-edit-text-" + p.n; lx.htmlFor = ta.id;
    f.appendChild(lx); f.appendChild(ta);
    var acts = el("p", "admin-acts");
    var save = el("button", "btn btn-gold btn-small", "Speichern"); save.type = "submit";
    acts.appendChild(save);
    acts.appendChild(button("Abbrechen", "btn btn-ghost btn-small", function () { return drawThread(); }));
    f.appendChild(acts);
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      guard(async function () {
        var params = { action: "fedit", t: t, n: String(p.n), text: ta.value };
        if (ti && ti.value.trim() !== (title || "")) params.title = ti.value;
        if (await fop(params, "Gespeichert.")) await drawThread(true);
      });
    });
    return f;
  }
  async function drawThread(keepMsg) {
    var holder = out("f-main");
    var r = await admin("fthread", { t: fThread, page: String(fThreadPage) });
    clear(holder);
    if (!keepMsg) fmsg("");
    holder.appendChild(backButton(fBoard ? "‹ Zurück zu " + (BOARDS[fBoard] || fBoard) : "‹ Zurück zur Übersicht", function () { fThread = ""; return fBoard ? drawBoard() : drawForumHome(); }));
    if (!r.ok) { holder.appendChild(el("p", "hub-bad", errText(r))); return; }
    var th = r.thread;
    holder.appendChild(el("h2", "", th.gone ? "(Thema eines gelöschten Kontos)" : th.ti || "(ohne Titel)"));
    var info = el("p", "muted", (BOARDS[th.b] || th.b) + " – " + num(th.n) + " Beiträge, angelegt " + timeText(th.c));
    if (th.pin) info.appendChild(el("span", "admin-tag", "angeheftet"));
    if (th.lk) info.appendChild(el("span", "admin-tag", "geschlossen"));
    if (th.hid) info.appendChild(el("span", "admin-tag admin-bad", "entfernt"));
    if (th.arch) info.appendChild(el("span", "admin-tag", "Archiv"));
    holder.appendChild(info);
    var tacts = el("p", "admin-acts");
    var t = th.t;
    tacts.appendChild(button(th.lk ? "Öffnen" : "Schließen", "btn btn-ghost btn-small", async function () { if (await fop({ action: "fmod", op: th.lk ? "unlock" : "lock", t: t }, th.lk ? "Thema geöffnet." : "Thema geschlossen.")) await drawThread(true); }));
    tacts.appendChild(button(th.pin ? "Lösen" : "Anheften", "btn btn-ghost btn-small", async function () { if (await fop({ action: "fmod", op: th.pin ? "unpin" : "pin", t: t }, th.pin ? "Gelöst." : "Angeheftet.")) await drawThread(true); }));
    if (th.hid) tacts.appendChild(button("Wiederherstellen", "btn btn-gold btn-small", async function () { if (await fop({ action: "fmod", op: "restore", t: t }, "Thema wiederhergestellt.")) await drawThread(true); }));
    else tacts.appendChild(sureButton("Thema entfernen", "btn btn-ghost btn-small", async function () { if (await fop({ action: "fmod", op: "remove", t: t }, "Thema entfernt (für Spieler unsichtbar, wiederherstellbar).")) await drawThread(true); }));
    holder.appendChild(tacts);
    var ul = el("ol", "admin-posts");
    r.posts.forEach(function (p) {
      var li = el("li", "frame admin-post" + (p.hid ? " admin-post-hidden" : ""));
      var head = el("p", "admin-post-head");
      head.appendChild(el("span", "admin-id", "#" + (p.n + 1)));
      if (p.del) head.appendChild(el("span", "muted", p.del === 2 ? " gelöscht von der Moderation" : " vom Verfasser gelöscht"));
      else if (p.gone) head.appendChild(el("span", "muted", " Beitrag eines gelöschten Kontos"));
      else head.appendChild(button(p.a || "(ohne Namen)", "hub-linkbtn", function () { return toPlayer(p.uid); }));
      head.appendChild(el("span", "muted", " " + timeText(p.c) + (p.e ? ", bearbeitet " + timeText(p.e) : "")));
      if (p.hid) head.appendChild(el("span", "admin-tag admin-bad", "ausgeblendet"));
      if (p.rep) head.appendChild(el("span", "admin-tag", p.rep + "× gemeldet"));
      li.appendChild(head);
      if (typeof p.x === "string") li.appendChild(el("p", "admin-post-text", p.x));
      if (!p.del) {
        var acts = el("p", "admin-acts");
        var slot = el("div");
        acts.appendChild(button("Bearbeiten", "hub-linkbtn", function () { clear(slot); slot.appendChild(editForm(t, p, th.ti)); slot.querySelector("textarea").focus(); }));
        acts.appendChild(button(p.hid ? "Einblenden" : "Ausblenden", "hub-linkbtn", async function () { if (await fop({ action: "fmod", op: p.hid ? "show" : "hide", t: t, n: String(p.n) }, p.hid ? "Eingeblendet." : "Ausgeblendet.")) await drawThread(true); }));
        acts.appendChild(sureButton("Löschen", "hub-linkbtn", async function () {
          var r2 = await admin("fdelete", { t: t, n: String(p.n) });
          if (!r2.ok) { fmsg(errText(r2), true); return; }
          fmsg(r2.threadGone ? "Gelöscht. Das Thema hatte keine Antwort mehr und ist aus der Liste verschwunden." : "Gelöscht.");
          await drawThread(true);
        }));
        li.appendChild(acts);
        li.appendChild(slot);
      }
      ul.appendChild(li);
    });
    holder.appendChild(ul);
    if (th.pages > 1) {
      var pager = el("div", "admin-pager");
      if (th.page > 0) pager.appendChild(button("‹ Zurück", "btn btn-ghost btn-small", function () { fThreadPage = th.page - 1; return drawThread(); }));
      pager.appendChild(el("span", "muted", "Seite " + (th.page + 1) + " von " + th.pages));
      if (th.page + 1 < th.pages) pager.appendChild(button("Weiter ›", "btn btn-ghost btn-small", function () { fThreadPage = th.page + 1; return drawThread(); }));
      holder.appendChild(pager);
    }
  }

  async function drawLog() {
    var r = await admin("log");
    var holder = out("log"); clear(holder);
    if (!r.ok) { say(out("log-msg"), errText(r), true); return; }
    if (!r.log.length) { holder.appendChild(el("p", "muted", "Noch nichts.")); return; }
    var NAMES = { ban: "gesperrt", unban: "Sperre aufgehoben", unmod: "Moderator entfernt" };
    var SC = { all: "Forum und Riss", forum: "Forum", rift: "Riss" };
    var FORUM = { edit: "Beitrag bearbeitet", "delete": "Beitrag gelöscht", hide: "ausgeblendet", show: "eingeblendet", done: "Meldung erledigt",
      lock: "Thema geschlossen", unlock: "Thema geöffnet", pin: "angeheftet", unpin: "gelöst", remove: "Thema entfernt", restore: "Thema wiederhergestellt" };
    var ul = el("ul", "admin-list");
    r.log.forEach(function (e) {
      var text;
      if (e.act === "login") text = "Anmeldung" + (e.why ? " (" + e.why + ")" : "");
      else if (e.act === "pw") text = "Passwort geändert";
      else if (e.act === "tfa") text = "Zwei-Faktor-Anmeldung: " + (e.why || "geändert");
      else if (e.act === "gift") text = "Geschenk an „" + (e.who || "?") + "“" + (e.why ? " – " + e.why : "");
      else if (e.act === "giftdel") text = "Geschenk an „" + (e.who || "?") + "“ zurückgezogen" + (e.why ? " – " + e.why : "");
      else if (e.act === "lock") text = "Anmeldung 15 Minuten gesperrt" + (e.why ? " (" + e.why + ")" : "");
      else if (e.act === "forum") text = "Forum: „" + (e.who || "?") + "“ " + (FORUM[e.scope] || e.scope) + (e.why ? " (" + e.why + ")" : "");
      else text = (e.who || "?") + " " + (NAMES[e.act] || e.act) +
        (e.act === "ban" ? " (" + (SC[e.scope] || e.scope) + ", " + (e.days ? e.days + " Tage" : "bis aufgehoben") + ")" : e.act === "unban" ? " (" + (SC[e.scope] || e.scope) + ")" : "") +
        (e.why ? " – " + e.why : "");
      ul.appendChild(el("li", "", timeText(e.at) + " – " + text));
    });
    holder.appendChild(ul);
  }

  // ---------------------------------------------------------------- QR-Code (Claude 2026-12-07, Kodierer nach
  // ISO/IEC 18004: Byte-Modus, Fehlerkorrektur M, Versionen 1 bis 10, die Maske mit der kleinsten Strafe; geprüft mit zwei
  // fremden Lesern an 71 Texten, admin-geschenke-20261207/qr). dkQr(text) -> { size, dark(x, y) }; zu lang = Fehler.
  // Lizenzprüfung 2026-12-12: Aufbau und einzelne Ausdrücke dieses Teils folgen der „QR Code generator library“
  // von Project Nayuki (Rohmodul-Formel, Reed-Solomon-Rechnung, Füllbytes, Zickzack, Format- und Versionsbits, Strafregeln).
  // Deshalb gilt für diesen Teil deren MIT-Lizenz:
  //
  // QR Code generator library
  // Copyright (c) Project Nayuki. (MIT License)
  // https://www.nayuki.io/page/qr-code-generator-library
  //
  // Permission is hereby granted, free of charge, to any person obtaining a copy of
  // this software and associated documentation files (the "Software"), to deal in
  // the Software without restriction, including without limitation the rights to
  // use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
  // the Software, and to permit persons to whom the Software is furnished to do so,
  // subject to the following conditions:
  // - The above copyright notice and this permission notice shall be included in
  //   all copies or substantial portions of the Software.
  // - The Software is provided "as is", without warranty of any kind, express or
  //   implied, including but not limited to the warranties of merchantability,
  //   fitness for a particular purpose and noninfringement. In no event shall the
  //   authors or copyright holders be liable for any claim, damages or other
  //   liability, whether in an action of contract, tort or otherwise, arising from,
  //   out of or in connection with the Software or the use or other dealings in the
  //   Software.
  function dkQr(text) {
    var bytes = Array.from(new TextEncoder().encode(String(text)));
    var ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
    var BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
    var ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
    function rawModules(v) {
      var r = (16 * v + 128) * v + 64;
      if (v >= 2) { var n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
      return r;
    }
    function dataCodewords(v) { return Math.floor(rawModules(v) / 8) - ECC[v] * BLOCKS[v]; }
    var ver = 0, v, i, j, x, y;
    for (v = 1; v <= 10; v++) if (4 + (v <= 9 ? 8 : 16) + 8 * bytes.length <= dataCodewords(v) * 8) { ver = v; break; }
    if (!ver) throw new Error("text too long for the QR code");
    var bits = [];
    function put(val, len) { for (var k = len - 1; k >= 0; k--) bits.push((val >>> k) & 1); }
    put(4, 4);
    put(bytes.length, ver <= 9 ? 8 : 16);
    bytes.forEach(function (b) { put(b, 8); });
    var cap = dataCodewords(ver) * 8;
    put(0, Math.min(4, cap - bits.length));
    while (bits.length % 8) bits.push(0);
    for (var pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) put(pad, 8);
    var data = [];
    for (i = 0; i < bits.length; i += 8) { var b8 = 0; for (j = 0; j < 8; j++) b8 = (b8 << 1) | bits[i + j]; data.push(b8); }
    function mul(a, c) { var z = 0; for (var k = 7; k >= 0; k--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((c >>> k) & 1) * a; } return z & 0xFF; }
    var degree = ECC[ver], gen = new Array(degree).fill(0), root = 1;
    gen[degree - 1] = 1;
    for (i = 0; i < degree; i++) {
      for (j = 0; j < degree; j++) { gen[j] = mul(gen[j], root); if (j + 1 < degree) gen[j] ^= gen[j + 1]; }
      root = mul(root, 0x02);
    }
    function remainder(msg) {
      var r = new Array(degree).fill(0);
      msg.forEach(function (b) {
        var f = b ^ r.shift(); r.push(0);
        for (var k = 0; k < degree; k++) r[k] ^= mul(gen[k], f);
      });
      return r;
    }
    var nb = BLOCKS[ver], raw = Math.floor(rawModules(ver) / 8), shortLen = Math.floor(raw / nb), numShort = nb - raw % nb;
    var blocks = [];
    for (i = 0, j = 0; i < nb; i++) {
      var len = shortLen - degree + (i < numShort ? 0 : 1);
      var d = data.slice(j, j + len); j += len;
      var e = remainder(d);
      if (i < numShort) d.push(-1);
      blocks.push(d.concat(e));
    }
    var all = [];
    for (i = 0; i < blocks[0].length; i++) blocks.forEach(function (bl) { if (bl[i] !== -1) all.push(bl[i]); });
    var size = ver * 4 + 17, mod = [], fn = [];
    for (y = 0; y < size; y++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    function set(px, py, dk) { mod[py][px] = dk; fn[py][px] = true; }
    for (i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var fx = cx + dx, fy = cy + dy, dist = Math.max(Math.abs(dx), Math.abs(dy));
        if (fx >= 0 && fx < size && fy >= 0 && fy < size) set(fx, fy, dist !== 2 && dist !== 4);
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    var al = ALIGN[ver], na = al.length;
    for (i = 0; i < na; i++) for (j = 0; j < na; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
      for (var ay = -2; ay <= 2; ay++) for (var ax = -2; ax <= 2; ax++) set(al[i] + ax, al[j] + ay, Math.max(Math.abs(ax), Math.abs(ay)) !== 1);
    }
    function format(mask) {
      var fd = mask, r = fd;
      for (var k = 0; k < 10; k++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var fb = ((fd << 10) | r) ^ 0x5412;
      function bit(n) { return ((fb >>> n) & 1) !== 0; }
      for (k = 0; k <= 5; k++) set(8, k, bit(k));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (k = 9; k < 15; k++) set(14 - k, 8, bit(k));
      for (k = 0; k < 8; k++) set(size - 1 - k, 8, bit(k));
      for (k = 8; k < 15; k++) set(8, size - 15 + k, bit(k));
      set(8, size - 8, true);
    }
    format(0);
    if (ver >= 7) {
      var vr = ver;
      for (i = 0; i < 12; i++) vr = (vr << 1) ^ ((vr >>> 11) * 0x1F25);
      var vb = (ver << 12) | vr;
      for (i = 0; i < 18; i++) { var vd = ((vb >>> i) & 1) !== 0, va = size - 11 + i % 3, vc = Math.floor(i / 3); set(va, vc, vd); set(vc, va, vd); }
    }
    var bi = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) for (j = 0; j < 2; j++) {
        x = right - j;
        y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
        if (!fn[y][x] && bi < all.length * 8) { mod[y][x] = ((all[bi >>> 3] >>> (7 - (bi & 7))) & 1) !== 0; bi++; }
      }
    }
    var MASKS = [function (a, c) { return (a + c) % 2 === 0; }, function (a, c) { return c % 2 === 0; }, function (a) { return a % 3 === 0; },
      function (a, c) { return (a + c) % 3 === 0; }, function (a, c) { return (Math.floor(a / 3) + Math.floor(c / 2)) % 2 === 0; },
      function (a, c) { return (a * c) % 2 + (a * c) % 3 === 0; }, function (a, c) { return ((a * c) % 2 + (a * c) % 3) % 2 === 0; },
      function (a, c) { return ((a + c) % 2 + (a * c) % 3) % 2 === 0; }];
    function apply(m) { for (var py = 0; py < size; py++) for (var px = 0; px < size; px++) if (!fn[py][px] && MASKS[m](px, py)) mod[py][px] = !mod[py][px]; }
    function penalty() {
      var p = 0;
      function line(get) {
        for (var a = 0; a < size; a++) {
          var run = 1;
          for (var c = 1; c <= size; c++) {
            if (c < size && get(a, c) === get(a, c - 1)) run++;
            else { if (run >= 5) p += run - 2; run = 1; }
          }
          for (c = 0; c + 10 < size; c++) {
            var s = "";
            for (var k = 0; k < 11; k++) s += get(a, c + k) ? "1" : "0";
            if (s === "10111010000" || s === "00001011101") p += 40;
          }
        }
      }
      line(function (a, c) { return mod[a][c]; }); line(function (a, c) { return mod[c][a]; });
      for (var py = 0; py + 1 < size; py++) for (var px = 0; px + 1 < size; px++) {
        var cc = mod[py][px];
        if (cc === mod[py][px + 1] && cc === mod[py + 1][px] && cc === mod[py + 1][px + 1]) p += 3;
      }
      var dark = 0;
      mod.forEach(function (row) { row.forEach(function (c) { if (c) dark++; }); });
      p += Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
      return p;
    }
    var best = 0, bestP = Infinity;
    for (var m = 0; m < 8; m++) {
      apply(m); format(m);
      var pm = penalty();
      if (pm < bestP) { bestP = pm; best = m; }
      apply(m);
    }
    apply(best); format(best);
    return { size: size, version: ver, mask: best, dark: function (px, py) { return mod[py][px]; } };
  }
  function qrCanvas(text) {
    var q = dkQr(text), s = 6, n = q.size + 8;
    var c = el("canvas", "admin-qr");
    c.width = n * s; c.height = n * s;
    c.setAttribute("role", "img");
    c.setAttribute("aria-label", "QR-Code für die Authenticator-App");
    var g = c.getContext("2d");
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, n * s, n * s);
    g.fillStyle = "#000000";
    for (var y = 0; y < q.size; y++) for (var x = 0; x < q.size; x++) if (q.dark(x, y)) g.fillRect((x + 4) * s, (y + 4) * s, s, s);
    return c;
  }

  // ---------------------------------------------------------------- Sicherheit: Zwei-Faktor-Anmeldung
  var tfaOn = false;
  // ein Feld für den 6-stelligen Code der App; get() = die 6 Ziffern oder ""
  function codeField(label) {
    var wrap = el("p", "admin-code");
    var lab = el("label", "", label);
    var inp = el("input");
    inp.type = "text"; inp.inputMode = "numeric"; inp.maxLength = 7; inp.autocomplete = "one-time-code"; inp.spellcheck = false;
    inp.placeholder = "123456";
    lab.appendChild(inp);
    wrap.appendChild(lab);
    return { wrap: wrap, input: inp, get: function () { var c = inp.value.replace(/\D/g, ""); return c.length === 6 ? c : ""; } };
  }
  async function drawSecurity(note) {
    var r = await admin("me");
    var holder = out("tfa-setup"), msg = out("tfa-msg");
    clear(holder);
    say(msg, note || "");
    if (!r.ok) { say(msg, errText(r), true); return; }
    tfaOn = !!r.tfa;
    say(out("tfa-state"), tfaOn ? "Eingeschaltet. Anmelden und jedes Geschenk brauchen einen Code aus deiner Authenticator-App."
      : "Ausgeschaltet. Geschenke an Spieler gehen erst, wenn sie eingeschaltet ist.");
    var cf = tfaOn ? codeField("Aktueller Code aus der App") : null;
    if (cf) holder.appendChild(cf.wrap);
    var acts = el("p", "hub-actions");
    acts.appendChild(button(tfaOn ? "Neuen Schlüssel einrichten (z. B. neues Handy)" : "Zwei-Faktor-Anmeldung einrichten", "btn btn-gold btn-small", async function () {
      var q;
      if (cf) { if (!cf.get()) { say(msg, T.need_code, true); cf.input.focus(); return; } q = { c: cf.get() }; }
      var n = await admin("tfanew", q);
      if (!n.ok) { say(msg, errText(n), true); if (cf) cf.input.value = ""; return; }
      newKey(n);
    }));
    holder.appendChild(acts);
  }
  function newKey(n) {
    var holder = out("tfa-setup"), msg = out("tfa-msg");
    clear(holder);
    say(msg, "");
    holder.appendChild(el("p", "", "1. Öffne deine Authenticator-App (zum Beispiel Google Authenticator, Microsoft Authenticator, Aegis oder 2FAS) und scanne diesen QR-Code:"));
    try { holder.appendChild(qrCanvas(n.uri)); }
    catch (e) { holder.appendChild(el("p", "admin-bad", "Der QR-Code ließ sich nicht zeichnen. Gib den Schlüssel unten von Hand ein.")); }
    holder.appendChild(el("p", "", "Oder gib den Schlüssel von Hand ein (Konto „DreamKeepers: Verwaltung“, zeitbasiert, 6 Ziffern, 30 Sekunden):"));
    holder.appendChild(el("p", "admin-key", String(n.key || "").replace(/(.{4})/g, "$1 ").trim()));
    holder.appendChild(el("p", "", "2. Gib den Code ein, den die App jetzt zeigt:"));
    var cf = codeField("Code aus der App");
    holder.appendChild(cf.wrap);
    var acts = el("p", "hub-actions");
    acts.appendChild(button("Bestätigen und einschalten", "btn btn-gold btn-small", async function () {
      if (!cf.get()) { say(msg, T.need_code, true); cf.input.focus(); return; }
      var r = await admin("tfaon", { c: cf.get() });
      if (!r.ok) { cf.input.value = ""; say(msg, errText(r), true); if (r.error === "expired") await drawSecurity(T.expired); return; }
      await drawSecurity("Die Zwei-Faktor-Anmeldung ist eingeschaltet. Andere Browser, in denen du angemeldet warst, müssen sich neu anmelden.");
    }));
    acts.appendChild(button("Abbrechen", "btn btn-ghost btn-small", function () { return drawSecurity(); }));
    holder.appendChild(acts);
    holder.appendChild(el("p", "muted hub-small", "Der Schlüssel wird nur jetzt gezeigt (bis " + timeText(n.until) + " gültig) und erst mit dem Code eingeschaltet."
      + (tfaOn ? " Bis dahin gilt der bisherige Schlüssel weiter." : "") + " Handy verloren: ein neues Einmal-Passwort am eigenen Rechner setzt Passwort und Zwei-Faktor-Anmeldung zurück."));
    cf.input.focus();
  }

  // ---------------------------------------------------------------- Geschenke an Spieler
  var catalog = null;
  var RARITY = ["gewöhnlich", "ungewöhnlich", "selten", "episch", "legendär", "mythisch", "exklusiv"];
  async function loadCatalog() {
    if (catalog) return catalog;
    var r = await admin("catalog");
    if (!r.ok) return null;
    r.keepers.sort(function (a, b) { return b.r - a.r || a.de.localeCompare(b.de, "de") || a.id.localeCompare(b.id); });
    catalog = r;
    return r;
  }
  function keeperName(id) {
    var k = catalog && catalog.keepers.filter(function (x) { return x.id === id; })[0];
    if (!k) return id;
    // mehrere Hüter mit demselben Namen (Formen derselben Figur): die Kennung dazu
    var same = catalog.keepers.filter(function (x) { return x.de === k.de; }).length;
    return same > 1 ? k.de + " (" + id + ")" : k.de;
  }
  function giftLine(g) {
    var parts = [];
    CUR.forEach(function (c) { var v = Number(g[c[0]]) || 0; if (v) parts.push((v > 0 ? "+" : "−") + num(Math.abs(v)) + " " + c[1]); });
    (g.k || []).forEach(function (k) { parts.push(keeperName(k.id) + " St. " + k.lv + ", " + k.st + "★, Fähigkeit " + k.sk); });
    return parts.join(", ") || "leer";
  }
  async function drawGifts(list, p, gmsg) {
    clear(list);
    var r = await admin("gifts", { id: p.id });
    if (!r.ok) { say(gmsg, errText(r), true); return; }
    list.appendChild(el("h4", "", "Geschenke an diesen Spieler (" + r.gifts.length + ")"));
    if (r.collected) list.appendChild(el("p", "muted hub-small", "Zuletzt vom Spiel abgeholt: " + timeText(r.collected)));
    // Claude 2026-12-07 (User „A: ja, einbauen“): ein Geschenk mit einem Hüter, den das Spiel des Spielers nicht kennt,
    // wartet (ClaimGift merkt es sich beim Abholen) – und alle danach mit.
    if (r.wait && r.wait.n) {
      var wk = (r.wait.k || []).map(keeperName);
      list.appendChild(el("p", "admin-waitnote", "Nr. " + r.wait.n + " wartet auf eine neuere Spielversion: Das Spiel des Spielers kennt "
        + (wk.length ? wk.join(", ") : "einen Hüter darin") + " noch nicht" + (r.wait.at ? " (bemerkt " + timeText(r.wait.at) + ")" : "")
        + ". Es kommt, sobald sein Spiel " + (wk.length > 1 ? "diese Hüter" : "diesen Hüter") + " kennt. Spätere Geschenke warten mit. "
        + "Ziehst du Nr. " + r.wait.n + " zurück, kommen die späteren beim nächsten Abholen."));
    }
    if (!r.gifts.length) { list.appendChild(el("p", "muted", "Noch keine.")); return; }
    var ul = el("ul", "admin-list");
    r.gifts.forEach(function (g) {
      var li = el("li");
      li.appendChild(el("span", "", "Nr. " + g.n + " · " + timeText(g.at) + " · " + giftLine(g)));
      if (g.note) li.appendChild(el("span", "muted", "„" + g.note + "“"));
      var waitText = g.wait === 1 ? "wartet auf neue Spielversion" : g.wait === 2 && r.wait ? "wartet hinter Nr. " + r.wait.n : "";
      li.appendChild(el("span", waitText ? "admin-tag admin-tag-wait" : "admin-tag", g.open ? (waitText || "wartet") : "abgeholt"));
      if (g.open) {
        var right = el("span", "admin-right");
        right.appendChild(sureButton("Zurückziehen", "hub-linkbtn", async function () {
          var d = await admin("giftdel", { id: p.id, n: String(g.n) });
          if (!d.ok) { say(gmsg, errText(d), true); return; }
          say(gmsg, "Geschenk Nr. " + g.n + " zurückgezogen.");
          await drawGifts(list, p, gmsg);
        }));
        li.appendChild(right);
      }
      ul.appendChild(li);
    });
    list.appendChild(ul);
  }
  async function giftPart(holder, p, msg) {
    var gbox = el("div", "admin-ban admin-gift");
    gbox.appendChild(el("h4", "", "Geschenk senden"));
    var gmsg = el("p", "hub-msg");
    gmsg.setAttribute("role", "status"); gmsg.setAttribute("aria-live", "polite");
    var list = el("div", "admin-gifts");
    holder.appendChild(gbox);
    var cat = await loadCatalog();
    if (!tfaOn) {
      gbox.appendChild(el("p", "muted", "Geschenke gehen erst mit eingeschalteter Zwei-Faktor-Anmeldung."));
      var a0 = el("p", "hub-actions");
      a0.appendChild(button("Zur Sicherheit", "btn btn-ghost btn-small", function () { show("security"); return drawSecurity(); }));
      gbox.appendChild(a0);
    } else {
      // Währungen und Energie
      var grid = el("div", "admin-gift-cur"), cur = {};
      CUR.forEach(function (c) {
        var lab = el("label", "", c[1]);
        var inp = el("input");
        inp.type = "text"; inp.inputMode = "numeric"; inp.maxLength = 12; inp.placeholder = "0"; inp.autocomplete = "off";
        inp.addEventListener("input", preview);
        lab.appendChild(inp); grid.appendChild(lab); cur[c[0]] = inp;
      });
      gbox.appendChild(grid);
      gbox.appendChild(el("p", "muted hub-small", "Ganze Zahlen, mit Minus ziehst du etwas ab (das Spiel geht nie unter 0). Energie darf über 120 gehen."));
      // Hüter
      var chosen = [], chosenList = el("ul", "admin-list admin-chosen");
      var kRow = el("p", "admin-row");
      var sel = el("select"); sel.setAttribute("aria-label", "Hüter");
      (cat ? cat.keepers : []).forEach(function (k) {
        var op = el("option", "", keeperName(k.id) + " – " + (RARITY[k.r] || k.r)); op.value = k.id; sel.appendChild(op);
      });
      var hero = cat ? cat.hero : { level: 60, stars: 5, skill: 3 };
      var lv = el("input"); lv.type = "text"; lv.inputMode = "numeric"; lv.maxLength = 2; lv.value = "1"; lv.setAttribute("aria-label", "Stufe 1 bis " + hero.level); lv.className = "admin-short";
      var st = el("select"); st.setAttribute("aria-label", "Sterne");
      for (var s = 0; s <= hero.stars; s++) { var so = el("option", "", s + "★"); so.value = String(s); st.appendChild(so); }
      var sk = el("select"); sk.setAttribute("aria-label", "Fähigkeit");
      for (var f = 1; f <= hero.skill; f++) { var fo = el("option", "", "Fähigkeit " + f); fo.value = String(f); sk.appendChild(fo); }
      kRow.appendChild(sel); kRow.appendChild(el("span", "muted", "Stufe")); kRow.appendChild(lv); kRow.appendChild(st); kRow.appendChild(sk);
      kRow.appendChild(button("Höchstwerte", "hub-linkbtn", function () { lv.value = String(hero.level); st.value = String(hero.stars); sk.value = String(hero.skill); }));
      kRow.appendChild(button("Hüter dazu", "btn btn-ghost btn-small", function () {
        var l = Number(lv.value);
        if (!cat) { say(gmsg, "Die Hüter-Liste ist nicht geladen. Öffne den Spieler neu.", true); return; }
        if (!(l >= 1 && l <= hero.level && Math.floor(l) === l)) { say(gmsg, "Stufe 1 bis " + hero.level + ".", true); lv.focus(); return; }
        if (chosen.length >= ((cat.max && cat.max.keepers) || 10)) { say(gmsg, T.too_many_keepers, true); return; }
        chosen.push({ id: sel.value, lv: l, st: Number(st.value), sk: Number(sk.value) });
        say(gmsg, "");
        drawChosen(); preview();
      }));
      function drawChosen() {
        clear(chosenList);
        chosen.forEach(function (k, i) {
          var li = el("li", "", keeperName(k.id) + " · Stufe " + k.lv + " · " + k.st + "★ · Fähigkeit " + k.sk);
          var right = el("span", "admin-right");
          right.appendChild(button("entfernen", "hub-linkbtn", function () { chosen.splice(i, 1); drawChosen(); preview(); }));
          li.appendChild(right);
          chosenList.appendChild(li);
        });
      }
      gbox.appendChild(el("p", "admin-sub", "Hüter (höchstens 10)"));
      gbox.appendChild(kRow);
      gbox.appendChild(chosenList);
      // Nachricht, Code, Vorschau, Senden
      var note = el("input"); note.type = "text"; note.maxLength = 300; note.placeholder = "Nachricht an den Spieler (er sieht sie im Spiel)"; note.setAttribute("aria-label", "Nachricht an den Spieler");
      note.className = "admin-note";
      gbox.appendChild(note);
      var cf = codeField("Code aus der App");
      gbox.appendChild(cf.wrap);
      var pv = el("p", "admin-preview");
      gbox.appendChild(pv);
      function values() {
        var g = {}, bad = "";
        CUR.forEach(function (c) {
          var raw = cur[c[0]].value.replace(/[.\s]/g, "");
          if (!raw) return;
          if (!/^[-+−]?\d{1,9}$/.test(raw)) { bad = bad || c[1]; return; }
          g[c[0]] = Number(raw.replace("−", "-"));
        });
        g.k = chosen.slice();
        return { g: g, bad: bad };
      }
      function preview() {
        var v = values();
        pv.textContent = v.bad ? "Bei „" + v.bad + "“ steht keine ganze Zahl." : "Geht an „" + (p.name || p.id) + "“: " + giftLine(v.g);
        pv.classList.toggle("hub-bad", !!v.bad);
      }
      preview();
      var acts = el("p", "hub-actions");
      acts.appendChild(sureButton("Geschenk senden", "btn btn-gold btn-small", async function () {
        var v = values();
        if (v.bad) { say(gmsg, "Bei „" + v.bad + "“ steht keine ganze Zahl.", true); return; }
        if (giftLine(v.g) === "leer") { say(gmsg, T.empty, true); return; }
        if (!cf.get()) { say(gmsg, T.need_code, true); cf.input.focus(); return; }
        var q = { id: p.id, c: cf.get(), note: note.value.trim() };
        CUR.forEach(function (c) { if (v.g[c[0]]) q[c[0]] = String(v.g[c[0]]); });
        if (chosen.length) q.keepers = chosen.map(function (k) { return k.id + ":" + k.lv + ":" + k.st + ":" + k.sk; }).join(",");
        var r = await admin("gift", q);
        cf.input.value = "";
        if (!r.ok) { say(gmsg, errText(r), true); return; }
        CUR.forEach(function (c) { cur[c[0]].value = ""; });
        chosen.length = 0; drawChosen(); note.value = ""; preview();
        say(gmsg, "Geschenk Nr. " + r.n + " an „" + (r.name || p.name || p.id) + "“ gesendet. Das Spiel holt es ab, sobald der Spieler online im Hafen ist (ab Spielversion 26; bis dahin wartet es).");
        await drawGifts(list, p, gmsg);
      }));
      gbox.appendChild(acts);
    }
    gbox.appendChild(gmsg);
    gbox.appendChild(list);
    await drawGifts(list, p, gmsg);
  }

  // ---------------------------------------------------------------- Start
  async function openApp(note) {
    only("app");
    say(out("gate"), "");
    say(out("msg"), note || "");
    show("overview");
    await Promise.all([drawStats(), drawDownloads().catch(function () { say(out("dl-msg"), "Die Download-Zahlen von GitHub sind gerade nicht abrufbar.", true); }),
      admin("me").then(function (m) { tfaOn = !!(m && m.ok && m.tfa); })]);
  }
  async function start() {
    var gate = out("gate");
    if (!PROJECT) { say(gate, "Die Online-Funktionen der Webseite sind gerade ausgeschaltet."); return; }
    if (!load()) { showLogin(""); return; }
    say(gate, "Anmeldung wird geprüft …");
    var r;
    try { r = await admin("me"); }
    catch (e) {
      if (e && (e.kind === "signin" || e.kind === "quiet")) { if (e.kind === "signin") showLogin(""); return; }
      say(gate, reason(e), true); showLogin(""); return;
    }
    if (!r.ok) { showLogin(""); return; }
    if (r.must) { showSetPw(true, keptPw); return; }
    tfaOn = !!r.tfa;
    await openApp();
  }
  // ---------------------------------------------------------------- Schnittstelle für den Reiter DreamGuard
  // Claude 2026-12-07 (Absprache mit der Sitzung Endspiel/Mauern): dreamguard.js (deren Datei) ruft den Server nur
  // hierüber auf – dieselbe Anmeldung, kein eigener Zugriff auf Token oder Speicher. GuardAdmin ganz, von HubAdmin nur
  // die Sperren; Anmelden, Passwort, 2FA und Geschenke gehen hier nicht. Abgelaufene Anmeldung: Anmeldebildschirm.
  // Seit 2026-12-13 auch der Reiter Shop (shopadmin.js der Sitzung Echtgeld-Shop): von ShopAdmin nur die zwei
  // Lese-Aktionen Übersicht und Spieler.
  var API_HUB = ["ban", "unban", "bans"];
  var API_SHOP = ["sover", "splayer"];
  window.dkAdminApi = Object.freeze({
    call: function (script, action, params) {
      if (typeof action !== "string" || !(script === "GuardAdmin" || (script === "HubAdmin" && API_HUB.indexOf(action) >= 0)
          || (script === "ShopAdmin" && API_SHOP.indexOf(action) >= 0)))
        return Promise.reject(new AError("script"));
      return call(script, action, params, false).catch(function (e) {
        if (e && e.kind === "signin") showLogin("Die Anmeldung ist abgelaufen. Bitte melde dich neu an.");
        throw e;
      });
    },
    errText: function (o) { return errText(o && typeof o === "object" ? o : {}); },
    reason: function (e) { return reason(e); }
  });

  var tabs = root.querySelectorAll("[data-tab]");
  for (var i = 0; i < tabs.length; i++) (function (b) {
    b.addEventListener("click", function () {
      var v = b.getAttribute("data-tab");
      show(v);
      say(out("msg"), "");
      guard(function () {
        if (v === "overview") return Promise.all([drawStats(), drawDownloads()]);
        if (v === "players") return drawPlayers();
        if (v === "bans") return drawBans();
        if (v === "forum") { fThread = ""; fBoard = ""; return drawForum(); }
        if (v === "log") return drawLog();
        if (v === "security") return drawSecurity();
        if (v === "guard") return window.dkGuard && typeof window.dkGuard.open === "function" ? window.dkGuard.open() : undefined;
        if (v === "shop") return window.dkShop && typeof window.dkShop.open === "function" ? window.dkShop.open() : undefined;
      });
    });
  })(tabs[i]);
  var fl = root.querySelectorAll("[data-from]");
  for (var k = 0; k < fl.length; k++) (function (b) {
    b.addEventListener("click", function () {
      plFrom = b.getAttribute("data-from"); plPage = 0;
      for (var j = 0; j < fl.length; j++) fl[j].setAttribute("aria-pressed", fl[j] === b ? "true" : "false");
      guard(drawPlayers);
    });
  })(fl[k]);
  var find = root.querySelector('[data-form="find"]');
  if (find) find.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var name = find.querySelector("input").value.trim();
    if (!name) return;
    guard(function () { return openPlayer({ name: name }); });
  });
  guard(start);
})();
