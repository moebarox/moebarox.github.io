import { z } from 'zod'

/**
 * Content schemas — the single source of truth for the shape of every file in
 * /content. The Vite plugin validates all content against these at build time,
 * so malformed content fails the build instead of breaking the live site.
 */

export const aboutSchema = z.object({
  name: z.string().min(1),
  handle: z.string().min(1),
  role: z.string().min(1),
  company: z.string().min(1),
  location: z.string().min(1),
  tagline: z.string().min(1),
  bio: z.array(z.string().min(1)).min(1),
  avatar: z.string().nullable(),
  facts: z.array(z.object({ label: z.string(), value: z.string() })),
})

export const resumeSchema = z.object({
  summary: z.string().min(1),
  pdf: z.string().nullable(),
  experience: z
    .array(
      z.object({
        company: z.string().min(1),
        role: z.string().min(1),
        start: z.string().min(1),
        end: z.string().nullable(),
        location: z.string(),
        highlights: z.array(z.string().min(1)),
      }),
    )
    .min(1),
  education: z.array(
    z.object({
      school: z.string().min(1),
      degree: z.string().min(1),
      start: z.string(),
      end: z.string(),
    }),
  ),
})

/**
 * Optional per-project actions. All are optional for each item:
 *  - demo:    opens a live demo URL in a new tab
 *  - source:  opens the code repository
 *  - preview: opens an image (screenshot/GIF) in an in-modal lightbox
 *  - link:    any other external link
 */
export const projectActionSchema = z.object({
  label: z.string().min(1),
  kind: z.enum(['demo', 'source', 'preview', 'link']),
  url: z.string().min(1), // external URL, or a /public path for previews
})

export const projectShotSchema = z.object({
  src: z.string().min(1), // /public path
  caption: z.string().min(1),
})

export const projectsSchema = z.object({
  projects: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string().min(1),
        description: z.string().min(1),
        tech: z.array(z.string().min(1)),
        image: z.string().nullable(),
        gallery: z.array(projectShotSchema).optional(),
        actions: z.array(projectActionSchema),
        year: z.string(),
      }),
    )
    .min(1),
})

export const skillsSchema = z.object({
  categories: z
    .array(
      z.object({
        name: z.string().min(1),
        skills: z.array(z.string().min(1)).min(1),
      }),
    )
    .min(1),
})

export const contactSchema = z.object({
  headline: z.string().min(1),
  note: z.string(),
  email: z.string().email(),
  links: z.array(
    z.object({
      label: z.string().min(1),
      url: z.string().url(),
      icon: z.string(),
    }),
  ),
})

export const contentTypes = ['about', 'resume', 'projects', 'skills', 'contact'] as const

export const hotspotsSchema = z.object({
  hotspots: z
    .array(
      z.object({
        id: z.string().min(1),
        contentType: z.enum(contentTypes),
        contentRef: z.string().min(1),
        label: z.string().min(1),
        icon: z.enum(['person', 'document', 'briefcase', 'sparkles', 'mail']),
        position: z.object({ x: z.number(), z: z.number() }),
        radius: z.number().positive(),
      }),
    )
    .min(1),
})

export type About = z.infer<typeof aboutSchema>
export type Resume = z.infer<typeof resumeSchema>
export type Projects = z.infer<typeof projectsSchema>
export type ProjectAction = z.infer<typeof projectActionSchema>
export type ProjectShot = z.infer<typeof projectShotSchema>
export type Skills = z.infer<typeof skillsSchema>
export type Contact = z.infer<typeof contactSchema>
export type Hotspot = z.infer<typeof hotspotsSchema>['hotspots'][number]
export type ContentType = (typeof contentTypes)[number]

export function validateAllContent(raw: {
  about: unknown
  resume: unknown
  projects: unknown
  skills: unknown
  contact: unknown
  hotspots: unknown
}) {
  return {
    about: aboutSchema.parse(raw.about),
    resume: resumeSchema.parse(raw.resume),
    projects: projectsSchema.parse(raw.projects),
    skills: skillsSchema.parse(raw.skills),
    contact: contactSchema.parse(raw.contact),
    hotspots: hotspotsSchema.parse(raw.hotspots),
  }
}
