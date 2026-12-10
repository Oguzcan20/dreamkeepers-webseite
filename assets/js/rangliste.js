// DreamKeepers – die Riss-Rangliste auf dreamkeepers.de (Community Hub, Stufe 2).
// Zeigt die besten Plätze der laufenden Woche, der laufenden Saison und der letzten Woche. Wer diese Seite unter
// „Mein Konto“ mit seinem Spielkonto verbunden hat, sieht auch seinen eigenen Platz: dieselbe Anmeldung im Browser
// wie dort (lokaler Speicher, Schlüssel dk_hub_session_v1). Die Seite spricht erst nach einem Klick auf „Rangliste
// laden“ (oder mit einer schon bestehenden Anmeldung aus „Mein Konto“ oder dem Forum) mit den Online-Diensten des
// Spiels (Unity Gaming Services), und nur mit dem Skript HubRift, das nur liest.
// Alles, was vom Server kommt, landet nur als Text in der Seite (textContent), nie als HTML.
(function () {
  "use strict";
  var root = document.getElementById("rangliste");
  if (!root) return;

  // ---------------------------------------------------------------- Einstellungen
  var cfg = window.DK_HUB || {};
  var PROJECT = typeof cfg.projectId === "string" ? cfg.projectId.trim() : "";   // leer = Rangliste ist aus
  var ENV = typeof cfg.environment === "string" ? cfg.environment.trim() : "";
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var AUTH = LOCAL && typeof cfg.authBase === "string" && cfg.authBase ? cfg.authBase : "https://player-auth.services.api.unity.com";
  var CODE = LOCAL && typeof cfg.codeBase === "string" && cfg.codeBase ? cfg.codeBase : "https://cloud-code.services.api.unity.com";
  var KEY = "dk_hub_session_v1", OK_KEY = "dk_rangliste_ok";
  var TIMEOUT_MS = 15000;
  // Claude 2026-12-11 (Sitzung Webseite, User „a“: englische Fassung der Rangliste): dieselbe Datei für rangliste.html
  // und en/rangliste.html; die Sprache kommt aus <html lang>. Die deutsche Seite bleibt, wie sie war.
  var EN = String(document.documentElement.getAttribute("lang") || "").toLowerCase().slice(0, 2) === "en";
  function L(de, en) { return EN ? en : de; }
  // Wochenwechsel montags 00:00 UTC; die Saison wechselt am 1. Januar, April, Juli und Oktober um 00:00 UTC
  // (wie die Ranglisten im Spiel, Dateien rift_weekly_dmg.lb und rift_season_dmg.lb).
  var TABS = [
    { id: "woche", board: "week", name: L("Diese Woche", "This week") },
    { id: "saison", board: "season", name: L("Saison", "Season") },
    { id: "letzte", board: "lastweek", name: L("Letzte Woche", "Last week") }
  ];
  var tabOf = function (id) { for (var i = 0; i < TABS.length; i++) if (TABS[i].id === id) return TABS[i]; return TABS[0]; };

  var T = {
    busy: L("Der Server ist gerade beschäftigt. Versuch es gleich noch einmal.",
      "The server is busy right now. Try again in a moment."),
    net: L("Keine Verbindung zu den Online-Diensten des Spiels. Prüfe dein Internet und versuch es noch einmal.",
      "No connection to the online services of the game. Check your internet and try again."),
    many: L("Zu viele Anfragen. Warte einen Moment und versuch es noch einmal.",
      "Too many requests. Wait a moment and try again."),
    storage: L("Dein Browser erlaubt dieser Seite keinen Speicher. Ohne ihn kann die Rangliste nicht geladen werden.",
      "Your browser allows this page no storage. Without it, the leaderboard cannot be loaded."),
    server: L("Die Online-Dienste des Spiels antworten gerade nicht richtig. Versuch es später noch einmal.",
      "The online services of the game are not answering properly right now. Try again later."),
    framed: L("Die Rangliste funktioniert nur, wenn du diese Seite direkt öffnest.",
      "The leaderboard only works when you open this page directly."),
    gone: L("Die Anmeldung in diesem Browser gilt nicht mehr. Lade die Seite neu.",
      "The sign-in in this browser is no longer valid. Reload the page.")
  };

  // ---------------------------------------------------------------- kleine Helfer
  var views = {};
  root.querySelectorAll("[data-view]").forEach(function (v) { views[v.getAttribute("data-view")] = v; });
  function out(name) { return root.querySelector('[data-out="' + name + '"]'); }
  function show(name, focus) {
    Object.keys(views).forEach(function (k) { views[k].hidden = k !== name; });
    root.setAttribute("data-state", name);
    if (focus) { var h = views[name].querySelector("h2"); if (h) h.focus(); }
  }
  function say(name, text, bad) {
    var m = out(name);
    if (!m) return;
    m.textContent = text || "";
    m.classList.toggle("hub-bad", !!bad && !!text);
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function link(text, href) { var a = el("a", "", text); a.href = href; return a; }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }
  function nf(n) { n = Math.floor(Number(n) || 0); return n.toLocaleString(L("de-DE", "en-GB")); }
  function two(n) { return (n < 10 ? "0" : "") + n; }
  var DAYS = EN ? ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    : ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  var MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function day(d) {
    return EN ? d.getDate() + " " + MONTHS_EN[d.getMonth()] + " " + d.getFullYear()
      : two(d.getDate()) + "." + two(d.getMonth() + 1) + "." + d.getFullYear();
  }
  function at(d) { return DAYS[d.getDay()] + ", " + day(d) + ", " + two(d.getHours()) + ":" + two(d.getMinutes()) + L(" Uhr", ""); }
  function left(ms) {
    var m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
    if (EN) {
      if (d > 0) return d + (d === 1 ? " day" : " days") + (h > 0 ? " and " + h + (h === 1 ? " hour" : " hours") : "") + " left";
      if (h > 0) return h + (h === 1 ? " hour" : " hours") + (mi > 0 ? " and " + mi + " min." : "") + " left";
      return mi > 0 ? mi + " min. left" : "any moment now";
    }
    if (d > 0) return "noch " + d + (d === 1 ? " Tag" : " Tage") + (h > 0 ? " und " + h + (h === 1 ? " Stunde" : " Stunden") : "");
    if (h > 0) return "noch " + h + (h === 1 ? " Stunde" : " Stunden") + (mi > 0 ? " und " + mi + " Min." : "");
    return mi > 0 ? "noch " + mi + " Min." : "gleich";
  }
  // Ende der laufenden Woche: der nächste Montag 00:00 UTC
  function weekEnd(now) {
    var d = new Date(now), dow = d.getUTCDay();
    var add = ((8 - dow) % 7) || 7;
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + add));
  }
  // Ende der laufenden Saison: der nächste 1. Januar, April, Juli oder Oktober 00:00 UTC
  function seasonEnd(now) {
    var d = new Date(now), q = Math.floor(d.getUTCMonth() / 3) + 1;
    return new Date(Date.UTC(d.getUTCFullYear(), q * 3, 1));
  }

  // Nur eine Aktion zur selben Zeit.
  var working = false;
  function guard(fn) {
    if (working) return;
    working = true;
    root.classList.add("hub-working");
    Promise.resolve().then(fn).catch(function () { /* jede Aktion meldet ihre Fehler selbst */ }).then(function () {
      working = false;
      root.classList.remove("hub-working");
    });
  }

  // ---------------------------------------------------------------- Speicher
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || "null");
      return s && typeof s.pid === "string" && s.pid && typeof s.st === "string" && s.st ? { pid: s.pid, st: s.st } : null;
    } catch (e) { return null; }
  }
  function store(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return load() !== null; } catch (e) { return false; } }
  function okGiven() { try { return localStorage.getItem(OK_KEY) === "1"; } catch (e) { return false; } }
  function giveOk() { try { localStorage.setItem(OK_KEY, "1"); return okGiven(); } catch (e) { return false; } }

  // ---------------------------------------------------------------- Anfragen (wie in „Mein Konto“ und im Forum)
  function FError(kind, status) { this.kind = kind; this.status = status || 0; }
  function reason(e) {
    if (e && e.kind === "net") return T.net;
    if (e && e.kind === "http" && e.status === 429) return T.many;
    if (e && e.kind === "storage") return T.storage;
    if (e && e.kind === "gone") return T.gone;
    return T.server;
  }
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
    } catch (e) { throw new FError("net"); } finally { if (timer) clearTimeout(timer); }
    if (!res.ok) throw new FError("http", res.status);
    if (res.status === 204) return null;
    var text = await res.text();
    if (!text) return null;
    try { return JSON.parse(text); } catch (e) { throw new FError("shape"); }
  }
  var token = "", tokenUntil = 0;
  function accept(r, oldSt) {
    if (!r || typeof r.idToken !== "string" || !r.idToken || typeof r.userId !== "string" || !r.userId) throw new FError("shape");
    var st = typeof r.sessionToken === "string" && r.sessionToken ? r.sessionToken : oldSt;
    if (!st) throw new FError("shape");
    if (!store({ pid: r.userId, st: st })) throw new FError("storage");
    var secs = Number(r.expiresIn);
    if (!(secs > 0)) secs = 300;
    token = r.idToken;
    tokenUntil = Date.now() + Math.max(30, secs - 60) * 1000;
  }
  function bySession(st) { return http("POST", AUTH + "/v1/authentication/session-token", { sessionToken: st }, { project: true }); }
  var bad = function (e) { return e.kind === "http" && (e.status === 400 || e.status === 401 || e.status === 404); };
  async function signIn() {
    var s = load();
    if (s) {
      try { accept(await bySession(s.st), s.st); return; }
      catch (e) {
        if (!bad(e)) throw e;
        var again = load();      // ein anderes Fenster hat inzwischen neu angemeldet
        if (again && again.st !== s.st) {
          try { accept(await bySession(again.st), again.st); return; }
          catch (e2) { if (!bad(e2)) throw e2; }
        }
        try { localStorage.removeItem(KEY); } catch (e3) { /* nichts gespeichert */ }
      }
    }
    if (!okGiven()) throw new FError("gone");
    accept(await http("POST", AUTH + "/v1/authentication/anonymous", {}, { project: true }), "");
  }
  // Ruft das Skript HubRift auf. Mehr kennt diese Seite nicht.
  async function rift(board) {
    for (var i = 0; ; i++) {
      if (!token || Date.now() > tokenUntil) await signIn();
      try {
        var r = await http("POST", CODE + "/v1/projects/" + encodeURIComponent(PROJECT) + "/scripts/HubRift",
          { params: { board: board } }, { bearer: token });
        if (!r || !r.output || typeof r.output !== "object") throw new FError("shape");
        return r.output;
      } catch (e) {
        if (i === 0 && e.kind === "http" && e.status === 401) { token = ""; continue; }   // Anmeldung abgelaufen: einmal neu
        throw e;
      }
    }
  }

  // ---------------------------------------------------------------- Ansicht
  function current() { return tabOf((location.hash || "").replace(/^#/, "")); }
  function drawTabs(tab) {
    root.querySelectorAll("[data-tab]").forEach(function (a) {
      var on = a.getAttribute("data-tab") === tab.id;
      a.classList.toggle("rang-tab-on", on);
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  }
  function drawPeriod(tab, r) {
    var p = clear(out("period")), now = Date.now();
    if (tab.board === "week") {
      var we = weekEnd(now);
      p.appendChild(document.createTextNode(L("Die Woche endet " + at(we) + " (" + left(we - now) + "). Danach beginnt eine neue Woche bei null.",
        "The week ends " + at(we) + " (" + left(we - now) + "). Then a new week starts at zero.")));
    } else if (tab.board === "season") {
      var se = seasonEnd(now);
      p.appendChild(document.createTextNode(L("Die Saison endet " + at(se) + " (" + left(se - now) + ").",
        "The season ends " + at(se) + " (" + left(se - now) + ").")));
    } else if (r && r.start && r.end) {
      var a = new Date(Date.parse(r.start)), b = new Date(Date.parse(r.end) - 1);
      p.appendChild(document.createTextNode(L("Abgeschlossene Woche vom " + day(a) + " bis " + day(b) + ".",
        "Finished week from " + day(a) + " to " + day(b) + ".")));
    }
  }
  function drawMine(tab, r) {
    var m = clear(out("mine"));
    if (!r.linked) {
      m.appendChild(document.createTextNode(L("Deinen eigenen Platz siehst du hier, wenn du die Seite mit deinem Spielkonto verbindest: ",
        "You see your own place here when you connect the page with your game account: ")));
      m.appendChild(link(L("im Spieler-Portal", "in the player portal"), "portal.html"));
      m.appendChild(document.createTextNode(L(". Im Spiel steht er unter „Der Riss“.", ". In the game it is under “The Rift”.")));
      return;
    }
    if (!r.mine) {
      m.appendChild(document.createTextNode(tab.board === "lastweek" ? L("Du warst letzte Woche nicht unter den ersten Plätzen.", "You were not among the top places last week.")
        : tab.board === "season" ? L("Du hast in dieser Saison noch keinen Schaden im Riss gemacht.", "You have not dealt any damage in the Rift this season yet.")
        : L("Du hast diese Woche noch keinen Schaden im Riss gemacht.", "You have not dealt any damage in the Rift this week yet.")));
      return;
    }
    m.appendChild(document.createTextNode(L("Dein Platz: ", "Your place: ")));
    m.appendChild(el("strong", "", nf(r.mine.rank) + "."));
    m.appendChild(document.createTextNode(" · " + nf(r.mine.score) + L(" Schaden · ", " damage · ")));
    m.appendChild(el("span", "", r.mine.name));
  }
  function drawList(r) {
    var list = clear(out("list"));
    (Array.isArray(r.top) ? r.top : []).forEach(function (x) {
      var li = el("li", "rang-row" + (x.me ? " rang-me" : "") + (x.rank <= 3 ? " rang-top" + x.rank : ""));
      li.appendChild(el("span", "rang-place", nf(x.rank) + "."));
      li.appendChild(el("span", "rang-name", String(x.name || "")));
      li.appendChild(el("span", "rang-score", nf(x.score)));
      if (x.me) li.appendChild(el("span", "rang-you", L("du", "you")));
      list.appendChild(li);
    });
    var empty = out("empty");
    empty.hidden = list.children.length > 0;
    empty.textContent = r.none ? L("Es gibt noch keine abgeschlossene Woche.", "There is no finished week yet.")
      : L("Noch niemand auf der Liste. Der erste Versuch im Riss bringt dich nach oben.", "Nobody on the list yet. Your first attempt in the Rift puts you on top.");
    out("total").textContent = r.total > 0 ? (r.total === 1 ? L("1 Spieler auf der Liste", "1 player on the list")
      : nf(r.total) + L(" Spieler auf der Liste", " players on the list")) : "";
  }
  async function draw(focus) {
    var tab = current();
    drawTabs(tab);
    show("load", false);
    var r;
    try { r = await rift(tab.board); }
    catch (e) {
      if (e && e.kind === "gone") { show("intro", false); return; }
      say("fail-msg", reason(e), true); show("fail", false); return;
    }
    if (!r || r.ok !== true) { say("fail-msg", T.server, true); show("fail", false); return; }
    out("board-title").textContent = tab.name;
    drawPeriod(tab, r);
    drawList(r);
    drawMine(tab, r);
    show("board", focus);
  }
  async function start(focus) {
    var retry = out("fail-retry");
    if (retry) retry.hidden = false;
    if (window.top !== window.self) { if (retry) retry.hidden = true; say("fail-msg", T.framed, true); show("fail", false); return; }
    if (!PROJECT) { show("off", false); return; }
    if (!load() && !okGiven()) { show("intro", false); return; }
    await draw(focus);
  }
  root.addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("[data-act]") : null;
    if (!b || !root.contains(b)) return;
    var act = b.getAttribute("data-act");
    if (act === "open") guard(async function () {
      try { localStorage.setItem(KEY + "_probe", "1"); localStorage.removeItem(KEY + "_probe"); }
      catch (e) { say("intro-msg", T.storage, true); return; }
      if (!giveOk()) { say("intro-msg", T.storage, true); return; }
      await start(true);
    });
    if (act === "retry") guard(function () { return start(true); });
    if (act === "reload") guard(function () { return draw(false); });
  });
  window.addEventListener("hashchange", function () { if (PROJECT && (load() || okGiven())) guard(function () { return draw(true); }); else drawTabs(current()); });
  window.addEventListener("storage", function (e) { if (e.key === KEY && !e.newValue) token = ""; });
  drawTabs(current());
  guard(function () { return start(false); });
})();
