/**
 * The docs site's `public/sitemap.xml` (BN-256): Home, Components, Apply, Privacy, Brand, the changelog, the
 * docs start, every guide and integration, every component page, every Compare page, the blog and every post, from the site's own lists
 * (`apps/ui/app/lib/pages.ts`, the components Compare shows, `content/blog`), Home and the blog's
 * list in every language. The changelog and the posts are in English under each, so one address is
 * listed. A redirect and a `noindex` page are not listed.
 *
 *   bun scripts/ui/docs/sitemap.ts           writes apps/ui/public/sitemap.xml
 *   bun scripts/ui/docs/sitemap.ts --check   exits 1 when the file is stale
 *
 * The addresses use the site's origin. A page is listed without a trailing slash, as the worker
 * serves it (`html_handling: drop-trailing-slash` in `apps/ui/wrangler.jsonc`) and as
 * its canonical address names it (`app/root.tsx`). Only the blog has a `lastmod`: a post's date,
 * and the newest post's on `/blog`. The other pages change with the build and carry none rather
 * than a date that would not mean anything.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { inLang, LANGS } from '../../../apps/ui/app/home/lang.ts'
import { byDate, readPost } from '../../../apps/ui/app/lib/blog-source.ts'
import { HANDBOOK } from '../../../apps/ui/app/lib/handbook.ts'
import { INTEGRATION_PAGES } from '../../../apps/ui/app/lib/integration-pages.ts'
import { isComparable } from '../../../apps/ui/app/lib/comparable.ts'
import { pages } from '../../../apps/ui/app/lib/pages.ts'
import { components } from '../../../apps/ui-showcase/src/site.ts'

export const ORIGIN = 'https://hamur.dev'
const SITE = resolve(import.meta.dirname, '../../../apps/ui')
const FILE = resolve(SITE, 'public/sitemap.xml')
const BLOG = resolve(SITE, 'content/blog')
const REPORTS = resolve(import.meta.dirname, '../reports/docs')

/** The blog's posts, newest first, as the site prerenders them. */
const posts = () =>
  readdirSync(BLOG)
    .filter((name) => name.endsWith('.md'))
    .map((name) => readPost(name, readFileSync(resolve(BLOG, name), 'utf8')))
    .toSorted(byDate)
    .map((source) => source.meta)

/** The components with a Compare page, as the site prerenders them. */
const comparable = () =>
  components
    .filter((c) => {
      const file = resolve(REPORTS, `${c.id}.json`)
      return existsSync(file) && isComparable(JSON.parse(readFileSync(file, 'utf8')))
    })
    .map((c) => c.id)

/** Every listed address and its `lastmod`, when it has one. */
export function sitemapEntries(): { path: string; lastmod?: string }[] {
  const blog = posts()
  return [
    ...LANGS.map(({ code }) => ({ path: inLang(code, '/') })),
    { path: '/components' },
    { path: '/docs' },
    { path: '/apply' },
    { path: '/privacy' },
    { path: '/brand' },
    { path: '/changelog' },
    ...HANDBOOK.map((page) => ({ path: `/handbook/${page.slug}` })),
    ...INTEGRATION_PAGES.map((page) => ({ path: page.path })),
    ...pages.map((p) => ({ path: `/docs/${p.id}` })),
    ...comparable().map((id) => ({ path: `/compare/${id}` })),
    ...LANGS.map(({ code }) => ({ path: inLang(code, '/blog'), lastmod: blog[0]?.date })),
    ...blog.map((post) => ({ path: `/blog/${post.slug}`, lastmod: post.date })),
  ]
}

export const sitemapPaths = () => sitemapEntries().map((entry) => entry.path)

export function sitemap() {
  const urls = sitemapEntries().map(
    ({ path, lastmod }) =>
      `  <url><loc>${ORIGIN}${path}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`,
  )
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}

if (import.meta.main) {
  const next = sitemap()
  if (process.argv.includes('--check')) {
    const now = existsSync(FILE) ? readFileSync(FILE, 'utf8') : ''
    if (now !== next) {
      console.log('apps/ui/public/sitemap.xml is stale: bun scripts/ui/docs/sitemap.ts')
      process.exit(1)
    }
    console.log(`sitemap.xml lists ${sitemapPaths().length} pages`)
  } else {
    mkdirSync(dirname(FILE), { recursive: true })
    writeFileSync(FILE, next)
    console.log(`wrote sitemap.xml with ${sitemapPaths().length} pages`)
  }
}
