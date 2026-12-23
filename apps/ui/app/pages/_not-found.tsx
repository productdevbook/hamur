/**
 * Any address the site does not have, answered with status 404. A docs or Compare page that calls
 * `notFound()` shows it too.
 *
 * Did you mean: up to three pages of `lib/pages.ts` closest to the query by edit distance on its
 * letters; the query starts as the address's last segment and follows the search field. The
 * search goes to `/components` filtered by the query.
 */
import { Button } from '@hamur/ui-react/button'
import { Input } from '@hamur/ui-react/input'
import { useHead, useRoute, useRouter } from '@hamur/adapter-react'
import { useEffect, useState } from 'react'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { Cap } from '../components/Cap'
import { Icon } from '../components/icons'
import { useFrameworkParam } from '../components/links'
import { Wall } from '../components/parts'
import { Shell } from '../components/Shell'
import { pages, type DocPage } from '../lib/pages'
import { hrefOf } from '../lib/sections'
import '../lib/not-found.css'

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

export default function NotFound() {
  useHead({ title: 'Not found', meta: [{ name: 'robots', content: 'noindex' }] })
  const [fw, setFramework] = useFrameworkParam()
  const route = useRoute()
  const { navigate } = useRouter()
  const pathname = route.path
  const path = asTyped(route.fullPath.replace(/#.*$/, ''))
  const [query, setQuery] = useState(() => lastSegment(pathname))
  // Another missing address, reached in the app, starts its own query.
  useEffect(() => setQuery(lastSegment(pathname)), [pathname])

  const matches = nearestPages(query)
  const q = query.trim()
  const starts: [href: string, label: string, text: string][] = [
    [`/?framework=${fw.id}`, 'Home', 'What this is and how it works.'],
    [`/components?framework=${fw.id}`, 'Components', `All ${pages.length}, with a filter.`],
    ['/compare', 'Compare', 'One component, side by side.'],
    ['/integrations', 'Integrations', 'Hamur Server, Nuxt and other apps.'],
    [
      `${GITHUB_URL}/issues/new?title=${encodeURIComponent(`Broken link: ${path}`)}`,
      'Report a broken link',
      'So the next reader finds the page.',
    ],
  ]

  return (
    <Shell area="site" framework={[fw, setFramework]}>
      <Wall
        title="No key here"
        lead={
          <>
            Nothing lives at <code data-ip-path={path}>{path}</code>. It may have moved, or the link
            has a typo.
          </>
        }
      >
        <div className="nf-ask">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              const params = new URLSearchParams({ framework: fw.id })
              if (q) params.set('q', q)
              void navigate(`/components?${params}`)
            }}
          >
            <label className="nf-field">
              <Icon name="search" />
              <span className="sr">Search components</span>
              <Input
                type="search"
                autoComplete="off"
                spellCheck={false}
                value={query}
                onValueChange={(v) => setQuery(String(v))}
                data-ip-search=""
              />
            </label>
            <Button type="submit" className="u-btn" data-variant="primary">
              Search
            </Button>
          </form>
          <p role="status" className="nf-near">
            {matches.length ? 'Did you mean' : 'No component is close to that. Try the full list.'}
          </p>
          <div className="nf-caps" data-ip-matches={matches.length}>
            {matches.length ? (
              matches.map((p) => (
                <Cap key={p.id} href={hrefOf(fw.id, p.id)} data-component={p.id}>
                  {p.label}
                </Cap>
              ))
            ) : (
              <Cap href={`/components?framework=${fw.id}`}>All components</Cap>
            )}
          </div>
        </div>
        <div className="nf-404" aria-hidden="true">
          <Cap>4</Cap>
          <i />
          <Cap>4</Cap>
        </div>
      </Wall>
      <section className="u-split" aria-labelledby="elsewhere">
        <h2 id="elsewhere">Or start from</h2>
        <ul className="nf-starts">
          {starts.map(([href, label, text]) => (
            <li key={label}>
              <a href={href} rel={href.startsWith('http') ? 'noreferrer' : undefined}>
                {label}
              </a>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </section>
    </Shell>
  )
}
