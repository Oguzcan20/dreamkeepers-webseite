// DreamKeepers – Webseite. Kein Tracking, keine Cookies, keine fremden Server.
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  // Menü auf dem Handy
  var btn = document.querySelector(".menu-btn"), nav = document.querySelector(".nav");
  if (btn && nav) btn.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });

  // Sanftes Einblenden beim Scrollen
  var items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("shown"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (el) { io.observe(el); });
  } else items.forEach(function (el) { el.classList.add("shown"); });

  // Download-Knopf: ohne Link bleibt er gesperrt
  document.querySelectorAll("[data-download]").forEach(function (a) {
    var url = a.getAttribute("data-download");
    if (url) {
      a.href = url; a.removeAttribute("aria-disabled");
      document.querySelectorAll("[data-download-hinweis]").forEach(function (h) { h.hidden = true; });
    }
    else a.addEventListener("click", function (ev) { ev.preventDefault(); });
  });

  // Figuren. Englische Seiten (en/, <html lang="en">, seit 2026-12-07): englische Wörter, Bilder eine Ebene höher.
  var EN = document.documentElement.lang === "en", ROOT = EN ? "../" : "";
  var EL = ["Glut", "Flut", "Blüte", "Mond", "Astral"], ELF = ["ember", "tide", "bloom", "lunar", "astral"];
  var RAR = ["Gewöhnlich", "Ungewöhnlich", "Selten", "Episch", "Legendär", "Mythisch", "Exklusiv"];
  if (EN) {
    EL = ["Ember", "Tide", "Bloom", "Lunar", "Astral"];
    RAR = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic", "Exclusive"];
  }
  var data = window.DK_FIGUREN || [];
  var dlg = document.getElementById("figur");

  function card(f) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "card frame el-" + f.el;
    b.setAttribute("aria-label", f.name + ", " + EL[f.el] + ", " + RAR[f.rar]);
    b.innerHTML =
      '<div class="pic"><img loading="lazy" width="320" height="320" alt="" src="' + ROOT + 'assets/img/figuren/' + f.id + '.jpg">' +
      '<img class="crystal" alt="" src="' + ROOT + 'assets/img/kristall-' + ELF[f.el] + '.png">' +
      (f.bild ? "" : '<span class="soon">' + (EN ? "Picture soon" : "Bild folgt") + "</span>") + "</div>" +
      "<h3></h3>" +
      '<div class="meta"><span></span><span class="rar rar-' + f.rar + '">' + RAR[f.rar] + "</span></div>";
    b.querySelector("h3").textContent = f.name;
    b.querySelector(".meta span").textContent = f.role;
    b.addEventListener("click", function () { show(f); });
    return b;
  }

  function show(f) {
    if (!dlg || !dlg.showModal) return;
    dlg.className = "figure el-" + f.el;
    dlg.querySelector("img").src = ROOT + "assets/img/figuren/" + f.id + ".jpg";
    dlg.querySelector("h2").textContent = f.name;
    dlg.querySelector(".flavor").textContent = EN ? "“" + f.flavor + "”" : "„" + f.flavor + "“";
    dlg.querySelector("[data-el]").textContent = EL[f.el];
    dlg.querySelector("[data-role]").textContent = f.role;
    var r = dlg.querySelector("[data-rar]"); r.textContent = RAR[f.rar]; r.className = "rar rar-" + f.rar;
    dlg.querySelector("[data-soon]").hidden = f.bild;
    var w = dlg.querySelector("[data-wiki]");
    if (w) w.href = "wiki/keeper/" + f.id + ".html";
    dlg.showModal();
  }
  if (dlg) {
    dlg.querySelector(".close").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  }

  // Vorschau auf der Startseite: je Seltenheit gemischt, nur gemalte Bilder
  var prev = document.querySelector("[data-cards='vorschau']");
  if (prev) {
    ["comet_fox", "ember_phoenix", "lunar_owl", "crystal_golem", "celestial_dragon", "verdant_stag", "abyssal_kraken", "eclipse_empress"]
      .forEach(function (id) { var f = data.find(function (x) { return x.id === id; }); if (f) prev.appendChild(card(f)); });
  }

  // Ganze Galerie mit Filtern
  var grid = document.querySelector("[data-cards='alle']");
  if (grid) {
    var state = { el: -1, rar: -1 };
    var countEl = document.querySelector(".count");
    var order = data.slice().sort(function (a, b) { return b.rar - a.rar || a.el - b.el || a.name.localeCompare(b.name, EN ? "en" : "de"); });
    function render() {
      grid.innerHTML = "";
      var n = 0;
      order.forEach(function (f) {
        if ((state.el < 0 || f.el === state.el) && (state.rar < 0 || f.rar === state.rar)) { grid.appendChild(card(f)); n++; }
      });
      if (countEl) countEl.textContent = n + (EN ? (n === 1 ? " keeper" : " keepers") : (n === 1 ? " Figur" : " Figuren"));
      grid.dispatchEvent(new Event("dk-render"));
    }
    document.querySelectorAll(".chip[data-el]").forEach(function (c) {
      c.addEventListener("click", function () {
        state.el = +c.getAttribute("data-el");
        document.querySelectorAll(".chip[data-el]").forEach(function (o) { o.setAttribute("aria-pressed", o === c ? "true" : "false"); });
        render();
      });
    });
    var sel = document.getElementById("seltenheit");
    if (sel) sel.addEventListener("change", function () { state.rar = +sel.value; render(); });
    render();
  }

  // Lange Namen („Sternenstaubmotte“) bleiben auf einer Zeile: nur auf Karten, deren Name breiter ist als die Karte,
  // wird die Schrift kleiner, höchstens auf 70 %. Nach dem Laden der Schrift und bei jeder Größenänderung neu.
  function fitNames() {
    document.querySelectorAll(".card h3").forEach(function (h) {
      h.style.fontSize = "";
      var size = parseFloat(getComputedStyle(h).fontSize), min = size * 0.7;
      while (h.scrollWidth > h.clientWidth + 1 && size > min) { size -= 0.5; h.style.fontSize = size + "px"; }
    });
  }
  if (prev || grid) {
    fitNames();
    if (grid) grid.addEventListener("dk-render", fitNames);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNames);
    var fitTimer;
    window.addEventListener("resize", function () { clearTimeout(fitTimer); fitTimer = setTimeout(fitNames, 120); });
  }

  var y = document.getElementById("jahr");
  if (y) y.textContent = new Date().getFullYear();
})();
