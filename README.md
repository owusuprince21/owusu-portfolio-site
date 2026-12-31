# Prince Owusu — Portfolio

A modern Next.js portfolio with Keystatic CMS, GSAP animations, and React Bits UI effects.

## Stack

- **Next.js 16** (App Router, TypeScript)
- **pnpm** for package management
- **Keystatic** — git-based CMS for projects (`content/projects/*.yaml`)
- **GSAP + React Bits** — scroll and text animations
- **Framer Motion** — micro-interactions
- **Tailwind CSS**

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm (`npm install -g pnpm`)

### Install & run

```bash
pnpm install
pnpm dev
```

- Site: [http://localhost:3000](http://localhost:3000)
- **Keystatic CMS admin:** [http://localhost:3000/keystatic](http://localhost:3000/keystatic)

> Keystatic only runs in dev mode. Make sure `pnpm dev` is running, then open `/keystatic` in your browser to add or edit projects.

### Environment variables

Copy `.env.local.example` to `.env.local`:

```bash
cp .env.local.example .env.local
```

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_COFFEE_URL` | Buy Me a Coffee link |
| `GUARDIAN_API_KEY` | Optional — powers the `/blog` news feed |

## Managing Projects

Projects live in `content/projects/` as YAML files. Edit them directly or use the Keystatic admin UI during development.

Each project supports: title, excerpt, description, image, tags, demo/repo URLs, featured flag, and date.

## Adding React Bits Components

This project uses the [React Bits](https://reactbits.dev) shadcn registry:

```bash
pnpm dlx shadcn@latest add @react-bits/BlurText-TS-TW
```

Installed components: `BlurText`, `SplitText`, `FadeContent`, `Aurora`.

## Scripts

```bash
pnpm dev          # Start dev server
pnpm build        # Production build
pnpm start        # Start production server
pnpm lint         # ESLint
pnpm type-check   # TypeScript check
```

## Deployment

### Dokploy

1. Create a **Compose** service, connect this repository and choose the `master` branch. The compose path is `./docker-compose.yml`.
2. In the **Environment** tab, set:

   | Variable | Needed for |
   |---|---|
   | `RESEND_API_KEY` | Contact form |
   | `GUARDIAN_API_KEY` | News page |
   | `CONTACT_TO_EMAIL` | Optional, where contact messages go |
   | `CONTACT_FROM_EMAIL` | Optional, sender verified in Resend |
   | `NEXT_PUBLIC_COFFEE_URL` | Optional, read at build time |
   | `NEXT_PUBLIC_SITE_URL` | Public address for link previews, read at build time. Defaults to `https://prince-owusu.online` |
   | `CLIENT_IP_HEADER` | Set to `cf-connecting-ip` if Cloudflare proxies the domain, so the contact form limit counts each visitor separately |

3. In the **Domains** tab, add `prince-owusu.online` and `www.prince-owusu.online`, both with service `web` and port `3000`. The app redirects `www` to the main address.
4. Deploy. Redeploy after changing a variable or a domain.

The build downloads Google Fonts, so the server needs internet access while building.

Keystatic admin routes are disabled in production. Projects are read from the YAML files in `content/projects` at build time.

To edit content in production later, connect Keystatic to GitHub ([docs](https://keystatic.com/docs/installation-next-js)).

---

Built with Next.js, Keystatic, GSAP, and React Bits.
