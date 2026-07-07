# PRD — Personal Portfolio as a 3D Tilt-Shift RPG World

## 1. Summary

A personal portfolio site reimagined as a small explorable 3D world. The player/visitor
controls a character that follows the cursor across a diorama-like map rendered with a
tilt-shift (miniature/depth-of-field) effect, in the visual spirit of **The Legend of
Zelda: Echoes of Wisdom** (chibi-diorama, top-down/isometric charm) blended with the
soft, luminous, pastel aesthetic of **Sky: Children of the Light** (glowing particles,
gentle light shafts, warm/cool color grading, serene mood).

Walking the character into marked areas of the map opens a modal containing traditional
portfolio content — About, Resume, Projects, Skills, Contact, etc. The entire experience
is a static, client-only application (no backend), designed to still meet modern SEO and
Core Web Vitals standards despite being WebGL-heavy.

## 2. Goals

- Create a memorable, distinctive first impression that differentiates the portfolio
  from typical single-page resume sites.
- Present real portfolio content (resume, projects, contact, etc.) through an
  exploration metaphor without hiding it from recruiters who want information fast.
- Keep the 3D "game shell" and the portfolio "content" cleanly separated so content can
  be updated (new project, new job, new skill) without touching engine/scene code.
- Ship as a 100% static, client-side site deployable to GitHub Pages, with no backend,
  database, or server runtime.
- Maintain good SEO discoverability and strong Core Web Vitals despite a canvas-first
  UI.

## 3. Non-Goals

- No multiplayer, persistence, save states, or backend-driven features.
- No full RPG systems (inventory, combat, quests, dialogue trees). The "RPG" framing is
  purely aesthetic/navigational — a vehicle for content discovery.
- No CMS with authentication. "Easy to update" means editing structured local content
  files, not a hosted admin panel.
- Not a competitive game — no win/lose states, no scoring.

## 4. Target Audience & Success Metrics

**Audience:** recruiters, hiring managers, fellow engineers/designers, and visitors
from shared links (LinkedIn, GitHub, X).

**Success metrics:**

- A visitor can find and open the Resume and Contact modals within ~15 seconds without
  instructions.
- Lighthouse (mobile, throttled) scores: Performance ≥ 90, SEO ≥ 100, Accessibility ≥
  95, Best Practices ≥ 95.
- Core Web Vitals in the field (CrUX/RUM if later added): LCP < 2.5s, INP < 200ms,
  CLS < 0.1.
- Site remains fully usable (content reachable) with JavaScript disabled or WebGL
  unavailable, via a static fallback.

## 5. Visual & Art Direction

- **Camera/lens:** tilt-shift depth-of-field applied to a fixed-angle (isometric or
  3/4 top-down) camera, so the scene reads like a miniature diorama — sharp focus band
  near the character, soft blur toward the foreground/background edges.
- **Palette & lighting:** soft pastel gradients, warm golden-hour rim light and cool
  ambient fill (Sky-inspired), gentle bloom on light sources and particles, no harsh
  shadows.
- **World shape:** a small, hand-crafted island/village map (Echoes-of-Wisdom-scale,
  not open-world) with distinct biomes/zones per content category (e.g., a "library"
  hut for Resume, a "gallery" for Projects, a "signpost/mailbox" for Contact, a
  "shrine" for About/Skills).
- **Character:** a small faceted low-poly wanderer (Journey-inspired): an
  angular ivory hood with a peaked crown and gold brow diamond, a dark face
  inside showing two glowing eyes that blink now and then, a red cape with
  gold trim and back diamonds waving in the wind, and a cream robe with
  stubby legs. It **glides** (no step cycle) with idle-float and
  "arrive-at-poi" hop animations, leaving a soft trail of light motes while
  moving.
- **Ambient effects:** drifting particles (pollen/fireflies), swaying foliage,
  floating light orbs, subtle cloud shadows moving across terrain, distant parallax
  scenery.
