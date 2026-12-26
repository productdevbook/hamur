/**
 * The build omits static option descriptions from shipped JavaScript, as the size measurements do.
 * Shared tsdown settings for the packages that build with tsdown (core, dom, react-next, vue).
 *
 * Unbundled ESM: every source module becomes one `dist/<path>.js` plus its `.d.ts`, so a
 * subpath (`<pkg>/switch`) maps to `dist/switch/index.js` and the consumer's bundler tree-shakes
 * module by module. Dependencies stay imports; `@hamur/ui-utils` is vendored afterwards by
 * `finalize.ts`, which also writes the publishable `dist/package.json`.
 */
import type { UserConfig } from 'tsdown'
import { optionDocs } from './option-docs.ts'

export function packageConfig(options: {
  entry: string[]
  external?: (string | RegExp)[]
}): UserConfig {
  return {
    entry: options.entry,
    plugins: [optionDocs],
    unbundle: true,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    outDir: 'dist',
    clean: true,
    dts: { sourcemap: false },
    sourcemap: false,
    // Keep `.js`: the publish manifest maps subpaths to `./<path>.js`.
    fixedExtension: false,
    deps: { neverBundle: [/^@base-ui\//, /^@hamur\//, ...(options.external ?? [])] },
    logLevel: 'warn',
  }
}
