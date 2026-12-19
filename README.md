# rahulbhadani.github.io

Personal website of Rahul Bhadani. It's plain HTML, CSS and JavaScript. There is no build step, no framework and nothing to install.

## Publishing on GitHub Pages

1. Replace the contents of the repository with the files in this folder. Keep the hidden file `.nojekyll`. It tells GitHub Pages to serve the files as they are, without running Jekyll.
2. Push to the default branch. Under Settings, Pages, choose "Deploy from a branch", the `main` branch and the `/ (root)` folder.
3. The site is live at https://rahulbhadani.github.io/ a minute or two later.

## Previewing on your own computer

Open a terminal in this folder and run

```
python3 -m http.server 8000
```

then visit http://localhost:8000. Double-clicking an HTML file also works for most pages. The 404 page needs the server.

## Where things live

| Path | Contents |
| --- | --- |
| `index.html`, `about.html`, ... | One file per page. Page names match the old site, so old links still work. |
| `assets/css/site.css` | The only stylesheet. Colours, type sizes and breakpoints sit at the top. |
| `assets/js/site.js` | Menu, footer, email, profile links and the light and dark theme. Edit the `SITE` object at the top. |
| `assets/js/news.js` | News items for the home page and the Media page. |
| `assets/js/publications.js` | Abstract and BibTeX buttons, copy, search and counts on the Publications page. |
| `blog/` | The blog: `index.html` lists the articles, `article-template.html` is the starting point for a new one. |
| `assets/js/blog.js` | Contents list, reading time and the BibTeX copy button on articles. |
| `assets/js/blog/` | Interactive figures for articles: `charts.js` is shared, the others belong to one article each. |
| `blog/code/` | Python scripts that reproduce each article's results. |
| `assets/js/figures.js` | The drawn figures (ring, FollowerStopper map, coherent states, Bloch sphere, Fourier series, Minkowski sum, time-space diagram) and an interactive ring-road simulation. |
| `assets/fonts/` | Sentient, self-hosted, with its licence. |
| `assets/img/` | Web-sized copies of the photographs used on the pages. |
| `images/`, `photography/`, `papers/`, `teaching/`, `docs/`, `datashare/` | Carried over unchanged from the old site. |

## Everyday edits

### Add a news item

Open `assets/js/news.js` and copy one line:

```js
{ date: "2026-01-15", html: `A paper on <em>Title</em> accepted at <a href="https://...">Venue</a>.` },
```

The newest item comes first by itself. The home page shows the five most recent items and the Media page shows all of them, grouped by year.

### Add a publication

Open `publications.html`. Copy one `<article class="pub"> ... </article>` block and paste it under the right year. A new year needs a new `<div class="pub-group">` block with the year in its `<h3>`. The four sections, the year groups, the Abstract and BibTeX buttons and the Copy button keep the layout of the old site. The buttons are built by script, so a new entry needs no ids and no `onclick`. Your name is set in bold by the script as well.

```html
<article class="pub">
  <p class="pub-ref">A. Author, Rahul Bhadani <strong class="pub-title">"Title"</strong>, in <em class="pub-venue">Venue, 2026</em>. <a class="pub-doi" href="https://doi.org/10.xxxx/yyyy">DOI: 10.xxxx/yyyy</a></p>
  <div class="pub-links"><a href="papers/my-paper.pdf">PDF</a></div>
  <div class="pub-abstract"><p>Abstract text.</p></div>
  <pre class="pub-bibtex">@article{key2026,
  title={Title},
  year={2026}
}</pre>
</article>
```

Each part after `pub-ref` may be left out. Inside the BibTeX block, write `&` as `&amp;` and `<` as `&lt;`.

### Add a course

In `teaching.html`, copy one `<li>` inside a `course-list`. A course with its own page gets a link, as `CPE381_FA24.html` does. That page has a commented-out lecture-notes table ready to fill in.

### Change the menu, email or profile links

Edit the `SITE` object at the top of `assets/js/site.js`. Every page picks up the change. The value in `<site-header current="...">` on each page names the menu item to underline.

### Add a photograph

Put the file in `assets/img/` and refer to it from the page. Images about 1600 pixels wide are plenty. On the Photographs page, copy one `<a>` line inside the gallery.

### Write a blog article

1. Copy `blog/article-template.html` to a new name in `blog/`, for example `blog/kennedy-receiver.html`. Short names with hyphens work best.
2. Delete the `<meta name="robots" content="noindex">` line, and change the `<title>` and `description`.
3. Replace the heading, lede, date, hero figure and body. Each `<h2>` in the body becomes an entry in the contents list. The reading time is counted for you.
4. Fill in the "Adapted from" box, the references and the BibTeX of the source paper.
5. Add a card for the article at the top of the list in `blog/index.html`. The comment there shows the markup.

Pages in `blog/` sit one folder down, so their links to images and styles start with `../`.

### Add an interactive figure to an article

The two articles show how it works. A figure is an empty frame in the HTML:

