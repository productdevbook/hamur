/**
 * Any address the site does not have (the NotFound board of 2026-11-05), in the docs shell. The
 * worker answers it with `404.html` (the SPA fallback, `wrangler.jsonc`), whose router lands here;
 * a docs or Compare page that does not exist lands on the root's ErrorBoundary, which shows the
 * same page with `head` (no route meta reaches a root boundary, so the page writes its own title
 * and `noindex`).
 *
 * Did you mean: up to three pages of `lib/pages.ts` closest to the query by edit distance on its
 * letters; the query starts as the address's last segment and follows the search field. The
 * search goes to `/components` filtered by the query.
 */
import { Button } from '@hamur/ui-react/button'
import { Input } from '@hamur/ui-react/input'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { frameworks } from '../../../ui-showcase/src/site'
import {
  DocsLayout,
  useFrameworkParam,
  type RailLink,
  type TocItem,
} from '../components/DocsLayout'
import { pages, type DocPage } from '../lib/pages'
import { hrefOf } from '../lib/sections'
import '../lib/info-pages.css'

const TITLE = 'Not found · hamur'

export const meta = () => [{ title: TITLE }, { name: 'robots', content: 'noindex' }]

const TOC: TocItem[] = [
  { id: 'maybe', label: 'Did you mean' },
  { id: 'elsewhere', label: 'Or start from' },
]

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven']

/** Letters only, lower case: `/docs/Alert_Dialg` and `alert-dialog` compare as words. */
const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')

/** Levenshtein distance. */
function distance(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = row
  }
  return prev[b.length]
}

/**
 * The pages closest to a query, at most three: a page whose name holds the query counts as 0,
 * else its edit distance, kept up to half the query's length (at least 2).
 */
function nearestPages(query: string, max = 3): DocPage[] {
  const q = letters(query)
  if (!q) return []
  const limit = Math.max(2, Math.floor(q.length / 2))
  return pages
    .map((page) => {
      const k = letters(page.label)
      return { page, d: k.includes(q) ? 0 : distance(q, k) }
    })
    .filter((x) => x.d <= limit)
    .sort((a, b) => a.d - b.d)
    .slice(0, max)
    .map((x) => x.page)
}

/** The address's last segment, decoded: `/docs/dialgo/` gives `dialgo`. */
function lastSegment(pathname: string) {
  const segment = pathname.split('/').filter(Boolean).at(-1) ?? ''
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/** The address as typed, decoded where it can be. */
function asTyped(path: string) {
  try {
    return decodeURI(path)
  } catch {
    return path
  }
}

export function NotFoundPage({ head = false }: { head?: boolean }) {
  const [fw, setFramework] = useFrameworkParam()
  const location = useLocation()
  const navigate = useNavigate()
  const path = asTyped(location.pathname + location.search)
  const [query, setQuery] = useState(() => lastSegment(location.pathname))
  // Another missing address, reached in the app, starts its own query.
  useEffect(() => setQuery(lastSegment(location.pathname)), [location.pathname])
  // The site's origin is the reader's: the prerendered page knows none.
  const [origin, setOrigin] = useState('')
  useEffect(() => setOrigin(window.location.origin), [])

  const matches = nearestPages(query)
  const q = query.trim()
  const links: RailLink[] = [
    {
      href: `${GITHUB_URL}/issues/new?title=${encodeURIComponent(`Broken link: ${path}`)}`,
      label: 'Report a broken link',
      icon: 'link',
    },
  ]

  return (
    <DocsLayout framework={fw} onFrameworkChange={setFramework} toc={TOC} links={links}>
      {head && (
        <>
          <title>{TITLE}</title>
          <meta name="robots" content="noindex" />
        </>
      )}
      <p className="u-row u-eyebrow">
        Error 404 <span aria-hidden="true">·</span> <b>Not found</b>
      </p>
      <h1 className="u-h1" data-size="big">
        This page isn’t here.
      </h1>
      <p className="u-lead" data-wide="">
        Nothing lives at this address. It may have moved while the docs were rebuilt, or the link
        has a typo.
      </p>

      <div className="u-card u-mt ip-asked">
        <div className="u-row ip-asked-head">
          <span aria-hidden="true" />
          You asked for
        </div>
        <p className="ip-asked-path" data-ip-path={path}>
          {origin}
          <del>{path}</del>
        </p>
      </div>

      <form
        role="search"
        className="u-row ip-search"
        onSubmit={(e) => {
          e.preventDefault()
          const params = new URLSearchParams({ framework: fw.id })
          if (q) params.set('q', q)
          void navigate(`/components?${params}`)
        }}
      >
        <label className="u-row u-field">
          {SEARCH_ICON}
          <span className="sr">Search the docs</span>
          <Input
            type="search"
            placeholder="Search components"
            value={query}
            onValueChange={(v) => setQuery(String(v))}
            data-ip-search=""
          />
        </label>
        <Button type="submit" className="u-btn" data-size="lg">
          Search
        </Button>
      </form>

      <h2 id="maybe" className="u-h2">
        Did you mean
      </h2>
      <p className="u-p">The closest pages to the address you typed.</p>
      {matches.length > 0 ? (
        <ul className="u-list u-box ip-matches" data-ip-matches={matches.length}>
          {matches.map((p) => (
            <li key={p.id}>
              <a href={hrefOf(fw.id, p.id)} className="u-row ip-match" data-component={p.id}>
                <span className="ip-match-name">{p.label}</span>
                <span className="ip-match-path">/docs/{p.id}</span>
                <span aria-hidden="true">→</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="u-p" data-ip-matches="0">
          No page is close to “{q}”. Try the full list below.
        </p>
      )}

      <h2 id="elsewhere" className="u-h2">
        Or start from
      </h2>
      <ul className="u-list ip-starts">
        <li>
          <a href={`/?framework=${fw.id}`} className="ip-start">
            <b>Home</b>
            <span>What this is and how it works.</span>
          </a>
        </li>
        <li>
          <a href={`/components?framework=${fw.id}`} className="ip-start">
            <b>Components</b>
            <span>
              All {pages.length}, in {WORDS[frameworks.length] ?? frameworks.length} frameworks.
            </span>
          </a>
        </li>
        <li>
          <a href="/compare" className="ip-start">
            <b>Compare</b>
            <span>One component, side by side.</span>
          </a>
        </li>
      </ul>
    </DocsLayout>
  )
}

export default function NotFound() {
  return <NotFoundPage />
}

const SEARCH_ICON = (
  <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M11 11l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)
