# umadhamija.com

My portfolio site: **[umadhamija.com](https://umadhamija.com)**

I designed it and built it with Claude Code, in plain HTML, CSS and JavaScript with no framework. It's deployed on Vercel.

## How it works

- **Case-study engine.** Each case study is one content object in `case-studies/<slug>.js`. `js/story.js` and `css/story.css` build the whole page from it, so a new case study needs no page-specific HTML or CSS. `case-studies/_template.js` documents the schema.
- **Prerendering.** `scripts/prerender.mjs` runs the same engine in Node and writes each story into its HTML, so pages read without JavaScript and get link previews. `node scripts/prerender.mjs --check` fails if a page is out of date.
- **Self-hosted fonts** (Fraunces and Inter) and long cache headers, set in `vercel.json`, which also keeps old URLs redirecting to their new pages.

## Case studies

Kindred · Care2Care · MeditationWise · GlowUp · Electric Scooters · Kathak Kala Kendra

## Run it locally

Any static server works, for example:

```bash
npx serve .
```

After editing anything in `case-studies/` or `js/story.js`, run `node scripts/prerender.mjs` (Node 18+, no dependencies).
