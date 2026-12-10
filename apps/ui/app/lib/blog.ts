/**
 * The blog (07 · Blog): what its pages share. A post is a Markdown file of `content/blog/`, named
 * by its slug, with frontmatter; `blog.server.ts` reads and renders the files in the routes'
 * loaders, so nothing here knows a post.
 */

/** A post's frontmatter and what is derived from its text. */
export interface PostMeta {
  /** The file's name without `.md`: the post's address is `/blog/<slug>`. */
  slug: string
  title: string
  description: string
  /** `YYYY-MM-DD`. */
  date: string
  author: string
  tags: string[]
  /** Reading time in minutes, from the prose's word count. */
  minutes: number
}

/** A neighbour of a post, for the pager. */
export interface PostLink {
  slug: string
  title: string
}

/** A heading of a post, as the rail's "On this page" takes it (`TocItem`). */
export interface PostHeading {
  id: string
  label: string
  depth?: 0 | 1
}

/** A post as its page shows it. */
export interface Post extends PostMeta {
  /** The body as HTML, its code highlighted. */
  html: string
  toc: PostHeading[]
  /** The post before this one by date, and the one after. */
  older: PostLink | null
  newer: PostLink | null
}

/**
 * What a page shares when its link is posted. `root.tsx` reads it from the route's loader data
 * (the blog) or its `handle` (a page without a loader); a page that gives none shares the site's.
 */
export interface Share {
  title: string
  text: string
  /** The card's path (`/og/...`); the site's `og.png` when left out. */
  image?: string
  /** A post: `og:type` article, its date, author and tags, and its structured data. */
  article?: { published: string; author: string; tags: string[] }
}

/** The path of a post's share card, which `scripts/og/build.ts` draws at build time. */
export const postImage = (slug: string) => `/og/blog/${slug}.png`

export const BLOG_LEAD =
  'How the components are built, what was measured and what went wrong on the way. ' +
  'Written by the people building them.'

/** `/blog` or a post's address, keeping the reader's framework as the site's links do. */
export const blogHref = (fw: string, slug?: string) =>
  `/blog${slug ? `/${slug}` : ''}?framework=${fw}`

const dateOf = (iso: string) => new Date(`${iso}T00:00:00Z`)

/** "Nov 11, 2026": the same text on the server and in every reader's zone. */
export const longDate = (iso: string) =>
  dateOf(iso).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })

/** "Nov 11", under a year's heading. */
export const shortDate = (iso: string) =>
  dateOf(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export const yearOf = (iso: string) => iso.slice(0, 4)

export const readingTime = (minutes: number) => `${minutes} min read`
