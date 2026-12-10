/**
 * The docs site's CSS classes that no code names (BN-337, 07 · Removed with the redesign): every
 * class selector in `apps/ui/app/**\/*.css` whose name is in no string of a
 * `.ts`/`.tsx` file of `app/`. A static grep, not a build: a name counts as used when a string
 * literal (quotes or a template) holds it as a word, as `className="ds-card ds-live"` does.
 *
 *   bun scripts/ui/docs/unused-css.ts   lists them; exits 1 when there is one
 *
 * Two kinds are reported apart and do not fail the run:
 * - a class the showcase's examples set (`apps/ui-examples/app/islands`, and the web ones), styled by the site
 *   where an example renders (`.cx-stage .dialog`);
 * - a class whose name starts with a prefix the code builds at runtime (`` `ip-${kind}` ``), which
 *   no grep can resolve.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../../..')
const APP = join(ROOT, 'apps/ui/app')
const EXAMPLES = [join(ROOT, 'apps/ui-examples/app/islands'), join(ROOT, 'apps/ui-showcase/src/examples/web')]

function walk(dir: string, ext: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name)
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : walk(path, ext)
    return ext.test(e.name) ? [path] : []
  })
}

/** Each class a stylesheet's selectors name, with the line of its first use. */
function classesOf(file: string) {
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) =>
    c.replace(/[^\n]/g, ' '),
  )
  const found = new Map<string, number>()
  // A rule's prelude: the text after the last `{`, `}` or `;` up to the next `{`.
  for (const m of css.matchAll(/(^|[{};])([^{};]+)\{/g)) {
    const prelude = m[2]
    if (prelude.trim().startsWith('@')) continue
    // Attribute values and strings hold no class: `[href='a.b']`.
    const selector = prelude.replace(/\[[^\]]*\]/g, '').replace(/(['"]).*?\1/g, '')
    const start = m.index + m[1].length
    for (const c of selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) {
      if (found.has(c[1])) continue
      const offset = start + prelude.indexOf(c[0])
      found.set(c[1], css.slice(0, offset).split('\n').length)
    }
  }
  return found
}

const read = (files: string[]) => files.map((f) => readFileSync(f, 'utf8')).join('\n')

/** The words of every string literal in the code, comments left out. */
function stringWords(text: string) {
  const bare = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  const words = new Set<string>()
  for (const m of bare.matchAll(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g)) {
    for (const w of m[0].matchAll(/-?[_a-zA-Z][\w-]*/g)) words.add(w[0])
  }
  return words
}

const code = read(walk(APP, /\.tsx?$/))
const used = stringWords(code)
// The examples set their classes in markup too (`class="dialog"` in a Vue or Svelte file).
const examples = stringWords(read(EXAMPLES.flatMap((dir) => walk(dir, /\.(tsx?|vue|svelte|html)$/))))

/** The prefixes the code builds class names from: `ip-` in `` `ip-${kind}` ``. */
const dynamic = [...code.matchAll(/([a-zA-Z][\w-]*-)\$\{/g)].map((m) => m[1])

const unused: string[] = []
let total = 0
const fromExamples: string[] = []
const built: string[] = []
for (const file of walk(APP, /\.css$/)) {
  const where = relative(ROOT, file)
  for (const [name, line] of classesOf(file)) {
    total++
    if (used.has(name)) continue
    const row = `${where}:${line}  .${name}`
    if (examples.has(name)) fromExamples.push(row)
    else if (dynamic.some((p) => name.startsWith(p))) built.push(row)
    else unused.push(row)
  }
}

const list = (title: string, rows: string[]) => {
  if (!rows.length) return
  console.log(`${title} (${rows.length}):\n${rows.map((r) => `  ${r}`).join('\n')}`)
}
list('Set by the showcase examples, kept', fromExamples)
list('Built at runtime from a prefix, check by hand', built)
list('Unused', unused)
console.log(`${total} classes, ${unused.length} unused.`)
process.exitCode = unused.length ? 1 : 0
