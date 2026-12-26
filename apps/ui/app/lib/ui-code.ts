/**
 * What the `/ui` pages derive from an item's emitted files (the registry JSON): where each file
 * lands, the names it exports and the import a reader writes. Nothing here names a component.
 */
import type { App } from '../../../../packages/ui/docs/installation.ts'
import type { Framework } from '../../../../packages/ui/registry.ts'
import type { CreateData } from './ui-create.ts'

/** A component of the index: a `registry:ui` item and the frameworks it is ready in. */
export interface UiItem {
  name: string
  title: string
  ready: Framework[]
  /** The version of its copied files, the same in every framework. */
  version: string
}

/** A `/ui` page in the shell's search. */
export interface UiSearchEntry {
  label: string
  href: string
  group: 'Getting started' | 'Components'
}

/** A preset theme (`theme-<name>`) of the registry, for Themes. */
export interface ThemePreset {
  /** The base color: `neutral`, `stone`, … */
  name: string
  title: string
  /** Token names without `--`, in the theme file's order, and their values. */
  light: Record<string, string>
  dark: Record<string, string>
}

/** The tools and versions the installation proofs pin. */
export interface ProofTools {
  shadcn: string
  shadcnSvelte: string
}

/** What the `/ui` pages read of an item, per framework (`virtual:ui/item/<name>`). */
export interface UiItemData {
  prose: UiProse | null
  item: Partial<Record<Framework, ShownItem>>
  sources: Partial<Record<Framework, { path: string; dir: boolean }>>
}

/** What `packages/ui/tokens/base.css` maps (Theming, Dark mode). */
export interface BaseTokens {
  colors: { utility: string; token: string }[]
  radii: { size: string; value: string }[]
  variant: string
}

/** One emitted file as the Manual tab shows it. */
export interface ShownFile {
  target: string
  content: string
}

/** One framework's item: what `npx shadcn add` installs, from the item's JSON. */
export interface ShownItem {
  dependencies: string[]
  /** Registry dependencies by name (`utils`, `button`). */
  registryDependencies: string[]
  installed: string[]
  files: ShownFile[]
  url: string
}

/** The prose of `packages/ui/docs/<name>.md`: the one sentence, Usage and the examples. */
export interface UiProse {
  lead: string
  usage: string
  api?: string
  /** `## Examples` rows: a title and what it shows; the first is the default. */
  examples: { id: string; title: string; how: string }[]
  notes: string
}

/** Where a file lands with shadcn's default aliases: `@ui/button.tsx` → `components/ui/button.tsx`. */
export const landsAt = (target: string, fw: string) =>
  target
    .replace(/^@ui\//, fw === 'svelte' ? 'lib/components/ui/' : 'components/ui/')
    .replace(/^@lib\//, 'lib/')

/**
 * The components an item exports, in source order: React, Solid and Angular from their one file,
 * Vue and Svelte from `index.ts`. The variant helpers (`buttonVariants`) and types are left out.
 */
export function exportedNames(files: ShownFile[]) {
  const index = files.find((f) => f.target.endsWith('/index.ts'))
  const entry = index ?? files.find((f) => !f.target.includes('.client.'))
  const text = entry?.content ?? ''
  const names: string[] = []
  for (const m of text.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of m[1].split(',')) {
      const name = part
        .trim()
        .split(/\s+as\s+/)
        .pop()!
        .trim()
      if (name && !/^type\s/.test(part.trim())) names.push(name)
    }
  }
  for (const m of text.matchAll(/export\s+(?:const|function|class)\s+(\w+)/g)) names.push(m[1])
  return [...new Set(names)].filter((n) => /^[A-Z]/.test(n) && !/Variants$/.test(n))
}

/** A prop of an item that picks a look: its values, and the one it has without it. */
export interface Look {
  /** The part that takes it: `Button`, `ItemMedia`. */
  part: string
  prop: string
  values: string[]
  initial: string
}

/** The pieces of `text` between its top-level commas. */
function pieces(text: string) {
  const out: string[] = []
  let depth = 0
  let from = 0
  let quote = ''
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = ''
    } else if (c === "'" || c === '"' || c === '`') quote = c
    else if ('([{'.includes(c)) depth++
    else if (')]}'.includes(c)) {
      if (depth === 0) return [...out, text.slice(from, i)]
      depth--
    } else if (c === ',' && depth === 0) {
      out.push(text.slice(from, i))
      from = i + 1
    }
  }
  return [...out, text.slice(from)]
}

