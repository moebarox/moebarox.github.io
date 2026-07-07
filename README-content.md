# Updating portfolio content

**Content is data, the world is code.** Everything a recruiter reads lives in
[/content](content/) as plain JSON. You never need to touch Vue/Three.js code
to update your portfolio.

Every file is validated against the Zod schemas in
[src/content/schema.ts](src/content/schema.ts) when the dev server starts and
on every build — malformed content fails the build with a clear error instead
of breaking the live site.

| File                    | What's in it                                      |
| ----------------------- | ------------------------------------------------- |
| `content/about.json`    | Name, role, bio paragraphs, quick facts           |
| `content/resume.json`   | Summary, experience, education, optional PDF link |
| `content/projects.json` | Project list (title, description, tech, links)    |
| `content/skills.json`   | Categorized skill lists                           |
| `content/contact.json`  | Email + social links                              |
| `content/hotspots.json` | Where each section lives **in the world**         |

Media (screenshots, resume PDF) goes under `public/content/media/` and is
referenced by absolute path from the JSON, e.g. `"/content/media/shot.png"`.

## Add a new project

Append to the `projects` array in `content/projects.json`:

```json
{
  "id": "my-new-thing",
  "title": "My New Thing",
  "description": "One or two sentences about what it is and why it's cool.",
  "tech": ["Vue 3", "TypeScript"],
  "image": "/content/media/my-new-thing.png",
  "actions": [
    { "label": "Live demo", "kind": "demo", "url": "https://my-new-thing.example.com" },
    { "label": "Source", "kind": "source", "url": "https://github.com/moebarox/my-new-thing" },
    { "label": "Preview", "kind": "preview", "url": "/content/media/my-new-thing.png" }
  ],
  "year": "2026"
}
```

That's it — the Projects modal and the SEO fallback HTML both render from this
file. `image` may be `null`, and **every action is optional** (use `[]` for
none). Action kinds:

- `demo` — opens a live demo URL in a new tab (highlighted button)
- `source` — opens the code repository
- `preview` — opens an image in a lightbox (url is an image path)
- `link` — any other external link

## Add a new job

Prepend to the `experience` array in `content/resume.json`:

```json
{
  "company": "New Co",
  "role": "Senior Software Engineer",
  "start": "2027",
  "end": null,
  "location": "Jakarta, Indonesia",
  "highlights": ["Did a thing.", "Shipped another thing."]
}
```

`"end": null` renders as "present".

## Move or resize a hotspot

`content/hotspots.json` is the only file that knows about world coordinates.
Each entry maps a hotspot to a content type:

```json
{
  "id": "gallery-projects",
  "contentType": "projects",
  "contentRef": "projects",
  "label": "Projects",
  "icon": "briefcase",
  "position": { "x": 12, "z": -2 },
  "radius": 3.2
}
```

- `position` is in world units; the island's walkable area is roughly a
  circle of radius 22 centered on the origin.
- `radius` is the trigger circle the character walks into.
- `icon` is one of `person | document | briefcase | sparkles | mail`.
- Moving/resizing a hotspot never touches content data, and vice versa.

## Link a resume PDF

Drop the file at `public/content/media/resume.pdf` and set
`"pdf": "/content/media/resume.pdf"` in `content/resume.json`. A download
button appears in the Resume modal and the classic view.
