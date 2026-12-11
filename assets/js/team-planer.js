// Erzeugt von web_extra.py (Claude 2026-12-08): der Team-Planer des Wikis (wiki/team-planer.html, en/wiki/team-planer.html).
// Keeper aus figuren.js / figuren-en.js (nur öffentliche Keeper); Elemente, Faktoren, Rollen und Zwillingsbund aus den
// Seiten des Wikis und dem Export des Spiels. Das Team steht in der Adresse (#team=...&gegner=...), damit man es teilen kann.
(function () {
  "use strict";
  var D = {"max": 4, "min": 2, "m": [[1, 0.8, 1.25, 1, 1], [1.25, 1, 0.8, 1, 1], [0.8, 1.25, 1, 1, 1], [1, 1, 1, 1, 1], [1, 1, 1, 1, 1]], "files": ["ember", "tide", "bloom", "lunar", "astral"], "twin": ["igo", "ames"], "tank": 0, "guard": 5, "healer": 3, "de": {"empty": "– leer –", "anyFoe": "– alle Elemente zeigen –", "pick": "Wähle oben mindestens einen Keeper.", "teamH": "Rollen im Team", "elH": "Elemente", "noFront": "Kein Tank und kein Wächter: Niemand zieht die Angriffe der Gegner auf sich.", "noHealer": "Kein Heiler im Team.", "tooFew": "Für Bosse und viele Spielmodi braucht es mindestens 2 Keeper.", "capFoe": "Deine Keeper gegen einen Gegner des Elements {el}", "keeper": "Keeper", "youHit": "Dein Angriff", "foeHits": "Angriff des Gegners", "normal": "normal", "capAll": "Gegen welches Element deine Keeper stärker oder schwächer treffen", "foeEl": "Gegner-Element", "adv": "trifft stärker (+25 %)", "dis": "trifft schwächer (−20 %)", "none": "–", "copied": "Link kopiert.", "copyFail": "Kopieren ging nicht. Der Link steht jetzt in der Adresszeile.", "pickFirst": "Wähle zuerst einen Keeper.", "pct": " %", "twin": "Zwillingsbund", "twinText": "Stehen Igo und Ames zusammen im Team, haben beide × 1,75 Angriff und Verteidigung. In Kämpfen der Kampagne ruht er.", "cbH": "Kombinationen im Team", "cbNone": "Dieses Team löst keine der Kombinationen aus.", "miss": "Dazu fehlt: {part}.", "missSecond": "Dazu fehlt ein zweiter Keeper mit {part}.", "cand": "Infrage kommen:", "cbMore": "Wie die Kombinationen wirken, steht unter", "cbMoreLink": "Effekte → Kombinationen", "kfH": "Effekte und passive Fähigkeiten", "kfCap": "Welche Effekte deine Keeper setzen und welche passive Fähigkeit sie haben", "kfFx": "Effekte", "kfPas": "Passive Fähigkeit", "el": ["Glut", "Flut", "Blüte", "Mond", "Astral"], "roles": [{"name": "Tank", "short": "Hält die Front."}, {"name": "Schaden", "short": "Richtet den meisten Schaden an."}, {"name": "Unterstützer", "short": "Macht das Team stärker."}, {"name": "Heiler", "short": "Hält das Team am Leben."}, {"name": "Kontrolle", "short": "Setzt Gegner außer Gefecht."}, {"name": "Wächter", "short": "Schützt das ganze Team."}], "fx": {"burn": "Verbrennung", "poison": "Vergiftung", "armor": "Rüstungsbruch", "healred": "Heilungsreduktion", "regen": "Regeneration", "dr": "Schadensreduktion", "ignite": "Entzündender Treffer", "heavy": "Schwerer Treffer", "cleanse": "Reinigung", "dispel": "Entfernen"}, "react": {"tox": {"name": "Toxische Explosion", "text": "Trifft ein entzündender Treffer ein vergiftetes Ziel, verbrennt er bis zu 3 Giftstapel."}, "shatter": {"name": "Zerschmetterung", "text": "Trifft ein schwerer Treffer ein Ziel mit Rüstungsbruch, richtet er 25 % mehr Schaden an."}}, "cb": {"tox": "Gift + Entzünden", "shatter": "Rüstung brechen + schwer treffen", "burn": "Verbrennung stapeln", "hold": "Durchhalten", "cleanse": "Effekte der Gegner loswerden", "dispel": "Gegner, die sich heilen oder schützen"}, "by": {"abyssal_kraken": [["armor", "Ultimative Fähigkeit"], ["heavy", "Aktive Fähigkeit"]], "ames": [["burn", "Aktive Fähigkeit"], ["armor", "Aktive Fähigkeit"], ["heavy", "Ultimative Fähigkeit"]], "astral_sentinel": [["dr", "Aktive Fähigkeit"], ["dr", "Ultimative Fähigkeit"]], "bramble_lynx": [["dispel", "Ultimative Fähigkeit"]], "celestial_dragon": [["burn", "Aktive Fähigkeit"], ["ignite", "Ultimative Fähigkeit"], ["heavy", "Ultimative Fähigkeit"]], "cinder_badger": [["burn", "Aktive Fähigkeit"], ["burn", "Ultimative Fähigkeit"]], "cinder_sprite": [["burn", "Standardangriff"], ["regen", "Ultimative Fähigkeit"]], "comet_fox": [["burn", "Ultimative Fähigkeit"], ["ignite", "Ultimative Fähigkeit"]], "coral_warden": [["cleanse", "Ultimative Fähigkeit"]], "crystal_golem": [["armor", "Aktive Fähigkeit"], ["heavy", "Ultimative Fähigkeit"]], "eclipse_empress": [["dispel", "Aktive Fähigkeit"], ["dispel", "Ultimative Fähigkeit"]], "ember_fox": [["burn", "Aktive Fähigkeit"], ["burn", "Ultimative Fähigkeit"], ["ignite", "Ultimative Fähigkeit"]], "ember_phoenix": [["regen", "Aktive Fähigkeit"], ["regen", "Ultimative Fähigkeit"]], "flicker_pup": [["burn", "Standardangriff"]], "forest_spirit": [["poison", "Standardangriff"], ["regen", "Ultimative Fähigkeit"]], "igo": [["armor", "Aktive Fähigkeit"], ["dr", "Ultimative Fähigkeit"], ["cleanse", "Ultimative Fähigkeit"], ["dispel", "Aktive Fähigkeit"]], "leviathan_queen": [["dr", "Ultimative Fähigkeit"], ["dispel", "Aktive Fähigkeit"]], "lunar_owl": [["armor", "Aktive Fähigkeit"]], "magma_titan": [["burn", "Aktive Fähigkeit"], ["dr", "Aktive Fähigkeit"], ["heavy", "Ultimative Fähigkeit"]], "moon_hare": [["regen", "Ultimative Fähigkeit"], ["cleanse", "Aktive Fähigkeit"]], "nightling": [["dispel", "Ultimative Fähigkeit"]], "nova_falcon": [["dispel", "Aktive Fähigkeit"]], "pearl_otter": [["cleanse", "Aktive Fähigkeit"]], "ripple_minnow": [["dr", "Ultimative Fähigkeit"]], "shade_panther": [["armor", "Aktive Fähigkeit"], ["healred", "Aktive Fähigkeit"]], "sprout_cub": [["dr", "Aktive Fähigkeit"]], "star_carapace": [["armor", "Standardangriff"], ["dr", "Ultimative Fähigkeit"], ["heavy", "Aktive Fähigkeit"]], "star_wolf": [["dispel", "Aktive Fähigkeit"]], "stardust_moth": [["regen", "Ultimative Fähigkeit"]], "thorn_viper": [["poison", "Standardangriff"], ["poison", "Aktive Fähigkeit"], ["poison", "Ultimative Fähigkeit"], ["heavy", "Aktive Fähigkeit"]], "tide_serpent": [["armor", "Ultimative Fähigkeit"]], "verdant_stag": [["regen", "Ultimative Fähigkeit"]], "world_tree_warden": [["regen", "Aktive Fähigkeit"], ["cleanse", "Ultimative Fähigkeit"]]}, "pas": {"abyssal_kraken": ["Grabendruck", "Schlägt härter, je tiefer der Kampf geht."], "ames": ["Feuertaufe", "Schlägt härter, je näher sie dem Fallen kommt — bis zu +60% Angriff nahe dem Tod."], "astral_sentinel": ["Astralschutz", "Ein leises Schimmern, das das Schlimmste ablenkt."], "bramble_lynx": ["Dornenfell", "Ließ sein Fell durch eine Dornenhecke wachsen."], "celestial_dragon": ["Lebendes Sternbild", "Aus demselben Stoff wie die Sterne, zwischen denen er fliegt."], "cinder_badger": ["Gestaute Hitze", "Läuft heißer, je länger ein Kampf sich zieht."], "cinder_sprite": ["Warmer Funke", "Ein Funke, der nie ganz erlischt, egal wie dunkel es wird."], "comet_fox": ["Nachziehendes Licht", "Lässt die Luft schimmern, allein vom Hindurchziehen."], "coral_warden": ["Riffwache", "Wurde zäh, wo die Strömungen am rauesten sind."], "crystal_golem": ["Kristallhaut", "Bricht einen Teil der einkommenden Wucht."], "eclipse_empress": ["Herrscherin der Schatten", "Jeder dunkle Winkel des Traums gehorcht ihr."], "ember_fox": ["Entfachter Geist", "Im Kampf etwas mutiger."], "ember_phoenix": ["Ewige Glut", "Eine Flamme, die sich weigert, als letzte zu erlöschen."], "flicker_pup": ["Rastloser Funke", "Zu aufgeregt, um je lange still zu halten."], "forest_spirit": ["Verwurzelte Ruhe", "Fester Stand, fester Sinn."], "igo": ["Gezeitenwache", "Einmal pro Kampf weigert er sich zu fallen und kehrt mit 30% HP zurück."], "leviathan_queen": ["Herrschergezeiten", "Der Ozean selbst scheint sich ihr zu beugen."], "lunar_owl": ["Scharfe Augen", "Sieht jede Lücke, bevor sie entsteht."], "magma_titan": ["Geschmolzener Kern", "Kühlt nie genug ab, um sicher berührbar zu sein."], "moon_hare": ["Sanftes Leuchten", "Eine ruhige, festigende Gegenwart."], "nightling": ["Halb gesehen", "Nie ganz dort, wo man es erwartet."], "nova_falcon": ["Aufwind", "Reitet Strömungen, die nur er spüren kann."], "pearl_otter": ["Auftrieb", "Findet immer einen Weg, oben zu bleiben."], "ripple_minnow": ["Sicherheit in der Menge", "Nie wirklich allein, auch wenn es so aussieht."], "shade_panther": ["Ungesehen", "Verschmilzt mit jedem Schatten, in dem es steht."], "sprout_cub": ["Dicke Borke", "Jung, aber schon zäher als es aussieht."], "star_carapace": ["Sternenschale", "Ein leises Schimmern, das das Schlimmste ablenkt."], "star_wolf": ["Nachtsicht", "Verfehlt im Dunkeln nie einen Schritt."], "stardust_moth": ["Zum Licht gezogen", "Folgt jedem Licht, das im Kampf noch übrig ist."], "thorn_viper": ["Giftschicht", "Zähne, die nie ganz aufhören zu brennen."], "tide_serpent": ["Glitschige Schuppen", "Schwer festzunageln, schwerer zu fangen."], "verdant_stag": ["Alter Bestand", "Trägt die Ruhe eines Waldes in sich, der seit Ewigkeiten steht."], "world_tree_warden": ["Uralte Wurzeln", "Reicht tiefer, als je ein Traum es gebraucht hat."]}, "front": "Tank oder Wächter"}, "en": {"empty": "– empty –", "anyFoe": "– show all elements –", "pick": "Pick at least one keeper above.", "teamH": "Roles in the team", "elH": "Elements", "noFront": "No tank and no guardian: nobody draws the enemies' attacks.", "noHealer": "No healer in the team.", "tooFew": "Bosses and many game modes need at least 2 keepers.", "capFoe": "Your keepers against a foe of the element {el}", "keeper": "Keeper", "youHit": "Your attack", "foeHits": "Foe's attack", "normal": "normal", "capAll": "Against which element your keepers hit harder or weaker", "foeEl": "Foe's element", "adv": "hits harder (+25%)", "dis": "hits weaker (−20%)", "none": "–", "copied": "Link copied.", "copyFail": "Copying did not work. The link is now in the address bar.", "pickFirst": "Pick a keeper first.", "pct": "%", "twin": "Twin Bond", "twinText": "When Igo and Ames are in the same team, both have × 1.75 attack and defense. In campaign fights it rests.", "cbH": "Combos in the team", "cbNone": "This team sets off none of the combos.", "miss": "Missing: {part}.", "missSecond": "Missing: a second keeper with {part}.", "cand": "Candidates:", "cbMore": "How the combos work is under", "cbMoreLink": "Effects → Combos", "kfH": "Effects and passive skills", "kfCap": "Which effects your keepers apply and which passive skill they have", "kfFx": "Effects", "kfPas": "Passive skill", "el": ["Ember", "Tide", "Bloom", "Lunar", "Astral"], "roles": [{"name": "Tank", "short": "Holds the front line."}, {"name": "Damage", "short": "Deals the most damage."}, {"name": "Support", "short": "Makes the team stronger."}, {"name": "Healer", "short": "Keeps the team alive."}, {"name": "Control", "short": "Puts enemies out of action."}, {"name": "Guardian", "short": "Protects the whole team."}], "fx": {"burn": "Burn", "poison": "Poison", "armor": "Armor Break", "healred": "Healing Reduction", "regen": "Regeneration", "dr": "Damage Reduction", "ignite": "Igniting hit", "heavy": "Heavy hit", "cleanse": "Cleanse", "dispel": "Dispel"}, "react": {"tox": {"name": "Toxic Blast", "text": "When an igniting hit strikes a poisoned target, it burns up to 3 poison stacks."}, "shatter": {"name": "Shatter", "text": "When a heavy hit strikes a target with Armor Break, it deals 25% more damage."}}, "cb": {"tox": "Poison + ignite", "shatter": "Break armor + hit heavy", "burn": "Stacking Burn", "hold": "Holding out", "cleanse": "Getting rid of the foes' effects", "dispel": "Foes that heal or shield themselves"}, "by": {"abyssal_kraken": [["armor", "Ultimate"], ["heavy", "Active Skill"]], "ames": [["burn", "Active Skill"], ["armor", "Active Skill"], ["heavy", "Ultimate"]], "astral_sentinel": [["dr", "Active Skill"], ["dr", "Ultimate"]], "bramble_lynx": [["dispel", "Ultimate"]], "celestial_dragon": [["burn", "Active Skill"], ["ignite", "Ultimate"], ["heavy", "Ultimate"]], "cinder_badger": [["burn", "Active Skill"], ["burn", "Ultimate"]], "cinder_sprite": [["burn", "Basic attack"], ["regen", "Ultimate"]], "comet_fox": [["burn", "Ultimate"], ["ignite", "Ultimate"]], "coral_warden": [["cleanse", "Ultimate"]], "crystal_golem": [["armor", "Active Skill"], ["heavy", "Ultimate"]], "eclipse_empress": [["dispel", "Active Skill"], ["dispel", "Ultimate"]], "ember_fox": [["burn", "Active Skill"], ["burn", "Ultimate"], ["ignite", "Ultimate"]], "ember_phoenix": [["regen", "Active Skill"], ["regen", "Ultimate"]], "flicker_pup": [["burn", "Basic attack"]], "forest_spirit": [["poison", "Basic attack"], ["regen", "Ultimate"]], "igo": [["armor", "Active Skill"], ["dr", "Ultimate"], ["cleanse", "Ultimate"], ["dispel", "Active Skill"]], "leviathan_queen": [["dr", "Ultimate"], ["dispel", "Active Skill"]], "lunar_owl": [["armor", "Active Skill"]], "magma_titan": [["burn", "Active Skill"], ["dr", "Active Skill"], ["heavy", "Ultimate"]], "moon_hare": [["regen", "Ultimate"], ["cleanse", "Active Skill"]], "nightling": [["dispel", "Ultimate"]], "nova_falcon": [["dispel", "Active Skill"]], "pearl_otter": [["cleanse", "Active Skill"]], "ripple_minnow": [["dr", "Ultimate"]], "shade_panther": [["armor", "Active Skill"], ["healred", "Active Skill"]], "sprout_cub": [["dr", "Active Skill"]], "star_carapace": [["armor", "Basic attack"], ["dr", "Ultimate"], ["heavy", "Active Skill"]], "star_wolf": [["dispel", "Active Skill"]], "stardust_moth": [["regen", "Ultimate"]], "thorn_viper": [["poison", "Basic attack"], ["poison", "Active Skill"], ["poison", "Ultimate"], ["heavy", "Active Skill"]], "tide_serpent": [["armor", "Ultimate"]], "verdant_stag": [["regen", "Ultimate"]], "world_tree_warden": [["regen", "Active Skill"], ["cleanse", "Ultimate"]]}, "pas": {"abyssal_kraken": ["Trench Pressure", "Hits harder the deeper the fight goes."], "ames": ["Baptism of Fire", "Hits harder the closer she comes to falling — up to +60% attack near death."], "astral_sentinel": ["Astral Ward", "A quiet shimmer that deflects the worst of it."], "bramble_lynx": ["Thorned Coat", "Grew its fur through a hedge of brambles."], "celestial_dragon": ["Living Constellation", "Made of the same stuff as the stars it flies among."], "cinder_badger": ["Banked Heat", "Runs warmer the longer a fight drags on."], "cinder_sprite": ["Warm Spark", "A spark that never quite burns out, no matter the dark."], "comet_fox": ["Trailing Light", "Leaves the air shimmering just from passing through."], "coral_warden": ["Reef Guard", "Grew tough where the currents are roughest."], "crystal_golem": ["Crystalline Hide", "Refracts a portion of incoming force."], "eclipse_empress": ["Sovereign of Shadow", "Every dark corner of the dream answers to her."], "ember_fox": ["Kindled Spirit", "Slightly bolder in a fight."], "ember_phoenix": ["Eternal Ember", "A flame that refuses to be the last one out."], "flicker_pup": ["Restless Spark", "Too excitable to ever stay still for long."], "forest_spirit": ["Rooted Calm", "Steady footing, steady mind."], "igo": ["Tide Ward", "Once per battle, refuses to fall and surges back at 30% HP."], "leviathan_queen": ["Sovereign Tide", "The ocean itself seems to defer to her."], "lunar_owl": ["Keen Eyes", "Sees every opening before it appears."], "magma_titan": ["Molten Core", "Never quite cools down enough to be safe to touch."], "moon_hare": ["Gentle Glow", "A quiet, steadying presence."], "nightling": ["Half-Seen", "Never quite where you expect it to be."], "nova_falcon": ["Updraft", "Rides currents that only it can feel."], "pearl_otter": ["Buoyant", "Always finds a way to stay afloat."], "ripple_minnow": ["Safety in Numbers", "Never truly alone, even when it looks that way."], "shade_panther": ["Unseen", "Blends into whatever shadow it's standing in."], "sprout_cub": ["Thick Bark", "Young, but already tougher than it looks."], "star_carapace": ["Stellar Shell", "A quiet shimmer that deflects the worst of it."], "star_wolf": ["Night Vision", "Never misses a step in the dark."], "stardust_moth": ["Drawn to Light", "Follows whatever light is left in the fight."], "thorn_viper": ["Toxic Coating", "Fangs that never quite stop stinging."], "tide_serpent": ["Slippery Scales", "Hard to pin down, harder to catch."], "verdant_stag": ["Old Growth", "Carries the calm of a forest that's stood for ages."], "world_tree_warden": ["Ancient Roots", "Reaches deeper than any dream has ever needed."]}, "front": "Tank or Guardian"}, "who": {"burn": ["ames", "celestial_dragon", "magma_titan", "ember_fox", "cinder_badger", "cinder_sprite", "comet_fox", "flicker_pup"], "poison": ["thorn_viper", "forest_spirit"], "armor": ["ames", "igo", "abyssal_kraken", "crystal_golem", "lunar_owl", "star_carapace", "shade_panther", "tide_serpent"], "healred": ["shade_panther"], "regen": ["ember_phoenix", "world_tree_warden", "verdant_stag", "moon_hare", "cinder_sprite", "forest_spirit", "stardust_moth"], "dr": ["igo", "leviathan_queen", "magma_titan", "astral_sentinel", "star_carapace", "ripple_minnow", "sprout_cub"], "ignite": ["celestial_dragon", "ember_fox", "comet_fox"], "heavy": ["ames", "celestial_dragon", "magma_titan", "abyssal_kraken", "crystal_golem", "star_carapace", "thorn_viper"], "cleanse": ["igo", "world_tree_warden", "moon_hare", "coral_warden", "pearl_otter"], "dispel": ["igo", "eclipse_empress", "leviathan_queen", "star_wolf", "bramble_lynx", "nova_falcon", "nightling"]}};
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
    // combos of the effects page: which ones this team sets off, which part is missing
    var tid = {}, uniq = [];
    t.forEach(function (k) { if (!tid[k.id]) { tid[k.id] = true; uniq.push(k); } });
    function who(keys) { return uniq.filter(function (k) { return keys.some(function (key) { return D.who[key].indexOf(k.id) >= 0; }); }); }
    function others(keys) {
      var seen = {}, res = [];
      keys.forEach(function (key) { D.who[key].forEach(function (id) { if (!tid[id] && !seen[id] && K[id]) { seen[id] = true; res.push(K[id].name); } }); });
      return res.join(", ");
    }
    function names(arr) { return arr.map(function (k) { return k.name; }).join(", "); }
    var front = uniq.filter(function (k) { return R[k.role] === D.tank || R[k.role] === D.guard; });
    var combos = [
      { key: "tox", parts: [[L.fx.poison, who(["poison"]), ["poison"]], [L.fx.ignite, who(["ignite"]), ["ignite"]]] },
      { key: "shatter", parts: [[L.fx.armor, who(["armor"]), ["armor"]], [L.fx.heavy, who(["heavy"]), ["heavy"]]] },
      { key: "burn", parts: [[L.fx.burn, who(["burn"]), ["burn"]]], need: 2 },
      { key: "hold", parts: [[L.fx.dr + " / " + L.fx.regen, who(["dr", "regen"]), ["dr", "regen"]], [L.front, front, null]] },
      { key: "cleanse", parts: [[L.fx.cleanse, who(["cleanse"]), ["cleanse"]]], quiet: true },
      { key: "dispel", parts: [[L.fx.dispel, who(["dispel"]), ["dispel"]]], quiet: true }
    ];
    var b3 = make("div", "frame box"), ul3 = make("ul", "tp-combos"), shown = 0;
    b3.appendChild(make("h2", "", L.cbH));
    combos.forEach(function (c) {
      var min = c.need || 1;
      var full = c.parts.every(function (p) { return p[1].length >= min; });
      var any = c.parts.some(function (p) { return p[1].length > 0; });
      if (!any || (!full && c.quiet)) return;
      var li = make("li", full ? "tp-on" : "tp-half");
      li.appendChild(make("strong", "", (full ? "✓ " : "○ ") + L.cb[c.key]));
      li.appendChild(document.createTextNode(" – " + c.parts.filter(function (p) { return p[1].length; })
        .map(function (p) { return p[0] + ": " + names(p[1]); }).join(" · ")));
      var more;
      if (full && L.react[c.key]) more = L.react[c.key].name + ": " + L.react[c.key].text;
      if (!full) {
        var miss = c.parts.filter(function (p) { return p[1].length < min; })[0], cand = miss[2] ? others(miss[2]) : "";
        more = (miss[1].length ? L.missSecond : L.miss).replace("{part}", miss[0]) + (cand ? " " + L.cand + " " + cand + "." : "");
      }
      if (more) { li.appendChild(make("br")); li.appendChild(make("span", "muted", more)); }
      ul3.appendChild(li); shown++;
    });
    if (shown) b3.appendChild(ul3); else b3.appendChild(make("p", "muted", L.cbNone));
    var p3 = make("p", "muted small"), a3 = make("a", "", L.cbMoreLink);
    a3.href = "effekte.html#kombinationen";
    p3.appendChild(document.createTextNode(L.cbMore + " ")); p3.appendChild(a3); p3.appendChild(document.createTextNode("."));
    b3.appendChild(p3);
    out.appendChild(b3);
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
    // effects and passive skill of every keeper
    var b4 = make("div", "frame box");
    b4.appendChild(make("h2", "", L.kfH));
    tb = table(L.kfCap, [L.keeper, L.kfFx, L.kfPas]);
    uniq.forEach(function (k) {
      tr = document.createElement("tr"); th = make("th"); th.scope = "row";
      th.appendChild(crystal(k.el)); th.appendChild(document.createTextNode(k.name)); tr.appendChild(th);
      var order = [], when = {};
      (L.by[k.id] || []).forEach(function (x) {
        if (!when[x[0]]) { when[x[0]] = []; order.push(x[0]); }
        if (when[x[0]].indexOf(x[1]) < 0) when[x[0]].push(x[1]);
      });
      tr.appendChild(make("td", order.length ? "" : "muted", order.length ? order.map(function (key) { return L.fx[key] + " (" + when[key].join(", ") + ")"; }).join("; ") : L.none));
      td = make("td"); var ps = L.pas[k.id];
      if (ps) { td.appendChild(make("strong", "", ps[0])); td.appendChild(document.createTextNode(": " + ps[1])); } else td.textContent = L.none;
      tr.appendChild(td);
      tb.body.appendChild(tr);
    });
    b4.appendChild(tb.wrap);
    out.appendChild(b4);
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
