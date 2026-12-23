/**
 * Server HTML parity (BN-440): renders a component's enumerated state space on the server in the
 * five frameworks and exits 0 only when the five normalized strings are identical in every state.
 * The sixth column, `web` (BN-553), joins a component once `packages/ui-web/src/<id>/` has its
 * elements: its server template (`renderAttributes` on each part, `packages/ui-web/test/ssr-html/`)
 * written as the five write the part (the element is the slot's tag, the wrapper of a native
 * control is dropped), and its hydration is the upgrade, which logs each attribute the server wrote
 * that it wrote again.
 *
 *   bun scripts/ui/ssr-html/ssr-html.ts <id> [--frameworks react-next,vue,svelte,angular,solid,web]
 *     [--show-normalized <part of a state name>]
 *
 * The state space of a component is read from its primitive's option descriptors
 * (`ssr-html-derive.ts`); `ssr-html-states.ts` holds only the residue a descriptor cannot say.
 * Each framework renders it the way its own tests render on the server: the neutral layer's `renderToString`
 * (`tests/ui/src/ssr-html/SsrHtml.test.tsx`, run as a Vitest file of the
 * framework's project; React's own `renderToString` for react-next, the server copy of the
 * package for Svelte and Solid, `@angular/platform-server` for Angular, `vue/server-renderer`
 * for Vue). The markup of each state is read back with `innerHTML` of a jsdom container, so all
 * five go through one serializer. Up to three frameworks render at once.
 *
 * Normalization (`normalizeHtml`), applied to each string before the comparison:
 * 1. Comments are dropped (Vue's and Svelte's fragment and hydration markers `<!--[-->`,
 *    `<!--]-->`, `<!---->`, `<!--$s1-->`, Angular's container comments).
 * 2. Framework attributes are dropped: Solid's `_hk` hydration keys, Angular's `ng-version`,
 *    `ng-server-context`, `ngh`, `_ngcontent-*`, `_nghost-*`, and `data-v-*` scope ids.
 * 3. Attribute names are lower-cased and sorted; the order a framework writes them in does not
 *    count. A boolean attribute is `name=""`.
 * 4. Ids are slot-relative: each value of an `id` attribute becomes `#<n>` by its order in the
 *    document, and the same tokens in `for`, `form`, `list` and the id-list `aria-*` attributes
 *    (`aria-labelledby`, `aria-describedby`, `aria-controls`, `aria-owns`, `aria-activedescendant`,
 *    `aria-details`, `aria-errormessage`, `aria-flowto`) are renamed the same way. A token of
 *    `for`, `list` or one of the `aria-*` lists whose id no element of the document carries is the
 *    fixed `<dangling>`, since the frameworks generate a different string for a reference that
 *    points nowhere; a reference that resolves in one framework and dangles in another still
 *    differs. A dangling `form` is kept as it is.
 *    An `href` to a fragment is renamed the same way; a generated one that no element carries is
 *    `#<dangling>`, and an author's is kept.
 *    `data-id` is renamed the same way when an element carries that id; otherwise the generated
 *    prefix of its value (`base-ui-_R_0_`, `base-ui-v-0`) is `base-ui-<id>`. A menu Popup's
 *    `data-rootownerid` is renamed the same way, else it is the fixed `<root id>`.
 *    React's `data-href` and `data-precedence` on a hoisted `<style>` are dropped, and so is the
 *    `<link rel="preload" as="image">` it hoists for an `<img src>`.
 * 5. `style` is parsed into declarations: names lower-cased, whitespace collapsed, one `name:value;`
 *    each in the written order, and a zero length written `0px` is `0`.
 * 6. Angular's neutral-test bridge hosts are transparent: an element whose tag starts with
 *    `base-ui-test-` (the `display: contents` host a bridge component such as
 *    `base-ui-test-popover-portal` puts around a part whose directive sits on an `ng-template`) is
 *    dropped and its children are kept. It exists only in the test adapter, not in the package.
 * 7. Adjacent text nodes (React writes `<!-- -->` between them) are merged after the comments are
 *    dropped. Text is whitespace-collapsed and trimmed; whitespace-only text is dropped.
 * The result is one line per element start, attribute and text (see `normalizeHtml`), so a
 * difference reads as the attribute or the element it is. Nothing else is normalized: a different
 * value, a missing or extra attribute, element or text, or another element order is a difference.
 *
 * Hydration: after the server render the same file hydrates each state's markup and the script
 * fails when hydrating logged anything (a console error or warning, a rejection, which is how each
 * framework's host reports a mismatch). Only the portal's client side is not in the server markup:
 * no framework renders a portal on the server, so an open Popover's server markup is the trigger.
 *
 * Expected logs (`expectedLogs` in `ssr-html-states.ts`): a log an entry matches, in a state its
 * predicate covers, is reported with its reason and does not fail; any other log does.
 *
 * Known divergences (`knownDivergences` in `ssr-html-states.ts`): in the states an entry matches,
 * the entry's framework gets the value the first other framework has for that attribute, and
 * nothing else changes (an element only one of them writes the attribute on loses or gains it). Each is reported with its reason; one that changed nothing in a run is
 * stale and fails the run.
 *
 * On a difference the state is printed with its props and a diff of every group of frameworks
 * against the first group (react-next first). States whose groups and diffs are the same are
 * listed together under one diff.
 */
