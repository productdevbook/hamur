/**
 * Run by Bun: the server HTML of one library's chart, built as a server build.
 *
 *   bun render.ts <library> <output file>
 *   bun render.ts --record            (every library, into packages/ui/test/fixtures/server-html/)
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BunPlugin } from 'bun'
import { frameworks, registry, type Framework } from '../../registry.ts'

const HERE = import.meta.dir
const UI = join(HERE, '../..')
const UI_ANGULAR = join(UI, '../ui-angular')

const ENTRIES: Record<Framework, string> = {
  react: 'react.tsx',
  vue: 'vue.ts',
  svelte: 'svelte.ts',
  angular: 'angular-server.js',
  solid: 'solid.tsx',
}

/** The framework's packages from one place each, as an app installs them. */
const SINGLE: Partial<Record<Framework, RegExp>> = {
  react: /^react(-dom)?(\/.*)?$/,
  svelte: /^svelte(\/.*)?$/,
  angular: /^@angular\/(core|common|compiler|platform-browser)(\/.*)?$/,
  solid: /^(solid-js|@solidjs\/web)(\/.*)?$/,
}

/** Every browser-only package of the registry as a module that throws when it is evaluated. */
const browserOnlyThrows: BunPlugin = {
  name: 'browser-only-throws',
  setup(build) {
    const names = registry.flatMap((entry) => entry.browserOnly ?? [])
    const filter = new RegExp(`^(${names.join('|')})(/|$)`)
    build.onResolve({ filter }, ({ path }) => ({ path, namespace: 'browser-only' }))
    build.onLoad({ filter: /.*/, namespace: 'browser-only' }, ({ path }) => ({
      contents: `module.exports = {}\nthrow new Error('${path} was evaluated on the server')`,
      loader: 'js',
    }))
  },
}

function singleCopy(filter: RegExp): BunPlugin {
  return {
    name: 'single-copy',
    setup(build) {
      build.onResolve({ filter }, ({ path }) => ({ path: Bun.resolveSync(path, UI) }))
      build.onResolve({ filter: /^@angular\/platform-server$/ }, ({ path }) => ({
        path: Bun.resolveSync(path, UI_ANGULAR),
      }))
    },
  }
}

/** The files `entry` reaches, compiled ahead of time by `ngc`. */
async function angular(entry: string, outDir: string): Promise<BunPlugin> {
  const { NgtscProgram, createCompilerHost, readConfiguration } =
    await import('@angular/compiler-cli')
  const { default: ts } = await import('typescript')
  const options = {
    ...readConfiguration(join(UI, 'tsconfig.angular.json')).options,
    noEmit: false,
    outDir,
  }
  const host = createCompilerHost({ options })
  const emitted = new Map<string, string>()
  host.writeFile = (name, text, _bom, _onError, sources) => {
    if (name.endsWith('.js') && sources?.[0])
      emitted.set(realpathSync(sources[0].fileName), text)
  }
  const program = new NgtscProgram([entry], options, host)
  const diagnostics = [
    ...program.getNgStructuralDiagnostics(),
    ...program.getNgSemanticDiagnostics(),
  ]
  if (diagnostics.length > 0) {
    throw new Error(
      diagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n'),
    )
  }
  program.emit()
  return {
    name: 'ngc',
    setup(build) {
      build.onLoad({ filter: /\.ts$/, namespace: 'file' }, async ({ path }) => {
        const code = emitted.get(path)
        return code === undefined
          ? { contents: await Bun.file(path).text(), loader: 'ts' }
          : { contents: code, loader: 'js' }
      })
    },
  }
}

async function compiler(framework: Framework, out: string): Promise<BunPlugin[]> {
  const context = {
    target: 'server' as const,
    dev: false,
    hmr: false,
    rootDir: UI,
    buildDir: join(out, '.hamur'),
  }
  if (framework === 'vue') {
    const { vuePlugin } = await import('../../../adapter-vue/src/plugin.ts')
    return [vuePlugin(context)]
  }
  if (framework === 'svelte') {
    const { sveltePlugin } = await import('../../../adapter-svelte/src/plugin.ts')
    return [sveltePlugin(context)]
  }
  if (framework === 'solid') {
    const { compileSolid } = await import('../../../adapter-solid/src/plugin.ts')
    return [
      {
        name: 'solid-server',
        setup(build) {
          build.onLoad({ filter: /\.tsx$/, namespace: 'file' }, async ({ path }) => ({
            contents: await compileSolid(path, await Bun.file(path).text(), 'server'),
            loader: 'js',
          }))
        },
      },
    ]
  }
  if (framework === 'angular') return [await angular(join(HERE, 'angular.ts'), join(out, 'ngc'))]
  return []
}

/**
 * The Angular chart used to run Unovis's container on the server until it reached `window`, leaving
 * a role and a half-drawn SVG with a random id in the plot. Neither is part of the chart's HTML.
 */
const halfDrawn =
  / role="figure"(?=>)|<svg [^>]*><defs><\/defs><defs><\/defs><clipPath id="[^"]*"><rect><\/rect><\/clipPath><\/svg>/g

async function serverHtml(framework: Framework, stubs: BunPlugin[]): Promise<string> {
  const out = mkdtempSync(join(tmpdir(), 'ui-server-html-'))
  try {
    const single = SINGLE[framework]
    const result = await Bun.build({
      entrypoints: [join(HERE, ENTRIES[framework])],
      target: 'bun',
      conditions: ['node'],
      define: { 'process.env.NODE_ENV': '"development"', ngDevMode: 'false' },
      plugins: [
        ...stubs,
        ...(single ? [singleCopy(single)] : []),
        ...(await compiler(framework, out)),
      ],
    })
    if (!result.success) throw new AggregateError(result.logs, `the ${framework} build failed`)
    const server = join(out, 'server.js')
    await Bun.write(server, result.outputs.find((output) => output.kind === 'entry-point')!)
    const html = await ((await import(server)) as { default: string | Promise<string> }).default
    return html.replace(halfDrawn, '')
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
}

const [target, output] = process.argv.slice(2)

if (target === '--record') {
  const fixtures = join(HERE, '../fixtures/server-html')
  mkdirSync(fixtures, { recursive: true })
  for (const framework of frameworks) {
    await Bun.write(join(fixtures, `${framework}-chart.html`), await serverHtml(framework, []))
  }
} else {
  await Bun.write(output, await serverHtml(target as Framework, [browserOnlyThrows]))
}
// A library may leave a timer behind.
process.exit(0)
