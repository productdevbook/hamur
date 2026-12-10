import type { Config } from '@react-router/dev/config'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isComparable } from './app/lib/comparable'
import { extraEntries, pages } from './app/lib/pages'
import { uiPreview } from './app/lib/ui-gate'
import { uiItems } from './app/lib/ui-registry.server'
import { components } from '../ui-showcase/src/site'

const DIR = dirname(fileURLToPath(import.meta.url))
const REPORTS = resolve(DIR, '../../scripts/ui/reports/docs')
const docs = (id: string) => {
  const file = resolve(REPORTS, `${id}.json`)
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
}

/** The blog's posts (07 · Blog): every Markdown file of `content/blog`, by its name. */
const posts = () =>
  readdirSync(resolve(DIR, 'content/blog'))
    .filter((name) => name.endsWith('.md'))
    .map((name) => name.slice(0, -'.md'.length))

/**
 * Static HTML for every docs page (07 · Stack) and a Compare page for each component with a popup
 * (07 · Compare page); the client takes over for navigation after. A showcase entry that is not a
 * component of its own gets a page that redirects to its example. The blog gets its index and a
 * page per post. The /ui section's pages are prerendered only when the build has it.
 */
export default {
  appDirectory: 'app',
  ssr: false,
  prerender: () => [
    '/',
    '/components',
    '/apply',
    '/privacy',
    '/brand',
    '/blog',
    '/blog/rss.xml',
    '/llms.txt',
    ...posts().map((slug) => `/blog/${slug}`),
    '/docs',
    ...pages.map((c) => `/docs/${c.id}`),
    ...extraEntries.map((c) => `/docs/${c.id}`),
    '/compare',
    ...components.filter((c) => isComparable(docs(c.id))).map((c) => `/compare/${c.id}`),
    // The /ui section, unless UI_PREVIEW=0 (app/lib/ui-gate.ts).
    ...(uiPreview()
      ? [
          '/ui',
          '/ui/introduction',
          '/ui/installation',
          '/ui/theming',
          '/ui/dark-mode',
          '/ui/cli',
          '/ui/themes',
          '/ui/components',
          '/ui/components/sonner',
          '/ui/components/typography',
          ...uiItems().map((item) => `/ui/components/${item.name}`),
        ]
      : []),
  ],
} satisfies Config
