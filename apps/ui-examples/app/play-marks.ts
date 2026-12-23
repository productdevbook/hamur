/**
 * The `play()` marks of an example file as source text (`play.ts`): found, and written back as the
 * attributes they stand for. The showcase drops them (`withoutPlay`); the docs page puts the props
 * the reader changed in their place. A mark sits at the end of a part's opening tag, inline
 * (` {...play('Root')}`, ` v-bind="play('Root')"`) or on a line of its own once the formatter
 * breaks the tag; its second argument holds the part's own handlers (`{ onCheckedChange: setX }`), or
 * which one of a repeated part is the page's (`item === ITEMS[0]`), which is not shown.
 */

export interface Mark {
  part: string
  /** The part's own handlers, `[name, expression]`, written back as `name={expression}`. */
  own: [string, string][]
}

const IMPORT = /^[ \t]*import \{ play \} from '(?:\.\.\/play|\.\/_play)'\n/m
/** An Angular example's marks: each binding to `play` (`[open]="play.value('Root', 'open')"`) and the class's `play` field. */
const ANGULAR = /(?:\n[ \t]*| )[[(][\w.-]+[\])]="play\.\w+\([^"]*"(?=[\s>])/g
const ANGULAR_FIELD = /\{\n[ \t]*protected readonly play = play\n\}/
const ANGULAR_FIELD_LINE = /^[ \t]*protected readonly play = play\n/m
/** A tag the marks left with one attribute on lines of its own: `<ng-container\n  hamurDialogRoot\n>`. */
const ANGULAR_TAG = /<([\w-]+)\n[ \t]*([\w-]+)\n[ \t]*>/g
const VUE = `v-bind="play('`
const JSX = `{...play('`

/** The index after the bracket that closes the one at `open`, skipping strings. */
function closing(code: string, open: number) {
  let depth = 0
  let quote = ''
  for (let i = open; i < code.length; i++) {
    const c = code[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = ''
      continue
    }
    if (c === '"' || c === "'" || c === '`') quote = c
    else if (c === '(' || c === '{' || c === '[') depth++
    else if (c === ')' || c === '}' || c === ']') {
      depth--
      if (depth === 0) return i + 1
    }
  }
  return -1
}

/** `{ a: x, b: (v) => f(v, 1) }` -> `[['a', 'x'], ['b', '(v) => f(v, 1)']]`. */
function entries(object: string): [string, string][] {
  const body = object.trim().slice(1, -1)
  const out: [string, string][] = []
  let depth = 0
  let quote = ''
  let start = 0
  const push = (end: number) => {
    const entry = body.slice(start, end).trim()
    start = end + 1
    if (!entry) return
    const colon = entry.indexOf(':')
    out.push([
      entry.slice(0, colon).trim(),
      entry
        .slice(colon + 1)
        .trim()
        .replace(/\s+/g, ' '),
    ])
  }
  for (let i = 0; i < body.length; i++) {
    const c = body[i]
    if (quote) {
      if (c === quote) quote = ''
      continue
    }
    if (c === '"' || c === "'" || c === '`') quote = c
    else if (c === '(' || c === '{' || c === '[') depth++
    else if (c === ')' || c === '}' || c === ']') depth--
    else if (c === ',' && depth === 0) push(i)
  }
  push(body.length)
  return out
}

/**
 * Writes each mark of `code` as the attributes `attrs` returns for it (none: the mark goes), and
 * drops the `play` import. A mark on a line of its own gives one attribute per line.
 */
export function rewriteMarks(code: string, attrs: (mark: Mark) => string[]) {
  let out = code.replace(IMPORT, '').replace(ANGULAR, '').replace(ANGULAR_FIELD, '{}').replace(ANGULAR_FIELD_LINE, '').replace(ANGULAR_TAG, '<$1 $2>')
  const next = (from: number) => {
    const v = out.indexOf(VUE, from)
    const j = out.indexOf(JSX, from)
    return v < 0 ? j : j < 0 ? v : Math.min(v, j)
  }
  let at = next(0)
  while (at >= 0) {
    const vue = out.startsWith(VUE, at)
    const head = vue ? VUE : JSX
    const call = at + head.length - 2
    const close = closing(out, call)
    const end = close + 1
    const args = out.slice(call + 1, close - 1)
    const comma = args.indexOf(',')
    const second = comma < 0 ? '' : args.slice(comma + 1).trim()
    const mark: Mark = {
      part: args.slice(1, comma < 0 ? -1 : comma - 1),
      own: second.startsWith('{') ? entries(second) : [],
    }
    const lineStart = out.lastIndexOf('\n', at - 1) + 1
    const alone = !out.slice(lineStart, at).trim() && /^[ \t]*(\n|$)/.test(out.slice(end))
    const written = attrs(mark)
    let replaced: string
    let from: number
    let to: number
    if (alone) {
      const indent = out.slice(lineStart, at)
      const lineEnd = out.indexOf('\n', end)
      from = lineStart
      to = lineEnd < 0 ? out.length : lineEnd + 1
      replaced = written.map((a) => `${indent}${a}\n`).join('')
    } else {
      from = out[at - 1] === ' ' ? at - 1 : at
      to = end
      replaced = written.map((a) => ` ${a}`).join('')
    }
    out = out.slice(0, from) + replaced + out.slice(to)
    at = next(from + replaced.length)
  }
  return out
}

/** A part's own handlers as attributes: `onCheckedChange={setAccepted}`. */
export const ownAttrs = (mark: Mark) => mark.own.map(([name, expr]) => `${name}={${expr}}`)

/** The file as the showcase shows and copies it: without the marks, the own handlers written back. */
export const withoutPlay = (code: string) => rewriteMarks(code, ownAttrs)

/** The parts an example marks, in the order they first appear. */
export const markedParts = (code: string) => [
  ...new Set([...code.matchAll(/play\('(\w+)'/g)].map((m) => m[1])),
]
