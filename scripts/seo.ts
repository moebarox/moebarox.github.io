import type { About, Contact, Hotspot, Projects, Resume, Skills } from '../src/content/schema'

export const SITE_URL = 'https://moebarox.github.io/'

export interface AllContent {
  about: About
  resume: Resume
  projects: Projects
  skills: Skills
  contact: Contact
  hotspots: Hotspot[]
}

const esc = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

export function buildTitle(c: AllContent) {
  return `${c.about.name} — ${c.about.role} · Portfolio`
}

export function buildDescription(c: AllContent) {
  return `${c.about.tagline} Portfolio of ${c.about.name}, ${c.about.role} at ${c.about.company} — an explorable 3D island with resume, projects, skills, and contact info.`
}

export function buildMetaTags(c: AllContent) {
  const title = buildTitle(c)
  const desc = buildDescription(c)
  return `
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(desc)}" />
    <link rel="canonical" href="${SITE_URL}" />
    <meta name="author" content="${esc(c.about.name)}" />
    <meta name="theme-color" content="#ffd9b3" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${SITE_URL}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(desc)}" />
    <meta property="og:image" content="${SITE_URL}og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="A tiny pastel 3D island — ${esc(c.about.name)}'s portfolio" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(desc)}" />
    <meta name="twitter:image" content="${SITE_URL}og-image.png" />`
}

export function buildJsonLd(c: AllContent) {
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: c.about.name,
    alternateName: c.about.handle,
    jobTitle: c.about.role,
    worksFor: { '@type': 'Organization', name: c.about.company },
    email: `mailto:${c.contact.email}`,
    url: SITE_URL,
    sameAs: c.contact.links.map((l) => l.url),
    address: { '@type': 'PostalAddress', addressCountry: c.about.location },
  }
  const works = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Projects by ${c.about.name}`,
    itemListElement: c.projects.projects.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'SoftwareSourceCode',
        name: p.title,
        description: p.description,
        programmingLanguage: p.tech.join(', '),
        codeRepository: p.actions.find((a) => a.kind === 'source')?.url,
        url: p.actions.find((a) => a.kind === 'demo')?.url,
        author: { '@type': 'Person', name: c.about.name },
      },
    })),
  }
  const json = (o: unknown) => JSON.stringify(o).replaceAll('</', '<\\/')
  return `
    <script type="application/ld+json">${json(person)}</script>
    <script type="application/ld+json">${json(works)}</script>`
}

/**
 * Semantic, crawlable HTML for all portfolio content. This is what search
 * engines, screen readers, no-JS, and no-WebGL visitors get — and what the
 * "classic view" toggle shows. The 3D world is layered on top of it.
 */
export function buildFallbackHtml(c: AllContent) {
  const { about, resume, projects, skills, contact } = c

  const nav = `
    <nav class="classic-nav" aria-label="Sections">
      <a href="#about">About</a>
      <a href="#resume">Resume</a>
      <a href="#projects">Projects</a>
      <a href="#skills">Skills</a>
      <a href="#contact">Contact</a>
    </nav>`

  const header = `
    <header class="classic-header">
      <p class="classic-kicker">Portfolio Island</p>
      <h1>${esc(about.name)}</h1>
      <p class="classic-role">${esc(about.role)} · ${esc(about.company)} · ${esc(about.location)}</p>
      <p class="classic-tagline">${esc(about.tagline)}</p>
      ${nav}
      <p class="classic-hint" data-needs-js hidden>
        This portfolio is also a tiny explorable 3D world.
        <button type="button" id="enter-world-btn">Enter the island →</button>
      </p>
    </header>`

  const aboutHtml = `
    <section id="about" aria-labelledby="about-h">
      <h2 id="about-h">About</h2>
      ${about.bio.map((p) => `<p>${esc(p)}</p>`).join('\n')}
      <dl class="classic-facts">
        ${about.facts.map((f) => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('\n')}
      </dl>
    </section>`

  const resumeHtml = `
    <section id="resume" aria-labelledby="resume-h">
      <h2 id="resume-h">Resume</h2>
      <p>${esc(resume.summary)}</p>
      ${resume.pdf ? `<p><a href="${esc(resume.pdf)}" download>Download resume (PDF)</a></p>` : ''}
      <h3>Experience</h3>
      ${resume.experience
        .map(
          (e) => `
      <article class="classic-job">
        <h4>${esc(e.role)} · ${esc(e.company)}</h4>
        <p class="classic-dates">${esc(e.start)} – ${e.end ? esc(e.end) : 'present'}${e.location ? ` · ${esc(e.location)}` : ''}</p>
        <ul>${e.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
      </article>`,
        )
        .join('\n')}
      <h3>Education</h3>
      <ul>
        ${resume.education.map((e) => `<li>${esc(e.degree)}, ${esc(e.school)} (${esc(e.start)}–${esc(e.end)})</li>`).join('\n')}
      </ul>
    </section>`

  const projectsHtml = `
    <section id="projects" aria-labelledby="projects-h">
      <h2 id="projects-h">Projects</h2>
      <ul class="classic-projects">
        ${projects.projects
          .map(
            (p) => `
        <li>
          <article>
            <h3>${esc(p.title)} <span class="classic-year">(${esc(p.year)})</span></h3>
            ${p.image ? `<img class="classic-thumb" src="${esc(p.image)}" alt="Cover of ${esc(p.title)}" width="800" height="500" loading="lazy" />` : ''}
            <p>${esc(p.description)}</p>
            <p class="classic-tech">${p.tech.map((t) => `<span>${esc(t)}</span>`).join(' ')}</p>
            ${
              p.actions.length
                ? `<p>${p.actions
                    .map(
                      (a) =>
                        `<a href="${esc(a.url)}" rel="noopener"${a.kind === 'demo' || a.kind === 'source' || a.kind === 'link' ? ' target="_blank"' : ''}>${esc(a.label)}</a>`,
                    )
                    .join(' · ')}</p>`
                : ''
            }
          </article>
        </li>`,
          )
          .join('\n')}
      </ul>
    </section>`

  const skillsHtml = `
    <section id="skills" aria-labelledby="skills-h">
      <h2 id="skills-h">Skills</h2>
      ${skills.categories
        .map(
          (cat) => `
      <h3>${esc(cat.name)}</h3>
      <ul class="classic-skills">${cat.skills.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`,
        )
        .join('\n')}
    </section>`

  const contactHtml = `
    <section id="contact" aria-labelledby="contact-h">
      <h2 id="contact-h">Contact</h2>
      <p>${esc(contact.headline)}</p>
      <p>${esc(contact.note)}</p>
      <ul class="classic-contact">
        <li><a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></li>
        ${contact.links.map((l) => `<li><a href="${esc(l.url)}" rel="me noopener">${esc(l.label)}</a></li>`).join('\n')}
      </ul>
    </section>`

  const footer = `
    <footer class="classic-footer">
      <p>Built as a static site with Vue 3 + Three.js. <a href="https://github.com/moebarox/moebarox.github.io" rel="noopener">Source on GitHub</a>.</p>
    </footer>`

  return [header, aboutHtml, resumeHtml, projectsHtml, skillsHtml, contactHtml, footer].join('\n')
}
