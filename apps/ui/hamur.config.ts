import css from '@hamur/css'
import fonts from '@hamur/fonts'
import { fromVite } from '@hamur/vite-compat'
import { defineConfig } from 'hamur'
import { docsCodePaths, docsExamples, docsHistory, docsHosts } from './app/lib/docs-vite.ts'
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
      providers: { 'inter-opsz': './app/lib/inter-opsz.ts' },
      families: [
        {
          name: 'Inter',
          provider: 'inter-opsz',
          weights: ['100 900'],
          subsets: ['cyrillic-ext', 'cyrillic', 'greek-ext', 'greek', 'vietnamese', 'latin-ext', 'latin'],
        },
        {
          name: 'M PLUS Rounded 1c',
          provider: 'npm',
          weights: [900],
          subsets: ['cyrillic-ext', 'cyrillic', 'greek-ext', 'greek', 'hebrew', 'vietnamese', 'latin-ext', 'latin'],
        },
        ...['KO', 'JA', 'ZH'].map((lang) => ({
          name: `Hamur Display ${lang}`,
          src: `app/assets/display-${lang.toLowerCase()}.woff2`,
          weights: [900],
          preload: false,
        })),
        { name: 'Paper Mono', src: 'app/assets/paper-mono.woff2', weights: ['400 600'] },
      ],
    }),
    fromVite(uiSection(uiPreview())),
    fromVite(docsHistory()),
    fromVite(docsHosts()),
    fromVite(docsExamples()),
    siteImages(),
  ],
  site: { url: 'https://hamur.dev', name: 'hamur' },
  experimental: { islandLibraries: ['vue', 'svelte', 'solid', 'angular', 'html'], mcp: true },
  cloudflare: { observability: true },
  prerender: {
    routes: () => [
      '/',
      '/apply',
      '/benchmarks',
      '/blog',
      '/changelog',
      '/components',
      '/compare',
      '/llms.txt',
      '/nuxt',
      '/ui',
      '/ui/cli',
      '/ui/components',
      '/ui/components/sonner',
      '/ui/create',
      '/ui/dark-mode',
      '/ui/installation',
      '/ui/introduction',
      '/ui/themes',
      '/ui/theming',
      ...docsCodePaths(),
    ],
    crawl: false,
  },
  app: {
    head: {
      templateParams: { separator: '·' },
      htmlAttrs: { lang: 'en' },
      hydrationSafe: ['data-theme'],
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#ffffff', media: '(prefers-color-scheme: light)' },
        { name: 'theme-color', content: '#14213d', media: '(prefers-color-scheme: dark)' },
        { name: 'author', content: 'productdevbook' },
      ],
      link: [
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { rel: 'icon', href: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/site.webmanifest' },
        { rel: 'alternate', type: 'application/rss+xml', title: 'hamur blog', href: 'https://hamur.dev/blog/rss.xml' },
      ],
      script: [
        { innerHTML: THEME_SCRIPT, key: 'theme' },
        { innerHTML: ANALYTICS_SCRIPT, key: 'analytics' },
      ],
    },
  },
}))