```html
<figure class="bfig" data-fig="my-chart">
  <div class="fig-mount"><p class="fig-fallback">This figure is drawn with JavaScript.</p></div>
  <figcaption><b>Fig. 1.</b> Caption text.</figcaption>
  <p class="fig-note"><b>Recomputed</b> from Eq. (3).</p>
</figure>
```

A script loaded by the page draws into it. Load `../assets/js/blog/charts.js` first, then your own script, both with `defer`:

```js
BlogFigures.add("my-chart", mount => {
  const chart = new BlogFigures.LineChart(mount, {
    x: { type: "linear", min: 0, max: 10, label: "Time (s)" },
    y: { type: "log", auto: true, label: "Error" },
  });
  chart.setSeries([
    { key: "a", label: "First case", short: "first", cls: "s1", points: [[0, 1], [10, 0.01]] },
    { key: "b", label: "Second case", short: "second", cls: "s3", dash: true, points: [[0, 2], [10, 0.05]] },
  ]);
});
```

Series colours are `s0` (ink), `s1` (gold), `s2` (orange), `s3` (blue), `s4` (plum) and `s5` (grey). `charts.js` also has sliders, segmented buttons, a play button and an animation loop that pauses off screen and respects reduced motion. `assets/js/blog/ea.js` and `assets/js/blog/followerstopper.js` use all of them.

The Python behind each article sits in `blog/code/`, linked from the article for download. The scripts redraw the figures with matplotlib, so readers can check the numbers outside the browser.

### Add a page

Copy `resources.html`, rename it, change the `<title>`, the `current="..."` value and the content inside `<main>`. Add the page to `SITE.nav` or `SITE.more` in `site.js` if it belongs in the menu.

## Logo and icons

The mark contains no letters. It is a Sagnac interferometer drawn in curves, in navy and gold. Light comes in along the bottom and splits at a beam splitter, shown as a gold dot. The two beams run round the loop in opposite directions. The left half of the loop carries a wave, the phase the light picks up. The beams meet again at the beam splitter and leave downward through the output port in gold. Sagnac loops appear in fibre-optic sensing and in sources of entangled photons for quantum communication. The files are plain SVG, so they open in any vector program. The logo gold is set as `--gold` at the top of `site.css`. The site accent `--accent` is the same family of gold.

| File | Use |
| --- | --- |
| `assets/img/logo/mark.svg` | Mark on a transparent background. Switches to lighter colours when the viewer's system is in dark mode. |
| `assets/img/logo/mark-on-dark.svg` | Mark for dark slides and posters. |
| `assets/img/logo/mark-small.svg` | Heavier strokes and fewer wave cycles, for sizes under about 48 px. |
| `assets/img/logo/mark-tile.svg` | Mark on a square navy tile. |
| `favicon.svg`, `favicon.ico` | Browser tab icons. The ICO file holds 16, 32 and 48 px versions. The 16 px version uses the boldest strokes and the fewest waves. |
| `apple-touch-icon.png`, `assets/img/icons/` | Home-screen icons for phones and tablets, listed in `site.webmanifest`. |

The header draws the small mark inline from `assets/js/site.js`, so it follows the light and dark themes. Write `<span data-logo="mark"></span>` in a page to place the large mark there.

## Design notes

* Type is Sentient throughout, from the Extralight masthead to the body text. Code and BibTeX use the system monospace font.
* Colours are set as variables at the top of `site.css`, once for the light theme and once for the dark. Gold is the accent colour, shared with the logo. The light theme uses a darker gold for link text so it stays readable on white. Signal orange marks the automated vehicle in the traffic figures.
* The theme follows the visitor's system setting until they press the toggle. Their choice is then remembered in the browser.
* Every corner is square. One rule in section 3 of `site.css` sets this for the whole site, scrollbars included.
* Layouts are fluid. The breakpoints are 600, 900, 1024 and 1200 pixels. On dual-screen devices such as the Surface Duo, a spanned page splits into two panes along the hinge, using the CSS viewport-segment features.
* `figures.js` also holds an interactive ring-road simulation, with the Intelligent Driver Model for 21 human drivers and FollowerStopper for the automated vehicle. No page shows it at present. To place it on a page, add `<figure class="ringsim" data-ringsim></figure>` and load `figures.js` on that page. It pauses when it scrolls out of view.

## Changes from the old site

* Jekyll, Bootstrap, jQuery, Font Awesome and the old theme files are gone. The only files that load are one stylesheet, the font and a few small scripts.
* The old `blog/` folder held an unused theme demo. It is replaced by a new blog in the site's design, in `blog/`. The separate site at https://rahulbhadani.github.io/blogs/ is no longer linked.
* New pages: `photography.html`, built from the landscape photographs in `images/`, and `404.html`.
* A new logo, drawn without letters, replaces the R and car logos in the page design. The old logo files are still in `images/`.
* The contact page now gives the UAH address. The old page still listed the Arizona office.