import { withTypescript6 } from '../lib/sources'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { enumerateStates, expectedLogs, knownDivergences, stateSpaces } from './ssr-html-states'
import type { ExpectedLog, KnownDivergence, State, StateSpace } from './ssr-html-states'

const ROOT = resolve(import.meta.dirname, '../../..')
process.env.NODE_OPTIONS = withTypescript6()

export const FRAMEWORKS = ['react-next', 'vue', 'svelte', 'angular', 'solid', 'web'] as const
export type Framework = (typeof FRAMEWORKS)[number]

const DROPPED_ATTRIBUTES =
  /^(?:_hk|ng-version|ng-server-context|ngh|_ngcontent-.*|_nghost-.*|data-v-.*)$/
const ID_LIST_ATTRIBUTES = new Set([
  'for',
  'form',
  'list',
  'aria-labelledby',
  'aria-describedby',
  'aria-controls',
  'aria-owns',
  'aria-activedescendant',
  'aria-details',
  'aria-errormessage',
  'aria-flowto',
])
const DANGLING = '<dangling>'
const HOISTED_STYLE_ATTRIBUTES = new Set(['data-href', 'data-precedence'])
const GENERATED_ID_PREFIX = /^base-ui-(?:_R_[^_]+_|[A-Za-z]+-\d+|[A-Za-z]?\d+)/
const TEST_HOST = /^base-ui-test-/
const VOID_ELEMENTS = new Set(['input', 'br', 'hr', 'img', 'meta', 'link', 'source', 'wbr'])
const TOKEN =
  /<!--[\s\S]*?-->|<\/([a-zA-Z][^\s>]*)\s*>|<([a-zA-Z][^\s/>]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>|[^<]+|</g
const ATTRIBUTE = /([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g

interface Element {
  tag: string
  attributes: [string, string][]
}

function normalizeStyle(value: string): string {
  return value
    .split(';')
    .map((declaration) => declaration.trim())
    .filter(Boolean)
    .map((declaration) => {
      const colon = declaration.indexOf(':')
      const name = declaration.slice(0, colon).trim().toLowerCase()
      const text = declaration
        .slice(colon + 1)
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/(^|[\s(,])0px(?![\w%.-])/g, '$10')
      return `${name}:${text};`
    })
    .join('')
}

function isImagePreload(attributes: [string, string][]): boolean {
  const values = new Map(attributes)
  return values.get('rel') === 'preload' && values.get('as') === 'image'
}

/**
 * The normalized form of `html` (the rules in the header): one line per element start (`<tag`),
 * attribute (`  name="value"`, sorted), `>` and text, indented by depth, and `</tag>` at the end of
 * an element that has content.
 */
export function normalizeHtml(html: string): string {
  const tokens: (string | Element | { end: string })[] = []
  let pendingText = ''
  const flushText = () => {
    const collapsed = pendingText.replace(/\s+/g, ' ').trim()
    pendingText = ''
    if (collapsed) tokens.push(collapsed)
  }
  for (const match of html.matchAll(TOKEN)) {
    const [text, closing, opening, attributeText] = match
    if (text.startsWith('<!--')) continue
    if (closing) {
      if (TEST_HOST.test(closing)) continue
      flushText()
      tokens.push({ end: closing.toLowerCase() })
    } else if (opening) {
      if (TEST_HOST.test(opening)) continue
      flushText()
      const attributes: [string, string][] = []
      for (const attribute of (attributeText ?? '').matchAll(ATTRIBUTE)) {
        const name = attribute[1].toLowerCase()
        if (DROPPED_ATTRIBUTES.test(name)) continue
        if (opening.toLowerCase() === 'style' && HOISTED_STYLE_ATTRIBUTES.has(name)) continue
        attributes.push([name, attribute[2] ?? attribute[3] ?? attribute[4] ?? ''])
      }
      // React's server renderer hoists this preload for an `<img src>`; no other framework writes it.
      if (opening.toLowerCase() === 'link' && isImagePreload(attributes)) continue
      tokens.push({ tag: opening.toLowerCase(), attributes })
    } else {
      pendingText += text
    }
  }
  flushText()

  const ids = new Map<string, string>()
  for (const token of tokens) {
    if (typeof token === 'string' || !('tag' in token)) continue
    for (const [name, value] of token.attributes) {
      if (name === 'id' && value && !ids.has(value)) ids.set(value, `#${ids.size}`)
    }
  }

  const lines: string[] = []
  let depth = 0
  const open: { tag: string; hadContent: boolean }[] = []
  const pad = () => '  '.repeat(depth)
  for (const token of tokens) {
    if (typeof token === 'string') {
      if (open.length) open[open.length - 1].hadContent = true
      lines.push(`${pad()}${JSON.stringify(token)}`)
    } else if ('tag' in token) {
      if (open.length) open[open.length - 1].hadContent = true
      lines.push(`${pad()}<${token.tag}`)
      const attributes = token.attributes
        .map(([name, value]): [string, string] => {
          if (name === 'id') return [name, ids.get(value) ?? value]
          if (name === 'style') return [name, normalizeStyle(value)]
          // A menu's root id, which each renderer generates in its own form.
          if (name === 'data-rootownerid') return [name, ids.get(value) ?? '<root id>']
          if (name === 'data-id')
            return [name, ids.get(value) ?? value.replace(GENERATED_ID_PREFIX, 'base-ui-<id>')]
          if (name === 'href' && ids.has(value.slice(1)) && value.startsWith('#'))
            return [name, ids.get(value.slice(1))!]
          if (name === 'href' && value.startsWith('#base-ui-')) return [name, `#${DANGLING}`]
          if (ID_LIST_ATTRIBUTES.has(name)) {
            return [
              name,
              value
                .split(/\s+/)
                .filter(Boolean)
                .map((id) => ids.get(id) ?? (name === 'form' ? id : DANGLING))
                .join(' '),
            ]
          }
          return [name, value]
        })
        // oxlint-disable-next-line unicorn/no-array-sort -- a new array; `toSorted` is not in ES2021
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      for (const [name, value] of attributes) {
        lines.push(`${pad()}  ${name}=${JSON.stringify(value)}`)
      }
      lines.push(`${pad()}>`)
      if (!VOID_ELEMENTS.has(token.tag)) {
        open.push({ tag: token.tag, hadContent: false })
        depth += 1
      }
    } else {
      const element = open.pop()
      if (!element) continue
      depth -= 1
      if (element.hadContent) lines.push(`${pad()}</${element.tag}>`)
    }
  }
  return lines.join('\n')
}

/** A line diff of `a` to `b` (longest common subsequence): `- ` removed, `+ ` added, `  ` kept. */
export function diffLines(a: string, b: string): string[] {
  const left = a.split('\n')
  const right = b.split('\n')
  const table = Array.from({ length: left.length + 1 }, () =>
    Array.from({ length: right.length + 1 }, () => 0),
  )
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      table[i][j] =
        left[i] === right[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1])
    }
  }
  const out: string[] = []
  let i = 0
  let j = 0
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      out.push(`  ${left[i]}`)
      i += 1
      j += 1
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      out.push(`- ${left[i]}`)
      i += 1
    } else {
      out.push(`+ ${right[j]}`)
      j += 1
    }
  }
  for (; i < left.length; i += 1) out.push(`- ${left[i]}`)
  for (; j < right.length; j += 1) out.push(`+ ${right[j]}`)
  return out
}

