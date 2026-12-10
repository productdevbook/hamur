import angular from '@analogjs/vite-plugin-angular'
import { reactRouter } from '@react-router/dev/vite'
import solid from '@solidjs/vite-plugin'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import vue from '@vitejs/plugin-vue'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, transformWithOxc, type Plugin } from 'vite'
import { uiPreview } from './app/lib/ui-gate.ts'
import { uiPostcss, uiSection } from './app/lib/ui-vite.ts'

const DIR = dirname(fileURLToPath(import.meta.url))
const SHOWCASE = resolve(DIR, '../ui-showcase')
// Solid's JSX, as in the showcase: its Solid examples and the Solid package's sources.
// The /ui section adds the styled layer's Solid files and its Solid previews.
const SOLID_JSX = [
  /\/ui-showcase\/src\/examples\/solid\//,
  /\/packages\/ui-solid\/src\//,
  /\/packages\/ui\/solid\//,
  /\/apps\/ui\/app\/ui-examples\/solid\//,
]
const PLAY = resolve(DIR, 'app/lib/play.ts')
const ANGULAR = [
  /\/showcase\/src\/examples\/angular\//,
  /\/packages\/ui-angular\//,
  /\/packages\/ui\/angular\//,
  /\/docs-site\/app\/ui-examples\/angular\//,
]
const EXAMPLE = /\/showcase\/src\/examples\/(react|vue|svelte|angular|solid)\/[^/]+$/

/**
 * Each framework's examples get their own `play` (`app/lib/play.ts`): their `import { play } from
 * '../play'` resolves to `playFor('<fw>')`, so Compare can control five examples at once. The
 * files are unchanged; the showcase still resolves `../play` to its one shared set.
 */
function playPerFramework(): Plugin {
  return {
    name: 'docs-play-per-framework',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source !== '../play' || !importer) return null
      const fw = importer.split('?')[0].match(EXAMPLE)?.[1]
      return fw ? `\0docs-play:${fw}` : null
    },
    load(id) {
      if (!id.startsWith('\0docs-play:')) return null
      const fw = id.slice('\0docs-play:'.length)
      return `import { playFor, setPlayFor } from ${JSON.stringify(PLAY)}
export const play = playFor('${fw}')
export const setPlay = (next) => setPlayFor('${fw}', next)
`
    },
  }
}

const isSolidJsx = (id: string) => {
  const file = id.split('?')[0]
  return /\.[jt]sx$/.test(file) && SOLID_JSX.some((re) => re.test(file))
}

/**
 * React Router adds Fast Refresh to every JSX module outside node_modules, with Babel and no
 * TypeScript syntax; it has no exclude. Solid's files are not React: skip them.
 */
function withoutSolidRefresh(plugins: Plugin[]): Plugin[] {
  return plugins.map((p) => {
    if (p.name !== 'react-router:react-refresh-babel' || typeof p.transform !== 'function') return p
    const transform = p.transform
    return {
      ...p,
      transform(code, id, options) {
        if (isSolidJsx(id)) return
        return transform.call(this, code, id, options)
      },
    }
  })
}

/**
 * solid() compiles Solid's JSX and leaves the TypeScript; oxc skips those files (it would compile
 * their JSX for React). The build's Rolldown strips the types, dev serves them as they are and the
 * browser fails ("Unexpected token ':'"). Strip them after solid().
 */
function stripSolidTypes(): Plugin {
  return {
    name: 'docs-strip-solid-types',
    enforce: 'post',
    async transform(code, id) {
      if (!isSolidJsx(id)) return null
      const out = await transformWithOxc(code, id.split('?')[0].replace(/x$/, ''), { lang: 'ts' })
      return { code: out.code, map: out.map }
    },
  }
}

export default defineConfig(({ command, isPreview }) => {
  // The /ui section (app/lib/ui-gate.ts): on unless UI_PREVIEW=0, in `vite dev` always.
  if (command === 'serve' && !isPreview) process.env.UI_PREVIEW = '1'
  const ui = uiPreview()
  return {
    plugins: [
      uiSection(ui),
      playPerFramework(),
      // No @vitejs/plugin-react: reactRouter() adds Fast Refresh to every JSX module itself, and the
      // two together declared RefreshRuntime twice and stopped hydration in dev. Vite's oxc compiles
      // React's JSX; Solid's files go through solid() below.
      withoutSolidRefresh(reactRouter()),
      // Islands: the showcase's Vue, Svelte, Angular and Solid examples, imported as they are.
      solid({ include: SOLID_JSX }),
      stripSolidTypes(),
      vue(),
      svelte(),
      // Angular compiles only the files of tsconfig.angular.json (the showcase's examples, the /ui
      // section's Angular parts and previews), just in time.
      angular({
        jit: true,
        tsconfig: resolve(DIR, 'tsconfig.angular.json'),
        workspaceRoot: SHOWCASE,
        // Only Angular's own files: the site's `source.ts` names decorators in strings, and the
        // plugin warned that it "contains Angular decorators but is not in the TypeScript program".
        transformFilter: (_code, id) => ANGULAR.some((re) => re.test(id)),
      }),
    ],
    define: {
      __VUE_OPTIONS_API__: 'true',
      __VUE_PROD_DEVTOOLS__: 'false',
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
    },
    // The Angular and Solid plugins switch Vite's own transform off; compile React's JSX here.
    // Only Solid's .tsx/.jsx are left out: its plain .ts files have no JSX and need their types
    // stripped like any other (in dev the Solid Dialog's `context.ts` failed without it).
    oxc: {
      include: /\.[jt]sx?$/,
      exclude:
        /\/(ui-showcase\/src\/examples\/solid|packages\/ui-solid\/src|packages\/ui\/solid|apps\/ui\/app\/ui-examples\/solid)\/.*\.[jt]sx$/,
      jsx: { runtime: 'automatic', importSource: 'react' },
    },
    server: { fs: { allow: [resolve(DIR, '../..')] } },
    // In dev the packages resolve to their sources (the `development` condition), whose imports
    // have no extension; Node's loader cannot follow them, so the server render bundles them.
    ssr: { noExternal: [/^@hamur\//] },
    // Tailwind CSS for the /ui previews' stylesheet only (app/lib/ui-vite.ts).
    ...(ui && { css: { postcss: { plugins: uiPostcss() } } }),
  }
})
