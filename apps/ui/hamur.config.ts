import css from '@hamur/css'
import fonts from '@hamur/fonts'
import { fromVite } from '@hamur/vite-compat'
import { defineConfig } from 'hamur'
import { docsCodePaths, docsExamples, docsHistory, docsHosts, docsPages } from './app/lib/docs-vite.ts'
import { SYSTEM_FONTS } from './app/lib/system-fonts.ts'
import { THEME_SCRIPT } from './app/lib/theme.ts'
import { uiPreview } from './app/lib/ui-gate.ts'
import { uiPostcss, uiSection } from './app/lib/ui-vite.ts'
import siteImages from './scripts/og/module.ts'
import uiExamples from '../ui-examples/hamur.config.ts'

/**
 * Yuva Analytics on the site's own hosts only (hamur.dev and the old ui.productdevbook.com): a
 * local build, a preview or a check run counts no visit.
 */
const ANALYTICS_SCRIPT = `if(['hamur.dev','ui.productdevbook.com'].includes(location.hostname)){var s=document.createElement('script');s.defer=true;s.src='https://app.useyuva.com/yuva-analytics.js';s.dataset.key='yuva_ak_LgxVPSh1Cf5YtBjvQDSgBtZ9';s.setAttribute('data-outbound','');document.head.appendChild(s)}`

export default defineConfig(() => ({
  framework: 'react',
  preset: 'cloudflare',
  use: [
    uiExamples(),
    css({ postcss: { plugins: uiPostcss() } }),
    fonts({
      // A phone with Android has no Arial: without a face for Roboto the page moves when Onest arrives.
      fallbacks: { 'sans-serif': ['Arial', 'Roboto'] },
      families: [
        {
          name: 'Onest',
          provider: 'npm',
          weights: ['100 900'],
          subsets: ['cyrillic-ext', 'cyrillic', 'vietnamese', 'latin-ext', 'latin'],
        },
        {
          name: 'JetBrains Mono',
          provider: 'npm',
          weights: ['100 800'],
          subsets: ['latin'],
          // On a slow line the stylesheets of the first paint wait for a preloaded font.
          preload: false,
        },
        ...SYSTEM_FONTS.map((name) => ({ name, provider: 'none' as const })),
      ],
    }),
    fromVite(uiSection(uiPreview())),
    fromVite(docsHistory()),
    fromVite(docsHosts()),
    fromVite(docsPages()),
    fromVite(docsExamples()),
    siteImages(),
  ],
  site: { url: 'https://hamur.dev', name: 'hamur' },
  build: { minChunkSize: 65_536 },
  experimental: { islandLibraries: ['vue', 'svelte', 'solid', 'angular', 'html'], mcp: true },
  cloudflare: { observability: true },
  routeRules: {
    '/nuxt': { redirect: { to: '/integrations/nuxt', status: 308 } },
  },
  prerender: {
    routes: () => [
      '/',
      '/apply',
      '/benchmarks',
      '/blog',
      '/changelog',
      '/components',
      '/compare',
      '/docs',
      '/integrations',
      '/integrations/hamur-server',
      '/integrations/nuxt',
      '/llms.txt',
      '/ui',
      '/ui/agents',
      '/ui/cli',
      '/ui/components',
      '/ui/components/sonner',
      '/ui/create',
      '/ui/dark-mode',
      '/ui/introduction',
      '/ui/themes',
      '/ui/theming',
      ...docsCodePaths(),
    ],
    crawl: false,
  },
  app: {
    // A page has hundreds of links and `import()`s an example in each of six libraries: what the reader comes to loads ahead, and nothing else (`AHEAD`, and `Shell`'s own links).
    link: { prefetch: false },
    head: {
      templateParams: { separator: '·' },
      htmlAttrs: { lang: 'en' },
      hydrationSafe: ['data-theme'],
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#ffffff', media: '(prefers-color-scheme: light)' },
        { name: 'theme-color', content: '#121317', media: '(prefers-color-scheme: dark)' },
        { name: 'author', content: 'productdevbook' },
      ],
      link: [
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { rel: 'icon', href: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/site.webmanifest' },
        {
          rel: 'alternate',
          type: 'application/rss+xml',
          title: 'hamur blog',
          href: 'https://hamur.dev/blog/rss.xml',
        },
      ],
      script: [
        { innerHTML: THEME_SCRIPT, key: 'theme' },
        { innerHTML: ANALYTICS_SCRIPT, key: 'analytics' },
      ],
    },
  },
}))