export interface Difference {
  /** The frameworks in each group of equal strings, the first group has the first framework. */
  groups: Framework[][]
  /** Per group after the first: the diff of its string against the first group's. */
  diffs: string[][]
  states: State[]
}

function attributeLines(text: string, attribute: string): number[] {
  const lines = text.split('\n')
  return lines.flatMap((line, index) =>
    line.trimStart().startsWith(`${attribute}=`) ? [index] : [],
  )
}

function applyKnown(own: string, reference: string, attribute: string): string {
  const mine = attributeLines(own, attribute)
  const theirs = attributeLines(reference, attribute)
  if (theirs.length === 0) {
    const dropped = new Set(mine)
    return own
      .split('\n')
      .filter((_, index) => !dropped.has(index))
      .join('\n')
  }
  const lines = own.split('\n')
  const source = reference.split('\n')
  if (mine.length > theirs.length) {
    // An element the framework names where the others write no name: its lines go, the rest must match.
    // A line at the reference's own depth is matched first, so a name that moved to another element is the one that goes.
    const pool = theirs.map((line) => source[line])
    const kept = new Set(
      mine.filter((line) => {
        const at = pool.indexOf(lines[line])
        if (at !== -1) pool.splice(at, 1)
        return at !== -1
      }),
    )
    const loose = pool.map((line) => line.trim())
    const extra = mine.filter((line) => {
      if (kept.has(line)) return false
      const at = loose.indexOf(lines[line].trim())
      if (at !== -1) loose.splice(at, 1)
      return at === -1
    })
    if (loose.length > 0) return own
    const dropped = new Set(extra)
    return lines.filter((_, index) => !dropped.has(index)).join('\n')
  }
  if (mine.length < theirs.length) {
    // An element the others name where the framework writes no name: it takes their lines when the
    // reference without those lines is the framework's markup.
    const pool = mine.map((line) => lines[line].trim())
    const missing = new Set(
      theirs.filter((line) => {
        const at = pool.indexOf(source[line].trim())
        if (at !== -1) pool.splice(at, 1)
        return at === -1
      }),
    )
    const rest = source.filter((_, index) => !missing.has(index)).join('\n')
    // A renderer that drops a declaration leaves out a style that has no other: it takes the
    // reference when the rest of the markup is the same.
    if (pool.length > 0)
      return attribute === 'style' &&
        lines.filter((_, index) => !mine.includes(index)).join('\n') ===
          source.filter((_, index) => !theirs.includes(index)).join('\n')
        ? reference
        : own
    if (rest === own) return reference
    // It also leaves out another attribute that entry covers: only this attribute's lines are added.
    return diffLines(own, reference)
      .filter(
        (line) => !line.startsWith('+ ') || line.slice(2).trimStart().startsWith(`${attribute}=`),
      )
      .map((line) => line.slice(2))
      .join('\n')
  }
  if (mine.length !== theirs.length) return own
  mine.forEach((line, index) => {
    lines[line] = source[theirs[index]]
  })
  return lines.join('\n')
}

