import { Outlet, useHead, useMatches, useRoute } from '@hamur/adapter-react'
import type { HeadInput, JsonLdThing } from 'hamur/app'
import { GITHUB_URL } from '../../ui-showcase/src/layout'
import { PageWait } from './components/PageWait'
import { PageToasts } from './components/Toasts'
import type { Share } from './lib/blog'
import { NAME } from './lib/live'
import { pageOf } from './lib/pages'
import { X_URL } from './lib/urls'
import { ENGLISH, type WaitWords } from './lib/wait-words'
import '../../ui-examples/app/styles/base.css'
import './tokens.css'
import './shell.css'
import './ui.css'

const ORIGIN = 'https://hamur.dev'

const SHARE_TITLE = 'One component set. Five frameworks and the Web.'
const SHARE_TEXT = 'Headless components for React, Vue, Svelte, Angular, Solid and Web Components.'

/**
 * The address a page is known by: no trailing slash but on `/`, as the worker serves it and the
 * sitemap lists it.
 */
const pathOf = (pathname: string) => pathname.replace(/\/+$/, '') || '/'

/**
 * What a page shares when its link is posted. A docs or Compare page shares the component's card
 * (`scripts/og/build.ts` writes `/og/<id>.png` at build time), a `/ui` page the styled layer's. A page whose read `page` holds a
 * `share` (the blog) or whose `meta` holds one (Components, Apply, Privacy) shares that, with
 * its own card when it names one. Every other page shares the site's.
 */
function shareOf(path: string, own: Share | undefined): Share & { image: string } {
  const [, section, id] = path.match(/^\/(docs|compare)\/([^/]+)$/) ?? []
  const page = section ? pageOf(id) : undefined
  if (page) {
    return {
      title: section === 'compare' ? `Compare ${page.label}` : page.label,
      text: `${page.blurb ? `${page.blurb} ` : ''}${SHARE_TEXT}`,
      image: `${ORIGIN}/og/${page.id}.png`,
    }
  }
  if (own) return { ...own, image: `${ORIGIN}${own.image ?? '/og.png'}` }
  const card = path === '/ui' || path.startsWith('/ui/') ? '/og/styled.png' : '/og.png'
  return { title: SHARE_TITLE, text: SHARE_TEXT, image: `${ORIGIN}${card}` }
}

const PUBLISHER = {
  '@type': 'Organization',
  name: NAME,
  url: `${ORIGIN}/`,
  logo: `${ORIGIN}/icon-512.png`,
  sameAs: [GITHUB_URL, X_URL],
}

/** A breadcrumb trail as structured data, from `[name, path]` pairs. */
const crumbs = (trail: [string, string][]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: trail.map(([name, path], i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: `${ORIGIN}${path}`,
  })),
})

/**
 * The page's structured data (schema.org, JSON-LD): the site and its publisher on Home, a
 * breadcrumb trail on docs, Compare and blog pages, the blog itself on `/blog` and a BlogPosting on
 * a post.
 */
function structuredData(path: string, share: Share & { image: string }): JsonLdThing[] {
  const url = `${ORIGIN}${path}`
  const [, section, id] = path.match(/^\/(docs|compare|blog)\/([^/]+)$/) ?? []
  const page = section === 'docs' || section === 'compare' ? pageOf(id) : undefined
  if (path === '/') {
    return [
      {
        '@type': 'WebSite',
        name: NAME,
        url: `${ORIGIN}/`,
        description: SHARE_TEXT,
        publisher: PUBLISHER,
      },
    ]
  }
  if (path === '/blog') {
    return [
      {
        '@type': 'Blog',
        name: `${NAME} blog`,
        url,
        description: share.text,
        publisher: PUBLISHER,
      },
      crumbs([
        [NAME, '/'],
        ['Blog', '/blog'],
      ]),
    ]
  }
  if (section === 'blog' && share.article) {
    return [
      {
        '@type': 'BlogPosting',
        headline: share.title,
        description: share.text,
        url,
        mainEntityOfPage: url,
        image: share.image,
        datePublished: share.article.published,
        keywords: share.article.tags.join(', '),
        author: {
          '@type': 'Person',
          name: share.article.author,
          url: `https://github.com/${share.article.author}`,
        },
        publisher: PUBLISHER,
      },
      crumbs([
        [NAME, '/'],
        ['Blog', '/blog'],
        [share.title, path],
      ]),
    ]
  }
  if (page && section === 'docs') {
    return [
      crumbs([
        [NAME, '/'],
        ['Components', '/components'],
        [page.label, path],
      ]),
    ]
  }
  if (page) {
    return [
      crumbs([
        [NAME, '/'],
        [page.label, `/docs/${page.id}`],
        ['Compare', path],
      ]),
    ]
  }
  return []
}

/** The page's canonical address, share card and structured data, from its path and its `share`. */
function shareHead(pathname: string, own: Share | undefined): HeadInput {
  const path = own?.path ?? pathname
  const url = `${ORIGIN}${path}`
  const share = shareOf(path, own)
  const article = share.article
  const meta: Record<string, string>[] = [
    { property: 'og:site_name', content: NAME },
    { property: 'og:type', content: article ? 'article' : 'website' },
    { property: 'og:url', content: url },
    { property: 'og:title', content: share.title },
    { property: 'og:description', content: share.text },
    { property: 'og:image', content: share.image },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },
    { property: 'og:image:alt', content: share.title },
    ...(article
      ? [
          { property: 'article:published_time', content: article.published },
          { property: 'article:author', content: article.author },
          ...article.tags.map((tag) => ({ property: 'article:tag', content: tag })),
        ]
      : []),
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:site', content: '@hamurdev' },
    { name: 'twitter:title', content: share.title },
    { name: 'twitter:description', content: share.text },
    { name: 'twitter:image', content: share.image },
  ]
  return {
    link: [{ rel: 'canonical', href: url }],
    meta,
    jsonLd: structuredData(path, share),
  }
}

export default function App() {
  const route = useRoute()
  const matches = useMatches()
  const own = matches
    .map(
      (m) =>
        (m.data as { page?: { share?: Share } } | undefined)?.page?.share ??
        (m.meta as { share?: Share } | undefined)?.share,
    )
    .findLast(Boolean)
  const words = matches
    .map((m) => (m.data as { page?: { t?: { wait?: WaitWords } } } | undefined)?.page?.t?.wait)
    .findLast(Boolean)
  useHead(shareHead(pathOf(route.path), own))
  return (
    <PageToasts>
      <Outlet />
      <PageWait words={words ?? ENGLISH} />
    </PageToasts>
  )
}