- **Hotspot indication:** interactive areas are outlined with an animated dashed
  border (ground decal), plus a soft pulsing glow and a small floating icon
  (document/briefcase/mail icon) to hint at the content type, all easily discoverable
  without a tutorial.

## 6. Core Experience & Mechanics

### 6.1 Character Movement

- The character continuously glides toward the current cursor/pointer position
  with a **dynamic, tweened speed**: proportional to the cursor's distance (a
  nearby target is a stroll, a far one a rush), easing in from rest and out on
  arrival, rotating smoothly to face the direction of travel (reduced-motion
  keeps movement direct).
- Props (trees, rocks, buildings) do **not** block the character — it passes
  through them so movement never snags. The only movement constraint is the
  island's shoreline (a walkable-disc boundary).
- Hovering any UI control (menus, prompts, settings) halts the character in place,
  so pointing at buttons never steers the glide.
- On touch devices, tapping/dragging sets a target point the character glides toward
  (since there is no persistent cursor); movement uses the same steering logic.
- Idle float animation plays whenever the character has no travel target.

### 6.2 Camera System

- Camera follows the character with smoothed (lerped/damped) tracking — no rigid
  1:1 snapping, to preserve the calm, floaty feel.
- Camera position is clamped to the map's bounding box so it stops panning once the
  character nears an edge, keeping the world's edges/horizon composition intact
  (standard "camera box" pattern).
- Optional subtle zoom/tilt easing when the character enters a hotspot's trigger
  radius, to draw focus before the modal opens.

### 6.3 Interactive Hotspots (Portfolio Content Triggers)

- Each hotspot is a defined shape (circle/polygon) on the map tied to a content
  entry (see §7 Content Model).
- Visual language: dashed animated border decal + ambient glow + label/icon that
  appears on proximity or hover.
- Trigger: content opens **on demand, never by surprise**. Standing inside a
  hotspot shows an "Open <section>" prompt; pressing <kbd>Enter</kbd>,
  <kbd>Space</kbd>, or <kbd>E</kbd> (or tapping/clicking the prompt) opens the
  modal. Clicking/tapping a hotspot on the map fast-travels the character to it.
- Modal close returns focus to the world exactly where the character stood; character
  does not move while a modal is open.
- Hotspots are reachable in any order; no required sequence or gating.

### 6.4 Minimal UI

- No persistent HUD, health bars, or menus. On-canvas UI is limited to:
  - A small legend/hint card shown at the start of each visit (pointer- or
    touch-appropriate wording) with a **"Start exploring" button** — world
    interaction (steering, hotspots, fast travel) stays locked until it is
    pressed, and the click doubles as the user gesture that unlocks ambient
    audio. Since no client storage is used, the hint reappears each fresh
    page load.
  - A settings affordance (corner icon button, <kbd>S</kbd>) with: ambient-audio
    toggle, reduce-motion toggle, low-power mode, and classic-view switch.
  - A "Sections" menu (corner button, <kbd>M</kbd>) listing every hotspot for
    fast travel + direct open — this is also the keyboard/non-pointer path.
  - An "Open <section>" prompt while standing inside a hotspot (see §6.3).
- Keyboard shortcuts: <kbd>M</kbd> Sections menu, <kbd>S</kbd> settings,
  <kbd>↑</kbd>/<kbd>↓</kbd> navigate open menus, <kbd>Enter</kbd> select,
  <kbd>Enter</kbd>/<kbd>Space</kbd>/<kbd>E</kbd> open hotspot content,
  <kbd>Esc</kbd> close menus/modals/previews.
- All portfolio content itself renders in clean, minimal modal chrome (no extra
  chrome/branding competing with the 3D scene).

### 6.5 Effects & Interactivity Polish

- Ambient particle systems (fireflies/pollen), wind-driven foliage shaders, water
  shimmer, soft cloud shadow pass.
- A fading light-mote trail behind the gliding character.
- Hotspot "breathing" glow (slow opacity/scale pulse) to draw the eye without being
  distracting.
