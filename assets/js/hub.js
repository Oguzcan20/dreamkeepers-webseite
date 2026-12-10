// DreamKeepers – Spieler-Portal „Mein Konto“ (Stufe 1).
// Die Seite spricht erst nach einem Klick auf „Mit dem Spiel verbinden“ mit den Online-Diensten des Spiels
// (Unity Gaming Services) und merkt sich erst dann eine Anmeldung in diesem Browser. Sie kann nur lesen.
// Alles, was vom Server kommt, landet nur als Text in der Seite (textContent), nie als HTML.
(function () {
  "use strict";
  var root = document.getElementById("hub");
  if (!root) return;

  // ---------------------------------------------------------------- Einstellungen
  var cfg = window.DK_HUB || {};
  var DATA = window.DK_HUB_DATA || {};
  var PROJECT = typeof cfg.projectId === "string" ? cfg.projectId.trim() : "";   // leer = „Mein Konto“ ist aus
  var ENV = typeof cfg.environment === "string" ? cfg.environment.trim() : "";
  // Andere Adressen gelten nur auf dem eigenen Rechner (lokaler Testserver), nie auf der echten Seite.
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var AUTH = LOCAL && typeof cfg.authBase === "string" && cfg.authBase ? cfg.authBase : "https://player-auth.services.api.unity.com";
  var CODE = LOCAL && typeof cfg.codeBase === "string" && cfg.codeBase ? cfg.codeBase : "https://cloud-code.services.api.unity.com";
  var KEY = "dk_hub_session_v1";
  var ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var CODE_LEN = 8, POLL_MS = 3000, TIMEOUT_MS = 15000, RELOAD_MS = 5000;

  // Claude 2026-12-10 (Sitzung Webseite, User „a“: englische Fassung des Portals): dieselbe Datei für portal.html
  // und en/portal.html. Die Sprache kommt aus <html lang>, der Weg zur Wurzel der Seite aus der Adresse dieses
  // Skripts ("assets/js/hub.js" oder "../assets/js/hub.js"); die deutsche Seite bleibt, wie sie war.
  var EN = String(document.documentElement.getAttribute("lang") || "").toLowerCase().slice(0, 2) === "en";
  function L(de, en) { return EN ? en : de; }
  var LOCALE = L("de-DE", "en-GB");
  var SELF = (document.currentScript && document.currentScript.getAttribute("src")) || "";
  var UP = SELF.indexOf("assets/js/hub.js") > 0 ? SELF.slice(0, SELF.indexOf("assets/js/hub.js")) : "";
  if (!/^(\.\.\/)*$/.test(UP)) UP = "";

  var T = {
    gone: L("Die Anmeldung in diesem Browser gilt nicht mehr. Verbinde die Seite neu.",
      "The sign-in in this browser is no longer valid. Connect the page again."),
    ended: L("Die Verbindung wurde getrennt. Mit einem neuen Code aus dem Spiel kannst du die Seite wieder verbinden.",
      "The connection was ended. With a new code from the game you can connect the page again."),
    refused: L("Die Verbindung wurde im Spiel abgelehnt, oder die Zeit ist abgelaufen. Erzeuge im Spiel einen neuen Code.",
      "The connection was refused in the game, or the time ran out. Create a new code in the game."),
    cancelled: L("Abgebrochen. Der Code gilt nicht mehr. Erzeuge im Spiel einen neuen Code.",
      "Cancelled. The code is no longer valid. Create a new code in the game."),
    busy: L("Der Server ist gerade beschäftigt. Versuch es gleich noch einmal.",
      "The server is busy right now. Try again in a moment."),
    net: L("Keine Verbindung zu den Online-Diensten des Spiels. Prüfe dein Internet und versuch es noch einmal.",
      "No connection to the online services of the game. Check your internet and try again."),
    many: L("Zu viele Anfragen. Warte einen Moment und versuch es noch einmal.",
      "Too many requests. Wait a moment and try again."),
    storage: L("Dein Browser erlaubt dieser Seite keinen Speicher. Ohne ihn kann „Mein Konto“ nicht verbunden bleiben.",
      "Your browser allows this page no storage. Without it, “My account” cannot stay connected."),
    server: L("Die Online-Dienste des Spiels antworten gerade nicht richtig. Versuch es später noch einmal.",
      "The online services of the game are not answering properly right now. Try again later."),
    framed: L("„Mein Konto“ funktioniert nur, wenn du diese Seite direkt öffnest.",
      "“My account” only works when you open this page directly."),
    otherTab: L("Die Verbindung wurde in einem anderen Fenster beendet.",
      "The connection was ended in another window."),
    unlinked: L("Verbindung getrennt. Die Anmeldung in diesem Browser ist gelöscht.",
      "Disconnected. The sign-in in this browser is deleted."),
    unlinkedKept: L("Verbindung getrennt. Die anonyme Kennung dieses Browsers ließ sich bei Unity gerade nicht löschen. Sie hat keinen Zugang mehr zu deinem Konto.",
      "Disconnected. The anonymous ID of this browser could not be deleted at Unity just now. It no longer has access to your account."),
    forgot: L("Die Anmeldung in diesem Browser ist gelöscht.",
      "The sign-in in this browser is deleted."),
    codeLength: L("Der Code hat 8 Zeichen. Du findest ihn im Spiel unter „Community“.",
      "The code has 8 characters. You find it in the game under “Community”."),
    checking: L("Prüfe den Code …", "Checking the code …"),
    loading: L("Lade …", "Loading …")
  };

  // ---------------------------------------------------------------- Ansichten
  var views = {};
  root.querySelectorAll("[data-view]").forEach(function (v) { views[v.getAttribute("data-view")] = v; });
  var current = "";
  function out(name) { return root.querySelector('[data-out="' + name + '"]'); }
  function box(name) { return root.querySelector('[data-box="' + name + '"]'); }
  function show(name, focus) {
    current = name;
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
  function item(node) { var li = el("li"); li.appendChild(node); return li; }

  // Nur eine Aktion zur selben Zeit: ein zweiter Klick während einer Anfrage tut nichts.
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

  // ---------------------------------------------------------------- Speicher (erst nach dem Klick auf „Verbinden“)
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || "null");
      return s && typeof s.pid === "string" && s.pid && typeof s.st === "string" && s.st ? { pid: s.pid, st: s.st } : null;
    } catch (e) { return null; }
  }
  function store(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return load() !== null; } catch (e) { return false; } }
  function forget() { session = null; token = ""; try { localStorage.removeItem(KEY); } catch (e) { /* nichts gespeichert */ } }

  // ---------------------------------------------------------------- Anfragen
  function HubError(kind, status) { this.kind = kind; this.status = status || 0; }
  function reason(e) {
    if (e && e.kind === "net") return T.net;
    if (e && e.kind === "http" && e.status === 429) return T.many;
    if (e && e.kind === "storage") return T.storage;
    if (e && e.kind === "busy") return T.busy;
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
    } catch (e) { throw new HubError("net"); } finally { if (timer) clearTimeout(timer); }
    if (!res.ok) throw new HubError("http", res.status);
    if (res.status === 204) return null;
    var text = await res.text();
    if (!text) return null;
    try { return JSON.parse(text); } catch (e) { throw new HubError("shape"); }
  }

  // Anmeldung: eine anonyme Kennung dieses Browsers bei Unity. Das Spielkonto selbst meldet sich hier nie an.
  var session = null;            // { pid, st } wie im Speicher
  var token = "", tokenUntil = 0;
  function accept(r, oldSt) {
    if (!r || typeof r.idToken !== "string" || !r.idToken || typeof r.userId !== "string" || !r.userId) throw new HubError("shape");
    var st = typeof r.sessionToken === "string" && r.sessionToken ? r.sessionToken : oldSt;
    if (!st) throw new HubError("shape");
    var next = { pid: r.userId, st: st };
    if (!store(next)) throw new HubError("storage");
    session = next;
    var secs = Number(r.expiresIn);
    if (!(secs > 0)) secs = 300;
    token = r.idToken;
    tokenUntil = Date.now() + Math.max(30, secs - 60) * 1000;
  }
  function bySession(st) { return http("POST", AUTH + "/v1/authentication/session-token", { sessionToken: st }, { project: true }); }
  async function signIn(create) {
    var s = load();
    if (s) {
      try { accept(await bySession(s.st), s.st); return; }
      catch (e) {
        if (!(e.kind === "http" && (e.status === 400 || e.status === 401 || e.status === 404))) throw e;
        var again = load();      // ein anderes Fenster hat inzwischen neu angemeldet
        if (again && again.st !== s.st) {
          try { accept(await bySession(again.st), again.st); return; }
          catch (e2) { if (!(e2.kind === "http" && (e2.status === 400 || e2.status === 401 || e2.status === 404))) throw e2; }
        }
        forget();                // die gespeicherte Anmeldung gilt nicht mehr
      }
    }
    if (!create) { forget(); throw new HubError("gone"); }
    accept(await http("POST", AUTH + "/v1/authentication/anonymous", {}, { project: true }), "");
  }
  // Ruft eines der drei Server-Skripte auf. Mehr als diese drei kennt die Seite nicht.
  async function run(script, params) {
    for (var i = 0; ; i++) {
      if (!token || Date.now() > tokenUntil) await signIn(false);
      try {
        var r = await http("POST", CODE + "/v1/projects/" + encodeURIComponent(PROJECT) + "/scripts/" + script,
          { params: params || {} }, { bearer: token });
        if (!r || !r.output || typeof r.output !== "object") throw new HubError("shape");
        return r.output;
      } catch (e) {
        if (i === 0 && e.kind === "http" && e.status === 401) { token = ""; continue; }   // Anmeldung abgelaufen: einmal neu
        throw e;
      }
    }
  }

  // ---------------------------------------------------------------- Start und Wechsel der Ansichten
  // Nimmt alles aus der Seite, was aus einem Spielkonto stammt (nach dem Trennen bleibt nichts stehen).
  function wipe() {
    ["name", "saved", "stats", "team", "coll", "coll-count", "wait-who", "check", "wait-time"].forEach(function (n) { out(n).textContent = ""; });
    box("unlink").hidden = true;
  }
  function toIntro(text, focus) { stopWait(); wipe(); say("intro-msg", text || ""); show("intro", focus); }
  function toCode(text, bad, focus) {
    stopWait();
    wipe();
    say("code-msg", text || "", bad);
    show("code", focus);
  }
  function fail(e, msg) {
    if (e && e.kind === "gone") { toIntro(T.gone, true); return; }
    say(msg, reason(e), true);
  }
  async function start() {
    stopWait();
    var retry = root.querySelector('[data-act="retry"]');
    if (retry) retry.hidden = false;
    if (window.top !== window.self) {      // in einem fremden Rahmen: gar nicht erst anfangen
      if (retry) retry.hidden = true;
      say("fail-msg", T.framed, true); show("fail", false); return;
    }
    if (!PROJECT) { show("off", false); return; }
    session = load();
    if (!session) { show("intro", false); return; }
    show("load", false);
    try {
      var r = await run("HubLink", { action: "status" });
      if (!r.ok) throw new HubError("server");
      if (r.state === "active") await loadProfile(false);
      else if (r.state === "claimed") showWait(r, false);
      else toCode(r.ended ? T.ended : "", false, false);
    } catch (e) {
      if (e && e.kind === "gone") toIntro(T.gone, false);
      else { say("fail-msg", reason(e), true); show("fail", false); }
    }
  }

  // ---------------------------------------------------------------- Code eingeben
  var input = root.querySelector("#hub-code");
  var form = root.querySelector('[data-form="code"]');
  function clean(v) {
    var o = "";
    v = String(v || "").toUpperCase();
    for (var i = 0; i < v.length && o.length < CODE_LEN; i++) if (ALPHABET.indexOf(v.charAt(i)) >= 0) o += v.charAt(i);
    return o;
  }
  function pretty(c) { return c.length > 4 ? c.slice(0, 4) + "-" + c.slice(4) : c; }
  function tidyInput() {
    var at = typeof input.selectionStart === "number" ? input.selectionStart : input.value.length;
    var before = clean(input.value.slice(0, at)).length;
    input.value = pretty(clean(input.value));
    var pos = before + (before > 4 ? 1 : 0);
    try { input.setSelectionRange(pos, pos); } catch (e) { /* manche Felder erlauben das nicht */ }
  }
  function claimText(r) {
    if (!r || !r.ok) return T.busy;
    if (r.state === "invalid") {
      var t = L("Dieser Code passt nicht oder gilt nicht mehr. Erzeuge im Spiel einen neuen Code.",
        "This code does not match or is no longer valid. Create a new code in the game.");
      if (typeof r.left === "number") t += r.left > 1 ? L(" Du hast noch " + r.left + " Versuche in dieser Stunde.", " You have " + r.left + " more tries this hour.")
        : r.left === 1 ? L(" Du hast noch 1 Versuch in dieser Stunde.", " You have 1 more try this hour.")
        : L(" Das war der letzte Versuch für diese Stunde.", " That was the last try for this hour.");
      return t;
    }
    if (r.state === "blocked") {
      var m = Math.max(1, Math.floor(Number(r.minutes)) || 1);
      return L("Zu viele falsche Codes. Versuch es in etwa " + (m === 1 ? "1 Minute" : m + " Minuten") + " wieder.",
        "Too many wrong codes. Try again in about " + (m === 1 ? "1 minute" : m + " minutes") + ".");
    }
    return T.busy;
  }
  if (input && form) {
    input.addEventListener("input", function (ev) { if (!ev.isComposing) tidyInput(); });
    input.addEventListener("compositionend", tidyInput);
    input.addEventListener("blur", function () { input.value = pretty(clean(input.value)); });
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      guard(async function () {
        var c = clean(input.value);
        if (c.length !== CODE_LEN) { say("code-msg", T.codeLength, true); input.focus(); return; }
        say("code-msg", T.checking);
        try {
          var r = await run("HubLink", { action: "claim", code: c });
          if (r.ok && r.state === "claimed") { input.value = ""; say("code-msg", ""); showWait(r, true); return; }
          say("code-msg", claimText(r), true);
          input.focus(); input.select();
        } catch (e) { fail(e, "code-msg"); }
      });
    });
  }

  // ---------------------------------------------------------------- Warten auf die Bestätigung im Spiel
  var pollTimer = 0, tickTimer = 0, deadline = 0, pollFails = 0;
  function stopWait() { clearTimeout(pollTimer); clearInterval(tickTimer); pollTimer = 0; tickTimer = 0; pollFails = 0; }
  function tick() {
    var left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    var clock = Math.floor(left / 60) + ":" + (left % 60 < 10 ? "0" : "") + (left % 60);
    out("wait-time").textContent = left > 0
      ? L("Der Code gilt noch " + clock + " Minuten.", "The code is valid for another " + clock + " minutes.")
      : L("Die Zeit ist abgelaufen.", "The time has run out.");
  }
  function fillWait(r) {
    var name = typeof r.name === "string" ? r.name : "";
    out("wait-who").textContent = name
      ? L("Diese Seite möchte sich mit dem Spielkonto „" + name + "“ verbinden.", "This page wants to connect with the game account “" + name + "”.")
      : L("Diese Seite möchte sich mit einem Spielkonto verbinden.", "This page wants to connect with a game account.");
    out("check").textContent = String(r.check || "").replace(/[^0-9]/g, "").slice(0, 4);
    deadline = Date.now() + Math.max(1, Number(r.seconds) || 0) * 1000;
    tick();
  }
  function showWait(r, focus) {
    stopWait();
    say("wait-msg", "");
    fillWait(r);
    show("wait", focus);
    tickTimer = setInterval(tick, 1000);
    pollTimer = setTimeout(poll, POLL_MS);
  }
  async function poll() {
    pollTimer = 0;
    if (current !== "wait") return;
    if (document.hidden || working) { pollTimer = setTimeout(poll, POLL_MS); return; }   // im Hintergrund wird nicht gefragt
    try {
      var r = await run("HubLink", { action: "status" });
      if (current !== "wait") return;
      if (!r.ok) throw new HubError("server");
      pollFails = 0;
      if (r.state === "claimed") { fillWait(r); say("wait-msg", ""); pollTimer = setTimeout(poll, POLL_MS); return; }
      if (r.state === "active") {
        stopWait();
        try { await loadProfile(true); } catch (e) { if (e && e.kind === "gone") toIntro(T.gone, true); else { say("fail-msg", reason(e), true); show("fail", true); } }
        return;
      }
      toCode(T.refused, true, true);
    } catch (e) {
      if (current !== "wait") return;
      if (e && e.kind === "gone") { toIntro(T.gone, true); return; }
      pollFails++;
      say("wait-msg", reason(e), true);
      pollTimer = setTimeout(poll, Math.min(30000, POLL_MS * Math.pow(2, pollFails)));
    }
  }
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && current === "wait" && !working) { clearTimeout(pollTimer); poll(); }
  });

  // ---------------------------------------------------------------- Mein Konto
  var ELF = ["ember", "tide", "bloom", "lunar", "astral"];
  var RAR = EN ? ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic", "Exclusive"]
    : ["Gewöhnlich", "Ungewöhnlich", "Selten", "Episch", "Legendär", "Mythisch", "Exklusiv"];
  var FIG = {}, FIGS = [];
  (Array.isArray(window.DK_FIGUREN) ? window.DK_FIGUREN : []).forEach(function (f) {
    if (f && typeof f.id === "string" && /^[a-z0-9_]+$/.test(f.id) && !FIG[f.id]) { FIG[f.id] = f; FIGS.push(f); }
  });
  function num(v) { v = Math.floor(Number(v)); return isFinite(v) && v > 0 ? v : 0; }
  function nf(n) { return num(n).toLocaleString(LOCALE); }
  var MAX_STARS = num(DATA.maxStars) || 5, MAX_TEAM = num(DATA.maxTeam) || 4;

  function stat(label, value, total, unit) {
    var li = el("li", "hub-stat frame");
    li.appendChild(el("span", "hub-stat-label", label));
    var shown = total ? Math.min(value, total) : value;
    var v = el("span", "hub-stat-value", nf(shown));
    if (total) v.appendChild(el("span", "hub-stat-of", L(" von ", " of ") + nf(total)));
    li.appendChild(v);
    if (unit) li.appendChild(el("span", "hub-stat-unit", unit));
    if (total) {
      var bar = el("span", "hub-bar");
      bar.setAttribute("aria-hidden", "true");
      var fill = el("span");
      fill.style.width = Math.round(shown / total * 100) + "%";
      bar.appendChild(fill);
      li.appendChild(bar);
    }
    return li;
  }
  function stars(n) {
    n = num(n);
    var s = el("span", "hub-stars");
    s.setAttribute("role", "img");
    if (n > MAX_STARS) { s.textContent = n + " ★"; s.setAttribute("aria-label", n + L(" Sterne", " stars")); return s; }
    var t = "";
    for (var i = 0; i < MAX_STARS; i++) t += i < n ? "★" : "☆";
    s.textContent = t;
    s.setAttribute("aria-label", n + L(" von ", " of ") + MAX_STARS + L(" Sternen", " stars"));
    return s;
  }
  function pic(f) {
    var p = el("span", "pic");
    var img = document.createElement("img");
    img.loading = "lazy"; img.width = 320; img.height = 320; img.alt = "";
    img.src = UP + "assets/img/figuren/" + encodeURIComponent(f.id) + ".jpg";
    p.appendChild(img);
    var e = ELF[f.el];
    if (e) { var c = document.createElement("img"); c.className = "crystal"; c.alt = ""; c.src = UP + "assets/img/kristall-" + e + ".png"; p.appendChild(c); }
    return p;
  }
  function keeperCard(f, level, starCount, count, missing) {
    var a = el("a", "card frame hub-card" + (ELF[f.el] ? " el-" + f.el : "") + (missing ? " hub-missing" : ""));
    a.href = "wiki/keeper/" + encodeURIComponent(f.id) + ".html";
    a.appendChild(pic(f));
    a.appendChild(el("strong", "hub-card-name", String(f.name || "")));
    var meta = el("span", "hub-card-meta");
    if (missing) {
      var r = RAR[f.rar] ? el("span", "rar rar-" + f.rar, RAR[f.rar]) : el("span");
      meta.appendChild(r);
      meta.appendChild(el("span", "", L("fehlt noch", "not owned yet")));
    } else {
      meta.appendChild(el("span", "", L("Stufe ", "Level ") + nf(level)));
      meta.appendChild(stars(starCount));
    }
    a.appendChild(meta);
    if (!missing && num(count) > 1) a.appendChild(el("span", "hub-card-count", nf(count) + L(" Stück", " copies")));
    return a;
  }
  function otherCard() {
    var d = el("div", "card frame hub-card hub-other");
    var p = el("span", "pic");
    var img = document.createElement("img");
    img.alt = ""; img.width = 96; img.height = 96; img.src = UP + "assets/img/favicon.png";
    p.appendChild(img);
    d.appendChild(p);
    d.appendChild(el("strong", "hub-card-name", L("Weiterer Keeper", "Another keeper")));
    var meta = el("span", "hub-card-meta");
    meta.appendChild(el("span", "", L("nicht im Wiki", "not in the wiki")));
    d.appendChild(meta);
    return d;
  }
  function render(r) {
    var p = r.profile && typeof r.profile === "object" ? r.profile : null;
    out("name").textContent = typeof r.name === "string" && r.name ? L("Spielername: ", "Player name: ") + r.name : "";
    var when = typeof r.at === "string" && r.at ? new Date(r.at) : null;
    out("saved").textContent = when && !isNaN(when.getTime())
      ? L("Online-Spielstand vom ", "Online save of ") + when.toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric" }) +
        ", " + when.toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" }) + L(" Uhr", "")
      : "";
    box("nosave").hidden = !!p;
    box("profile").hidden = !p;
    box("unlink").hidden = true;
    ["stats", "team", "coll", "coll-count"].forEach(function (n) { out(n).textContent = ""; });
    if (!p) return;

    var S = out("stats");
    S.appendChild(stat(L("Spielerstufe", "Player level"), num(p.level)));
    S.appendChild(stat(L("Kampagne", "Campaign"), num(p.stage), num(DATA.stages), L("Stufen geschafft", "stages cleared")));
    S.appendChild(stat(L("Die Endlose Prüfung", "The Endless Trial"), num(p.arena), num(DATA.arena), L("Etagen geschafft", "floors cleared")));
    S.appendChild(stat(L("Traumturm", "Dream Tower"), num(p.tower), num(DATA.tower), L("Etagen geschafft", "floors cleared")));
    S.appendChild(stat(L("Der Riss", "The Rift"), num(p.riftBest), 0, L("Schaden im besten Versuch", "damage in the best attempt")));
    S.appendChild(stat(L("Gewonnene Kämpfe", "Battles won"), num(p.wins)));
    S.appendChild(stat(L("Besiegte Bosse", "Bosses defeated"), num(p.bosses)));
    S.appendChild(stat(L("Beschwörungen", "Summons"), num(p.summons)));
    S.appendChild(stat(L("Siege in der Endlosen Prüfung", "Wins in the Endless Trial"), num(p.arenaWins)));
    S.appendChild(stat(L("Schlünde geschafft", "Dungeons cleared"), num(p.dungeons)));
    S.appendChild(stat(L("Erfolge", "Achievements"), num(p.achievementTiers), 0, L("Stufen erreicht", "tiers reached")));

    var team = (Array.isArray(p.team) ? p.team : []).slice(0, MAX_TEAM);
    var TM = out("team");
    TM.textContent = "";
    team.forEach(function (m) {
      var f = m && typeof m.id === "string" ? FIG[m.id] : null;
      TM.appendChild(item(f ? keeperCard(f, m.level, m.stars, 0, false) : otherCard()));
    });
    TM.hidden = team.length === 0;
    out("team-empty").hidden = team.length > 0;

    var own = {}, unknown = 0;
    (Array.isArray(p.keepers) ? p.keepers : []).forEach(function (k) {
      if (k && typeof k.id === "string" && FIG[k.id]) own[k.id] = k; else unknown++;
    });
    var order = FIGS.slice().sort(function (a, b) {
      return (own[b.id] ? 1 : 0) - (own[a.id] ? 1 : 0) || num(b.rar) - num(a.rar) || String(a.name).localeCompare(String(b.name), L("de", "en"));
    });
    var C = out("coll");
    C.textContent = "";
    order.forEach(function (f) {
      var k = own[f.id];
      C.appendChild(item(k ? keeperCard(f, k.level, k.stars, k.count, false) : keeperCard(f, 0, 0, 0, true)));
    });
    var have = Object.keys(own).length, others = num(p.others) + unknown;
    out("coll-count").textContent = EN
      ? have + " of " + FIGS.length + " keepers from the wiki" + (others ? ", plus " + others + " more" : "") + "."
      : have + " von " + FIGS.length + " Keepern aus dem Wiki" + (others ? ", dazu " + others + (others === 1 ? " weiterer" : " weitere") : "") + ".";
  }
  async function loadProfile(focus) {
    var r = await run("HubProfile", {});
    if (!r.ok) throw new HubError("server");
    if (r.state === "active") { say("account-msg", ""); render(r); show("account", focus); return; }
    if (r.state === "claimed") {
      var s = await run("HubLink", { action: "status" });
      if (s.ok && s.state === "claimed") { showWait(s, focus); return; }
    }
    toCode(r.ended ? T.ended : "", false, focus);
  }
  // Trennt die Verbindung und löscht die anonyme Kennung dieses Browsers bei Unity.
  // Das Spielkonto kann diese Seite nicht löschen: sie meldet sich nie als das Spielkonto an.
  async function leave(text) {
    var r = await run("HubLink", { action: "unlink" });
    if (!r.ok) throw new HubError("busy");
    var deleted = true;
    try { await http("DELETE", AUTH + "/v1/users/" + encodeURIComponent(session.pid), undefined, { project: true, bearer: token }); }
    catch (e) { deleted = false; }
    forget();
    toIntro(deleted ? text : T.unlinkedKept, true);
  }

  // ---------------------------------------------------------------- Knöpfe
  var lastReload = 0;
  var acts = {
    start: function () {
      guard(async function () {
        say("intro-msg", "");
        try { localStorage.setItem(KEY + "_probe", "1"); localStorage.removeItem(KEY + "_probe"); }
        catch (e) { say("intro-msg", T.storage, true); return; }
        say("intro-msg", T.loading);
        try { await signIn(true); say("intro-msg", ""); toCode("", false, true); if (input) input.focus(); }
        catch (e) { say("intro-msg", reason(e), true); }
      });
    },
    retry: function () { guard(start); },
    cancel: function () {
      guard(async function () {
        try {
          var r = await run("HubLink", { action: "unlink" });
          if (!r.ok) throw new HubError("busy");
          toCode(T.cancelled, false, true);
        } catch (e) { fail(e, "wait-msg"); }
      });
    },
    forget: function () {
      guard(async function () { try { await leave(T.forgot); } catch (e) { fail(e, "code-msg"); } });
    },
    reload: function () {
      if (Date.now() - lastReload < RELOAD_MS) return;
      lastReload = Date.now();
      guard(async function () {
        say("account-msg", T.loading);
        try { await loadProfile(false); if (current === "account") say("account-msg", L("Stand neu geladen.", "Reloaded.")); }
        catch (e) { fail(e, "account-msg"); }
      });
    },
    unlink: function () { var b = box("unlink"); b.hidden = false; var y = b.querySelector('[data-act="unlink-no"]'); if (y) y.focus(); },
    "unlink-no": function () { box("unlink").hidden = true; var u = root.querySelector('[data-act="unlink"]'); if (u) u.focus(); },
    "unlink-yes": function () {
      guard(async function () { try { await leave(T.unlinked); } catch (e) { fail(e, "account-msg"); } });
    }
  };
  root.addEventListener("click", function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest("[data-act]") : null;
    if (!b || !root.contains(b)) return;
    var fn = acts[b.getAttribute("data-act")];
    if (fn) { ev.preventDefault(); fn(); }
  });

  // Ein anderes Fenster hat verbunden, getrennt oder nur den Anmelde-Schlüssel erneuert.
  window.addEventListener("storage", function (e) {
    if (e.key !== null && e.key !== KEY) return;
    var s = load();
    if (!s) { if (session) { session = null; token = ""; toIntro(T.otherTab, false); } return; }
    if (!session || s.pid !== session.pid) { token = ""; guard(start); return; }
    session = s;
  });

  start();
})();
