/**
 * "Markup only" (docs/design/10-ui.md, Markup rules): a styled part holds no state, effect, timer
 * or listener of its own. Fails when a framework folder names one of them. A part that loads a
 * browser-only package with `import()` of a `*.client` module holds the state of that load.
 *
 *   bun packages/ui/scripts/markup-check.ts
 */
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { frameworks, type Framework } from '../registry.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

// Any `…effect(` call, whatever comes before it or its case: React's `useEffect` and
// `useLayoutEffect`, Vue's `watchEffect`, Solid's `createRenderEffect`, Angular's `effect` and
// `afterRenderEffect`.
const common = [
  'useState',
  'useEffect',
  'effect\\(',
  'addEventListener',
  'setTimeout',
  'requestAnimationFrame',
]

// Angular's render hooks (`afterNextRender`, `afterEveryRender`, `afterRender`,
// `afterRenderEffect`) and the lifecycle hooks a part would run code in (`ngOnInit`,
// `ngOnChanges`, `ngDoCheck`, `ngAfterViewInit`, …), matched as identifiers so prose ("after
// render") is not.
const angularHooks = [
  '\\bafter(?:next|every)?render(?:effect)?\\b',
  '\\bng(?:OnInit|OnChanges|DoCheck|After[a-z]+)\\b',
]

export const forbidden: Record<Framework, RegExp> = {
  react: names(common),
  vue: names([...common, 'ref\\(', 'watch\\(', 'onMounted']),
  svelte: names([...common, '\\$state', '\\$effect']),
  angular: names([...common, 'signal\\(', ...angularHooks]),
  solid: names([...common, 'createSignal', 'createEffect', 'onMount']),
}

const clientImport = /\bimport\(\s*'\.\/[\w-]+\.client'\s*\)/

/** What such a part may name besides: its library's mount hook and state. */
const loading: Record<Framework, RegExp> = {
  react: /\buse(?:State|Effect)\b/g,
  vue: /\b(?:shallowRef|ref)\b|\bonMounted\b/g,
  svelte: /\$state(?:\.raw)?\b|\bonMount\b/g,
  angular: /\bsignal\b|\bafter(?:NextRender|RenderEffect)\b/g,
  solid: /\bcreateSignal\b/g,
}

/** One pattern for the names, case-insensitive: `afterRenderEffect` is `effect\(` too. */
function names(list: string[]) {
  return new RegExp(list.join('|'), 'i')
}

function* files(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      yield* files(path)
    } else if (!entry.name.endsWith('.md')) {
      yield path
    }
  }
}

export function findState(root = ROOT) {
  const found: string[] = []
  for (const framework of frameworks) {
    const pattern = forbidden[framework]
    for (const file of files(join(root, framework))) {
      const source = readFileSync(file, 'utf8')
      const loads = clientImport.test(source)
      source.split('\n').forEach((line, index) => {
        if (pattern.test(loads ? line.replace(loading[framework], '') : line)) {
          found.push(`${relative(root, file)}:${index + 1}: ${line.trim()}`)
        }
      })
    }
  }
  return found
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const found = findState()
  if (found.length > 0) {
    console.error(
      `markup-check: ${found.length} line(s) hold state or effects:\n${found.join('\n')}`,
    )
    process.exit(1)
  }
  console.log(`markup-check: ${frameworks.join(', ')} hold markup only`)
}
