import aboutJson from '@content/about.json'
import resumeJson from '@content/resume.json'
import projectsJson from '@content/projects.json'
import skillsJson from '@content/skills.json'
import contactJson from '@content/contact.json'
import hotspotsJson from '@content/hotspots.json'
import type { About, Contact, ContentType, Hotspot, Projects, Resume, Skills } from './schema'

// Content is validated against the Zod schemas at build time by the SEO plugin
// in vite.config.ts, so plain type assertions are safe here and keep Zod out of
// the client bundle.
export const about = aboutJson as About
export const resume = resumeJson as Resume
export const projects = projectsJson as Projects
export const skills = skillsJson as Skills
export const contact = contactJson as Contact
export const hotspots = (hotspotsJson as { hotspots: Hotspot[] }).hotspots

export const sectionTitles: Record<ContentType, string> = {
  about: 'About',
  resume: 'Resume',
  projects: 'Projects',
  skills: 'Skills',
  contact: 'Contact',
}

export type { About, Contact, ContentType, Hotspot, Projects, Resume, Skills }