/** `text` without its `<tag>` elements that have `attribute`, and their content. */
function stripSubtree(text: string, tag: string, attribute: string, alone = false) {
  const lines = text.split('\n')
  const kept: string[] = []
  for (let index = 0; index < lines.length; index += 1) {
    if (lines[index].trim() !== `<${tag}`) {
      kept.push(lines[index])
      continue
    }
    const indent = lines[index].length - lines[index].trimStart().length
    let end = index
    while (end < lines.length && lines[end].trim() !== '>') end += 1
    if (
      !lines.slice(index, end + 1).some((line) => line.trimStart().startsWith(`${attribute}=`)) ||
      (alone && end - index !== 2)
    ) {
      kept.push(lines[index])
      continue
    }
    const close = `${' '.repeat(indent)}</${tag}>`
    let last = end
    while (
      last + 1 < lines.length &&
      lines[last + 1].length - lines[last + 1].trimStart().length > indent
    )
      last += 1
    if (lines[last + 1] === close) last += 1
    index = last
  }
  return kept.join('\n')
}

/**
 * Compares the normalized strings of every state. `html[framework][state.name]` is the markup;
 * states with the same groups and diffs come back as one difference.
 */
export function compareStates(
  states: State[],
  html: Partial<Record<Framework, Record<string, string>>>,
  known: KnownDivergence[] = [],
  applied = new Map<KnownDivergence, number>(),
): Difference[] {
  const frameworks = FRAMEWORKS.filter((framework) => html[framework])
  const found = new Map<string, Difference>()
  for (const state of states) {
    // A framework that does not render the state (`unrendered`) has no markup for it.
    const texts = new Map(
      frameworks
        .filter((framework) => html[framework]![state.name] !== undefined)
        .map((framework) => [framework, normalizeHtml(html[framework]![state.name])]),
    )
    // An element entry compares the framework with the reference without those elements: the
    // attribute entries apply against that, and the framework takes the whole reference when the rest matches.
    const stripped = new Map<
      Framework,
      { entries: KnownDivergence[]; full: string; text: string }
    >()
    const applies = (entry: KnownDivergence) => {
      const reference = frameworks.find((framework) => framework !== entry.framework)
      const own = texts.get(entry.framework)
      if (!reference || own === undefined || (entry.states && !entry.states(state))) return
      return { own, reference: texts.get(reference)! }
    }
    for (const entry of known) {
      const pair = entry.extra && applies(entry)
      if (!pair) continue
      const text = stripSubtree(pair.own, entry.extra!, entry.attribute, entry.alone)
      if (text === pair.own) continue
      texts.set(entry.framework, text)
      applied.set(entry, (applied.get(entry) ?? 0) + 1)
    }
    // Element entries of one framework strip in turn (a hidden input and a name input).
    for (const entry of known) {
      const pair = entry.element && applies(entry)
      if (!pair) continue
      const before = stripped.get(entry.framework)
      const base = before?.text ?? pair.reference
      const text = stripSubtree(base, entry.element!, entry.attribute)
      if (text !== base)
        stripped.set(entry.framework, {
          entries: [...(before?.entries ?? []), entry],
          full: pair.reference,
          text,
        })
    }
    for (const entry of known) {
      const pair = !entry.element && !entry.extra && applies(entry)
      if (!pair) continue
      const reference = stripped.get(entry.framework)?.text ?? pair.reference
      const text = applyKnown(pair.own, reference, entry.attribute)
      if (text === pair.own) continue
      texts.set(entry.framework, text)
      applied.set(entry, (applied.get(entry) ?? 0) + 1)
    }
    for (const [framework, { entries, full, text }] of stripped) {
      if (texts.get(framework) !== text) continue
      texts.set(framework, full)
      for (const entry of entries) applied.set(entry, (applied.get(entry) ?? 0) + 1)
    }
    const byString = new Map<string, Framework[]>()
    for (const [framework, text] of texts) {
      byString.set(text, [...(byString.get(text) ?? []), framework])
    }
    if (byString.size < 2) continue
    const entries = [...byString.entries()]
    const groups = entries.map(([, group]) => group)
    const diffs = entries
      .slice(1)
      .map(([text]) => diffLines(entries[0][0], text).filter((line) => !line.startsWith('  ')))
    const key = JSON.stringify([groups, diffs])
    const existing = found.get(key)
    if (existing) existing.states.push(state)
    else found.set(key, { groups, diffs, states: [state] })
  }
  return [...found.values()]
}

