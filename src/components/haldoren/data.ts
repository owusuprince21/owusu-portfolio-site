import type { Project } from '@/lib/api'

/** Identity, asset URLs and case content for the home page hero. */

export const IDENTITY = {
  name: 'PRINCE OWUSU',
  role: 'software dev',
  cardTitle: ['DEVELOPER', 'CARD'],
  cardRole: 'SOFTWARE DEVELOPER',
} as const

export const CONTACT = {
  /** Same number as the site footer. wa.me links take digits only, without a plus sign. */
  whatsapp:
    'https://wa.me/447564452789?text=Hi%20Prince%2C%20I%20would%20like%20to%20discuss%20a%20project.',
} as const

/** Hero pictures, served from /public. */
export const ASSETS = {
  /** Hero photo and its aligned cutout, both 2048 by 1365. */
  plate: '/haldoren/hero.webp',
  cut: '/haldoren/hero-cut.webp',
  /** One laptop photo split in two, so the lid can fold: background with base, and the lid. */
  laptopBase: '/haldoren/laptop-base.webp',
  laptopLid: '/haldoren/laptop-lid.webp',
  badge: '/haldoren/badge.webp',
} as const

/**
 * Optional camera clip from the hero frame to the laptop frame. The original clip starts on a
 * different person, so it stays off until a clip that starts on the current hero photo exists.
 * Without it the dive uses a scaled cross fade.
 */
export const TRANSITION_CLIP: string | null = null

export type CaseStudy = {
  id: string
  /** Homepage screenshot, shown on the laptop display. */
  image: string
  /** Live site, opened by clicking the laptop screen. */
  url: string | null
  title: string
  rows: string[]
  key: string
  text: string
}

/** Project that opens the laptop sequence. The others follow in their usual order. */
const LEAD_PROJECT = 'bloombag-gh'

export function toCaseStudies(projects: Project[]): CaseStudy[] {
  const lead = projects.filter((project) => project.slug === LEAD_PROJECT)
  const rest = projects.filter((project) => project.slug !== LEAD_PROJECT)

  return [...lead, ...rest].flatMap((project) => {
    if (!project.image_url) return []
    const excerpt = project.excerpt.replace(/\.$/, '')
    return {
      id: String(project.id),
      image: project.image_url,
      url: project.demo_url ?? null,
      title: project.title,
      rows: [
        ...project.tags.slice(0, 2).map((tag) => tag.name),
        String(new Date(project.created_at).getUTCFullYear()),
      ],
      key: `// ${project.title.toLowerCase()}`,
      text: `— ${excerpt.charAt(0).toLowerCase()}${excerpt.slice(1)}.`,
    }
  })
}

export const BADGE_ROWS: readonly (readonly [string, string])[] = [
  ['NAME', 'PRINCE OWUSU'],
  ['FOCUS', 'SOFTWARE DEV'],
  ['TG', '@PROWUSU'],
  ['EMAIL', 'POWUSU050@GMAIL.COM'],
]
