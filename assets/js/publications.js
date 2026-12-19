/*
  Publications page behaviour.

  Each <article class="pub"> may hold
    .pub-abstract   shown with the Abstract button
    .pub-bibtex     shown with the BibTeX button, with a Copy button
    .pub-links      links such as PDF or slides, turned into buttons
  Buttons are built here, so a new entry needs no ids or onclick code.
  The author's own name is set in bold automatically.
*/

(function () {
  "use strict";

  var OWN_NAME = /(Rahul Bhadani|R\. Bhadani|Bhadani, R\.|Bhadani, Rahul|Bhadani R\.)/g;
  var uid = 0;

  function highlightName(ref) {
    var walker = document.createTreeWalker(ref, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        return n.parentNode === ref ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      if (!OWN_NAME.test(n.nodeValue)) return;
      OWN_NAME.lastIndex = 0;
      var span = document.createElement("span");
      span.innerHTML = n.nodeValue
        .replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(OWN_NAME, '<span class="me">$1</span>');
      while (span.firstChild) ref.insertBefore(span.firstChild, n);
      ref.removeChild(n);
    });
  }

  function makeToggle(label, panel) {
    var id = "pub-panel-" + (++uid);
    panel.id = id;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "pub-btn";
    b.textContent = label;
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-controls", id);
    b.addEventListener("click", function () {
      var open = b.getAttribute("aria-expanded") !== "true";
      b.setAttribute("aria-expanded", open ? "true" : "false");
      panel.classList.toggle("is-open", open);
    });
    return b;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy") ? resolve() : reject(); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  function setupPub(pub) {
    var ref = pub.querySelector(".pub-ref");
    if (!ref) return;
    highlightName(ref);

    var bar = document.createElement("div");
    bar.className = "pub-actions";

    var abs = pub.querySelector(".pub-abstract");
    if (abs) bar.appendChild(makeToggle("Abstract", abs));

    var pre = pub.querySelector("pre.pub-bibtex");
    var panel = null;
    if (pre) {
      panel = document.createElement("div");
      panel.className = "pub-panel";
      pre.parentNode.insertBefore(panel, pre);
      var copy = document.createElement("button");
      copy.type = "button";
      copy.className = "pub-btn pub-copy";
      copy.textContent = "Copy BibTeX";
      copy.addEventListener("click", function () {
        copyText(pre.textContent).then(function () {
          copy.textContent = "Copied";
          copy.classList.add("is-done");
          setTimeout(function () { copy.textContent = "Copy BibTeX"; copy.classList.remove("is-done"); }, 1800);
        }, function () {
          copy.textContent = "Select the text to copy";
        });
      });
      panel.appendChild(copy);
      panel.appendChild(pre);
      bar.appendChild(makeToggle("BibTeX", panel));
    }

    var links = pub.querySelector(".pub-links");
    if (links) {
      Array.prototype.slice.call(links.querySelectorAll("a")).forEach(function (a) {
        a.classList.add("pub-btn");
        a.setAttribute("target", "_blank");
        a.setAttribute("rel", "noopener");
        bar.appendChild(a);
      });
      links.remove();
    }

    if (bar.children.length) {
      ref.insertAdjacentElement("afterend", bar);
      if (abs) bar.insertAdjacentElement("afterend", abs);
      if (panel) (abs || bar).insertAdjacentElement("afterend", panel);
    }
    pub._text = pub.textContent.toLowerCase().replace(/\s+/g, " ");
  }

  function init() {
    var pubs = Array.prototype.slice.call(document.querySelectorAll(".pub"));
    pubs.forEach(setupPub);

    var sections = Array.prototype.slice.call(document.querySelectorAll(".pub-section"));
    var groups = Array.prototype.slice.call(document.querySelectorAll(".pub-group"));

    function counts() {
      sections.forEach(function (s) {
        var n = s.querySelectorAll(".pub:not(.is-hidden)").length;
        var c = s.querySelector(".pub-count");
        if (c) c.textContent = n + (n === 1 ? " item" : " items");
      });
    }
    counts();

    var jump = document.querySelector(".pubs-jump");
    if (jump) {
      jump.innerHTML = sections.map(function (s) {
        var h = s.querySelector("h2").firstChild.nodeValue.trim();
        var n = s.querySelectorAll(".pub").length;
        return '<a href="#' + s.id + '">' + h + "<span>" + n + "</span></a>";
      }).join("");
    }

    var input = document.querySelector("#pub-search");
    var status = document.querySelector(".pubs-status");
    var empty = document.querySelector(".pubs-empty");
    var total = pubs.length;
    if (status) status.textContent = total + " entries";

    function filter() {
      var terms = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      var shown = 0;
      pubs.forEach(function (p) {
        var ok = terms.every(function (t) { return p._text.indexOf(t) !== -1; });
        p.classList.toggle("is-hidden", !ok);
        if (ok) shown++;
      });
      groups.forEach(function (g) {
        var y = g.querySelector("h3");
        var yearHit = y && terms.length === 1 && y.textContent.trim() === terms[0];
        if (yearHit) {
          g.querySelectorAll(".pub").forEach(function (p) { if (p.classList.contains("is-hidden")) { p.classList.remove("is-hidden"); shown++; } });
        }
        g.classList.toggle("is-hidden", !g.querySelector(".pub:not(.is-hidden)"));
      });
      sections.forEach(function (s) {
        s.classList.toggle("is-hidden", !s.querySelector(".pub:not(.is-hidden)"));
      });
      counts();
      if (status) {
        status.textContent = terms.length
          ? shown + " of " + total + " entries"
          : total + " entries";
      }
      if (empty) empty.hidden = shown !== 0;
    }

    if (input) {
      input.addEventListener("input", filter);
      var q = new URLSearchParams(location.search).get("q");
      if (q) { input.value = q; filter(); }
    }
    var clear = document.querySelector("[data-clear-search]");
    if (clear) clear.addEventListener("click", function () { input.value = ""; filter(); input.focus(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