/** One line per known divergence that applied, and the entries of the run's frameworks that did not. */
const describeKnown = (entry: KnownDivergence) =>
  entry.element || entry.extra
    ? `<${entry.element ?? entry.extra} ${entry.attribute}>`
    : entry.attribute

export function formatKnown(
  id: string,
  known: KnownDivergence[],
  applied: Map<KnownDivergence, number>,
  frameworks: Framework[],
): { lines: string[]; stale: string[] } {
  const lines: string[] = []
  const stale: string[] = []
  for (const entry of known) {
    const count = applied.get(entry)
    if (count) {
      lines.push(
        `${id}: ${entry.framework} ${describeKnown(entry)} in ${count} states, known: ${entry.reason}`,
      )
    } else if (frameworks.includes(entry.framework)) {
      stale.push(
        `${id}: stale known divergence, ${entry.framework} ${describeKnown(entry)} matched nothing`,
      )
    }
  }
  return { lines, stale }
}

export function formatReport(
  id: string,
  total: number,
  frameworks: Framework[],
  differences: Difference[],
): string {
  if (differences.length === 0) {
    return `${id}: ${total} states, the server HTML of ${frameworks.join(', ')} is identical in each`
  }
  const lines: string[] = []
  for (const difference of differences) {
    lines.push(
      `${difference.groups.map((group) => `[${group.join(', ')}]`).join(' differs from ')}`,
    )
    const shown = difference.states.slice(0, 3)
    for (const state of shown) lines.push(`  state ${state.name}  ${JSON.stringify(state.props)}`)
    if (difference.states.length > shown.length) {
      lines.push(`  and ${difference.states.length - shown.length} more states`)
    }
    difference.diffs.forEach((diff, index) => {
      lines.push(
        `  [${difference.groups[index + 1].join(', ')}] against [${difference.groups[0].join(', ')}] ("-" the first group, "+" the other):`,
      )
      for (const line of diff) lines.push(`    ${line}`)
    })
    lines.push('')
  }
  const count = differences.reduce((sum, difference) => sum + difference.states.length, 0)
  lines.push(`${id}: ${count} of ${total} states differ in ${differences.length} way(s)`)
  return lines.join('\n')
}

