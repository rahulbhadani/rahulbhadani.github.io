/*
  Shared behaviour for every page.

  To change the menu, the contact details or the profile links, edit
  the SITE object below. Each page shows the menu with
  <site-header current="..."></site-header> and the footer with
  <site-footer></site-footer>. The value of "current" matches an id
  in SITE.nav and underlines that item in the menu.

  This file is loaded in <head> without "defer" on purpose. It sets
  the colour theme before the page paints and defines the header and
  footer elements before the browser reaches them.
*/

(function () {
  "use strict";

  var SITE = {
    name: "Rahul Bhadani",
    email: "rahul.bhadani@uah.edu",
    address: [
      "Department of Electrical and Computer Engineering",
      "The University of Alabama in Huntsville",
      "Huntsville, AL 35899"
    ],

    // Main menu, in order. "note" appears beside the item in the phone menu.
    nav: [
      { id: "about",        label: "About",        href: "about.html",        note: "Background and awards" },
      { id: "research",     label: "Research",     href: "research.html",     note: "Projects and themes" },
      { id: "publications", label: "Publications", href: "publications.html", note: "Papers, chapters, talks" },
      { id: "teaching",     label: "Teaching",     href: "teaching.html",     note: "Courses and REU" },
      { id: "media",        label: "Media",        href: "media.html",        note: "News and coverage" },
      { id: "blog",         label: "Blog",         href: "blog/index.html",   note: "Articles from my papers" },
      { id: "resources",    label: "Resources",    href: "resources.html",    note: "Notes and tutorials" },
      { id: "contact",      label: "Contact",      href: "contact.html",      note: "Email and office" }
    ],

    // Secondary links, shown in the phone menu and the footer.
    more: [
      { id: "hiring",      label: "Join the lab", href: "hiring.html" },
      { id: "photography", label: "Photographs",  href: "photography.html" },
      { id: "lab",         label: "AARC Lab",     href: "https://aarc-lab.github.io/" }
    ],

    profiles: [
      { label: "Google Scholar", href: "https://scholar.google.com/citations?user=wykFPlYAAAAJ" },
      { label: "GitHub",         href: "https://github.com/rahulbhadani" },
      { label: "LinkedIn",       href: "https://www.linkedin.com/in/rahulbhadani/" },
      { label: "YouTube",        href: "https://www.youtube.com/user/kumarrahulbhadani" },
      { label: "Medium",         href: "https://rahulbhadani.medium.com/" },
      { label: "UAH profile",    href: "https://www.uah.edu/eng/departments/ece/faculty-staff/rahul-bhadani" }
    ]
  };

  window.SITE = SITE;

  /* Paths --------------------------------------------------------- */
  /* Links are built from the location of this script, so the header
     works from any folder depth, including the 404 page. */

  var ROOT = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/assets\/js\/site\.js(\?.*)?$/, "") : "";
  })();

  function url(href) {
    return /^(https?:|mailto:|tel:|#)/.test(href) ? href : ROOT + href;
  }
  window.siteUrl = url;

  /* Theme --------------------------------------------------------- */

  var THEME_KEY = "rb-theme";
  var root = document.documentElement;
  root.classList.add("js");

  function readStored() {
    try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; }
  }
  function writeStored(v) {
    try { localStorage.setItem(THEME_KEY, v); } catch (e) { /* private mode */ }
  }
  var darkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function systemTheme() { return darkQuery && darkQuery.matches ? "dark" : "light"; }

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", theme === "dark" ? "#0B1422" : "#F8FAFC");
    document.querySelectorAll(".theme-toggle").forEach(function (b) {
      var label = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
      b.setAttribute("aria-label", label);
      b.setAttribute("title", label);
    });
    document.dispatchEvent(new CustomEvent("themechange", { detail: { theme: theme } }));
  }

  applyTheme(readStored() || systemTheme());
  if (darkQuery && darkQuery.addEventListener) {
    darkQuery.addEventListener("change", function () {
      if (!readStored()) applyTheme(systemTheme());
    });
  }

  function toggleTheme() {
    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    writeStored(next);
    applyTheme(next);
  }

  /* Icons --------------------------------------------------------- */

  var ICON = {
    menu: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 5h16M2 10h16M2 15h16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
    close: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
    moon: '<svg class="i-moon" viewBox="0 0 20 20" aria-hidden="true"><path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="miter"/></svg>',
    sun: '<svg class="i-sun" viewBox="0 0 20 20" aria-hidden="true"><rect x="6.5" y="6.5" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 1v2.5M10 16.5V19M1 10h2.5M16.5 10H19M3.6 3.6l1.8 1.8M14.6 14.6l1.8 1.8M3.6 16.4l1.8-1.8M14.6 5.4l1.8-1.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
    up: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 17V4M4 9.5L10 3.5l6 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
    prev: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4L6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
    next: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>'
  };
  window.SITE_ICON = ICON;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  /* Logo -------------------------------------------------------- */
  /* The mark is a Sagnac interferometer. Light comes in along the bottom
     and splits at a beam splitter (gold dot). The two beams run round the
     loop in opposite directions. The left half of the loop carries a
     wave, the phase the light picks up. The beams meet again at the beam
     splitter and leave downward through the output port in gold. The SVG
     files in assets/img/logo hold the same drawing. The inline copies
     below take their colours from the page theme. An element written as
     <span data-logo="mark"></span> gets the large version. */

  var LOGO = {
    mark: "<svg class=\"logo-mark\" viewBox=\"0 0 64 64\" aria-hidden=\"true\" focusable=\"false\"><g fill=\"none\" stroke-width=\"3.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"lg-k\" d=\"M35 6.5L35.16 6.5L35.32 6.5L35.48 6.51L35.65 6.51L35.81 6.52L35.97 6.53L36.13 6.53L36.29 6.55L36.45 6.56L36.61 6.57L36.77 6.59L36.93 6.6L37.09 6.62L37.25 6.64L37.41 6.66L37.57 6.68L37.73 6.7L37.89 6.73L38.05 6.75L38.21 6.78L38.37 6.81L38.53 6.84L38.69 6.87L38.85 6.9L39 6.94L39.16 6.97L39.32 7.01L39.48 7.05L39.63 7.09L39.79 7.13L39.94 7.17L40.1 7.22L40.25 7.26L40.41 7.31L40.56 7.36L40.72 7.41L40.87 7.46L41.02 7.51L41.18 7.56L41.33 7.62L41.48 7.67L41.63 7.73L41.78 7.79L41.93 7.85L42.08 7.91L42.23 7.97L42.38 8.03L42.52 8.1L42.67 8.17L42.82 8.23L42.96 8.3L43.11 8.37L43.25 8.44L43.4 8.52L43.54 8.59L43.69 8.67L43.83 8.74L43.97 8.82L44.11 8.9L44.25 8.98L44.39 9.06L44.53 9.14L44.67 9.23L44.8 9.31L44.94 9.4L45.08 9.48L45.21 9.57L45.35 9.66L45.48 9.75L45.61 9.85L45.74 9.94L45.87 10.03L46 10.13L46.13 10.23L46.26 10.32L46.39 10.42L46.52 10.52L46.64 10.62L46.77 10.72L46.89 10.83L47.01 10.93L47.14 11.04L47.26 11.14L47.38 11.25L47.5 11.36L47.62 11.47L47.73 11.58L47.85 11.69L47.97 11.8L48.08 11.92L48.2 12.03L48.31 12.15L48.42 12.27L48.53 12.38L48.64 12.5L48.75 12.62L48.86 12.74L48.96 12.86L49.07 12.99L49.17 13.11L49.28 13.23L49.38 13.36L49.48 13.48L49.58 13.61L49.68 13.74L49.77 13.87L49.87 14L49.97 14.13L50.06 14.26L50.15 14.39L50.25 14.52L50.34 14.65L50.43 14.79L50.52 14.92L50.6 15.06L50.69 15.2L50.77 15.33L50.86 15.47L50.94 15.61L51.02 15.75L51.1 15.89L51.18 16.03L51.26 16.17L51.33 16.31L51.41 16.46L51.48 16.6L51.56 16.75L51.63 16.89L51.7 17.04L51.77 17.18L51.83 17.33L51.9 17.48L51.97 17.62L52.03 17.77L52.09 17.92L52.15 18.07L52.21 18.22L52.27 18.37L52.33 18.52L52.38 18.67L52.44 18.82L52.49 18.98L52.54 19.13L52.59 19.28L52.64 19.44L52.69 19.59L52.74 19.75L52.78 19.9L52.83 20.06L52.87 20.21L52.91 20.37L52.95 20.52L52.99 20.68L53.03 20.84L53.06 21L53.1 21.15L53.13 21.31L53.16 21.47L53.19 21.63L53.22 21.79L53.25 21.95L53.27 22.11L53.3 22.27L53.32 22.43L53.34 22.59L53.36 22.75L53.38 22.91L53.4 23.07L53.41 23.23L53.43 23.39L53.44 23.55L53.45 23.71L53.47 23.87L53.47 24.03L53.48 24.19L53.49 24.35L53.49 24.52L53.5 24.68L53.5 24.84L53.5 25L53.5 25.16L53.5 25.32L53.49 25.48L53.49 25.65L53.48 25.81L53.47 25.97L53.47 26.13L53.45 26.29L53.44 26.45L53.43 26.61L53.41 26.77L53.4 26.93L53.38 27.09L53.36 27.25L53.34 27.41L53.32 27.57L53.3 27.73L53.27 27.89L53.25 28.05L53.22 28.21L53.19 28.37L53.16 28.53L53.13 28.69L53.1 28.85L53.06 29L53.03 29.16L52.99 29.32L52.95 29.48L52.91 29.63L52.87 29.79L52.83 29.94L52.78 30.1L52.74 30.25L52.69 30.41L52.64 30.56L52.59 30.72L52.54 30.87L52.49 31.02L52.44 31.18L52.38 31.33L52.33 31.48L52.27 31.63L52.21 31.78L52.15 31.93L52.09 32.08L52.03 32.23L51.97 32.38L51.9 32.52L51.83 32.67L51.77 32.82L51.7 32.96L51.63 33.11L51.56 33.25L51.48 33.4L51.41 33.54L51.33 33.69L51.26 33.83L51.18 33.97L51.1 34.11L51.02 34.25L50.94 34.39L50.86 34.53L50.77 34.67L50.69 34.8L50.6 34.94L50.52 35.08L50.43 35.21L50.34 35.35L50.25 35.48L50.15 35.61L50.06 35.74L49.97 35.87L49.87 36L49.77 36.13L49.68 36.26L49.58 36.39L49.48 36.52L49.38 36.64L49.28 36.77L49.17 36.89L49.07 37.01L48.96 37.14L48.86 37.26L48.75 37.38L48.64 37.5L48.53 37.62L48.42 37.73L48.31 37.85L48.2 37.97L48.08 38.08L47.97 38.2L47.85 38.31L47.73 38.42L47.62 38.53L47.5 38.64L47.38 38.75L47.26 38.86L47.14 38.96L47.01 39.07L46.89 39.17L46.77 39.28L46.64 39.38L46.52 39.48L46.39 39.58L46.26 39.68L46.13 39.77L46 39.87L45.87 39.97L45.74 40.06L45.61 40.15L45.48 40.25L45.35 40.34L45.21 40.43L45.08 40.52L44.94 40.6L44.8 40.69L44.67 40.77L44.53 40.86L44.39 40.94L44.25 41.02L44.11 41.1L43.97 41.18L43.83 41.26L43.69 41.33L43.54 41.41L43.4 41.48L43.25 41.56L43.11 41.63L42.96 41.7L42.82 41.77L42.67 41.83L42.52 41.9L42.38 41.97L42.23 42.03L42.08 42.09L41.93 42.15L41.78 42.21L41.63 42.27L41.48 42.33L41.33 42.38L41.18 42.44L41.02 42.49L40.87 42.54L40.72 42.59L40.56 42.64L40.41 42.69L40.25 42.74L40.1 42.78L39.94 42.83L39.79 42.87L39.63 42.91L39.48 42.95L39.32 42.99L39.16 43.03L39 43.06L38.85 43.1L38.69 43.13L38.53 43.16L38.37 43.19L38.21 43.22L38.05 43.25L37.89 43.27L37.73 43.3L37.57 43.32L37.41 43.34L37.25 43.36L37.09 43.38L36.93 43.4L36.77 43.41L36.61 43.43L36.45 43.44L36.29 43.45L36.13 43.47L35.97 43.47L35.81 43.48L35.65 43.49L35.48 43.49L35.32 43.5L35.16 43.5L35 43.5\"/><path class=\"lg-g\" d=\"M35 43.5L34.84 43.5L34.68 43.5L34.52 43.49L34.35 43.49L34.19 43.48L34.03 43.48L33.87 43.47L33.71 43.46L33.55 43.45L33.39 43.44L33.23 43.43L33.06 43.41L32.9 43.4L32.74 43.39L32.58 43.37L32.42 43.35L32.26 43.34L32.1 43.32L31.94 43.3L31.78 43.27L31.62 43.25L31.46 43.23L31.3 43.2L31.14 43.18L30.98 43.15L30.82 43.12L30.66 43.09L30.5 43.06L30.34 43.02L30.18 42.99L30.02 42.95L29.86 42.91L29.71 42.87L29.55 42.82L29.4 42.78L29.24 42.73L29.09 42.68L28.93 42.62L28.78 42.57L28.63 42.51L28.48 42.45L28.33 42.39L28.18 42.32L28.03 42.25L27.88 42.18L27.74 42.11L27.59 42.03L27.45 41.95L27.31 41.87L27.17 41.79L27.03 41.71L26.9 41.62L26.76 41.53L26.63 41.43L26.49 41.34L26.36 41.24L26.23 41.15L26.11 41.05L25.98 40.94L25.85 40.84L25.73 40.73L25.61 40.63L25.49 40.52L25.37 40.41L25.25 40.3L25.13 40.19L25.02 40.08L24.9 39.97L24.79 39.86L24.67 39.75L24.56 39.64L24.44 39.53L24.33 39.42L24.22 39.31L24.11 39.2L23.99 39.09L23.88 38.98L23.77 38.87L23.65 38.77L23.54 38.66L23.42 38.56L23.31 38.45L23.19 38.35L23.07 38.25L22.95 38.15L22.83 38.05L22.71 37.95L22.58 37.86L22.46 37.76L22.33 37.67L22.2 37.58L22.07 37.49L21.94 37.4L21.8 37.31L21.66 37.22L21.53 37.13L21.39 37.04L21.24 36.96L21.1 36.87L20.96 36.78L20.81 36.7L20.66 36.61L20.51 36.52L20.37 36.43L20.22 36.34L20.06 36.25L19.91 36.16L19.76 36.07L19.61 35.98L19.46 35.88L19.31 35.78L19.16 35.68L19.01 35.58L18.86 35.48L18.72 35.37L18.58 35.26L18.43 35.15L18.3 35.04L18.16 34.92L18.03 34.8L17.9 34.67L17.78 34.55L17.66 34.42L17.54 34.28L17.43 34.15L17.33 34.01L17.23 33.86L17.13 33.72L17.04 33.57L16.96 33.41L16.88 33.26L16.81 33.1L16.75 32.94L16.69 32.77L16.64 32.6L16.6 32.43L16.56 32.26L16.53 32.09L16.51 31.91L16.5 31.73L16.49 31.55L16.49 31.37L16.49 31.19L16.51 31.01L16.53 30.82L16.55 30.64L16.58 30.46L16.62 30.27L16.66 30.09L16.71 29.9L16.76 29.72L16.82 29.53L16.88 29.35L16.94 29.17L17.01 28.99L17.08 28.81L17.16 28.63L17.23 28.45L17.31 28.28L17.39 28.1L17.47 27.93L17.55 27.76L17.63 27.6L17.71 27.43L17.79 27.27L17.86 27.1L17.94 26.94L18.01 26.79L18.07 26.63L18.14 26.48L18.2 26.32L18.26 26.17L18.31 26.02L18.36 25.87L18.4 25.72L18.43 25.58L18.47 25.43L18.49 25.29L18.51 25.14L18.52 25L18.53 24.86L18.53 24.71L18.52 24.57L18.5 24.42L18.48 24.28L18.46 24.13L18.42 23.99L18.38 23.84L18.34 23.69L18.29 23.54L18.23 23.39L18.17 23.23L18.1 23.07L18.02 22.92L17.95 22.75L17.87 22.59L17.78 22.43L17.69 22.26L17.6 22.09L17.51 21.92L17.42 21.74L17.32 21.56L17.22 21.38L17.13 21.2L17.03 21.02L16.94 20.83L16.84 20.64L16.75 20.45L16.66 20.26L16.58 20.06L16.5 19.87L16.42 19.67L16.35 19.47L16.28 19.28L16.22 19.08L16.16 18.88L16.11 18.68L16.07 18.48L16.04 18.29L16.01 18.09L15.99 17.89L15.98 17.7L15.98 17.51L16 17.32L16.02 17.14L16.06 16.96L16.1 16.78L16.16 16.61L16.22 16.44L16.29 16.28L16.38 16.12L16.47 15.96L16.57 15.81L16.67 15.66L16.79 15.52L16.91 15.38L17.04 15.25L17.18 15.12L17.32 15L17.47 14.88L17.62 14.77L17.79 14.66L17.95 14.55L18.12 14.45L18.29 14.36L18.47 14.27L18.65 14.18L18.83 14.09L19.02 14.01L19.2 13.94L19.39 13.86L19.58 13.79L19.76 13.73L19.95 13.66L20.14 13.6L20.32 13.53L20.51 13.47L20.69 13.41L20.87 13.36L21.05 13.3L21.23 13.24L21.41 13.18L21.58 13.12L21.75 13.07L21.91 13.01L22.07 12.94L22.23 12.88L22.38 12.82L22.54 12.75L22.68 12.68L22.83 12.61L22.97 12.54L23.1 12.46L23.24 12.38L23.36 12.3L23.49 12.22L23.61 12.13L23.73 12.04L23.85 11.94L23.96 11.85L24.07 11.75L24.18 11.64L24.29 11.53L24.39 11.42L24.5 11.31L24.6 11.2L24.7 11.08L24.8 10.96L24.9 10.83L24.99 10.71L25.09 10.58L25.19 10.46L25.29 10.33L25.39 10.19L25.48 10.06L25.58 9.93L25.68 9.8L25.79 9.67L25.89 9.53L25.99 9.4L26.1 9.27L26.21 9.14L26.32 9.01L26.43 8.88L26.55 8.76L26.66 8.64L26.78 8.52L26.9 8.4L27.03 8.28L27.15 8.17L27.28 8.06L27.41 7.96L27.55 7.85L27.68 7.76L27.82 7.66L27.96 7.57L28.1 7.49L28.25 7.4L28.39 7.33L28.54 7.25L28.69 7.18L28.84 7.12L29 7.05L29.15 7L29.31 6.94L29.46 6.89L29.62 6.85L29.78 6.81L29.94 6.77L30.11 6.73L30.27 6.7L30.43 6.67L30.59 6.65L30.76 6.63L30.92 6.61L31.09 6.59L31.25 6.58L31.42 6.56L31.58 6.55L31.75 6.54L31.91 6.53L32.07 6.53L32.24 6.52L32.4 6.52L32.57 6.52L32.73 6.51L32.89 6.51L33.06 6.51L33.22 6.51L33.38 6.51L33.54 6.51L33.71 6.51L33.87 6.51L34.03 6.5L34.19 6.5L34.35 6.5L34.52 6.5L34.68 6.5L34.84 6.5L35 6.5\"/><path class=\"lg-k\" d=\"M9 43.5L35 43.5\"/><path class=\"lg-g\" d=\"M35 43.5L35 58\"/></g><circle class=\"lg-gf\" cx=\"35\" cy=\"43.5\" r=\"3.7\"/></svg>",
    markLarge: "<svg class=\"logo-mark\" viewBox=\"0 0 64 64\" role=\"img\" aria-label=\"Logo of Rahul Bhadani\"><g fill=\"none\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"lg-k\" d=\"M35 6.5L35.16 6.5L35.32 6.5L35.48 6.51L35.65 6.51L35.81 6.52L35.97 6.53L36.13 6.53L36.29 6.55L36.45 6.56L36.61 6.57L36.77 6.59L36.93 6.6L37.09 6.62L37.25 6.64L37.41 6.66L37.57 6.68L37.73 6.7L37.89 6.73L38.05 6.75L38.21 6.78L38.37 6.81L38.53 6.84L38.69 6.87L38.85 6.9L39 6.94L39.16 6.97L39.32 7.01L39.48 7.05L39.63 7.09L39.79 7.13L39.94 7.17L40.1 7.22L40.25 7.26L40.41 7.31L40.56 7.36L40.72 7.41L40.87 7.46L41.02 7.51L41.18 7.56L41.33 7.62L41.48 7.67L41.63 7.73L41.78 7.79L41.93 7.85L42.08 7.91L42.23 7.97L42.38 8.03L42.52 8.1L42.67 8.17L42.82 8.23L42.96 8.3L43.11 8.37L43.25 8.44L43.4 8.52L43.54 8.59L43.69 8.67L43.83 8.74L43.97 8.82L44.11 8.9L44.25 8.98L44.39 9.06L44.53 9.14L44.67 9.23L44.8 9.31L44.94 9.4L45.08 9.48L45.21 9.57L45.35 9.66L45.48 9.75L45.61 9.85L45.74 9.94L45.87 10.03L46 10.13L46.13 10.23L46.26 10.32L46.39 10.42L46.52 10.52L46.64 10.62L46.77 10.72L46.89 10.83L47.01 10.93L47.14 11.04L47.26 11.14L47.38 11.25L47.5 11.36L47.62 11.47L47.73 11.58L47.85 11.69L47.97 11.8L48.08 11.92L48.2 12.03L48.31 12.15L48.42 12.27L48.53 12.38L48.64 12.5L48.75 12.62L48.86 12.74L48.96 12.86L49.07 12.99L49.17 13.11L49.28 13.23L49.38 13.36L49.48 13.48L49.58 13.61L49.68 13.74L49.77 13.87L49.87 14L49.97 14.13L50.06 14.26L50.15 14.39L50.25 14.52L50.34 14.65L50.43 14.79L50.52 14.92L50.6 15.06L50.69 15.2L50.77 15.33L50.86 15.47L50.94 15.61L51.02 15.75L51.1 15.89L51.18 16.03L51.26 16.17L51.33 16.31L51.41 16.46L51.48 16.6L51.56 16.75L51.63 16.89L51.7 17.04L51.77 17.18L51.83 17.33L51.9 17.48L51.97 17.62L52.03 17.77L52.09 17.92L52.15 18.07L52.21 18.22L52.27 18.37L52.33 18.52L52.38 18.67L52.44 18.82L52.49 18.98L52.54 19.13L52.59 19.28L52.64 19.44L52.69 19.59L52.74 19.75L52.78 19.9L52.83 20.06L52.87 20.21L52.91 20.37L52.95 20.52L52.99 20.68L53.03 20.84L53.06 21L53.1 21.15L53.13 21.31L53.16 21.47L53.19 21.63L53.22 21.79L53.25 21.95L53.27 22.11L53.3 22.27L53.32 22.43L53.34 22.59L53.36 22.75L53.38 22.91L53.4 23.07L53.41 23.23L53.43 23.39L53.44 23.55L53.45 23.71L53.47 23.87L53.47 24.03L53.48 24.19L53.49 24.35L53.49 24.52L53.5 24.68L53.5 24.84L53.5 25L53.5 25.16L53.5 25.32L53.49 25.48L53.49 25.65L53.48 25.81L53.47 25.97L53.47 26.13L53.45 26.29L53.44 26.45L53.43 26.61L53.41 26.77L53.4 26.93L53.38 27.09L53.36 27.25L53.34 27.41L53.32 27.57L53.3 27.73L53.27 27.89L53.25 28.05L53.22 28.21L53.19 28.37L53.16 28.53L53.13 28.69L53.1 28.85L53.06 29L53.03 29.16L52.99 29.32L52.95 29.48L52.91 29.63L52.87 29.79L52.83 29.94L52.78 30.1L52.74 30.25L52.69 30.41L52.64 30.56L52.59 30.72L52.54 30.87L52.49 31.02L52.44 31.18L52.38 31.33L52.33 31.48L52.27 31.63L52.21 31.78L52.15 31.93L52.09 32.08L52.03 32.23L51.97 32.38L51.9 32.52L51.83 32.67L51.77 32.82L51.7 32.96L51.63 33.11L51.56 33.25L51.48 33.4L51.41 33.54L51.33 33.69L51.26 33.83L51.18 33.97L51.1 34.11L51.02 34.25L50.94 34.39L50.86 34.53L50.77 34.67L50.69 34.8L50.6 34.94L50.52 35.08L50.43 35.21L50.34 35.35L50.25 35.48L50.15 35.61L50.06 35.74L49.97 35.87L49.87 36L49.77 36.13L49.68 36.26L49.58 36.39L49.48 36.52L49.38 36.64L49.28 36.77L49.17 36.89L49.07 37.01L48.96 37.14L48.86 37.26L48.75 37.38L48.64 37.5L48.53 37.62L48.42 37.73L48.31 37.85L48.2 37.97L48.08 38.08L47.97 38.2L47.85 38.31L47.73 38.42L47.62 38.53L47.5 38.64L47.38 38.75L47.26 38.86L47.14 38.96L47.01 39.07L46.89 39.17L46.77 39.28L46.64 39.38L46.52 39.48L46.39 39.58L46.26 39.68L46.13 39.77L46 39.87L45.87 39.97L45.74 40.06L45.61 40.15L45.48 40.25L45.35 40.34L45.21 40.43L45.08 40.52L44.94 40.6L44.8 40.69L44.67 40.77L44.53 40.86L44.39 40.94L44.25 41.02L44.11 41.1L43.97 41.18L43.83 41.26L43.69 41.33L43.54 41.41L43.4 41.48L43.25 41.56L43.11 41.63L42.96 41.7L42.82 41.77L42.67 41.83L42.52 41.9L42.38 41.97L42.23 42.03L42.08 42.09L41.93 42.15L41.78 42.21L41.63 42.27L41.48 42.33L41.33 42.38L41.18 42.44L41.02 42.49L40.87 42.54L40.72 42.59L40.56 42.64L40.41 42.69L40.25 42.74L40.1 42.78L39.94 42.83L39.79 42.87L39.63 42.91L39.48 42.95L39.32 42.99L39.16 43.03L39 43.06L38.85 43.1L38.69 43.13L38.53 43.16L38.37 43.19L38.21 43.22L38.05 43.25L37.89 43.27L37.73 43.3L37.57 43.32L37.41 43.34L37.25 43.36L37.09 43.38L36.93 43.4L36.77 43.41L36.61 43.43L36.45 43.44L36.29 43.45L36.13 43.47L35.97 43.47L35.81 43.48L35.65 43.49L35.48 43.49L35.32 43.5L35.16 43.5L35 43.5\"/><path class=\"lg-g\" d=\"M35 43.5L34.84 43.5L34.68 43.5L34.52 43.49L34.35 43.49L34.19 43.48L34.03 43.48L33.87 43.47L33.71 43.46L33.55 43.45L33.39 43.44L33.23 43.43L33.06 43.41L32.9 43.4L32.74 43.38L32.58 43.37L32.42 43.35L32.26 43.33L32.1 43.31L31.94 43.29L31.78 43.27L31.62 43.24L31.46 43.22L31.3 43.19L31.14 43.16L30.98 43.13L30.82 43.09L30.66 43.06L30.51 43.02L30.35 42.98L30.19 42.94L30.04 42.89L29.88 42.85L29.73 42.8L29.57 42.75L29.42 42.69L29.27 42.63L29.12 42.58L28.97 42.51L28.82 42.45L28.67 42.38L28.53 42.32L28.38 42.25L28.24 42.17L28.09 42.1L27.95 42.02L27.81 41.94L27.67 41.86L27.53 41.78L27.39 41.7L27.25 41.61L27.12 41.53L26.98 41.44L26.85 41.35L26.71 41.26L26.58 41.18L26.45 41.09L26.31 41L26.18 40.91L26.05 40.82L25.92 40.73L25.78 40.65L25.65 40.56L25.52 40.47L25.38 40.39L25.25 40.31L25.11 40.22L24.98 40.14L24.84 40.06L24.7 39.98L24.56 39.9L24.42 39.83L24.28 39.75L24.14 39.68L24 39.6L23.85 39.53L23.7 39.46L23.56 39.39L23.41 39.31L23.26 39.24L23.11 39.17L22.96 39.1L22.81 39.03L22.65 38.96L22.5 38.88L22.35 38.81L22.2 38.73L22.04 38.65L21.89 38.57L21.74 38.49L21.59 38.41L21.45 38.32L21.3 38.23L21.16 38.14L21.02 38.04L20.88 37.94L20.74 37.84L20.61 37.73L20.48 37.62L20.36 37.5L20.24 37.38L20.13 37.26L20.02 37.13L19.91 37L19.81 36.87L19.72 36.73L19.63 36.58L19.55 36.43L19.47 36.28L19.4 36.13L19.33 35.97L19.27 35.81L19.22 35.64L19.17 35.48L19.13 35.31L19.09 35.13L19.06 34.96L19.03 34.78L19.01 34.61L18.99 34.43L18.98 34.25L18.97 34.07L18.96 33.89L18.95 33.71L18.95 33.53L18.95 33.36L18.95 33.18L18.95 33L18.95 32.83L18.95 32.66L18.95 32.48L18.95 32.32L18.94 32.15L18.93 31.99L18.92 31.82L18.91 31.66L18.89 31.51L18.87 31.35L18.84 31.2L18.81 31.05L18.77 30.91L18.73 30.76L18.68 30.62L18.62 30.48L18.56 30.34L18.49 30.21L18.41 30.07L18.33 29.94L18.24 29.81L18.14 29.67L18.04 29.54L17.94 29.41L17.82 29.28L17.71 29.15L17.58 29.02L17.46 28.89L17.33 28.76L17.19 28.62L17.06 28.49L16.92 28.35L16.78 28.21L16.64 28.07L16.5 27.93L16.37 27.78L16.23 27.64L16.1 27.49L15.97 27.34L15.84 27.18L15.72 27.03L15.61 26.87L15.5 26.71L15.4 26.54L15.3 26.38L15.22 26.21L15.14 26.04L15.08 25.87L15.02 25.7L14.97 25.52L14.94 25.35L14.91 25.18L14.9 25L14.9 24.82L14.91 24.65L14.93 24.47L14.96 24.3L15.01 24.13L15.07 23.96L15.13 23.78L15.21 23.62L15.3 23.45L15.4 23.29L15.51 23.12L15.62 22.96L15.75 22.81L15.88 22.65L16.02 22.5L16.16 22.35L16.31 22.21L16.46 22.06L16.62 21.92L16.78 21.79L16.94 21.65L17.1 21.52L17.27 21.39L17.43 21.26L17.59 21.14L17.74 21.02L17.89 20.89L18.04 20.77L18.19 20.65L18.32 20.53L18.46 20.41L18.58 20.29L18.7 20.17L18.81 20.05L18.91 19.93L19 19.8L19.08 19.67L19.15 19.54L19.22 19.41L19.27 19.28L19.32 19.14L19.36 19L19.39 18.85L19.4 18.7L19.4 18.54L19.4 18.38L19.39 18.21L19.37 18.04L19.35 17.87L19.32 17.69L19.29 17.51L19.26 17.32L19.22 17.13L19.19 16.94L19.15 16.75L19.11 16.55L19.08 16.35L19.04 16.15L19.01 15.95L18.98 15.75L18.95 15.55L18.93 15.35L18.92 15.14L18.91 14.94L18.9 14.74L18.9 14.55L18.92 14.35L18.93 14.16L18.96 13.97L18.99 13.79L19.03 13.61L19.08 13.44L19.14 13.27L19.21 13.1L19.29 12.94L19.37 12.79L19.47 12.65L19.57 12.5L19.68 12.37L19.8 12.24L19.92 12.12L20.05 12.01L20.19 11.9L20.34 11.8L20.49 11.7L20.65 11.61L20.81 11.53L20.97 11.45L21.14 11.38L21.31 11.31L21.49 11.25L21.67 11.19L21.85 11.14L22.03 11.09L22.21 11.04L22.39 10.99L22.57 10.95L22.75 10.91L22.93 10.87L23.11 10.83L23.29 10.79L23.46 10.75L23.63 10.71L23.8 10.67L23.97 10.63L24.13 10.58L24.3 10.53L24.45 10.49L24.61 10.43L24.76 10.38L24.91 10.32L25.06 10.26L25.2 10.2L25.34 10.13L25.48 10.06L25.62 9.98L25.75 9.9L25.88 9.82L26.01 9.74L26.14 9.65L26.26 9.56L26.39 9.46L26.51 9.36L26.63 9.26L26.76 9.16L26.88 9.06L27 8.95L27.12 8.85L27.24 8.74L27.37 8.63L27.49 8.53L27.62 8.42L27.74 8.31L27.87 8.21L28 8.1L28.13 8L28.26 7.9L28.4 7.8L28.53 7.71L28.67 7.62L28.81 7.53L28.95 7.44L29.1 7.36L29.24 7.28L29.39 7.21L29.54 7.14L29.69 7.07L29.84 7.01L30 6.95L30.15 6.9L30.31 6.85L30.46 6.81L30.62 6.77L30.78 6.73L30.94 6.7L31.1 6.67L31.26 6.64L31.43 6.62L31.59 6.6L31.75 6.58L31.92 6.57L32.08 6.55L32.24 6.54L32.4 6.53L32.57 6.53L32.73 6.52L32.89 6.52L33.06 6.51L33.22 6.51L33.38 6.51L33.54 6.51L33.71 6.51L33.87 6.51L34.03 6.5L34.19 6.5L34.35 6.5L34.52 6.5L34.68 6.5L34.84 6.5L35 6.5\"/><path class=\"lg-k\" d=\"M11 43.5L35 43.5\"/><path class=\"lg-g\" d=\"M35 43.5L35 57\"/></g><circle class=\"lg-gf\" cx=\"35\" cy=\"43.5\" r=\"2.8\"/></svg>"
  };
  function logoSvg(name) { return LOGO[name]; }
  window.SITE_LOGO = logoSvg;

  /* Header -------------------------------------------------------- */

  function navList(items, current, withNotes) {
    return items.map(function (n) {
      var cur = n.id === current ? ' aria-current="page"' : "";
      var note = withNotes && n.note ? " <small>" + esc(n.note) + "</small>" : "";
      return '<li><a href="' + url(n.href) + '"' + cur + ">" + esc(n.label) + note + "</a></li>";
    }).join("");
  }

  function plainList(items, current) {
    return items.map(function (n) {
      var cur = n.id && n.id === current ? ' aria-current="page"' : "";
      return '<li><a href="' + url(n.href) + '"' + cur + ">" + esc(n.label) + "</a></li>";
    }).join("");
  }

  var wideQuery = window.matchMedia ? window.matchMedia("(min-width: 1024px)") : null;

  class SiteHeader extends HTMLElement {
    connectedCallback() {
      if (this.hasAttribute("data-ready")) return;
      this.setAttribute("data-ready", "");
      var current = this.getAttribute("current") || "";
      this.innerHTML =
        '<a class="skip-link" href="#main">Skip to content</a>' +
        '<header class="site-header">' +
          '<div class="site-header__bar wrap">' +
            '<a class="brand" href="' + url("index.html") + '">' + logoSvg("mark") +
              "<span>" + esc(SITE.name) + "</span></a>" +
            '<nav class="nav" aria-label="Main"><ul>' + navList(SITE.nav, current, false) + "</ul></nav>" +
            '<button class="icon-btn theme-toggle" type="button">' + ICON.moon + ICON.sun + "</button>" +
            '<button class="icon-btn menu-toggle" type="button" aria-expanded="false" aria-controls="site-menu" aria-label="Open menu">' + ICON.menu + "</button>" +
          "</div>" +
        "</header>" +
        '<div class="menu" id="site-menu" hidden>' +
          '<div class="wrap">' +
            '<nav aria-label="Main"><ul class="menu__main">' +
              '<li><a href="' + url("index.html") + '"' + (current === "home" ? ' aria-current="page"' : "") + ">Home <small>Cover</small></a></li>" +
              navList(SITE.nav, current, true) +
            "</ul></nav>" +
            '<div class="menu__more">' +
              "<section><h2>More</h2><ul>" + plainList(SITE.more, current) + "</ul></section>" +
              "<section><h2>Profiles</h2><ul>" + plainList(SITE.profiles) + "</ul></section>" +
              '<section><h2>Email</h2><ul><li><a href="mailto:' + SITE.email + '">' + SITE.email + "</a></li></ul></section>" +
            "</div>" +
          "</div>" +
        "</div>";

      var menu = this.querySelector(".menu");
      var btn = this.querySelector(".menu-toggle");

      function setOpen(open) {
        menu.hidden = !open;
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
        btn.innerHTML = open ? ICON.close : ICON.menu;
        document.body.classList.toggle("menu-open", open);
        if (open) {
          var first = menu.querySelector("a");
          if (first) first.focus({ preventScroll: true });
        }
      }
      btn.addEventListener("click", function () { setOpen(menu.hidden); });
      menu.addEventListener("click", function (e) {
        if (e.target.closest("a")) setOpen(false);
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && !menu.hidden) { setOpen(false); btn.focus(); }
      });
      if (wideQuery && wideQuery.addEventListener) {
        wideQuery.addEventListener("change", function (q) { if (q.matches) setOpen(false); });
      }

      this.querySelector(".theme-toggle").addEventListener("click", toggleTheme);
      applyTheme(root.getAttribute("data-theme"));
    }
  }

  /* Footer -------------------------------------------------------- */

  class SiteFooter extends HTMLElement {
    connectedCallback() {
      if (this.hasAttribute("data-ready")) return;
      this.setAttribute("data-ready", "");
      var year = new Date().getFullYear();
      this.innerHTML =
        '<footer class="site-footer">' +
          '<div class="wrap">' +
            '<p class="footer-mast" aria-hidden="true">' + esc(SITE.name) + "</p>" +
            '<div class="footer-grid">' +
              '<section><h2>Email</h2><ul><li><a href="mailto:' + SITE.email + '">' + SITE.email + "</a></li></ul></section>" +
              "<section><h2>Office</h2><address>" + SITE.address.map(esc).join("<br>") + "</address></section>" +
              "<section><h2>Pages</h2><ul>" + plainList(SITE.nav) + "</ul></section>" +
              "<section><h2>Also here</h2><ul>" + plainList(SITE.more) + "</ul></section>" +
              "<section><h2>Profiles</h2><ul>" + plainList(SITE.profiles) + "</ul></section>" +
            "</div>" +
            '<div class="colophon">' +
              "<p>&copy; " + year + " " + esc(SITE.name) + "</p>" +
              "<p>Set in Sentient by Indian Type Foundry. Plain HTML, CSS and JavaScript, hosted on GitHub Pages.</p>" +
            "</div>" +
          "</div>" +
        "</footer>" +
        '<button class="icon-btn to-top" type="button" aria-label="Back to top" title="Back to top">' + ICON.up + "</button>";

      var top = this.querySelector(".to-top");
      top.addEventListener("click", function () {
        var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      });
      var ticking = false;
      window.addEventListener("scroll", function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
          top.classList.toggle("is-visible", window.scrollY > 900);
          ticking = false;
        });
      }, { passive: true });
    }
  }

  customElements.define("site-header", SiteHeader);
  customElements.define("site-footer", SiteFooter);

  /* News ---------------------------------------------------------- */
  /* Items come from assets/js/news.js. A list marked data-news is
     filled with them, newest first. data-limit="5" shows the first
     five. data-group="year" adds a heading for each year. */

  var MONTHS = ["January", "February", "March", "April", "May", "June", "July",
    "August", "September", "October", "November", "December"];

  function formatDate(iso) {
    var p = iso.split("-");
    var d = p[2] ? parseInt(p[2], 10) + " " : "";
    var m = p[1] ? MONTHS[parseInt(p[1], 10) - 1] + " " : "";
    return d + m + p[0];
  }

  function newsItem(n) {
    return '<li><time datetime="' + esc(n.date) + '">' + formatDate(n.date) + "</time><p>" + n.html + "</p></li>";
  }

  function renderNews() {
    var targets = document.querySelectorAll("[data-news]");
    if (!targets.length) return;
    var all = (window.NEWS || []).slice().sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
    targets.forEach(function (el) {
      var limit = parseInt(el.getAttribute("data-limit") || "0", 10);
      var items = limit ? all.slice(0, limit) : all;
      if (el.getAttribute("data-group") === "year") {
        var out = "", year = null, open = false;
        items.forEach(function (n) {
          var y = n.date.slice(0, 4);
          if (y !== year) {
            if (open) out += "</ol>";
            out += '<h3 class="news-year">' + y + '</h3><ol class="news">';
            year = y; open = true;
          }
          out += newsItem(n);
        });
        if (open) out += "</ol>";
        el.innerHTML = out;
      } else {
        el.innerHTML = items.map(newsItem).join("");
      }
    });
  }

  /* Lightbox ------------------------------------------------------ */
  /* Any link inside an element marked data-lightbox opens its image
     in a full-screen viewer. The caption comes from data-caption or
     from the alt text of the thumbnail. */

  function initLightbox() {
    var groups = document.querySelectorAll("[data-lightbox]");
    if (!groups.length || typeof HTMLDialogElement === "undefined") return;
    var dlg = document.createElement("dialog");
    dlg.className = "lightbox";
    dlg.innerHTML =
      '<div class="lightbox__frame">' +
        '<div class="lightbox__bar">' +
          '<button class="icon-btn" type="button" data-go="-1" aria-label="Previous photograph">' + ICON.prev + "</button>" +
          '<button class="icon-btn" type="button" data-go="1" aria-label="Next photograph">' + ICON.next + "</button>" +
          '<button class="icon-btn" type="button" data-close aria-label="Close">' + ICON.close + "</button>" +
        "</div>" +
        '<div class="lightbox__img"><img alt=""></div>' +
        '<p class="lightbox__cap"></p>' +
      "</div>";
    document.body.appendChild(dlg);
    var img = dlg.querySelector("img");
    var cap = dlg.querySelector(".lightbox__cap");
    var links = [], index = 0;

    function show(i) {
      index = (i + links.length) % links.length;
      var a = links[index];
      var thumb = a.querySelector("img");
      img.src = a.href;
      img.alt = thumb ? thumb.alt : "";
      cap.textContent = a.getAttribute("data-caption") || (thumb ? thumb.alt : "");
    }

    groups.forEach(function (g) {
      g.addEventListener("click", function (e) {
        var a = e.target.closest("a[href]");
        if (!a || !g.contains(a)) return;
        e.preventDefault();
        links = Array.prototype.slice.call(g.querySelectorAll("a[href]"));
        show(links.indexOf(a));
        dlg.showModal();
      });
    });
    dlg.addEventListener("click", function (e) {
      var go = e.target.closest("[data-go]");
      if (go) { show(index + parseInt(go.getAttribute("data-go"), 10)); return; }
      if (e.target.closest("[data-close]") || e.target === dlg || e.target.classList.contains("lightbox__img")) dlg.close();
    });
    dlg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") show(index + 1);
      if (e.key === "ArrowLeft") show(index - 1);
    });
    var x0 = null;
    dlg.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    dlg.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
      x0 = null;
    });
  }

  /* External links open safely ------------------------------------ */

  function markExternal() {
    document.querySelectorAll('a[target="_blank"]').forEach(function (a) {
      a.setAttribute("rel", "noopener");
    });
  }

  function renderLogos() {
    document.querySelectorAll("[data-logo]").forEach(function (el) {
      if (el.getAttribute("data-logo") === "mark") el.innerHTML = logoSvg("markLarge");
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    renderLogos();
    renderNews();
    initLightbox();
    markExternal();
  });
})();