/** An object literal's members, as written. */
const members = (literal: string) =>
  pieces(literal.trim().slice(1)).flatMap((piece): [string, string][] => {
    const m = piece.trim().match(/^['"]?([\w-]+)['"]?\s*:\s*([\s\S]+)$/)
    return m ? [[m[1], m[2]]] : []
  })

const sizedParts: Record<string, string> = {
  card: 'Card',
  avatar: 'Avatar',
  switch: 'Switch',
  select: 'SelectTrigger',
  'native-select': 'NativeSelect',
  'alert-dialog': 'AlertDialogContent',
  'toggle-group': 'ToggleGroup',
}

export function styledOptions(name: string, fw: string): Look[] {
  if (name === 'chart') {
    const part = 'ChartContainer'
    return [
      { part, prop: 'config', values: ['ChartConfig'], initial: 'required' },
      { part, prop: 'data', values: ['ChartDatum[]'], initial: fw === 'angular' ? '[]' : 'required' },
      { part, prop: 'index', values: ['string'], initial: 'required' },
    ]
  }
  const part = sizedParts[name]
  if (!part) return []
  const values = ['default', 'sm']
  if (name === 'avatar' || name === 'toggle-group') values.push('lg')
  const rows = [{ part, prop: 'size', values, initial: 'default' }]
  if (name === 'toggle-group') {
    rows.push(
      { part, prop: 'variant', values: ['default', 'outline'], initial: 'default' },
      { part, prop: 'spacing', values: ['number'], initial: '2' },
    )
  }
  return rows
}

/** The looks of an item, from the `cva` calls of its files. */
export function looksOf(files: ShownFile[]): Look[] {
  return files.flatMap(({ content }) =>
    [...content.matchAll(/(\w+?)(?:Variants)? = cva\(/g)].flatMap((call) => {
      const config = pieces(content.slice(call.index + call[0].length)).find((piece) =>
        piece.trim().startsWith('{'),
      )
      const { variants, defaultVariants } = Object.fromEntries(config ? members(config) : [])
      const initial = Object.fromEntries(defaultVariants ? members(defaultVariants) : [])
      return (variants ? members(variants) : []).map(([prop, values]) => ({
        part: call[1][0].toUpperCase() + call[1].slice(1),
        prop,
        values: members(values).map(([value]) => value),
        initial: (initial[prop] ?? '').replace(/^['"]|['"]$/g, ''),
      }))
    }),
  )
}

/** The import a reader writes after `npx shadcn add`, with the aliases the proofs' apps use. */
export function importCode(fw: string, name: string, names: string[]) {
  const from =
    fw === 'svelte'
      ? `#lib/components/ui/${name}/index.js`
      : fw === 'angular'
        ? `@/components/ui/${name}/${name}`
        : `@/components/ui/${name}`
  const list =
    names.length > 3 ? `{\n${names.map((n) => `  ${n},`).join('\n')}\n}` : `{ ${names.join(', ')} }`
  const line = `import ${list} from '${from}'`
  if (fw === 'vue') return `<script setup lang="ts">\n${line}\n</script>`
  if (fw === 'svelte') return `<script lang="ts">\n  ${line.replaceAll('\n', '\n  ')}\n</script>`
  if (fw === 'angular') {
    return `${line}\n\n@Component({\n  imports: [${names.join(', ')}],\n  // …\n})`
  }
  return line
}

/** The language Shiki highlights a file in, by its extension. */
export const langOf = (target: string) =>
  target.endsWith('.vue')
    ? 'vue'
    : target.endsWith('.svelte')
      ? 'svelte'
      : target.endsWith('.tsx')
        ? 'tsx'
        : target.endsWith('.css')
          ? 'css'
          : 'typescript'

/** The data of each guide page (`virtual:ui/guide/<page>`). */
export interface UiGuides {
  introduction: { notice: string; count: number }
  installation: {
    origin: string
    apps: App[]
    tools: ProofTools
    utils: Partial<Record<Framework, ShownItem>>
  }
  theming: {
    light: Record<string, string>
    dark: Record<string, string>
    theme: Record<string, string>
    base: BaseTokens
    origin: string
    tools: ProofTools
  }
  'dark-mode': { variant: string }
  cli: {
    origin: string
    tools: ProofTools
    layout: { pattern: string; count: number; example: string }[]
    dialog: Partial<Record<Framework, ShownItem>>
    versions: Partial<Record<Framework, { version: string; versions: string | null }>>
    /** What the Dialog's command writes: its files, then those of the items it depends on. */
    writes: Partial<Record<Framework, string[]>>
  }
  themes: { presets: ThemePreset[]; origin: string; tools: ProofTools }
  create: CreateData
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']

/** A count at the start of a sentence. */
export const countWord = (count: number) => WORDS[count] ?? String(count)