const RUN: Record<Framework, { project: string; env: string }> = {
  'react-next': { project: 'react-next-upstream', env: 'HAMUR_COMPONENTS' },
  vue: { project: 'neutral-vue', env: 'NEUTRAL_COMPONENTS' },
  svelte: { project: 'neutral-svelte', env: 'NEUTRAL_COMPONENTS' },
  angular: { project: 'neutral-angular', env: 'NEUTRAL_COMPONENTS' },
  solid: { project: 'neutral-solid', env: 'NEUTRAL_COMPONENTS' },
  // `packages/ui-web/test/ssr-html.test.ts` runs when it is given an input; the variable is unused.
  web: { project: 'web', env: 'SSR_HTML_WEB' },
}

/** The web column covers a component once its package has the elements (BN-554 to BN-558). */
const hasWebElements = (id: string) =>
  existsSync(resolve(ROOT, 'packages/ui-web/src', id, 'index.ts'))

interface Rendered {
  html: Record<string, string>
  hydration: Record<string, string[]>
}

interface Job {
  component: string
  states: State[]
}

export function validateRender(framework: Framework, job: Job, result: Rendered) {
  for (const { name } of job.states) {
    if (typeof result.html[name] !== 'string' || !Array.isArray(result.hydration[name])) {
      throw new Error(
        `${framework}: incomplete server HTML or hydration output for ${job.component} "${name}"`,
      )
    }
  }
}

/** One Vitest run of `framework`'s project renders every component of `jobs`. */
async function renderIn(framework: Framework, jobs: Job[], dir: string) {
  const input = join(dir, `${framework}.states.json`)
  const output = join(dir, `${framework}.json`)
  writeFileSync(input, JSON.stringify(jobs))
  const { project, env } = RUN[framework]
  const run = Bun.spawn(
    [
      'bunx',
      'vitest',
      'run',
      '--config',
      'scripts/ui/vitest.config.mts',
      '--project',
      project,
      '--no-fsModuleCache',
      '--testTimeout=240000',
      '--hookTimeout=240000',
      'ssr-html',
    ],
    {
      cwd: ROOT,
      stdout: 'pipe',
      stderr: 'pipe',
      env: {
        ...process.env,
        [env]: 'ssr-html',
        SSR_HTML_IN: input,
        SSR_HTML_OUT: output,
        TZ: 'UTC',
        VITEST_ENV: '',
        BASE_UI_VITE_CACHE_DIR: join(dir, `vite-${framework}`),
      },
    },
  )
  const [status, stdout, stderr] = await Promise.all([
    run.exited,
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
  ])
  if (status !== 0) {
    throw new Error(`${framework}: the server render failed\n${stdout}\n${stderr}`)
  }
  return new Map(
    jobs.map((job): [string, Rendered] => {
      const file = `${output}.${job.component}`
      const result = {
        html: JSON.parse(readFileSync(file, 'utf8')),
        hydration: JSON.parse(readFileSync(`${file}.hydration`, 'utf8')),
      }
      validateRender(framework, job, result)
      return [job.component, result]
    }),
  )
}

