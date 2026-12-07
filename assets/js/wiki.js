// DreamKeepers – Wiki: Keeper-Tabelle suchen, filtern und sortieren. Kein Tracking, keine Cookies, keine fremden Server.
// Ohne JavaScript bleibt die ganze Tabelle lesbar; nur Suche und Sortierung fehlen dann.
(function () {
  "use strict";
  var table = document.getElementById("keeper-tabelle");
  if (!table || !table.tBodies.length) return;
  var body = table.tBodies[0];
  var rows = Array.prototype.slice.call(body.rows);
  var search = document.getElementById("suche");
  var selects = { el: document.getElementById("f-el"), role: document.getElementById("f-rolle"), rar: document.getElementById("f-rar") };
  var count = document.querySelector(".count");
  var EN = document.documentElement.lang === "en";   // englische Keeper-Tabelle unter en/wiki/keeper/ (2026-12-07)

  function filter() {
    var text = search ? search.value.trim().toLowerCase() : "";
    var shown = 0;
    rows.forEach(function (r) {
      var ok = !text || (r.getAttribute("data-name") || "").indexOf(text) >= 0;
      Object.keys(selects).forEach(function (key) {
        var s = selects[key];
        if (ok && s && s.value !== "" && r.getAttribute("data-" + key) !== s.value) ok = false;
      });
      r.hidden = !ok;
      if (ok) shown++;
    });
    if (count) count.textContent = EN ? (shown === 0 ? "No keeper matches this selection." : shown + (shown === 1 ? " keeper" : " keepers"))
      : (shown === 0 ? "Kein Keeper passt zu dieser Auswahl." : shown + " Keeper");
  }
  if (search) search.addEventListener("input", filter);
  Object.keys(selects).forEach(function (key) { if (selects[key]) selects[key].addEventListener("change", filter); });

  // Sortieren: ein Klick auf die Spaltenüberschrift, ein zweiter dreht die Richtung
  var heads = Array.prototype.slice.call(table.tHead.rows[0].cells);
  var current = null, dir = 1;
  heads.forEach(function (th) {
    var key = th.getAttribute("data-sort");
    if (!key) return;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "sort";
    while (th.firstChild) b.appendChild(th.firstChild);
    th.appendChild(b);
    b.addEventListener("click", function () {
      var text = key === "name";
      var bigFirst = key === "rar" || key === "hp" || key === "atk" || key === "def" || key === "spd";
      if (current === key) dir = -dir; else { current = key; dir = bigFirst ? -1 : 1; }
      rows.sort(function (a, c) {
        var x = a.getAttribute("data-" + key), y = c.getAttribute("data-" + key);
        var d = text ? x.localeCompare(y, "de") : (+x) - (+y);
        return d * dir || a.getAttribute("data-name").localeCompare(c.getAttribute("data-name"), "de");
      });
      rows.forEach(function (r) { body.appendChild(r); });
      heads.forEach(function (o) { o.removeAttribute("aria-sort"); });
      th.setAttribute("aria-sort", dir > 0 ? "ascending" : "descending");
    });
  });

  filter();
})();
