/**
 * Three builds of `src/`, unbundled (one output module per source module), as Solid 2 libraries
 * ship (02, Solid, Builds; As built in BN-208):
 *
 * - `dist/source/`: TypeScript stripped, JSX preserved (`.jsx` where a module has JSX). Exported
 *   under the `solid` condition, so the app's Solid compiler builds it for the client, the server
 *   or hydration.
 * - `dist/browser/`: compiled with `@solidjs/babel-plugin` to hydratable DOM code (`browser` and
 *   `default`), plus the `.d.ts` files (`types`).
 * - `dist/server/`: compiled to SSR code (`node`, `worker` and `deno`, as `@solidjs/web` maps them).
 *
 * `finalize.ts` then vendors `@hamur/ui-utils` and writes `dist/package.json`.
 */
import { transformAsync } from '@babel/core'
import syntaxTypeScript from '@babel/plugin-syntax-typescript'
import solidPlugin from '@solidjs/babel-plugin'
import { defineConfig, type UserConfig } from 'tsdown'
import { packageConfig } from '../../scripts/ui/release/tsdown.mts'

// Compiles Solid JSX with the babel plugin and leaves the TypeScript to rolldown.
function solidBabel(generate: 'dom' | 'ssr', hydratable: boolean) {
  return {
    name: 'solid-babel',
    async transform(code: string, id: string) {
      if (!id.endsWith('.tsx')) {
        return undefined
      }
      const result = await transformAsync(code, {
        filename: id,
        babelrc: false,
        configFile: false,
        sourceType: 'module',
        plugins: [
          [syntaxTypeScript, { isTSX: true }],
          [solidPlugin, { moduleName: '@solidjs/web', generate, hydratable }],
        ],
      })
      return result?.code ? { code: result.code, map: null } : undefined
    },
  }
}

const base = packageConfig({ entry: ['src/**/*.{ts,tsx}'], external: [/^solid-js/, /^@solidjs\//] })

function variant(outDir: string, extra: Partial<UserConfig>): UserConfig {
  return {
    ...base,
    // Each build cleans only its own folder; `finalize.ts` rewrites `vendor/` and `package.json`.
    outDir,
    dts: false,
    ...extra,
  }
}

// The server compiler drops event handlers and refs, so an import only they used is left unused,
// and rolldown keeps it as a bare `import '@hamur/ui-utils/x'` in unbundled output (a module may
// have side effects; `treeshake.moduleSideEffects` does not change that here, and the import is
// added after `renderChunk`). The utils modules have none, and `finalize.ts` refuses a bare import
// of them, so it is removed from the generated bundle.
const dropBareUtilsImports = {
  name: 'drop-bare-utils-imports',
  generateBundle(_options: unknown, bundle: Record<string, { type: string; code?: string }>) {
    for (const chunk of Object.values(bundle)) {
      if (chunk.type === 'chunk' && chunk.code) {
        chunk.code = chunk.code.replace(/^import\s*["']@hamur\/ui-utils\/[\w/-]+["'];?\n/gm, '')
      }
    }
  },
}

export default defineConfig([
  variant('dist/browser', {
    plugins: [solidBabel('dom', true), dropBareUtilsImports],
    dts: { sourcemap: false, tsconfig: 'tsconfig.build.json' },
  }),
  variant('dist/server', { plugins: [solidBabel('ssr', false), dropBareUtilsImports] }),
  variant('dist/source', {
    inputOptions: { transform: { jsx: 'preserve' } },
    // `jsx: 'preserve'` overrides the tsconfig's `jsxImportSource` on purpose.
    checks: { configurationFieldConflict: false },
    outputOptions: {
      entryFileNames: (chunk) =>
        chunk.facadeModuleId?.endsWith('.tsx') ? '[name].jsx' : '[name].js',
    },
  }),
])
