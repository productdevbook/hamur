import { type RouteConfig, index, layout, route } from '@react-router/dev/routes'
import { uiPreview } from '../lib/ui-gate'

/**
 * The styled layer's section (10 · Docs), open since 2026-11-21 (`lib/ui-gate.ts`). Its layout
 * route loads the section's sidebar once for every page.
 */
const ui = uiPreview()
  ? [
      layout('routes/ui/layout.tsx', [
        route('ui', 'routes/ui/home.tsx'),
        route('ui/introduction', 'routes/ui/intro.tsx'),
        route('ui/installation', 'routes/ui/installation.tsx'),
        route('ui/theming', 'routes/ui/theming.tsx'),
        route('ui/dark-mode', 'routes/ui/dark-mode.tsx'),
        route('ui/cli', 'routes/ui/cli.tsx'),
        route('ui/themes', 'routes/ui/themes.tsx'),
        route('ui/components', 'routes/ui/components.tsx'),
        // shadcn's Sonner has no item: its page points to Toast (BN-331, question 9).
        route('ui/components/sonner', 'routes/ui/sonner.tsx'),
        route('ui/components/typography', 'routes/ui/typography.tsx'),
        route('ui/components/:name', 'routes/ui/component.tsx'),
      ]),
    ]
  : []

export default [
  index('routes/home.tsx'),
  // Apply is a page of its own in the docs shell (BN-336).
  route('apply', 'routes/apply.tsx'),
  // Every component, searchable, by group (BN-281).
  route('components', 'routes/components.tsx'),
  route('privacy', 'routes/privacy.tsx'),
  // The logo, colors, type and images, to copy or download.
  route('brand', 'routes/brand.tsx'),
  // The blog (07 · Blog): its index, and a page per Markdown file of `content/blog`.
  route('blog', 'routes/blog.tsx'),
  // The feed is listed before the post's route, so `rss.xml` is never read as a slug.
  route('blog/rss.xml', 'routes/blog-rss.ts'),
  route('blog/:slug', 'routes/blog-post.tsx'),
  // The site in brief for language models (llmstxt.org).
  route('llms.txt', 'routes/llms.ts'),
  // The showcase's address form, `/docs?component=filterable-menu`, moves to the page.
  route('docs', 'routes/docs-index.tsx'),
  route('docs/:component', 'routes/docs.tsx'),
  route('compare', 'routes/compare-index.tsx'),
  route('compare/:component', 'routes/compare.tsx'),
  ...ui,
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig
