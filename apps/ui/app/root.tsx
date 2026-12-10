import { Button } from '@hamur/ui-react/button'
import { useEffect, type ReactNode } from 'react'
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  isRouteErrorResponse,
  useLocation,
  useMatches,
} from 'react-router'
import { GITHUB_URL } from '../../ui-showcase/src/layout'
import { DocsLayout, useFrameworkParam } from './components/DocsLayout'
import { NotFoundPage } from './routes/not-found'
import type { Share } from './lib/blog'
import { NAME } from './lib/live'
import { pageOf } from './lib/pages'
import { watchStaleChunks } from './lib/stale'
import type { Route } from './+types/root'
import { THEME_SCRIPT } from './lib/theme'
import { uiSearchEntries } from './lib/ui-search.server'
import '@fontsource-variable/inter/opsz.css'
import '../../ui-showcase/src/examples.css'
import './shell.css'
import './ui.css'

const ORIGIN = 'https://hamur.dev'

/**
 * Yuva Analytics, as the showcase loaded it (its `index.html`), on the site's own hosts only
 * (hamur.dev and the old ui.productdevbook.com): a local build, a preview or a check run counts no
 * visit. `track()` (showcase `src/api.ts`) queues events in `yuvaq` until the script has loaded.
 */
const ANALYTICS_SCRIPT = `if(['hamur.dev','ui.productdevbook.com'].includes(location.hostname)){var s=document.createElement('script');s.defer=true;s.src='https://app.useyuva.com/yuva-analytics.js';s.dataset.key='yuva_ak_LgxVPSh1Cf5YtBjvQDSgBtZ9';s.setAttribute('data-outbound','');document.head.appendChild(s)}`

const SHARE_TITLE = 'One component set. Five frameworks and the Web.'
const SHARE_TEXT =
  'Headless components for React, Vue, Svelte, Angular, Solid and Web Components. Early preview, still research.'

/**
 * The address a page is known by: no trailing slash but on `/`, as the worker serves it
 * (`html_handling: drop-trailing-slash`) and the sitemap lists it. A prerendered page's pathname
 * keeps the slash, and a canonical address with it would point at a redirect.
 */
const pathOf = (pathname: string) => pathname.replace(/\/+$/, '') || '/'

/**
 * What a page shares when its link is posted. A docs or Compare page shares the component's card
 * (`scripts/og/build.ts` writes `/og/<id>.png` at build time). A page whose loader returns a
 * `share` (the blog) or whose `handle` holds one (Components, Apply, Privacy) shares that, with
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
  return { title: SHARE_TITLE, text: SHARE_TEXT, image: `${ORIGIN}/og.png` }
}

const PUBLISHER = {
  '@type': 'Organization',
  name: NAME,
  url: `${ORIGIN}/`,
  logo: `${ORIGIN}/icon-512.png`,
  sameAs: [GITHUB_URL],
}

/** A breadcrumb trail as structured data, from `[name, path]` pairs. */
const crumbs = (trail: [string, string][]) => ({
  '@context': 'https://schema.org',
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
function structuredData(path: string, share: Share & { image: string }) {
  const url = `${ORIGIN}${path}`
  const [, section, id] = path.match(/^\/(docs|compare|blog)\/([^/]+)$/) ?? []
  const page = section === 'docs' || section === 'compare' ? pageOf(id) : undefined
  if (path === '/') {
    return [
      {
        '@context': 'https://schema.org',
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
        '@context': 'https://schema.org',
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
        '@context': 'https://schema.org',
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

/** JSON in a script element: `<` escaped so no text in it can close the element. */
const jsonScript = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')

/** The `/ui` pages for the shell's search, on every page (empty without the section). */
export async function loader() {
  return { ui: uiSearchEntries() }
}

export function Layout({ children }: { children: ReactNode }) {
  const path = pathOf(useLocation().pathname)
  const url = `${ORIGIN}${path}`
  const own = useMatches()
    .map(
      (m) =>
        (m.loaderData as { share?: Share } | undefined)?.share ??
        (m.handle as { share?: Share } | undefined)?.share,
    )
    .findLast(Boolean)
  const share = shareOf(path, own)
  const article = share.article
  return (
    // The theme script sets `data-theme` on <html> before the first paint (lib/theme.ts).
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#f8f8f6" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#161616" media="(prefers-color-scheme: dark)" />
        <meta name="author" content="productdevbook" />
        <link rel="canonical" href={url} />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/site.webmanifest" />
        <link
          rel="alternate"
          type="application/rss+xml"
          title={`${NAME} blog`}
          href={`${ORIGIN}/blog/rss.xml`}
        />
        <meta property="og:site_name" content={NAME} />
        <meta property="og:locale" content="en_US" />
        <meta property="og:type" content={article ? 'article' : 'website'} />
        <meta property="og:url" content={url} />
        <meta property="og:title" content={share.title} />
        <meta property="og:description" content={share.text} />
        <meta property="og:image" content={share.image} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content={share.title} />
        {article && <meta property="article:published_time" content={article.published} />}
        {article && <meta property="article:author" content={article.author} />}
        {article?.tags.map((tag) => (
          <meta key={tag} property="article:tag" content={tag} />
        ))}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={share.title} />
        <meta name="twitter:description" content={share.text} />
        <meta name="twitter:image" content={share.image} />
        <link
          rel="preload"
          href="/fonts/paper-mono.woff2"
          as="font"
          type="font/woff2"
          crossOrigin=""
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: ANALYTICS_SCRIPT }} />
        {structuredData(path, share).map((data, i) => (
          <script
            key={i}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: jsonScript(data) }}
          />
        ))}
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function App() {
  useEffect(watchStaleChunks, [])
  return <Outlet />
}

/** A page that does not exist (a docs or Compare id that was not built) or a failed load. */
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage head />
  return <ErrorPage status={isRouteErrorResponse(error) ? error.status : 500} />
}

/** Any other error: the 404 page's look, with a reload button. */
function ErrorPage({ status }: { status: number }) {
  const [fw, setFramework] = useFrameworkParam()
  const { pathname } = useLocation()
  const title = `Something went wrong: ${pathname}`
  return (
    <DocsLayout
      framework={fw}
      onFrameworkChange={setFramework}
      links={[
        {
          href: `${GITHUB_URL}/issues/new?title=${encodeURIComponent(title)}`,
          label: 'Report an issue',
          icon: 'issue',
        },
      ]}
    >
      <title>Something went wrong · hamur</title>
      <meta name="robots" content="noindex" />
      <p className="u-row u-eyebrow">
        Error {status} <span aria-hidden="true">·</span> <b>Something went wrong</b>
      </p>
      <h1 className="u-h1" data-size="big">
        Something went wrong.
      </h1>
      <p className="u-lead" data-wide="">
        The page could not load. Reload it, or start again from{' '}
        <a href={`/?framework=${fw.id}`}>Home</a>.
      </p>
      <p className="u-row u-actions">
        <Button className="u-btn" data-size="lg" onClick={() => window.location.reload()}>
          Reload the page
        </Button>
      </p>
    </DocsLayout>
  )
}
