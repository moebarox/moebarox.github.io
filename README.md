# moebarox.github.io — Portfolio Island 🏝️

A personal portfolio reimagined as a tiny explorable 3D world: a pastel,
tilt-shift diorama island where a little character follows your cursor, and
walking into glowing circles opens the usual portfolio content (About, Resume,
Projects, Skills, Contact).

100% static and client-only — no backend, no cookies, no client storage.
Deployed to GitHub Pages.

## How it works

- **App shell:** Vue 3 (Composition API) + TypeScript + Vite.
- **3D engine:** Three.js behind a small `Engine` interface
  ([src/engine/types.ts](src/engine/types.ts)), dynamically imported _after_
  first paint so the initial document stays light. All art is procedural
  low-poly (no model/texture downloads).
- **Tilt-shift look:** custom `EffectComposer` chain — bloom → two-pass
  tilt-shift blur → warm/cool grade + vignette ([src/engine/postfx.ts](src/engine/postfx.ts)).
- **SEO / no-JS:** all portfolio content is rendered into `index.html` as
  semantic HTML at build time by a Vite plugin ([vite.config.ts](vite.config.ts)),
  along with meta tags and JSON-LD. The 3D world layers on top; crawlers,
  screen readers, no-JS and no-WebGL visitors get the full "classic view".
- **Content is data, the world is code:** everything editable lives in
  [/content](content/) as JSON, validated by Zod schemas at build time.
  See [README-content.md](README-content.md) for how to update it.
- **Audio:** fully generative (WebAudio oscillators) — muted by default,
  zero cost until enabled from the settings gear.

## Accessibility & fallbacks

- `prefers-reduced-motion` honored (also toggleable in settings): camera
  snaps instead of easing, particles/wind/bobbing stop.
- Low-power mode (default on coarse-pointer / low-core devices): no
  post-processing or shadows, fewer particles, DPR capped at 1.
- No WebGL → automatic classic view. Modals trap focus and close on Escape.
- Content never opens by surprise: standing in a hotspot shows an
  "Open …" prompt — press <kbd>Enter</kbd>/<kbd>E</kbd> (or tap it) to open.
- Keyboard shortcuts: <kbd>M</kbd> toggles the Sections menu,
  <kbd>↑</kbd>/<kbd>↓</kbd> navigate it, <kbd>Enter</kbd> selects,
  <kbd>Esc</kbd> closes menus/modals/previews.
- Hovering any UI control halts the character, so pointing at buttons never
  steers the walk.
- Every section is deep-linkable: `/#about`, `/#resume`, `/#projects`,
  `/#skills`, `/#contact`.

## Develop

```sh
pnpm install
pnpm dev        # dev server
pnpm build      # typecheck + validate content + build to dist/
pnpm preview    # serve the production build
```

`scripts/generate-og.mjs` procedurally renders `public/og-image.png`
(the social preview card) at build time — no image tooling needed.

## Deploy

Pushing to `main` triggers [.github/workflows/deploy.yml](.github/workflows/deploy.yml),
which builds and deploys to GitHub Pages. One-time setup: in the repo settings,
set **Pages → Source → GitHub Actions**.
