// DreamKeepers – Verwaltung (Admin-Panel) auf dreamkeepers.de. Claude 2026-12-07, Auftrag des Users: ein Panel nur für
// ihn – Spielerzahlen, Downloads, Konten ansehen und sperren, Forum bearbeiten.
// Zugang (User 2026-12-07: ohne Spielkonto, mit seiner E-Mail; erst ein Einmal-Passwort, beim ersten Anmelden legt er
// sein eigenes Passwort fest): E-Mail und Passwort. Erst beim Absenden des Anmeldeformulars legt die Seite eine eigene,
// anonyme Browser-Anmeldung bei Unity an (lokaler Speicher, Schlüssel dk_admin_session_v1, getrennt von „Mein Konto“ und
// Forum) und meldet sie mit E-Mail und Passwort beim Server-Skript HubAdmin an. Der Server prüft jede Anfrage; diese
// Seite ist nur die Anzeige. E-Mail und Passwort speichert die Seite nicht.
// Downloads: die öffentlichen Zahlen der GitHub-Releases (api.github.com, ohne Anmeldung, ohne Daten von dir).
// Alles, was vom Server kommt, landet nur als Text in der Seite (textContent), nie als HTML.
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
    db: "Der Server hat einen Fehler gemeldet. Versuche es gleich noch einmal."
  };
  function errText(r, field) {
    if (!r) return T.server;
    if (r.error === "locked") return "Zu viele falsche Versuche. Die Anmeldung ist für " + Math.max(1, Math.ceil((Number(r.wait) || 60) / 60)) + " Minuten gesperrt.";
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
  async function admin(action, params, create) {
    var args = Object.assign({}, params || {});
    delete args.action;
    for (var i = 0; ; i++) {
      if (!token || Date.now() > tokenUntil) await signIn(!!create);
      try {
        var r = await http("POST", CODE + "/v1/projects/" + encodeURIComponent(PROJECT) + "/scripts/HubAdmin",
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
    if (!mail.value.trim() || !pw.value) { say(out("login-msg"), "Bitte E-Mail und Passwort eingeben.", true); return; }
    guard(async function () {
      say(out("login-msg"), "Anmeldung wird geprüft …");
      var r = await admin("login", { email: mail.value.trim(), pw: pw.value }, true);
      if (!r.ok) { say(out("login-msg"), errText(r), true); pw.value = ""; return; }
      var given = pw.value;
      pw.value = "";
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
    var acts = el("p", "hub-actions");
    acts.appendChild(button("Sperren", "btn btn-gold btn-small", async function () {
      var b = await admin("ban", { id: p.id, scope: scope.value, days: days.value, why: why.value });
      if (!b.ok) { say(msg, errText(b), true); return; }
      say(msg, "Gesperrt " + untilText(b.until) + ".");
      await openPlayer({ id: p.id });
    }));
    acts.appendChild(button("Sperre aufheben", "btn btn-ghost btn-small", async function () {
      var b = await admin("unban", { id: p.id, scope: scope.value });
      if (!b.ok) { say(msg, errText(b), true); return; }
      say(msg, "Sperre aufgehoben.");
      await openPlayer({ id: p.id });
    }));
    form.appendChild(acts);
    form.appendChild(el("p", "muted hub-small", "Forum-Sperre: kann nicht mehr schreiben (eigene Beiträge löschen geht). Riss-Sperre: fehlt in den Riss-Ranglisten, bekommt keine Riss-Belohnungen und keine Freundes-Hilfe. Der Spielstand bleibt in beiden Fällen erhalten; das Spiel selbst lässt sich ohne neue Spielversion nicht sperren."));
    holder.appendChild(form);
    holder.scrollIntoView({ block: "start" });
  }
  function toPlayer(id) { show("players"); return openPlayer({ id: id }); }

  async function drawBans() {
    var r = await admin("bans");
    var holder = out("ban-list"); clear(holder);
    if (!r.ok) { say(out("ban-msg"), errText(r), true); return; }
    [["forum", "Forum", r.forum], ["rift", "Riss-Ranglisten", r.rift]].forEach(function (part) {
      holder.appendChild(el("h3", "", part[1] + " (" + part[2].length + ")"));
      if (!part[2].length) { holder.appendChild(el("p", "muted", "Niemand gesperrt.")); return; }
      var ul = el("ul", "admin-list");
      part[2].forEach(function (b) {
        var li = el("li");
        li.appendChild(button(b.name || b.id.slice(0, 8) + "…", "hub-linkbtn", function () { return toPlayer(b.id); }));
        li.appendChild(el("span", "muted", " " + untilText(b.until) + (b.why ? " – " + b.why : "")));
        li.appendChild(button("aufheben", "hub-linkbtn admin-right", async function () {
          var u = await admin("unban", { id: b.id, scope: part[0] });
          if (!u.ok) { say(out("ban-msg"), errText(u), true); return; }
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
      else if (e.act === "lock") text = "Anmeldung 15 Minuten gesperrt" + (e.why ? " (" + e.why + ")" : "");
      else if (e.act === "forum") text = "Forum: „" + (e.who || "?") + "“ " + (FORUM[e.scope] || e.scope) + (e.why ? " (" + e.why + ")" : "");
      else text = (e.who || "?") + " " + (NAMES[e.act] || e.act) +
        (e.act === "ban" ? " (" + (SC[e.scope] || e.scope) + ", " + (e.days ? e.days + " Tage" : "bis aufgehoben") + ")" : e.act === "unban" ? " (" + (SC[e.scope] || e.scope) + ")" : "") +
        (e.why ? " – " + e.why : "");
      ul.appendChild(el("li", "", timeText(e.at) + " – " + text));
    });
    holder.appendChild(ul);
  }

  // ---------------------------------------------------------------- Start
  async function openApp(note) {
    only("app");
    say(out("gate"), "");
    say(out("msg"), note || "");
    show("overview");
    await Promise.all([drawStats(), drawDownloads().catch(function () { say(out("dl-msg"), "Die Download-Zahlen von GitHub sind gerade nicht abrufbar.", true); })]);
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
    await openApp();
  }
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