- Fully **generative** ambient audio (WebAudio, no audio files): a relaxing lo-fi
  meadow — mellow low-passed pad, breathing wind, occasional bird-chirp phrases,
  rare soft chimes — plus soft UI sfx. Sound is **on by default** — it starts when
  the first-visit hint's Start button is pressed — pauses automatically when
  the tab is hidden, and respects the settings mute toggle.
- Day-to-dusk gentle lighting drift over time for atmosphere (very subtle, non-
  distracting).

## 7. Content Model (Update-Friendly Architecture)

The guiding principle: **content is data, the world is code.** Adding a job, project,
or skill should never require touching Three.js/scene logic.

- All portfolio content lives in typed, version-controlled data files, separate from
  rendering code, e.g.:
  ```
  /content
    about.json
    resume.json
    projects.json
    skills.json
    contact.json
    hotspots.json   // maps hotspot id -> position, shape, radius, icon, contentRef
  ```
- Each content file is validated against a schema (e.g., Zod/TypeScript types) at
  build time, so malformed content fails the build instead of breaking the live site.
- `hotspots.json` is the only file that references world coordinates; it maps a
  `hotspotId` to a `contentType` (`resume` | `project` | `about` | `contact` | ...)
  and a `contentRef` (id into the relevant content file). This indirection means:
  - Moving/resizing a hotspot in the world never touches content data.
  - Adding a new project only requires appending to `projects.json` and optionally a
    new hotspot entry — no code changes.
- Modal components are generic renderers keyed by `contentType` (e.g. a
  `<ProjectModal>` that renders whatever is in `projects.json`), not one-off
  hardcoded modals per entry.
- Media assets (project screenshots, resume PDF, icons) live under
  `/public/content/...` and are referenced by relative path from the JSON, so
  updating an image is a file swap, not a code change.
- A `README-content.md` (or section in the main README) documents the schema and
  gives a copy-pasteable template for adding a new project/hotspot, so future-you (or
  a non-engineer) can update content without re-reading the codebase.

## 8. Technical Architecture

- **Rendering:** Three.js used directly behind a small typed `Engine` interface
  (the app shell only imports types; the engine module is dynamically imported
  after first paint), with a custom `EffectComposer` chain for the
  tilt-shift/depth-of-field, bloom, and color grading passes. All world art is
  procedural low-poly (primitives + vertex colors + canvas textures) — no model
  or texture downloads. (TresJS was considered and skipped: going direct kept
  the dependency count and entry bundle smaller.)
- **App shell:** Vue 3 (Composition API) + TypeScript + Vite (fast dev/build, easy
  static output, first-class GitHub Pages deployment).
- **State management:** lightweight client state (e.g., Pinia, or plain
  `reactive`/`ref` composables) for character position, active hotspot, modal
  open/closed, and settings (mute, reduced motion, low-power mode) — held in memory
  only for the duration of the session, no server state and no client storage.
- **Collision/steering:** simple custom 2D collision (navmesh cells or a
  precomputed walkable-area bitmap/polygon set) rather than a full physics engine,
  since gameplay is limited to seek-and-avoid steering — keeps bundle size and CPU
  cost low.
- **Assets:** glTF models compressed with Draco/Meshopt, texture atlases, KTX2
  compressed textures where possible, all loaded lazily/progressively (see §9).
- **Hosting/deploy:** static export, deployed via GitHub Actions to GitHub Pages
  (matches the `*.github.io` repo). No servers, functions, or databases.
- **Analytics (optional, privacy-friendly):** if desired, a client-only,
  cookie-less analytics snippet (e.g., Plausible/Umami via script tag) — still no
  custom backend.

## 9. Performance & Core Web Vitals Strategy

A canvas-heavy app fighting for good CWV needs a deliberate loading strategy:

- **LCP:** the largest contentful element must be a lightweight DOM element (title,
  logo, or the semantic fallback content in §11), not the WebGL canvas — canvas
  paints are not counted reliably by LCP anyway. Render this content-first, then
  progressively enhance into the 3D scene.
