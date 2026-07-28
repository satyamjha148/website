# Portfolio

A single-page personal portfolio built with vanilla HTML, CSS and JavaScript —
no build step, no framework. All of the text lives in one JSON file, so updating
the site means editing content, not markup.

## Project structure

```
portfolio/
├── index.html                  # Page shell — empty sections filled by JS
├── README.md
└── assets/
    ├── css/
    │   ├── variables.css       # Design tokens (colours, spacing, motion)
    │   ├── base.css            # Reset, document defaults, a11y helpers
    │   ├── layout.css          # Background, nav, container, sections, grids
    │   ├── components.css      # Cursor, buttons, cards, tags, toggle
    │   └── responsive.css      # Media queries (loaded last)
    ├── js/
    │   ├── app.js              # Entry point — boots everything
    │   ├── content.js          # Loads assets/data/content.json
    │   ├── render.js           # Turns the JSON into DOM
    │   ├── theme.js            # Dark / light switching + persistence
    │   ├── cursor.js           # Custom trailing cursor
    │   ├── navigation.js       # Mobile menu, smooth scroll, active link
    │   ├── animations.js       # Scroll reveals, counting stats
    │   └── utils/dom.js        # Small DOM helpers
    ├── data/
    │   └── content.json        # ← ALL text and links live here
    └── img/
        └── favicon.svg
```

## Running it

The page loads `content.json` with `fetch()` and uses ES modules, both of which
browsers block on `file://`. Serve the folder over HTTP instead:

```bash
cd ~/Desktop/portfolio
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

Alternatives: `npx serve .`, `php -S localhost:8000`, or the **Live Server**
extension in VS Code.

If you open `index.html` directly you'll see a short message explaining this.

## Customising

### 1. Your content

Everything user-facing is in [`assets/data/content.json`](assets/data/content.json):

| Key        | What it controls                                             |
|------------|--------------------------------------------------------------|
| `meta`     | Page title, description, author, footer year                 |
| `nav`      | Menu items (each `id` must match a `<section id="…">`)        |
| `hero`     | Badge, headline, tagline, buttons                            |
| `skills`   | The "What I Do" cards                                        |
| `projects` | Project cards — image, tags, description, links              |
| `about`    | Bio paragraphs and the animated stat counters                |
| `pricing`  | Pricing plans; set `"featured": true` to highlight one       |
| `contact`  | Contact cards                                                |
| `footer`   | Copyright (`{year}` is substituted) and the small note       |

Icons are [Font Awesome 6](https://fontawesome.com/search) class names, e.g.
`"fas fa-code"` or `"fab fa-github"`.

Adding a project is just another object in `projects.items` — no HTML to touch.

### 2. Colours

Both themes are defined at the top of
[`assets/css/variables.css`](assets/css/variables.css). Change `--accent-primary`,
`--accent-secondary` and `--accent-light` under `:root` (dark) and
`[data-theme="light"]` and everything follows.

### 3. Project images

Currently pointing at Unsplash. Drop your own into `assets/img/` and reference
them as `"image": "assets/img/my-project.png"`.

## Still to do

- [ ] Replace "Your Name", the email address and the social links in `content.json`
- [ ] Swap the placeholder project images and links for real ones
- [ ] Add a real résumé/CV link (e.g. a `hero.buttons` entry pointing to a PDF)
- [ ] Add an Open Graph preview image (`assets/img/og-image.png` + an `og:image` tag)
- [ ] Optional: a working contact form (see below)
- [ ] Deploy

## Adding a contact form

The contact section is link-only today. For a form without a backend, use
[Formspree](https://formspree.io) or [Web3Forms](https://web3forms.com) — add
the markup in a new `renderContactForm()` in `render.js` and point its `action`
at the endpoint they give you.

## Deploying

Any static host works, since there's nothing to build:

- **GitHub Pages** — push the folder, then Settings → Pages → deploy from branch
- **Netlify / Vercel** — drag the folder onto their dashboard
- **Cloudflare Pages** — connect the repo, leave the build command empty

## Browser support

Modern evergreen browsers. Uses ES modules, `IntersectionObserver`,
CSS custom properties and `backdrop-filter`.

Respects `prefers-reduced-motion` (reveals, counters and the custom cursor turn
off) and `prefers-color-scheme` until the visitor picks a theme.