export function formatHydration(
  hydration: Partial<Record<Framework, Record<string, string[]>>>,
): string[] {
  const lines: string[] = []
  for (const [framework, states] of Object.entries(hydration)) {
    for (const [state, logged] of Object.entries(states)) {
      for (const message of logged) {
        lines.push(`${framework}: hydrating "${state}" logged: ${message.split('\n')[0]}`)
      }
    }
  }
  return lines
}

function unrenders(entry: NonNullable<StateSpace['unrendered']>[number], state: State) {
  return 'value' in entry
    ? state.props[entry.prop] === entry.value
    : Boolean(state.props[entry.prop])
}

/**
 * Splits what hydrating logged into the messages an entry of `expected` covers (reported as
 * known lines) and the rest.
 */
export function splitExpectedLogs(
  id: string,
  hydration: Partial<Record<Framework, Record<string, string[]>>>,
  states: State[],
  expected: ExpectedLog[],
): { unexpected: Partial<Record<Framework, Record<string, string[]>>>; lines: string[] } {
  const unexpected: Partial<Record<Framework, Record<string, string[]>>> = {}
  const counts = new Map<string, number>()
  for (const [framework, byState] of Object.entries(hydration) as [
    Framework,
    Record<string, string[]>,
  ][]) {
    unexpected[framework] = {}
    for (const [name, logged] of Object.entries(byState)) {
      const state = states.find((candidate) => candidate.name === name)
      const rest = logged.filter((message) => {
        const entry = state
          ? expected.find((candidate) => candidate.match.test(message) && candidate.states(state))
          : undefined
        if (!entry) return true
        const key = `${framework}\0${expected.indexOf(entry)}`
        counts.set(key, (counts.get(key) ?? 0) + 1)
        return false
      })
      unexpected[framework]![name] = rest
    }
  }
  const lines = [...counts].map(([key, count]) => {
    const [framework, index] = key.split('\0')
    const entry = expected[Number(index)]
    return `${id}: ${framework} hydration logged ${count} message(s) matching ${entry.match}, expected: ${entry.reason}`
  })
  return { unexpected, lines }
}

export interface Result {
  id: string
  total: number
  frameworks: Framework[]
  differences: Difference[]
  /** What hydrating a state logged. */
  mismatches: string[]
  stale: string[]
  /** The report as printed. */
  lines: string[]
}

/** Three concurrent Vitest processes fit the 16 GB runner. Wait for every worker before cleanup. */
export async function renderFrameworks(
  frameworks: Framework[],
  render: (framework: Framework) => Promise<void>,
) {
  const pending = [...new Set(frameworks)]
  async function worker() {
    while (pending.length) await render(pending.shift()!)
  }
  const results = await Promise.allSettled(Array.from({ length: 3 }, worker))
  for (const result of results) {
    if (result.status === 'rejected') throw result.reason
  }
}

/**
 * Renders the state space of each of `ids` in `frameworks` and compares it; throws when a render
 * fails. A framework's project runs once for all of `ids`.
 */