- **Code splitting:** the Three.js/TresJS bundle and all 3D assets are dynamically
  imported after initial paint, gated behind a small loading/progress screen with a
  fixed-size container (avoids layout shift).
- **CLS:** reserve the canvas's aspect-ratio/size up front via CSS so no reflow
  occurs when the 3D scene mounts; fonts use `font-display: swap` with matched
  fallback metrics.
- **INP:** keep the main thread light — physics/steering runs cheap per-frame math,
  heavy work (model parsing, texture decoding) happens off the critical input path
  (workers where feasible), and modal open/close avoids synchronous layout thrash.
- **Asset budget:** define an explicit polygon/texture/particle budget per scene up
  front (e.g., target < 5MB compressed 3D asset payload for first load, additional
  zones lazy-loaded as the character approaches them).
- **Progressive/idle loading:** use `requestIdleCallback`/intersection-based
  triggers to defer non-critical polish (ambient particles, audio) until after the
  scene is interactive.
- **Low-power fallback:** an explicit "lite mode" (disables post-processing/bloom/
  particle density, or swaps to the static 2D fallback) for low-end devices or when
  `prefers-reduced-motion`/battery constraints are detected.

## 10. SEO Strategy

Because primary content lives inside a WebGL modal-driven experience, SEO requires a
parallel, crawlable representation:

- **Progressive enhancement architecture:** ship real semantic HTML for all content
  (About, Resume summary, Projects list with descriptions/links, Contact) in the
  initial document. The 3D world is layered on top as an enhancement; if it's
  visually hidden (e.g., visually-hidden but accessible, or shown as a "classic view"
  fallback), crawlers and non-JS/non-WebGL visitors still get full content.
- **Static generation:** pre-render meta tags, titles, and Open Graph/Twitter Card
  data per "page" (About, Projects, Contact can also be addressable via routes/hash
  anchors for shareable links and social previews).
- **Structured data (JSON-LD):** `Person` schema (name, role, sameAs links to
  GitHub/LinkedIn), `CreativeWork`/`SoftwareSourceCode` entries for featured
  projects, and `BreadcrumbList` if sub-routes exist.
- **Standard hygiene:** `sitemap.xml`, `robots.txt`, canonical URLs, descriptive
  `<title>`/meta description, semantic heading hierarchy, alt text for all images
  (including fallback screenshots of the 3D scene for social sharing).
- **Performance-as-SEO:** since Core Web Vitals are a ranking factor, the strategy
  in §9 directly supports SEO goals, not just UX.

## 11. Accessibility & Fallbacks

- Full semantic HTML fallback (see §10) doubles as the accessible, screen-reader
  path — resume/projects/contact are always available as normal readable text and
  links, independent of the game.
- Respect `prefers-reduced-motion`: disable camera easing, particle drift, and
  auto-playing ambient animation; keep character movement direct/instant instead of
  eased.
- Keyboard/non-pointer path: all hotspots are reachable via the Sections menu
  (<kbd>M</kbd>, arrow-key navigable), settings via <kbd>S</kbd>, and in-zone
  content opens with <kbd>Enter</kbd>/<kbd>Space</kbd>/<kbd>E</kbd> — the
  experience isn't pointer-only.
- Color contrast within modals meets WCAG AA regardless of the ambient game palette.
- WebGL-unavailable detection: gracefully degrade to the static/2D fallback
  automatically rather than showing a broken canvas.

## 12. Responsive / Mobile & Touch

- Touch input maps tap/drag position to the same steering target logic as cursor
  input (§6.1).
- Camera framing and hotspot hit-areas are tuned for smaller viewports (larger
  effective touch targets than the visual hotspot radius).
- Lite mode (§9) is the default starting point on detected low-end/mobile GPUs, with
  an option to opt into full effects.

## 13. Content to Migrate/Support at Launch

- About / bio
- Resume (downloadable PDF + structured on-page summary: experience, education)
- Projects (title, description, tech stack, cover image, and optional per-item
  actions — live demo, source, image preview/lightbox — extensible list)
