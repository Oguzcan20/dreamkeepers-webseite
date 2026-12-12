// DreamKeepers – das Forum auf dreamkeepers.de (Community Hub, Stufe 3).
// Lesen kann jeder. Schreiben kann, wer diese Seite unter „Mein Konto“ mit seinem Spielkonto verbunden hat: dieselbe
// Anmeldung im Browser wie dort (lokaler Speicher, Schlüssel dk_hub_session_v1). Der Name im Forum ist der
// Spielername. Die Seite spricht erst nach einem Klick auf „Forum öffnen“ (oder mit einer schon bestehenden
// Anmeldung aus „Mein Konto“) mit den Online-Diensten des Spiels (Unity Gaming Services).
// Alles, was vom Server kommt, landet nur als Text in der Seite (textContent), nie als HTML.
(function () {
  "use strict";
  var root = document.getElementById("forum");
  if (!root) return;

  // ---------------------------------------------------------------- Einstellungen
  var cfg = window.DK_HUB || {};
  var PROJECT = typeof cfg.projectId === "string" ? cfg.projectId.trim() : "";   // leer = Forum ist aus
  var ENV = typeof cfg.environment === "string" ? cfg.environment.trim() : "";
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var AUTH = LOCAL && typeof cfg.authBase === "string" && cfg.authBase ? cfg.authBase : "https://player-auth.services.api.unity.com";
  var CODE = LOCAL && typeof cfg.codeBase === "string" && cfg.codeBase ? cfg.codeBase : "https://cloud-code.services.api.unity.com";
  var KEY = "dk_hub_session_v1", OK_KEY = "dk_forum_ok", SEEN_KEY = "dk_forum_seen";
  var TIMEOUT_MS = 15000, TITLE_MAX = 80, TEXT_MAX = 2000, PER_PAGE = 20;

  var BOARDS = [
    { id: "news", ico: "📣", name: "Ankündigungen", desc: "Neuigkeiten zum Spiel und zum Forum. Neue Themen legt hier nur die Moderation an, antworten kann jeder." },
    { id: "allgemein", ico: "💬", name: "Allgemeines", desc: "Alles rund um DreamKeepers, was sonst nirgends hinpasst." },
    { id: "hilfe", ico: "❓", name: "Fragen und Hilfe", desc: "Du kommst an einer Stelle nicht weiter oder verstehst eine Regel nicht? Frag hier." },
    { id: "teams", ico: "🏆", name: "Teams und Strategie", desc: "Zeig dein Team, deine Sammlung oder deinen besten Versuch im Riss." },
    { id: "ideen", ico: "💡", name: "Ideen und Wünsche", desc: "Vorschläge für das Spiel und für diese Webseite." },
    { id: "fehler", ico: "🐞", name: "Fehler melden", desc: "Etwas funktioniert nicht? Schreib die Version, was du getan hast und was dann passiert ist." }
  ];
  var boardOf = function (id) { for (var i = 0; i < BOARDS.length; i++) if (BOARDS[i].id === id) return BOARDS[i]; return null; };

  var T = {
    busy: "Der Server ist gerade beschäftigt. Versuch es gleich noch einmal.",
    net: "Keine Verbindung zu den Online-Diensten des Spiels. Prüfe dein Internet und versuch es noch einmal.",
    many: "Zu viele Anfragen. Warte einen Moment und versuch es noch einmal.",
    storage: "Dein Browser erlaubt dieser Seite keinen Speicher. Ohne ihn kann das Forum nicht geladen werden.",
    server: "Die Online-Dienste des Spiels antworten gerade nicht richtig. Versuch es später noch einmal.",
    framed: "Das Forum funktioniert nur, wenn du diese Seite direkt öffnest.",
    gone: "Die Anmeldung in diesem Browser gilt nicht mehr. Lade die Seite neu.",
    loading: "Lade …",
    sending: "Sende …"
  };
  var ERR = {
    not_linked: "Zum Schreiben verbinde diese Seite zuerst mit deinem Spielkonto (Spieler-Portal, „Mein Konto“).",
    no_name: "Dein Spielkonto hat noch keinen Spielernamen. Wähle im Spiel einen Namen, dann kannst du schreiben.",
    no_board: "Diesen Bereich gibt es nicht.",
    no_thread: "Dieses Thema gibt es nicht oder nicht mehr.",
    no_post: "Diesen Beitrag gibt es nicht mehr.",
    mods_only: "In diesem Bereich legt nur die Moderation neue Themen an. Antworten kannst du trotzdem.",
    words: "Dein Text enthält ein Wort, das im Forum nicht erlaubt ist.",
    repeat: "Bitte nicht dasselbe Zeichen so oft hintereinander.",
    day_limit: "Für heute hast du genug geschrieben. Morgen geht es weiter.",
    same_text: "Diesen Text hast du gerade schon geschrieben.",
    locked: "Dieses Thema ist geschlossen.",
    full: "Dieses Thema ist voll. Starte gern ein neues.",
    not_yours: "Das ist nicht dein Beitrag.",
    too_late: "Bearbeiten geht nur in der ersten Stunde nach dem Schreiben.",
    not_own: "Eigene Beiträge kannst du nicht melden.",
    wrong_key: "Der Schlüssel stimmt nicht.",
    blocked: "Zu viele falsche Versuche. Versuch es in einer Stunde noch einmal.",
    not_mod: "Das darf nur die Moderation.",
    not_self: "Dich selbst kannst du nicht sperren.",
    busy: T.busy, db: T.server, bad_action: T.server, bad_op: T.server
  };
  function errText(r) {
    if (!r) return T.server;
    var e = r.error;
    if (e === "too_short") return r.field === "title" ? "Der Titel ist zu kurz (mindestens 4 Zeichen)." : "Der Text ist zu kurz.";
    if (e === "too_long") return r.field === "title" ? "Der Titel ist zu lang (höchstens 80 Zeichen)." : "Der Text ist zu lang (höchstens 2.000 Zeichen).";
    if (e === "slow") return "Nicht so schnell: Warte noch " + Math.max(1, Math.floor(Number(r.wait) || 1)) + " Sekunden.";
    if (e === "banned") return r.until && r.until !== "always" ? "Du bist im Forum gesperrt bis " + when(Date.parse(r.until)) + "." : "Du bist im Forum gesperrt.";
    if (e === "wrong_key" && typeof r.left === "number") return ERR.wrong_key + " Noch " + r.left + " Versuche in dieser Stunde.";
    return ERR[e] || T.server;
  }

  // ---------------------------------------------------------------- kleine Helfer
  var views = {};
  root.querySelectorAll("[data-view]").forEach(function (v) { views[v.getAttribute("data-view")] = v; });
  function out(name) { return root.querySelector('[data-out="' + name + '"]'); }
  function box(name) { return root.querySelector('[data-box="' + name + '"]'); }
  function show(name, focus) {
    Object.keys(views).forEach(function (k) { views[k].hidden = k !== name; });
    root.setAttribute("data-state", name);
    box("bar").hidden = !(name === "boards" || name === "board" || name === "thread" || name === "new" || name === "mod");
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
  function button(text, cls, fn) {
    var b = el("button", cls || "btn btn-ghost btn-small", text);
    b.type = "button";
    b.addEventListener("click", function () { guard(fn); });
    return b;
  }
  function link(text, href, cls) { var a = el("a", cls || "", text); a.href = href; return a; }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }
  // Tastatur (2026-12-12): schließt sich ein Kästchen (Nachfrage, Bearbeiten, Melden), geht der Fokus zurück
  // auf den Knopf, der es geöffnet hat, statt verloren an den Seitenanfang.
  function backTo(node) { if (node && node.focus && document.contains(node)) node.focus(); }
  function nf(n) { n = Math.floor(Number(n) || 0); return n.toLocaleString("de-DE"); }
  function two(n) { return (n < 10 ? "0" : "") + n; }
  function when(ms) {
    ms = Number(ms) || 0;
    if (!ms) return "";
    var d = new Date(ms), now = new Date(), diff = (now - d) / 1000;
    var hm = two(d.getHours()) + ":" + two(d.getMinutes());
    if (diff < 60) return "gerade eben";
    if (diff < 3600) return "vor " + Math.floor(diff / 60) + " Min.";
    var y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === now.toDateString()) return "heute, " + hm;
    if (d.toDateString() === y.toDateString()) return "gestern, " + hm;
    return two(d.getDate()) + "." + two(d.getMonth() + 1) + "." + d.getFullYear() + ", " + hm;
  }
  function posts(n) { n = Math.floor(Number(n) || 0); return n === 1 ? "1 Beitrag" : nf(n) + " Beiträge"; }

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
  function seenAll() { try { var s = JSON.parse(localStorage.getItem(SEEN_KEY) || "{}"); return s && typeof s === "object" ? s : {}; } catch (e) { return {}; } }
  function markSeen(t, l) {
    try {
      var s = seenAll();
      s[t] = Number(l) || 0;
      var keys = Object.keys(s);
      if (keys.length > 400) keys.sort(function (a, b) { return s[a] - s[b]; }).slice(0, keys.length - 400).forEach(function (k) { delete s[k]; });
      localStorage.setItem(SEEN_KEY, JSON.stringify(s));
    } catch (e) { /* ohne Speicher keine Markierung */ }
  }

  // ---------------------------------------------------------------- Anfragen (wie in „Mein Konto“)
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
  // Ruft eines der zwei Forum-Skripte auf. Mehr kennt diese Seite nicht.
  async function run(script, params) {
    for (var i = 0; ; i++) {
      if (!token || Date.now() > tokenUntil) await signIn();
      try {
        var r = await http("POST", CODE + "/v1/projects/" + encodeURIComponent(PROJECT) + "/scripts/" + script,
          { params: params || {} }, { bearer: token });
        if (!r || !r.output || typeof r.output !== "object") throw new FError("shape");
        return r.output;
      } catch (e) {
        if (i === 0 && e.kind === "http" && e.status === 401) { token = ""; continue; }   // Anmeldung abgelaufen: einmal neu
        throw e;
      }
    }
  }
  var read = function (action, p) { return run("ForumRead", Object.assign({ action: action }, p || {})); };
  var post = function (action, p) { return run("ForumPost", Object.assign({ action: action }, p || {})); };

  // ---------------------------------------------------------------- wer liest
  var me = { state: "none", name: "", mod: false, ban: "" };
  async function loadMe() {
    var r = await read("me");
    me = r && r.ok ? { state: r.state || "none", name: r.name || "", mod: !!r.mod, ban: r.ban || "" } : { state: "none", name: "", mod: false, ban: "" };
    drawWho();
  }
  var canWrite = function () { return me.state === "active" && !!me.name && !me.ban; };
  function drawWho() {
    var w = clear(out("who"));
    if (me.state === "active" && me.name) {
      w.appendChild(document.createTextNode("Angemeldet als "));
      w.appendChild(el("strong", "", me.name));
      if (me.mod) { w.appendChild(document.createTextNode(" · ")); w.appendChild(link("Moderation", "#mod")); }
      if (me.ban) w.appendChild(el("span", "forum-flag forum-flag-bad", me.ban === "always" ? "gesperrt" : "gesperrt bis " + when(Date.parse(me.ban))));
    } else if (me.state === "active") {
      w.appendChild(document.createTextNode("Verbunden, aber ohne Spielernamen. Wähle im Spiel einen Namen, dann kannst du schreiben."));
    } else if (me.state === "claimed") {
      w.appendChild(document.createTextNode("Fast verbunden: Bestätige die Verbindung im Spiel. "));
      w.appendChild(link("Zum Spieler-Portal", "portal.html"));
    } else {
      w.appendChild(document.createTextNode("Du liest als Gast. Zum Schreiben "));
      w.appendChild(link("verbinde die Seite mit deinem Spielkonto", "portal.html"));
      w.appendChild(document.createTextNode("."));
    }
  }
  function writeHint(node) {
    clear(node);
    if (me.state === "active" && !me.name) node.appendChild(document.createTextNode("Wähle im Spiel einen Spielernamen, dann kannst du hier schreiben."));
    else if (me.ban) node.appendChild(document.createTextNode(me.ban === "always" ? "Du bist im Forum gesperrt." : "Du bist im Forum gesperrt bis " + when(Date.parse(me.ban)) + "."));
    else {
      node.appendChild(document.createTextNode("Zum Mitschreiben "));
      node.appendChild(link("verbinde diese Seite mit deinem Spielkonto", "portal.html"));
      node.appendChild(document.createTextNode(": im Spiel unter Einstellungen → „Community“ einen Code erzeugen und im Spieler-Portal eingeben. Kein Passwort, keine neue Registrierung."));
    }
  }

  // ---------------------------------------------------------------- Pfad oben
  function crumbs(parts) {
    var c = clear(out("crumbs"));
    parts.forEach(function (p, i) {
      if (i) c.appendChild(el("span", "forum-sep", "›"));
      if (p.href) c.appendChild(link(p.text, p.href)); else c.appendChild(el("span", "forum-here", p.text));
    });
  }

  // ---------------------------------------------------------------- Ansichten
  function route() {
    var h = (location.hash || "").replace(/^#/, ""), q = {};
    h.split("&").forEach(function (kv) { var i = kv.indexOf("="); if (i > 0) q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); else if (kv) q[kv] = ""; });
    return q;
  }
  function pageNum(v) { var n = Math.floor(Number(v)); return isFinite(n) && n >= 1 ? n - 1 : 0; }
  async function go(focus) {
    var q = route();
    say("mod-msg", "");
    try {
      if ("mod" in q) await drawMod(focus);
      else if (q.neu) await drawNew(q.neu, focus);
      else if (q.t) await drawThread(q.t, q.p === "letzte" ? -1 : pageNum(q.p), q.n, focus);
      else if (q.b) await drawBoard(q.b, pageNum(q.p), focus);
      else await drawBoards(focus);
    } catch (e) {
      out("fail-retry").hidden = false;
      say("fail-msg", reason(e), true);
      show("fail", focus);
    }
  }

  async function drawBoards(focus) {
    show("load", false);
    var r = await read("boards");
    if (!r.ok) throw new FError("server");
    var list = clear(out("boards"));
    BOARDS.forEach(function (b) {
      var s = (r.boards || []).filter(function (x) { return x.id === b.id; })[0] || { threads: 0, posts: 0, last: null };
      var li = el("li");
      var a = link("", "#b=" + b.id, "forum-board frame");
      a.appendChild(el("span", "forum-ico", b.ico)).setAttribute("aria-hidden", "true");
      var body = el("span", "forum-board-body");
      body.appendChild(el("span", "forum-board-name", b.name));
      body.appendChild(el("span", "forum-board-desc", b.desc));
      var meta = el("span", "forum-board-meta", s.threads === 1 ? "1 Thema" : nf(s.threads) + " Themen");
      if (s.last) {
        var last = s.last.gone ? "Thema eines gelöschten Kontos" : "„" + s.last.ti + "“";
        meta.textContent += " · zuletzt " + last + (s.last.la ? " von " + s.last.la : "") + ", " + when(s.last.l);
      }
      body.appendChild(meta);
      a.appendChild(body);
      li.appendChild(a);
      list.appendChild(li);
    });
    crumbs([{ text: "Forum" }]);
    document.title = "Forum – DreamKeepers";
    show("boards", focus);
  }

  async function drawBoard(id, page, focus) {
    var b = boardOf(id);
    if (!b) { location.hash = ""; return; }
    show("load", false);
    var r = await read("board", { b: id, page: String(page) });
    if (!r.ok) throw new FError("server");
    out("board-title").textContent = b.name;
    out("board-desc").textContent = b.desc;
    var nb = box("board-new");
    clear(nb);
    if (canWrite() && (id !== "news" || me.mod)) nb.appendChild(link("Neues Thema", "#neu=" + id, "btn btn-gold btn-small"));
    else if (!canWrite() && id !== "news") { var p = el("p", "muted hub-small"); writeHint(p); nb.appendChild(p); }
    var list = clear(out("threads"));
    var seen = seenAll();
    (r.threads || []).forEach(function (t) {
      var li = el("li", "forum-thread");
      var a = link("", "#t=" + t.t, "forum-thread-link");
      var title = el("span", "forum-thread-title", t.gone ? "Thema eines gelöschten Kontos" : t.ti);
      if (t.gone) title.classList.add("forum-gone");
      if (seen[t.t] === undefined || seen[t.t] < t.l) a.appendChild(el("span", "forum-new", "neu"));
      a.appendChild(title);
      li.appendChild(a);
      var meta = el("p", "forum-thread-meta");
      if (t.pin) meta.appendChild(el("span", "forum-flag", "angeheftet"));
      if (t.lk) meta.appendChild(el("span", "forum-flag", "geschlossen"));
      if (t.hid) meta.appendChild(el("span", "forum-flag forum-flag-bad", "entfernt"));
      meta.appendChild(document.createTextNode((t.gone ? "" : "von " + (t.a || "?") + " · ") + posts(t.n) + " · zuletzt " + (t.lgone ? "ein gelöschtes Konto" : t.la || "?") + ", " + when(t.l)));
      li.appendChild(meta);
      list.appendChild(li);
    });
    if (!(r.threads || []).length) list.appendChild(el("li", "forum-empty muted", "Hier gibt es noch kein Thema." + (canWrite() && (id !== "news" || me.mod) ? " Fang einfach an!" : "")));
    pager(out("board-pager"), r.page, r.pages, function (p) { return "#b=" + id + (p ? "&p=" + (p + 1) : ""); });
    crumbs([{ text: "Forum", href: "#" }, { text: b.name }]);
    document.title = b.name + " – Forum – DreamKeepers";
    show("board", focus);
  }

  function pager(node, page, pages, href) {
    clear(node);
    node.hidden = !(pages > 1);
    if (pages <= 1) return;
    if (page > 0) node.appendChild(link("‹ zurück", href(page - 1), "btn btn-ghost btn-small"));
    node.appendChild(el("span", "forum-page", "Seite " + (page + 1) + " von " + pages));
    if (page < pages - 1) node.appendChild(link("weiter ›", href(page + 1), "btn btn-ghost btn-small"));
  }

  var thread = null;   // die gerade gezeigte Antwort von ForumRead "thread"
  async function drawThread(t, page, focusPost, focus) {
    show("load", false);
    var r = await read("thread", { t: t, page: String(page) });
    if (!r.ok) {
      if (r.error === "no_thread") { say("fail-msg", ERR.no_thread, true); show("fail", focus); out("fail-retry").hidden = true; return; }
      throw new FError("server");
    }
    thread = r;
    var h = r.thread, b = boardOf(h.b) || { id: h.b, name: "Forum" };
    var title = out("thread-title");
    title.textContent = h.gone ? "Thema eines gelöschten Kontos" : h.ti;
    title.classList.toggle("forum-gone", !!h.gone);
    var meta = clear(out("thread-meta"));
    meta.appendChild(document.createTextNode(posts(h.n) + " · begonnen " + when(h.c)));
    if (h.pin) meta.appendChild(el("span", "forum-flag", "angeheftet"));
    if (h.lk) meta.appendChild(el("span", "forum-flag", "geschlossen"));
    if (h.full) meta.appendChild(el("span", "forum-flag", "voll"));
    if (h.hid) meta.appendChild(el("span", "forum-flag forum-flag-bad", "entfernt"));
    var mod = clear(box("thread-mod"));
    mod.hidden = !me.mod;
    if (me.mod) {
      mod.appendChild(el("span", "forum-mod-label", "Moderation:"));
      mod.appendChild(button(h.lk ? "Öffnen" : "Schließen", "", function () { return modOp(h.lk ? "unlock" : "lock", h.t, null); }));
      mod.appendChild(button(h.pin ? "Lösen" : "Anheften", "", function () { return modOp(h.pin ? "unpin" : "pin", h.t, null); }));
      mod.appendChild(button(h.hid ? "Wiederherstellen" : "Thema entfernen", "", function () { return modOp(h.hid ? "restore" : "remove", h.t, null); }));
    }
    var list = clear(out("posts"));
    (r.posts || []).forEach(function (p) { list.appendChild(postItem(p, h)); });
    pager(out("thread-pager"), h.page, h.pages, function (p) { return "#t=" + h.t + (p ? "&p=" + (p + 1) : ""); });
    // Antworten
    var rb = box("reply");
    var hint = out("reply-hint");
    clear(hint);
    say("reply-msg", "");
    var open = canWrite() && !h.full && (!h.lk || me.mod) && !h.hid;
    rb.hidden = !open;
    if (!open) {
      if (h.lk) hint.textContent = "Dieses Thema ist geschlossen.";
      else if (h.full) hint.textContent = "Dieses Thema ist voll. Starte gern ein neues.";
      else if (!canWrite()) writeHint(hint);
    }
    crumbs([{ text: "Forum", href: "#" }, { text: b.name, href: "#b=" + b.id }, { text: h.gone ? "Gelöschtes Konto" : shorten(h.ti, 40) }]);
    document.title = (h.gone ? "Thema" : h.ti) + " – Forum – DreamKeepers";
    if (h.page === h.pages - 1) markSeen(h.t, h.l);
    show("thread", focus && focusPost === undefined);
    if (focusPost !== undefined) {
      var target = document.getElementById("p-" + focusPost);
      if (target) { target.classList.add("forum-post-hi"); target.scrollIntoView({ block: "center" }); }
    }
  }
  function shorten(s, n) { s = String(s || ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; }

  function postItem(p, h) {
    var li = el("li", "forum-post frame");
    li.id = "p-" + p.n;
    var head = el("p", "forum-post-head");
    if (p.del) head.appendChild(el("span", "forum-name forum-gone", "—"));
    else if (p.gone) head.appendChild(el("span", "forum-name forum-gone", "Gelöschtes Konto"));
    else head.appendChild(el("span", "forum-name", p.a || "?"));
    if (p.n === 0) head.appendChild(el("span", "forum-flag", "Start"));
    head.appendChild(el("span", "forum-time", when(p.c) + (p.e ? " · bearbeitet" : "")));
    li.appendChild(head);
    var body = el("div", "forum-text");
    if (p.del) body.appendChild(el("p", "forum-gone", p.del === 2 ? "Von der Moderation entfernt." : "Vom Verfasser gelöscht."));
    else if (p.gone) body.appendChild(el("p", "forum-gone", "Dieses Konto wurde gelöscht. Sein Beitrag wird nicht mehr angezeigt."));
    else {
      if (p.hid) body.appendChild(el("p", "forum-note", p.x === undefined ? "Dieser Beitrag ist ausgeblendet, bis die Moderation ihn prüft."
        : (p.mine ? "Dein Beitrag ist ausgeblendet, bis die Moderation ihn prüft. Nur du siehst den Text." : "Ausgeblendet (gemeldet: " + (p.rep || 0) + ").")));
      if (p.x !== undefined) body.appendChild(el("p", "forum-body", p.x));
    }
    li.appendChild(body);
    var acts = el("p", "forum-acts");
    var msg = el("p", "hub-msg");
    msg.setAttribute("role", "status");
    if (!p.del && !p.gone) {
      // Claude 2026-12-07 (admin panel): the moderation may edit every post, also after the edit time and in closed threads
      if ((p.mine && p.edit && !h.lk) || (me.mod && p.x !== undefined)) acts.appendChild(button("Bearbeiten", "hub-linkbtn", function () { editForm(li, p, h, msg); }));
      if (p.mine || me.mod) acts.appendChild(button("Löschen", "hub-linkbtn", function () { confirmBox(li, p.mine ? "Deinen Beitrag wirklich löschen? Das geht nicht rückgängig." : "Diesen Beitrag als Moderation entfernen? Der Text wird gelöscht.", "Ja, löschen", async function () {
        var r = await post("delete", { t: h.t, n: String(p.n) });
        if (!r.ok) { say2(msg, errText(r), true); return; }
        if (r.threadGone) { location.hash = "#b=" + h.b; return; }
        await go(false);
      }); }));
      if (canWrite() && !p.mine && !p.reported && !p.hid) acts.appendChild(button("Melden", "hub-linkbtn", function () { reportForm(li, p, h, msg); }));
      if (p.reported) acts.appendChild(el("span", "muted hub-small", "gemeldet"));
      if (me.mod) {
        acts.appendChild(button(p.hid ? "Einblenden" : "Ausblenden", "hub-linkbtn", function () { return modOp(p.hid ? "show" : "hide", h.t, p.n); }));
        if (!p.mine) {
          acts.appendChild(button("7 Tage sperren", "hub-linkbtn", function () { return modOp("ban", h.t, p.n, "7"); }));
          acts.appendChild(button("Dauerhaft sperren", "hub-linkbtn", function () { return modOp("ban", h.t, p.n, "0"); }));
          acts.appendChild(button("Sperre aufheben", "hub-linkbtn", function () { return modOp("unban", h.t, p.n); }));
        }
      }
    }
    if (acts.childNodes.length) li.appendChild(acts);
    li.appendChild(msg);
    return li;
  }
  function say2(node, text, isBad) { node.textContent = text || ""; node.classList.toggle("hub-bad", !!isBad && !!text); }
  function confirmBox(li, question, yes, fn) {
    var old = li.querySelector(".hub-confirm");
    if (old) { old.parentNode.removeChild(old); return; }
    var back = document.activeElement;
    var c = el("div", "hub-confirm");
    c.appendChild(el("p", "", question));
    var row = el("p");
    row.appendChild(button(yes, "btn btn-gold btn-small", fn));
    row.appendChild(button("Nein", "btn btn-ghost btn-small", function () { c.parentNode.removeChild(c); backTo(back); }));
    c.appendChild(row);
    li.appendChild(c);
    row.firstChild.focus();
  }
  function counter(area, node, max) {
    var upd = function () { var n = Array.from(area.value).length; node.textContent = nf(n) + " / " + nf(max); node.classList.toggle("forum-over", n > max); };
    area.addEventListener("input", upd);
    upd();
  }
  function editForm(li, p, h, msg) {
    if (li.querySelector("form")) return;
    var back = document.activeElement;
    var f = el("form", "forum-form");
    f.noValidate = true;
    var ti = null;
    if (p.n === 0 && !h.gone) {
      var lt = el("label", "", "Titel");
      ti = el("input");
      ti.type = "text"; ti.maxLength = TITLE_MAX; ti.value = h.ti || ""; ti.id = "forum-edit-title";
      lt.htmlFor = ti.id;
      f.appendChild(lt); f.appendChild(ti);
    }
    var la = el("label", "", "Text");
    var ta = el("textarea");
    ta.id = "forum-edit-text"; la.htmlFor = ta.id; ta.rows = 6; ta.maxLength = TEXT_MAX; ta.value = p.x || "";
    f.appendChild(la); f.appendChild(ta);
    var cnt = el("span", "forum-count"); f.appendChild(cnt); counter(ta, cnt, TEXT_MAX);
    var row = el("p", "forum-form-row");
    var save = el("button", "btn btn-gold btn-small", "Speichern"); save.type = "submit";
    row.appendChild(save);
    row.appendChild(button("Abbrechen", "btn btn-ghost btn-small", function () { f.parentNode.removeChild(f); backTo(back); }));
    f.appendChild(row);
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      guard(async function () {
        say2(msg, T.sending);
        try {
          var params = { t: h.t, n: String(p.n), text: ta.value };
          if (ti) params.title = ti.value;
          var r = await post("edit", params);
          if (!r.ok) { say2(msg, errText(r), true); return; }
          await go(false);
        } catch (e) { say2(msg, reason(e), true); }
      });
    });
    li.appendChild(f);
    ta.focus();
  }
  function reportForm(li, p, h, msg) {
    if (li.querySelector("form")) return;
    var back = document.activeElement;
    var f = el("form", "forum-form");
    f.noValidate = true;
    var l = el("label", "", "Warum meldest du diesen Beitrag?");
    var s = el("select"); s.id = "forum-why-" + p.n; l.htmlFor = s.id;
    ["Spam oder Werbung", "Beleidigung oder Hetze", "Persönliche Daten", "Cheats oder Betrug", "Etwas anderes"].forEach(function (w) { var o = el("option", "", w); o.value = w; s.appendChild(o); });
    f.appendChild(l); f.appendChild(s);
    var row = el("p", "forum-form-row");
    var send = el("button", "btn btn-gold btn-small", "Melden"); send.type = "submit";
    row.appendChild(send);
    row.appendChild(button("Abbrechen", "btn btn-ghost btn-small", function () { f.parentNode.removeChild(f); backTo(back); }));
    f.appendChild(row);
    f.appendChild(el("p", "muted hub-small", "Die Moderation sieht, dass gemeldet wurde, aber nicht von wem. Nach drei Meldungen wird ein Beitrag ausgeblendet, bis die Moderation ihn prüft."));
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      guard(async function () {
        try {
          var r = await post("report", { t: h.t, n: String(p.n), why: s.value });
          if (!r.ok) { say2(msg, errText(r), true); return; }
          f.parentNode.removeChild(f);
          backTo(back);
          say2(msg, r.hidden ? "Danke. Der Beitrag ist jetzt ausgeblendet, bis die Moderation ihn prüft." : "Danke für deine Meldung. Die Moderation schaut sich den Beitrag an.");
        } catch (e) { say2(msg, reason(e), true); }
      });
    });
    li.appendChild(f);
    s.focus();
  }
  async function modOp(op, t, n, days) {
    var params = { op: op, t: t };
    if (n !== null && n !== undefined) params.n = String(n);
    if (days !== undefined) params.days = days;
    try {
      var r = await post("mod", params);
      if (!r.ok) { say("mod-msg", errText(r), true); return; }
      say("mod-msg", "");
      await go(false);
    } catch (e) { say("mod-msg", reason(e), true); }
  }

  // Antwort schreiben
  var replyText = root.querySelector("#forum-reply-text");
  if (replyText) counter(replyText, out("reply-count"), TEXT_MAX);
  var replyForm = root.querySelector('[data-form="reply"]');
  if (replyForm) replyForm.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!thread) return;
    guard(async function () {
      say("reply-msg", T.sending);
      try {
        var r = await post("reply", { t: thread.thread.t, text: replyText.value });
        if (!r.ok) { say("reply-msg", errText(r), true); return; }
        replyText.value = "";
        replyText.dispatchEvent(new Event("input"));
        var target = "#t=" + thread.thread.t + (r.page ? "&p=" + (r.page + 1) : "") + "&n=" + r.n;
        if (location.hash === target) await go(false); else location.hash = target;
      } catch (e) { say("reply-msg", reason(e), true); }
    });
  });

  // Neues Thema
  var newTitle = root.querySelector("#forum-new-title"), newText = root.querySelector("#forum-new-text");
  if (newText) counter(newText, out("new-count"), TEXT_MAX);
  var newBoard = "";
  async function drawNew(id, focus) {
    var b = boardOf(id);
    if (!b) { location.hash = ""; return; }
    newBoard = id;
    out("new-where").textContent = b.name;
    say("new-msg", "");
    var hint = out("new-hint");
    clear(hint);
    var form = root.querySelector('[data-form="new"]');
    form.hidden = !canWrite() || (id === "news" && !me.mod);
    if (!canWrite()) writeHint(hint);
    else if (id === "news" && !me.mod) hint.textContent = ERR.mods_only;
    crumbs([{ text: "Forum", href: "#" }, { text: b.name, href: "#b=" + id }, { text: "Neues Thema" }]);
    show("new", focus);
  }
  var newForm = root.querySelector('[data-form="new"]');
  if (newForm) newForm.addEventListener("submit", function (ev) {
    ev.preventDefault();
    guard(async function () {
      say("new-msg", T.sending);
      try {
        var r = await post("start", { b: newBoard, title: newTitle.value, text: newText.value });
        if (!r.ok) { say("new-msg", errText(r), true); return; }
        newTitle.value = ""; newText.value = ""; newText.dispatchEvent(new Event("input"));
        location.hash = "#t=" + r.t;
      } catch (e) { say("new-msg", reason(e), true); }
    });
  });

  // Moderation
  async function drawMod(focus) {
    show("load", false);
    crumbs([{ text: "Forum", href: "#" }, { text: "Moderation" }]);
    var claim = root.querySelector('[data-form="mod-key"]');
    var list = clear(out("reports"));
    say("mod-key-msg", "");
    claim.hidden = !(me.state === "active" && me.name && !me.mod);
    out("mod-none").hidden = me.state === "active" && !!me.name;
    box("reports").hidden = !me.mod;
    if (me.mod) {
      var r = await read("reports");
      if (!r.ok) throw new FError("server");
      (r.reports || []).forEach(function (e) {
        var li = el("li", "forum-thread");
        var page = Math.floor((Number(e.n) || 0) / PER_PAGE);
        li.appendChild(link(e.ti || "(ohne Titel)", "#t=" + e.t + (page ? "&p=" + (page + 1) : "") + "&n=" + e.n, "forum-thread-link"));
        li.appendChild(el("p", "forum-thread-meta", e.k + "× gemeldet · zuletzt " + when(Date.parse(e.at)) + (e.why ? " · „" + e.why + "“" : "")));
        if (e.x) li.appendChild(el("p", "forum-quote", e.x));
        li.appendChild(button("Erledigt", "hub-linkbtn", function () { return modOp("done", e.t, e.n); }));
        list.appendChild(li);
      });
      if (!(r.reports || []).length) list.appendChild(el("li", "forum-empty muted", "Keine offenen Meldungen."));
    }
    show("mod", focus);
  }
  var keyForm = root.querySelector('[data-form="mod-key"]');
  if (keyForm) keyForm.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var input = root.querySelector("#forum-mod-key");
    guard(async function () {
      try {
        var r = await post("mod_claim", { key: input.value });
        input.value = "";
        if (!r.ok) { say("mod-key-msg", errText(r), true); return; }
        await loadMe();
        await drawMod(true);
      } catch (e) { say("mod-key-msg", reason(e), true); }
    });
  });

  // ---------------------------------------------------------------- Start
  async function start(focus) {
    var retry = out("fail-retry");
    if (retry) retry.hidden = false;
    if (window.top !== window.self) { if (retry) retry.hidden = true; say("fail-msg", T.framed, true); show("fail", false); return; }
    if (!PROJECT) { show("off", false); return; }
    if (!load() && !okGiven()) { show("intro", false); return; }
    show("load", false);
    try { await loadMe(); }
    catch (e) {
      if (e && e.kind === "gone") { show("intro", false); return; }
      say("fail-msg", reason(e), true); show("fail", false); return;
    }
    await go(focus);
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
    if (act === "reload") guard(async function () { try { await loadMe(); } catch (e) { /* steht dann im Fehler unten */ } await go(false); });
  });
  window.addEventListener("hashchange", function () { if (PROJECT && (load() || okGiven())) guard(function () { return go(true); }); });
  window.addEventListener("storage", function (e) { if (e.key === KEY && !e.newValue) { token = ""; me = { state: "none", name: "", mod: false, ban: "" }; drawWho(); } });
  guard(function () { return start(false); });
})();