export async function runSsrHtmlAll(
  ids: string[],
  frameworks: Framework[] = [...FRAMEWORKS],
  show?: string,
): Promise<Result[]> {
  const spaces = ids.map((id) => ({
    id,
    states: enumerateStates(stateSpaces[id]),
    renderedBy: frameworks.filter(
      (framework) =>
        (stateSpaces[id].frameworks?.includes(framework) ?? true) &&
        (framework !== 'web' || hasWebElements(id)),
    ),
  }))
  const dir = mkdtempSync(join(tmpdir(), 'ssr-html-'))
  try {
    const rendered = new Map<Framework, Map<string, Rendered>>()
    const skips = (id: string, framework: Framework, state: State) =>
      stateSpaces[id].unrendered?.some(
        (entry) => entry.framework === framework && unrenders(entry, state),
      )
    await renderFrameworks(frameworks, async (framework) => {
      const jobs = spaces
        .filter((space) => space.renderedBy.includes(framework))
        .map(({ id, states }) => ({
          component: id,
          states: states.filter((state) => !skips(id, framework, state)),
        }))
      if (jobs.length) rendered.set(framework, await renderIn(framework, jobs, dir))
    })
    return spaces.map(({ id, states, renderedBy }) => {
      const html: Partial<Record<Framework, Record<string, string>>> = {}
      const hydration: Partial<Record<Framework, Record<string, string[]>>> = {}
      const lines: string[] = []
      for (const framework of renderedBy) {
        lines.push(`${framework}: rendering ${states.length} states`)
        for (const entry of stateSpaces[id].unrendered ?? []) {
          if (entry.framework !== framework) continue
          const count = states.filter((state) => unrenders(entry, state)).length
          lines.push(
            `${id}: ${framework} does not render the ${count} states with ${entry.prop}: ${entry.reason}`,
          )
        }
        html[framework] = rendered.get(framework)!.get(id)!.html
        hydration[framework] = rendered.get(framework)!.get(id)!.hydration
      }
      if (show !== undefined) {
        const state = states.find((candidate) => candidate.name.includes(show)) ?? states[0]
        for (const framework of renderedBy) {
          lines.push(
            `--- ${framework}, ${state.name}\n${normalizeHtml(html[framework]![state.name])}`,
          )
        }
      }
      const known = knownDivergences[id] ?? []
      const applied = new Map<KnownDivergence, number>()
      const differences = compareStates(states, html, known, applied)
      const report = formatKnown(id, known, applied, renderedBy)
      lines.push(formatReport(id, states.length, renderedBy, differences))
      lines.push(...report.lines, ...report.stale)
      const split = splitExpectedLogs(id, hydration, states, expectedLogs[id] ?? [])
      lines.push(...split.lines)
      const mismatches = formatHydration(split.unexpected)
      lines.push(...mismatches)
      if (mismatches.length === 0 && split.lines.length === 0) {
        lines.push(`${id}: hydrating each state logged nothing`)
      }
      return {
        id,
        total: states.length,
        frameworks: renderedBy,
        differences,
        mismatches,
        stale: report.stale,
        lines,
      }
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Renders `id`'s state space in `frameworks` and compares it; throws when a render fails. */
export async function runSsrHtml(id: string, frameworks?: Framework[], show?: string) {
  const results = await runSsrHtmlAll([id], frameworks, show)
  return results[0]
}

export function failed(result: Pick<Result, 'differences' | 'mismatches' | 'stale'>) {
  return result.differences.length > 0 || result.mismatches.length > 0 || result.stale.length > 0
}

async function main() {
  const args = process.argv.slice(2)
  const id = args.find((arg) => !arg.startsWith('--'))
  const flag = (name: string) => {
    const index = args.indexOf(name)
    return index < 0 ? undefined : (args[index + 1] ?? '')
  }
  const space = id ? stateSpaces[id] : undefined
  if (!id || !space) {
    console.error(
      `usage: bun scripts/ui/ssr-html/ssr-html.ts <id> [--frameworks a,b] [--show-normalized <part of a state name>]\ncomponents: ${Object.keys(stateSpaces).join(', ')}`,
    )
    process.exit(2)
  }
  const frameworks = (flag('--frameworks')?.split(',') ?? [...FRAMEWORKS]) as Framework[]
  const unknown = frameworks.filter((framework) => !FRAMEWORKS.includes(framework))
  if (unknown.length) {
    console.error(`unknown framework: ${unknown.join(', ')}`)
    process.exit(2)
  }
  const result = await runSsrHtml(id, frameworks, flag('--show-normalized'))
  console.log(result.lines.join('\n'))
  process.exitCode = failed(result) ? 1 : 0
}

if (import.meta.main) await main()
