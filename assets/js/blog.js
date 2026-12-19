/*
  Blog article behaviour.

  [data-toc]           filled with links to the h2 headings of .post-body
  [data-reading-time]  filled with an estimate such as "9 min read"
  pre.pub-bibtex       inside an article gets a Copy BibTeX button

  Headings get an id from their text when they have none, so links to
  sections keep working when an article is edited.
*/

(function () {
  "use strict";

  function slug(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "section";
  }

  function readingTime(body) {
    var out = document.querySelector("[data-reading-time]");
    if (!out || !body) return;
    var words = body.textContent.trim().split(/\s+/).length;
    out.textContent = Math.max(1, Math.round(words / 230)) + " min read";
  }

  function contents(body) {
    var toc = document.querySelector("[data-toc]");
    if (!toc || !body) return;
    var heads = Array.prototype.slice.call(body.querySelectorAll("h2"));
    if (heads.length < 2) { toc.hidden = true; return; }
    var used = {};
    var items = heads.map(function (h) {
      if (!h.id) {
        var id = slug(h.textContent), n = 2;
        while (used[id] || document.getElementById(id)) id = slug(h.textContent) + "-" + n++;
        h.id = id;
      }
      used[h.id] = true;
      return '<li><a href="#' + h.id + '">' + h.textContent.replace(/</g, "&lt;") + "</a></li>";
    });
    toc.innerHTML = "<h2>Contents</h2><ol>" + items.join("") + "</ol>";

    if (!("IntersectionObserver" in window)) return;
    var links = {};
    toc.querySelectorAll("a").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var current = null;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          if (current) current.classList.remove("is-current");
          current = links[e.target.id];
          if (current) current.classList.add("is-current");
        }
      });
    }, { rootMargin: "0px 0px -70% 0px" });
    heads.forEach(function (h) { io.observe(h); });
  }

  function bibtexCopy() {
    document.querySelectorAll(".post-foot pre.pub-bibtex").forEach(function (pre) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "pub-btn";
      b.textContent = "Copy BibTeX";
      b.addEventListener("click", function () {
        var done = function () {
          b.textContent = "Copied";
          setTimeout(function () { b.textContent = "Copy BibTeX"; }, 1800);
        };
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(pre.textContent).then(done);
        } else {
          var r = document.createRange();
          r.selectNodeContents(pre);
          var sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(r);
          try { document.execCommand("copy"); done(); } catch (e) { b.textContent = "Select the text to copy"; }
          sel.removeAllRanges();
        }
      });
      pre.insertAdjacentElement("beforebegin", b);
    });
  }

  function init() {
    var body = document.querySelector(".post-body");
    readingTime(body);
    contents(body);
    bibtexCopy();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
