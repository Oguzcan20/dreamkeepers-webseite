// Erzeugt von web_extra.py (Claude 2026-12-08): die Box "Diese Woche im Spiel" der Startseiten.
// Die Daten stammen aus den Tabellen von wiki/spielmodi.html (Wochenplan und Traumsaisons). Eine neue Woche beginnt im
// Spiel am Montag um Mitternacht nach der Uhr des Geräts: Die Box rechnet darum mit der Uhr des Besuchers.
(function () {
  "use strict";
  var D = {"weeks": [{"d": "2026-12-07", "el": "lunar"}, {"d": "2026-12-14", "el": "astral"}, {"d": "2026-12-21", "el": "ember"}, {"d": "2026-12-28", "el": "tide"}, {"d": "2027-01-04", "el": "bloom"}, {"d": "2027-01-11", "el": "lunar"}, {"d": "2027-01-18", "el": "astral"}, {"d": "2027-01-25", "el": "ember"}, {"d": "2027-02-01", "el": "tide"}, {"d": "2027-02-08", "el": "bloom"}, {"d": "2027-02-15", "el": "lunar"}, {"d": "2027-02-22", "el": "astral"}], "seasons": [{"d": "2026-11-23", "el": "astral", "k": "star_wolf"}, {"d": "2026-12-21", "el": "ember", "k": "ember_fox"}, {"d": "2027-01-18", "el": "tide", "k": "tide_serpent"}, {"d": "2027-02-15", "el": "bloom", "k": "forest_spirit"}], "len": 28, "evA": 15, "evB": 21, "duo": [{"d": "2026-12-07", "el": "bloom", "w": 8}, {"d": "2026-12-14", "el": "lunar", "w": 9}, {"d": "2026-12-21", "el": "astral", "w": 10}, {"d": "2026-12-28", "el": "bloom", "w": 11}, {"d": "2027-01-04", "el": "lunar", "w": 12}, {"d": "2027-01-11", "el": "tide", "w": 13}, {"d": "2027-01-18", "el": "astral", "w": 14}, {"d": "2027-01-25", "el": "lunar", "w": 15}, {"d": "2027-02-01", "el": "ember", "w": 16}, {"d": "2027-02-08", "el": "tide", "w": 17}, {"d": "2027-02-15", "el": "bloom", "w": 18}, {"d": "2027-02-22", "el": "lunar", "w": 19}], "de": {"el": "Element der Woche", "boss": "Boss im Riss", "turm": "Turmregel", "saison": "Traumsaison", "keeper": "Saison-Keeper", "evFrom": "Event-Woche ab", "evUntil": "Event-Woche bis", "last": "letzter Tag", "next": "neue Woche in", "none": "Den Plan der nächsten Wochen findest du im Wiki.", "wiki": "wiki/", "duo": "Duo-Traumboss", "duoSub": "Boss von Welt {w} · wechselt montags um 00:00 UTC", "weeks": [{"el": "Mond", "boss": "Nocthera, Schlund der Nacht", "turm": "Rasende Gegner"}, {"el": "Astral", "boss": "Astrael, der Sternenbrecher", "turm": "Glaskanonen"}, {"el": "Glut", "boss": "Ignaroth, Herz der Glut", "turm": "Sternensegen"}, {"el": "Flut", "boss": "Thalassor, die Tiefe", "turm": "Elementflut: Flut"}, {"el": "Blüte", "boss": "Verdania, Mutter der Dornen", "turm": "Halbe Heilung"}, {"el": "Mond", "boss": "Nocthera, Schlund der Nacht", "turm": "Schildwall"}, {"el": "Astral", "boss": "Astrael, der Sternenbrecher", "turm": "Rasende Gegner"}, {"el": "Glut", "boss": "Ignaroth, Herz der Glut", "turm": "Glaskanonen"}, {"el": "Flut", "boss": "Thalassor, die Tiefe", "turm": "Sternensegen"}, {"el": "Blüte", "boss": "Verdania, Mutter der Dornen", "turm": "Elementflut: Blüte"}, {"el": "Mond", "boss": "Nocthera, Schlund der Nacht", "turm": "Halbe Heilung"}, {"el": "Astral", "boss": "Astrael, der Sternenbrecher", "turm": "Schildwall"}], "seasons": [{"name": "Saison der schwebenden Inseln", "keeper": "Sternenwolf"}, {"name": "Saison der Glutnächte", "keeper": "Glutfuchs"}, {"name": "Saison der Gezeiten", "keeper": "Gezeitenschlange"}, {"name": "Saison des Blütenwaldes", "keeper": "Waldgeist"}], "duoNames": ["Verdantor, Uralte Wurzel", "Noctyra, Königin der Nacht", "Elyndor, der Traumherrscher", "Die Entwirrung, Erwacht", "Albtraumwächter, Wiedergeboren", "Kristallwächter, Ungebrochen", "Aetherion, der Unsterbliche Stern", "Morvane, der Endlose Hunger", "Ignivar, Herr der Tiefen Asche", "Thalassor, die Endlose Flut", "Verdantor, die Ewige Wurzel", "Noctyra, die Endlose Nacht"]}, "en": {"el": "Element of the week", "boss": "Rift boss", "turm": "Tower modifier", "saison": "Dream Season", "keeper": "Season keeper", "evFrom": "event week from", "evUntil": "event week until", "last": "last day", "next": "new week in", "none": "The plan of the coming weeks is in the wiki.", "wiki": "wiki/", "duo": "Duo Dream Boss", "duoSub": "boss of world {w} · changes on Mondays at 00:00 UTC", "weeks": [{"el": "Lunar", "boss": "Nocthera, Maw of Night", "turm": "Frenzied foes"}, {"el": "Astral", "boss": "Astrael, the Starbreaker", "turm": "Glass cannons"}, {"el": "Ember", "boss": "Ignaroth, Heart of Embers", "turm": "Star blessing"}, {"el": "Tide", "boss": "Thalassor, the Deep", "turm": "Element surge: Tide"}, {"el": "Bloom", "boss": "Verdania, Mother of Thorns", "turm": "Half healing"}, {"el": "Lunar", "boss": "Nocthera, Maw of Night", "turm": "Shield wall"}, {"el": "Astral", "boss": "Astrael, the Starbreaker", "turm": "Frenzied foes"}, {"el": "Ember", "boss": "Ignaroth, Heart of Embers", "turm": "Glass cannons"}, {"el": "Tide", "boss": "Thalassor, the Deep", "turm": "Star blessing"}, {"el": "Bloom", "boss": "Verdania, Mother of Thorns", "turm": "Element surge: Bloom"}, {"el": "Lunar", "boss": "Nocthera, Maw of Night", "turm": "Half healing"}, {"el": "Astral", "boss": "Astrael, the Starbreaker", "turm": "Shield wall"}], "seasons": [{"name": "Season of the Floating Isles", "keeper": "Star Wolf"}, {"name": "Season of Ember Nights", "keeper": "Ember Fox"}, {"name": "Season of the Tides", "keeper": "Tide Serpent"}, {"name": "Season of the Blooming Wood", "keeper": "Forest Spirit"}], "duoNames": ["Verdantor, Ancient Root", "Noctyra, Queen of Night", "Elyndor, The Dream Sovereign", "The Unraveling, Awakened", "Nightmare Warden, Reborn", "Crystal Sentinel, Unbroken", "Aetherion, the Star Undying", "Morvane, the Endless Hunger", "Ignivar, Lord of the Deep Ash", "Thalassor, the Endless Tide", "Verdantor, the Root Eternal", "Noctyra, the Endless Night"]}};
  var box = document.getElementById("diese-woche");
  if (!box) return;
  var en = document.documentElement.lang === "en", L = en ? D.en : D.de, img = box.getAttribute("data-img") || "";
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function day(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function plus(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function fmt(d, year) {
    if (en) return d.getDate() + " " + MON[d.getMonth()] + (year ? " " + d.getFullYear() : "");
    return d.getDate() + "." + (d.getMonth() + 1) + "." + (year ? d.getFullYear() : "");
  }
  function left(ms) {
    var h = Math.floor(ms / 3600000), d = Math.floor(h / 24);
    h = h % 24;
    if (en) {
      if (d > 0) return d + (d === 1 ? " day" : " days") + (h ? ", " + h + (h === 1 ? " hour" : " hours") : "");
      return h > 0 ? h + (h === 1 ? " hour" : " hours") : "less than an hour";
    }
    if (d > 0) return d + (d === 1 ? " Tag" : " Tagen") + (h ? " und " + h + (h === 1 ? " Stunde" : " Stunden") : "");
    return h > 0 ? h + (h === 1 ? " Stunde" : " Stunden") : "weniger als einer Stunde";
  }
  function q(k) { return box.querySelector('[data-w="' + k + '"]'); }
  function text(el, t) { el.appendChild(document.createTextNode(t)); }
  function render() {
    var now = new Date(), today = plus(now, 0), w = -1, s = -1, i;
    for (i = 0; i < D.weeks.length; i++) { var m = day(D.weeks[i].d); if (m <= today && today < plus(m, 7)) { w = i; break; } }
    var facts = q("fakten"), when = q("zeit");
    if (w < 0) { facts.hidden = true; when.textContent = L.none; return; }
    var mon = day(D.weeks[w].d), T = L.weeks[w];
    when.textContent = fmt(mon, false) + " – " + fmt(plus(mon, 6), true) + " · " + L.next + " " + left(plus(mon, 7) - now);
    facts.textContent = "";
    function row(dt, k) {
      var div = document.createElement("div"), a = document.createElement("dt"), b = document.createElement("dd");
      a.textContent = dt; b.setAttribute("data-w", k); div.appendChild(a); div.appendChild(b); facts.appendChild(div);
      return b;
    }
    var el = row(L.el, "el"), pic = document.createElement("img");
    pic.className = "kr"; pic.src = img + "kristall-" + D.weeks[w].el + ".png"; pic.alt = "";
    el.appendChild(pic); text(el, T.el);
    row(L.boss, "boss").textContent = T.boss;
    row(L.turm, "turm").textContent = T.turm;
    // the duo week runs from Monday 00:00 UTC (game and server count it by world time), not by the visitor's clock
    var u = -1, ms = now.getTime();
    for (i = 0; i < D.duo.length; i++) {
      var dp = D.duo[i].d.split("-"), us = Date.UTC(+dp[0], +dp[1] - 1, +dp[2]);
      if (us <= ms && ms < us + 7 * 86400000) { u = i; break; }
    }
    if (u >= 0) {
      var du = row(L.duo, "duo"), dpic = document.createElement("img"), dl = document.createElement("a"), ds = document.createElement("span");
      dpic.className = "kr"; dpic.src = img + "kristall-" + D.duo[u].el + ".png"; dpic.alt = "";
      dl.href = L.wiki + "spielmodi.html#duo-traumboss"; dl.textContent = L.duoNames[u];
      ds.className = "sub"; ds.textContent = L.duoSub.replace("{w}", D.duo[u].w);
      du.appendChild(dpic); du.appendChild(dl); du.appendChild(ds);
    }
    for (i = 0; i < D.seasons.length; i++) { var st = day(D.seasons[i].d); if (st <= today && today < plus(st, D.len)) { s = i; break; } }
    if (s >= 0) {
      var S = D.seasons[s], ST = L.seasons[s], start = day(S.d), evA = plus(start, D.evA - 1), evB = plus(start, D.evB - 1);
      var dd = row(L.saison, "saison"), sub = document.createElement("span");
      text(dd, ST.name);
      sub.className = "sub"; text(sub, L.keeper + " ");
      if (S.k) { var a = document.createElement("a"); a.href = L.wiki + "keeper/" + S.k + ".html"; a.textContent = ST.keeper; sub.appendChild(a); }
      else text(sub, ST.keeper);
      text(sub, " · " + (today < evA ? L.evFrom + " " + fmt(evA, false) : today <= evB ? L.evUntil + " " + fmt(evB, false)
                                                                                   : L.last + " " + fmt(plus(start, D.len - 1), false)));
      dd.appendChild(sub);
    }
    facts.hidden = false;
  }
  render();
  setInterval(render, 60000);
})();
