/** Identity, asset URLs and case content for the home page hero. */

export const IDENTITY = {
  name: 'PRINCE OWUSU',
  role: 'software dev',
  cardTitle: ['DEVELOPER', 'CARD'],
  cardRole: 'SOFTWARE DEVELOPER',
} as const

export const CONTACT = {
  email: 'mailto:powusu050@gmail.com',
  /** Same number as the site footer. wa.me links take digits only, without a plus sign. */
  whatsapp: 'https://wa.me/447564452789?text=Hi%20Prince%2C%20I%20would%20like%20to%20discuss%20a%20project.',
} as const

const CF = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/'

function wrapImage(url: string, width: number): string {
  return `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(url)}&w=${width}&q=85`
}

export const ASSETS = {
  /** Hero photo and its aligned cutout, both 2048 by 1365, served from /public. */
  plate: '/haldoren/hero.webp',
  cut: '/haldoren/hero-cut.webp',
  casePlate: wrapImage(`${CF}hf_20261111_001031_4a7c3fd9-2168-4219-9736-096a17bbb0e2.png`, 2048),
  badge: wrapImage(`${CF}hf_20261111_001143_65c037e6-0768-4b12-9f17-17be132ce16b.png`, 1200),
} as const

/**
 * Optional camera clip from the hero frame to the laptop frame. The original clip starts on a
 * different person, so it stays off until a clip that starts on the current hero photo exists.
 * Without it the dive uses a scaled cross fade.
 */
export const TRANSITION_CLIP: string | null = null

export type CaseStudy = {
  /** Homepage screenshot, shown full bleed on the laptop display. */
  image: string
  /** Live site, opened by clicking the laptop screen. */
  url: string
  title: string
  rows: readonly [string, string, string]
  key: string
  text: string
}

export const CASES: readonly CaseStudy[] = [
  {
    image: '/haldoren/bloombag.webp',
    url: 'https://www.bloombaggh.com/',
    title: 'BLOOMBAG GH',
    rows: ['BLOOMBAG', 'E-COMMERCE', '2025'],
    key: '// bloombag gh',
    text: '— an online store for ladies’ bags, jewelry and women’s fashion in Ghana, built with Next.js and Django.',
  },
]

export const BADGE_ROWS: readonly (readonly [string, string])[] = [
  ['NAME', 'PRINCE OWUSU'],
  ['FOCUS', 'SOFTWARE DEV'],
  ['TG', '@PROWUSU'],
  ['EMAIL', 'POWUSU050@GMAIL.COM'],
]