- Skills (categorized list, easy to extend)
- Contact (email, social links; no backend form — `mailto:` or links to
  LinkedIn/GitHub/etc.)

## 14. Milestones

1. **Foundation:** static app shell, SEO-friendly semantic fallback content, deploy
   pipeline to GitHub Pages.
2. **World core:** basic 3D map, tilt-shift camera, cursor-follow character
   movement with collision, camera-follow-with-bounds.
3. **Content system:** hotspot data model, generic modal renderer, first content
   files wired end-to-end (Resume + Contact hotspots working).
4. **Full content:** all portfolio sections available as hotspots; remaining
   content files populated.
5. **Polish:** ambient effects, particles, audio, dashed-border hotspot styling,
   minimal UI/settings, first-visit hint.
6. **Hardening:** performance pass against CWV budget, accessibility pass, lite
   mode / reduced-motion / no-WebGL fallback, cross-device testing.
7. **Launch:** Lighthouse/SEO audit, social preview cards, sitemap/robots, final QA.

## 15. Risks & Open Questions

- **Discoverability vs. novelty:** a game-like portfolio risks burying key info from
  time-pressed recruiters — mitigated by the semantic fallback (§11) and
  fast-travel-by-click on hotspots (§6.3), but should be validated with real users.
- **3D asset production cost:** hand-crafted diorama art (Zelda/Sky-quality) is a
  meaningful scope item — may need to start with simpler primitives/stylized
  low-poly assets and iterate.
- **Mobile GPU performance:** tilt-shift/bloom post-processing is relatively
  expensive; lite mode needs early prioritization, not a late add-on.
- **SEO vs. SPA tension:** needs a concrete decision on static-generation approach
  (e.g., prerendering tool) early, since retrofitting SEO into a canvas-first SPA is
  costly later.
- **Map scope:** need to decide final map size/zone count so the milestone 2 "camera
  bounds" logic has a concrete target to build against.

## 16. Implementation Status (as of 2026-07-07)

All milestones (§14) are implemented and deployed from `main` via GitHub
Actions. Notable decisions and deviations from the original spec, reflected in
the sections above:

- **Three.js direct** instead of TresJS (§8) — smaller bundle, custom
  `EffectComposer` for tilt-shift + bloom + grade.
- **Opt-in content opening** (§6.3) — hotspots show an "Open" prompt instead of
  auto-opening; Enter/Space/E or tap confirms.
- **No obstacle collision** (§6.1) — the character glides through props; only
  the shoreline bounds movement. Movement speed is tweened (ease-in/ease-out).
- **Low-poly hooded wanderer** (§5) — angular ivory hood, dark face with
  blinking glowing eyes, red-gold cape with waving-cloth simulation; glides
  with a dynamic tweened speed proportional to cursor distance.
- **Start gate** (§6.4) — the world is view-only until the hint's Start
  button is pressed (also the audio-unlock gesture).
- **Tooling** — ESLint (flat config) + Prettier codify the code style;
  `pnpm lint` / `pnpm format`.
- **Audio brief** — the generative score follows /audio.md: felt piano,
  wind-swell pads, glockenspiel accents, wind/bird foley, gentle sweeps on
  open/close; a "Start exploring" button on the first-visit hint provides
  the autoplay-unlock gesture.
- **Audio on by default** (§6.5) — generative lo-fi meadow (pad/wind/birds);
  starts on first gesture, suspends on hidden tab, mutable in settings.
- **Keyboard shortcuts** (§6.4) — M/S menus with arrow navigation,
  Enter/Space/E to open, Esc to close.
- **Projects content model** (§7/§13) — `actions` per project (`demo`,
  `source`, `preview`, `link`), all optional; covers render in the modal and
  the semantic fallback; `preview` opens an in-modal lightbox.
- Verified: LCP ≈ 0.4 s (semantic text element) and CLS 0 under 4× CPU +
  slow-4G throttling; full content available with JS disabled.
